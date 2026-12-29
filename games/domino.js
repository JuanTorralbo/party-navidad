// DOMINÓ (2 a 16 jugadores, cada cual para sí): clásico dominó español doble 6.
// 7 fichas por jugador, el resto al pozo. Empieza el doble más alto. Si no puedes poner, robas del pozo
// (o pasas si está vacío). Gana quien se quede sin fichas o, si se cierra, quien menos puntos tenga.
const { now, clamp, shuffle, roster, createMatch, createAway, plural, byTeams } = require('./util');


const meta = {
  id: 'domino', name: 'Dominó', emoji: '🀫', minPlayers: 2, patient: true, maxPlayers: 16, free: true, dots: true, mode: 'solo',
  time: { label: 'Tiempo por turno', def: 22, list: [[10, '10 s'], [15, '15 s'], [22, '22 s'], [40, '40 s'], [60, '1 min']], short: 'Turno' }, rounds: { label: '¿Cuántas partidas?', def: 1, list: [1, 2, 3, 5, 7, 10], series: true },
  description: 'El clásico dominó doble 6 (hasta 16 jugadores): encaja tus fichas antes que nadie.',
  instructions: [
    '🀫 Hasta 4 jugadores: 7 fichas con 1 juego doble 6. De 5 a 16 jugadores: 5 fichas con juegos combinados.',
    '👈👉 En tu turno, toca una ficha válida en tu móvil y elige izquierda o derecha si encaja en ambos lados.',
    '📥 Si no tienes jugada, roba del pozo hasta poder poner (o pasa si el pozo está vacío).',
    '🏆 Gana quien se quede sin fichas primero, o quien menos puntos tenga si la partida se cierra.',
  ],
};

function makeSet(copies = 1) {
  const tiles = [];
  let id = 1;
  for (let c = 0; c < copies; c++) {
    for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) tiles.push({ id: id++, a, b });
  }
  return shuffle(tiles);
}
const pips = hand => hand.reduce((s, t) => s + t.a + t.b, 0);

function create(room, io, opts = {}) {
  const m = createMatch(io), away = createAway(room), teams = byTeams(room, opts), TURN_MS = (opts.time || 22) * 1000;
  const order = shuffle(roster(room)).slice(0, 16);
  const pace = clamp(7 / order.length, 0.62, 1); // con mucha gente, los bots piensan menos
  const handSize = order.length <= 4 ? 7 : 5;
  const sets = order.length <= 4 ? 1 : Math.ceil((order.length * handSize + 8) / 28);
  const deck = makeSet(sets);
  const people = new Map(order.map(p => [p.id, { ...p, hand: deck.splice(0, handSize), wins: 0 }]));
  const list = () => [...people.values()];
  const boneyard = deck;
  const board = []; // [{ id, a, b }] orientado de izquierda (a) a derecha (b)
  let turnIdx = 0, turnUntil = 0, turnTimer = null, lastMsg = '';
  const passed = new Set();

  // Quien tenga el doble más alto empieza (si nadie tiene doble, la ficha de mayor suma)
  let bestIdx = 0, bestScore = -1;
  list().forEach((p, idx) => {
    for (const t of p.hand) {
      const sc = t.a === t.b ? 100 + t.a : t.a + t.b;
      if (sc > bestScore) { bestScore = sc; bestIdx = idx; }
    }
  });
  turnIdx = bestIdx;

  const ends = () => (board.length ? [board[0].a, board[board.length - 1].b] : null);
  const current = () => list()[turnIdx % list().length];
  const fits = (t, side) => {
    const e = ends();
    if (!e) return true;
    return side === 'L' ? (t.a === e[0] || t.b === e[0]) : (t.a === e[1] || t.b === e[1]);
  };
  const canPlay = hand => hand.some(t => fits(t, 'L') || fits(t, 'R'));

  const hostState = (done = m.phase === 'finished') => ({
    id: meta.id, phase: done ? 'finished' : m.phase, startAt: m.startAt,
    board, ends: ends(), boneyard: boneyard.length,
    turn: done ? null : (current()?.id || null), turnUntil: done ? 0 : turnUntil, turnMs: TURN_MS, lastMsg,
    people: list().map(p => ({ id: p.id, name: p.name, look: p.look, color: p.color, team: p.team, count: p.hand.length, away: away.is(p), pips: done ? pips(p.hand) : null })),
  });
  const forPlayer = p => ({
    id: meta.id, phase: m.phase, startAt: m.startAt, instructions: meta.instructions,
    hand: p.hand, ends: ends(), boneyard: boneyard.length,
    turn: current()?.id || null, turnName: current()?.name || '', turnUntil, lastMsg,
    boardCount: board.length, away: away.is(p),
  });
  const pushAll = () => {
    io.toHost('game:state', hostState());
    for (const p of list()) io.toPlayer(p.id, 'game:event', { type: 'sync', ...forPlayer(p) });
  };

  io.toHost('game:start', hostState());
  for (const p of list()) io.toPlayer(p.id, 'game:start', forPlayer(p));

  m.after(m.startAt - now(), () => {
    m.phase = 'playing';
    startTurn();
  });

  function startTurn() {
    if (m.phase !== 'playing') return;
    if (turnTimer) m.cancel(turnTimer);
    const p = current();
    if (!p) return finish('Sin jugadores');
    arm(p);
    pushAll();
  }
  function arm(p) {
    if (turnTimer) m.cancel(turnTimer);
    const ms = p.bot ? (900 + Math.random() * 600) * pace : away.wait(p, TURN_MS);
    turnUntil = now() + (p.bot ? TURN_MS : ms);
    turnTimer = m.after(ms, () => { if (p.bot) return botPlay(p); away.mark(p); autoMove(p); });
  }

  function autoMove(p) {
    if (m.phase !== 'playing' || current()?.id !== p.id) return;
    // Juega la ficha de más puntos que encaje; si no, roba una o pasa
    const playable = p.hand.filter(t => fits(t, 'L') || fits(t, 'R')).sort((x, y) => (y.a + y.b) - (x.a + x.b));
    if (playable.length) {
      const t = playable[0];
      const side = fits(t, 'L') ? 'L' : 'R';
      playTile(p, t.id, side);
    } else if (boneyard.length) {
      drawTile(p);
    } else {
      passTurn(p);
    }
  }

  function botPlay(p) {
    if (m.phase !== 'playing' || current()?.id !== p.id) return;
    const e = ends();
    const freq = Array(7).fill(0);
    for (const t of p.hand) { freq[t.a]++; if (t.b !== t.a) freq[t.b]++; }
    const options = [];
    for (const t of p.hand) {
      for (const side of ['L', 'R']) {
        if (!fits(t, side)) continue;
        const nextEnd = !e ? t.a : side === 'L' ? (t.b === e[0] ? t.a : t.b) : (t.a === e[1] ? t.b : t.a);
        const score = (t.a + t.b) + (t.a === t.b ? 5 : 0) + (freq[nextEnd] - 1) * 4;
        options.push({ t, side, score });
        if (!e) break;
      }
    }
    if (options.length) {
      options.sort((x, y) => y.score - x.score);
      return playTile(p, options[0].t.id, options[0].side);
    }
    if (boneyard.length) {
      drawTile(p);
      if (m.phase === 'playing' && current()?.id === p.id) {
        turnTimer = m.after(650, () => botPlay(p));
      }
      return;
    }
    passTurn(p);
  }

  function playTile(p, tileId, side) {
    if (m.phase !== 'playing' || current()?.id !== p.id) return;
    const idx = p.hand.findIndex(t => t.id === tileId);
    if (idx < 0) return;
    const t = p.hand[idx];
    const e = ends();
    let placed;
    if (!e) {
      placed = { id: t.id, a: t.a, b: t.b };
      board.push(placed);
    } else {
      const want = side === 'R' ? 'R' : 'L';
      const useSide = fits(t, want) ? want : fits(t, want === 'L' ? 'R' : 'L') ? (want === 'L' ? 'R' : 'L') : null;
      if (!useSide) return;
      if (useSide === 'L') {
        placed = t.b === e[0] ? { id: t.id, a: t.a, b: t.b } : { id: t.id, a: t.b, b: t.a };
        board.unshift(placed);
      } else {
        placed = t.a === e[1] ? { id: t.id, a: t.a, b: t.b } : { id: t.id, a: t.b, b: t.a };
        board.push(placed);
      }
    }
    p.hand.splice(idx, 1);
    passed.clear();
    lastMsg = `${p.name} puso ${t.a}–${t.b}`;
    io.toHost('game:event', { type: 'play', id: p.id, tile: placed });
    if (p.hand.length === 0) {
      p.wins = 1;
      return finish(`¡${p.name} hace dominó!`, teams ? p.team : undefined);
    }
    turnIdx = (turnIdx + 1) % list().length;
    startTurn();
  }

  function drawTile(p) {
    if (m.phase !== 'playing' || current()?.id !== p.id) return;
    if (!boneyard.length || canPlay(p.hand)) return;
    const t = boneyard.pop();
    p.hand.push(t);
    lastMsg = `${p.name} robó del pozo`;
    io.toHost('game:event', { type: 'draw', id: p.id });
    if (!p.bot) arm(p);
    pushAll();
  }

  function passTurn(p) {
    if (m.phase !== 'playing' || current()?.id !== p.id) return;
    if (canPlay(p.hand) || boneyard.length) return;
    passed.add(p.id);
    lastMsg = `${p.name} pasa`;
    io.toHost('game:event', { type: 'pass', id: p.id });
    if (passed.size >= people.size) {
      return finish('¡Partida cerrada! Gana quien menos puntos tenga');
    }
    turnIdx = (turnIdx + 1) % list().length;
    startTurn();
  }

  function finish(note = '', winOverride) {
    if (m.phase === 'finished') return;
    if (turnTimer) m.cancel(turnTimer);
    const maxPips = Math.max(150, ...list().map(p => pips(p.hand) + 10));
    m.finish(winOverride, {
      teams,
      host: { ...hostState(true), plainNote: true },
      people,
      scoreOf: p => (p.wins ? maxPips + 50 : Math.max(1, maxPips - pips(p.hand))),
      note,
      noteFor: id => {
        const p = people.get(id);
        return p.hand.length === 0 ? '¡Te quedaste sin fichas!' : `Te quedaron ${plural(p.hand.length, 'ficha', 'fichas')} (${pips(p.hand)} pts)`;
      },
    });
  }

  return {
    input(id, data) {
      const p = people.get(id);
      if (!p || m.phase !== 'playing') return;
      if (away.back(p)) { if (current() === p) arm(p); pushAll(); }
      if (data.type === 'play' && Number.isInteger(data.tile)) playTile(p, data.tile, data.side);
      else if (data.type === 'draw') drawTile(p);
      else if (data.type === 'pass') passTurn(p);
    },
    hostState,
    offline(id) {
      if (m.phase !== 'playing') return;
      const p = people.get(id);
      if (!p) return;
      if (id === current()?.id) arm(p);
      pushAll();
    },
    playerState(id) {
      const p = people.get(id);
      if (!p || m.phase === 'finished') return null;
      if (m.phase === 'playing' && id === current()?.id && !away.is(p) && turnUntil - now() <= 1500 && p._rearmedAt !== turnUntil) {
        arm(p); p._rearmedAt = turnUntil; pushAll();
      } else if (m.phase === 'playing') {
        io.toHost('game:state', hostState());
      }
      return forPlayer(p);
    },
    leave(id) {
      const idx = list().findIndex(p => p.id === id);
      if (idx < 0 || m.phase === 'finished') return;
      const curIdx = turnIdx % list().length;
      const wasCurrent = idx === curIdx;
      turnIdx = curIdx;
      people.delete(id);
      passed.delete(id);
      const teamEmpty = teams && [0, 1].some(t => !list().some(o => o.team === t));
      if (people.size < 2 || teamEmpty) {
        if (m.phase !== 'playing') { m.stop(); io.end(null); return; }
        return finish('Partida terminada', teamEmpty ? (list()[0]?.team ?? null) : undefined);
      }
      if (idx < turnIdx) turnIdx--;
      turnIdx = ((turnIdx % list().length) + list().length) % list().length;
      if (wasCurrent && m.phase === 'playing') startTurn(); else pushAll();
    },
    stop() { m.stop(); },
  };
}

module.exports = { meta, create };
