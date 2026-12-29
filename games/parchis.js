// PARCHÍS (2 a 16 jugadores): auténtico parchís español de 68 casillas.
// De 2 a 4 jugadores: 1 jugador por color. De 5 a 16 jugadores: equipos de color (Amarillo, Azul,
// Rojo, Verde) que se turnan para tirar el dado y mover las fichas de su color.
const { now, shuffle, roster, createMatch, createAway, plural, byTeams, leader } = require('./util');

const TURN_MS = 16000;
const START = [5, 22, 39, 56]; // Amarillo, Azul, Rojo, Verde
const SEAT_NAMES = ['Amarillo', 'Azul', 'Rojo', 'Verde'];
const SEGUROS = new Set([5, 12, 17, 22, 29, 34, 39, 46, 51, 56, 63, 68]);

const meta = {
  id: 'parchis', name: 'Parchís', emoji: '🎯', minPlayers: 2, patient: true, maxPlayers: 16, free: true, dots: true, mode: 'solo',
  time: { label: 'Duración máxima', def: 10, list: [[5, '5 min'], [7, '7 min'], [10, '10 min'], [14, '14 min'], [25, '25 min']], short: 'Como mucho' }, rounds: { label: '¿Cuántas partidas?', def: 1, list: [1, 2, 3, 5, 7, 10], series: true },
  description: 'Parchís español de 2 a 16 jugadores (en equipos de color si sois más de 4).',
  choiceLabel: 'Fichas por color',
  choices: [
    { id: '2', name: '⚡ Rápido (2 fichas)' },
    { id: '4', name: '👑 Clásico (4 fichas)' },
  ],
  instructions: [
    '🎲 Empiezas con 1 ficha en la salida y el resto en casa (con un 5 sale otra, y es obligatorio).',
    '🎨 Con más de 4 jugadores os repartís en los 4 colores y os turnáis para tirar por vuestro color.',
    '💥 Come fichas rivales fuera de los seguros (+20) y mete fichas en la meta (+10). El 6 repite turno (vale 7 si salieron todas).',
    '🏆 Gana el color que meta primero todas sus fichas en el centro, o el más adelantado si se acaba el tiempo.',
  ],
};

const sqOf = (seat, prog) => (prog >= 0 && prog <= 63 ? ((START[seat] - 1 + prog) % 68) + 1 : null);

function create(room, io, opts = {}) {
  const m = createMatch(io), away = createAway(room), teams = byTeams(room, opts);
  const perPlayer = opts.choice === '4' ? 4 : 2;
  const order = shuffle(roster(room)).slice(0, 16);
  // Por equipos, el rojo del menú lleva los colores 1 y 3 y el verde, los 2 y 4: juegan alternados.
  const small = teams && [0, 1].some(t => order.filter(p => p.team === t).length < 2);
  const seatCount = order.length === 2 || small ? 2 : order.length === 3 ? 3 : 4;
  const activeSeats = seatCount === 2 ? [0, 2] : seatCount === 3 ? [0, 1, 2] : [0, 1, 2, 3];

  // Cada color (seat) tiene sus fichas y una cola de jugadores que se turnan para tirar por ese color.
  const sides = activeSeats.map(seat => ({
    seat, name: SEAT_NAMES[seat],
    tokens: Array.from({ length: perPlayer }, (_, ti) => (ti === 0 ? 0 : -1)),
    eats: 0, finished: 0, lastToken: 0,
    members: [], rr: 0,
  }));
  const people = new Map();
  const dealt = [0, 0];
  order.forEach((p, i) => {
    const side = sides[teams ? (p.team + 2 * dealt[p.team]++) % sides.length : i % sides.length];
    const rec = { ...p, seat: side.seat };
    people.set(p.id, rec);
    side.members.push(p.id);
  });

  const list = () => [...people.values()];
  const liveSides = () => sides.filter(s => s.members.length > 0);
  const sideOf = seat => sides.find(s => s.seat === seat);

  const endAt = m.startAt + (opts.time || 10) * 60000;
  let side0 = sides[0], turnPlayerId = null, turnUntil = 0, turnTimer = null, ending = false;
  let stage = 'roll'; // 'roll' | 'move'
  let die = 0, pendingSteps = 0, sixes = 0, extraTurn = false, moves = [];
  let banner = teams ? '¡Parchís por equipos!' : order.length > 4 ? '¡Parchís por equipos de color!' : '¡Empieza el Parchís!';

  const currentSide = () => side0;
  // El siguiente color con gente, en el orden del tablero (aunque alguno se haya ido).
  const nextSide = () => { const i = sides.indexOf(side0); for (let k = 1; k <= sides.length; k++) { const s = sides[(i + k) % sides.length]; if (s.members.length) return s; } return side0; };
  const currentPlayer = () => people.get(turnPlayerId) || null;

  // Dentro de un color tiran por turnos; a quien no está se le salta si hay alguien más.
  function pickRoller(side) {
    if (!side.members.length) return null;
    let id = null;
    for (let k = 0; k < side.members.length; k++) {
      id = side.members[side.rr % side.members.length]; side.rr = (side.rr + 1) % side.members.length;
      if (!away.is(people.get(id))) break;
    }
    return id;
  }

  function boardMap() {
    const map = new Map();
    for (const s of liveSides()) {
      s.tokens.forEach((prog, ti) => {
        const sq = sqOf(s.seat, prog);
        if (sq !== null) {
          if (!map.has(sq)) map.set(sq, []);
          map.get(sq).push({ side: s, ti, prog });
        }
      });
    }
    return map;
  }

  function hasBarrier(map, sq) {
    const occ = map.get(sq);
    if (!occ || occ.length < 2) return false;
    return occ[0].side.seat === occ[1].side.seat;
  }

  function validMoves(side, steps, isDieRoll) {
    const map = boardMap();
    const out = [];
    if (isDieRoll && steps === 5) {
      const homeIdx = side.tokens.findIndex(v => v === -1);
      if (homeIdx >= 0) {
        const startSq = START[side.seat];
        const occ = map.get(startSq) || [];
        const ownCount = occ.filter(o => o.side.seat === side.seat).length;
        if (ownCount < 2) { // si hay dos fichas y alguna es rival, al salir se come
          const victim = occ.length >= 2 ? occ.find(o => o.side.seat !== side.seat) : null;
          return [{ ti: homeIdx, to: 0, exit: true, eat: victim ? victim.side.seat : null, label: victim ? `Ficha ${homeIdx + 1} · Sale y come a ${victim.side.name}` : `Ficha ${homeIdx + 1} · Sale de casa` }]; // con un 5, salir es obligatorio
        }
      }
    }
    side.tokens.forEach((prog, ti) => {
      if (prog < 0 || prog >= 71) return;
      const dest = prog + steps;
      if (dest > 71) return;
      let blocked = false;
      for (let s = 1; s <= steps; s++) {
        const np = prog + s;
        if (np > 63) break;
        if (hasBarrier(map, sqOf(side.seat, np))) { blocked = true; break; }
      }
      if (blocked) return;
      if (dest <= 63) {
        const sq = sqOf(side.seat, dest);
        const occ = map.get(sq) || [];
        if (occ.length >= 2) return;
        const victim = occ.find(o => o.side.seat !== side.seat);
        const willEat = victim && !SEGUROS.has(sq);
        const label = willEat ? `Ficha ${ti + 1} · ¡Come a ${victim.side.name}! (+20)` : SEGUROS.has(sq) ? `Ficha ${ti + 1} · Casilla ${sq} (Seguro)` : `Ficha ${ti + 1} · Casilla ${sq}`;
        out.push({ ti, to: dest, eat: willEat ? victim.side.seat : null, label });
      } else if (dest === 71) {
        out.push({ ti, to: 71, goal: true, label: `Ficha ${ti + 1} · ¡Entra en Meta! (+10)` });
      } else {
        out.push({ ti, to: dest, label: `Ficha ${ti + 1} · Pasillo (${dest - 63}/7)` });
      }
    });
    return out;
  }

  const hostState = (done = m.phase === 'finished') => ({
    id: meta.id, phase: done ? 'finished' : m.phase, startAt: m.startAt, perPlayer,
    turn: done ? null : turnPlayerId, turnSeat: done ? null : (currentSide()?.seat ?? null), turnName: done ? '' : (currentPlayer()?.name || ''),
    turnUntil: done ? 0 : turnUntil, endAt, stage, die, pendingSteps, banner,
    people: liveSides().map(s => {
      const members = s.members.map(id => people.get(id)).filter(Boolean);
      const lead = members.find(x => x.id === turnPlayerId) || members[0];
      return {
        id: lead?.id || `seat-${s.seat}`,
        name: members.length === 1 ? members[0].name : members.map(x => x.name).join(', '),
        names: members.map(x => ({ id: x.id, name: x.name })),
        look: lead?.look ?? 0, color: lead?.color ?? s.seat, team: lead?.team ?? 0,
        seat: s.seat, seatName: s.name, tokens: s.tokens, eats: s.eats, finished: s.finished,
        active: !done && s.seat === currentSide()?.seat, away: members.length > 0 && members.every(away.is),
      };
    }),
  });
  const forPlayer = p => {
    const s = sideOf(p.seat);
    return {
      id: meta.id, phase: m.phase, startAt: m.startAt, instructions: meta.instructions,
      turn: turnPlayerId, turnName: currentPlayer()?.name || '',
      turnUntil, stage, die, pendingSteps, banner,
      seat: p.seat, seatName: SEAT_NAMES[p.seat], tokens: s ? s.tokens : [],
      moves: turnPlayerId === p.id && stage === 'move' ? moves : [], away: away.is(p),
    };
  };
  const pushAll = () => {
    io.toHost('game:state', hostState());
    for (const p of people.values()) io.toPlayer(p.id, 'game:event', { type: 'sync', ...forPlayer(p) });
  };

  io.toHost('game:start', hostState());
  for (const p of people.values()) io.toPlayer(p.id, 'game:start', forPlayer(p));

  m.after(m.startAt - now(), () => {
    m.phase = 'playing';
    startTurn(false);
  });

  function startTurn(advance = true) {
    if (m.phase !== 'playing') return;
    if (turnTimer) m.cancel(turnTimer);
    const active = liveSides();
    if (active.length < 2) return finish('Partida terminada');
    if (now() > endAt) return finish('Se acabó el tiempo');
    if (advance || !side0.members.length) { side0 = nextSide(); sixes = 0; }
    const side = currentSide();
    turnPlayerId = advance || !turnPlayerId || !side.members.includes(turnPlayerId) ? pickRoller(side) : turnPlayerId;
    stage = 'roll'; die = 0; pendingSteps = 0; extraTurn = false; moves = [];
    const p = currentPlayer();
    if (!p) return finish();
    arm(p); pushAll();
  }
  // Tiempo para tirar o para elegir ficha. A quien no está se le juega solo, y deprisa.
  function arm(p) {
    if (turnTimer) m.cancel(turnTimer);
    const act = stage === 'roll' ? () => roll(p) : () => botChoose(p);
    const ms = p.bot ? (stage === 'roll' ? 700 : 600) + Math.random() * 400 : away.wait(p, TURN_MS);
    turnUntil = now() + (p.bot ? TURN_MS : ms);
    turnTimer = m.after(ms, () => { away.mark(p); act(); });
  }

  function roll(p) {
    if (m.phase !== 'playing' || stage !== 'roll' || turnPlayerId !== p.id) return;
    if (turnTimer) m.cancel(turnTimer);
    stage = 'wait'; // un solo dado por turno, aunque se toque el botón muchas veces
    const side = sideOf(p.seat);
    die = 1 + (Math.random() * 6 | 0);
    const allOut = side.tokens.every(v => v >= 0);
    if (die === 6) {
      sixes++;
      if (sixes >= 3) {
        const lt = side.lastToken;
        const sentHome = side.tokens[lt] >= 0 && side.tokens[lt] <= 63;
        if (sentHome) side.tokens[lt] = -1;
        banner = sentHome
          ? `😱 ¡Tres 6 seguidos! ${p.name} (${side.name}): ficha ${lt + 1} vuelve a casa`
          : `😱 ¡Tres 6 seguidos! ${p.name} (${side.name}) pierde turno`;
        io.toHost('game:event', { type: 'roll', id: p.id, die, banner });
        pushAll();
        turnTimer = m.after(1400, () => startTurn(true));
        return;
      }
      extraTurn = true;
    } else {
      extraTurn = false;
    }
    const steps = die === 6 && allOut ? 7 : die;
    pendingSteps = steps;
    moves = validMoves(side, steps, true);
    banner = `${p.name} (${side.name}) saca ${die}${steps === 7 ? ' (vale 7)' : ''}`;
    io.toHost('game:event', { type: 'roll', id: p.id, die, steps, banner });

    if (!moves.length) {
      banner = `${p.name} saca ${die} — sin jugada posible`;
      pushAll();
      turnTimer = m.after(1100, () => startTurn(!extraTurn));
      return;
    }
    askMove(p);
  }
  // Con una sola jugada posible no hay nada que elegir.
  function askMove(p) {
    stage = 'move';
    if (!p.bot && moves.length === 1) { if (turnTimer) m.cancel(turnTimer); turnUntil = now() + 900; turnTimer = m.after(900, () => chooseMove(p, moves[0].ti)); } else arm(p);
    pushAll();
  }

  function botChoose(p) {
    if (m.phase !== 'playing' || stage !== 'move' || turnPlayerId !== p.id || !moves.length) return;
    const mySide = sideOf(p.seat);
    const val = mv => {
      let sc = (mv.goal ? 1000 : 0) + (mv.exit ? 250 : 0) + mv.to;
      if (mv.eat != null) {
        const vicSide = sideOf(mv.eat);
        const ally = teams && vicSide?.members.some(id => people.get(id)?.team === p.team);
        sc += ally ? -450 : 520;
      }
      if (mv.to >= 0 && mv.to <= 63 && SEGUROS.has(sqOf(mySide.seat, mv.to))) sc += 140;
      return sc;
    };
    const best = [...moves].sort((a, b) => val(b) - val(a))[0];
    chooseMove(p, best.ti);
  }

  function chooseMove(p, ti) {
    if (m.phase !== 'playing' || stage !== 'move' || turnPlayerId !== p.id) return;
    const mv = moves.find(o => o.ti === ti);
    if (!mv) return;
    if (turnTimer) m.cancel(turnTimer);
    stage = 'wait'; moves = []; // jugada hecha: los toques de más no cuentan
    const side = sideOf(p.seat);

    let bonus = 0;
    side.tokens[ti] = mv.to;
    side.lastToken = ti;

    if (mv.to >= 0 && mv.to <= 63) {
      const sq = sqOf(side.seat, mv.to);
      if (!SEGUROS.has(sq) || mv.eat != null) {
        for (const o of liveSides()) {
          if (o.seat === side.seat || (mv.eat != null && o.seat !== mv.eat)) continue;
          const vicIdx = o.tokens.findIndex(v => sqOf(o.seat, v) === sq);
          if (vicIdx >= 0) {
            o.tokens[vicIdx] = -1;
            side.eats++;
            bonus = 20;
            banner = `💥 ¡${p.name} (${side.name}) come a ${o.name}! +20`;
            io.toHost('game:event', { type: 'eat', by: p.id, victim: o.seat, banner });
            break;
          }
        }
      }
    }

    if (mv.to === 71) {
      side.finished = side.tokens.filter(v => v === 71).length;
      bonus = 10;
      banner = `🏁 ¡${p.name} (${side.name}) mete ficha en meta! (+10)`;
      io.toHost('game:event', { type: 'goal', by: p.id, banner });
      if (side.finished >= perPlayer) {
        ending = true;
        pushAll();
        turnTimer = m.after(1100, () => finish(`🏆 ¡${side.members.length === 1 ? people.get(side.members[0])?.name || side.name : 'El equipo ' + side.name} gana el Parchís!`));
        return;
      }
    }

    if (!bonus) {
      banner = `${p.name} (${side.name}) mueve ficha ${ti + 1}`;
      io.toHost('game:event', { type: 'move', id: p.id, ti, to: mv.to });
    }

    if (bonus > 0) {
      pendingSteps = bonus;
      moves = validMoves(side, bonus, false);
      if (moves.length) return askMove(p);
    }

    pushAll();
    turnTimer = m.after(800, () => startTurn(!extraTurn));
  }

  function finish(note = '', winOverride) {
    if (m.phase === 'finished') return;
    if (turnTimer) m.cancel(turnTimer);
    const sideScore = s => (s.finished >= perPlayer ? 500 : 0) + s.tokens.reduce((acc, v) => acc + (v < 0 ? 0 : v + 1), 0) + s.eats * 12;
    // Por equipos manda el color que más cerca esté de meterlo todo: quien termina, gana.
    const near = s => s.tokens.reduce((a, v) => a + Math.max(0, v), 0) / (perPlayer * 71), best = [0, 1].map(t => Math.max(0, ...sides.filter(s => s.members.some(id => people.get(id)?.team === t)).map(near)));
    m.finish(winOverride !== undefined ? winOverride : (teams ? leader(best) : null), {
      teams, sides: teams && best.map(v => Math.round(v * 100)), unit: ' %',
      host: { ...hostState(true), plainNote: true },
      people,
      scoreOf: p => { const s = sideOf(p.seat); return s ? sideScore(s) : 0; },
      note,
      noteFor: id => {
        const p = people.get(id), s = p && sideOf(p.seat);
        if (!s) return '';
        return s.finished >= perPlayer ? `¡Tu color (${s.name}) ganó!` : `${s.name}: ${plural(s.finished, 'ficha', 'fichas')} en meta · ${plural(s.eats, 'comida', 'comidas')}`;
      },
    });
  }

  return {
    input(id, data) {
      const p = people.get(id);
      if (!p || m.phase !== 'playing') return;
      if (away.back(p)) { if (turnPlayerId === p.id && (stage === 'roll' && !die || stage === 'move' && moves.length > 1)) arm(p); pushAll(); }
      if (data.type === 'roll') roll(p);
      else if (data.type === 'move' && Number.isInteger(data.ti)) chooseMove(p, data.ti);
    },
    hostState,
    offline(id) {
      if (m.phase !== 'playing') return;
      const p = people.get(id);
      if (!p) return;
      if (turnPlayerId === id && stage !== 'wait' && !(stage === 'move' && moves.length === 1)) arm(p);
      pushAll();
    },
    playerState(id) {
      const p = people.get(id);
      if (!p || m.phase === 'finished') return null;
      if (m.phase === 'playing' && turnPlayerId === id && stage !== 'wait' && !(stage === 'move' && moves.length === 1) && !away.is(p) && turnUntil - now() <= 1500 && p._rearmedAt !== turnUntil) {
        arm(p); p._rearmedAt = turnUntil; pushAll();
      } else if (m.phase === 'playing') {
        io.toHost('game:state', hostState());
      }
      return forPlayer(p);
    },
    leave(id) {
      const p = people.get(id);
      if (!p || m.phase === 'finished' || ending) return;
      const side = sideOf(p.seat);
      if (side) side.members = side.members.filter(x => x !== id);
      people.delete(id);
      const teamEmpty = teams && [0, 1].some(t => !list().some(o => o.team === t));
      if (liveSides().length < 2 || teamEmpty) {
        if (m.phase !== 'playing') { m.stop(); io.end(null); return; }
        return finish('Partida terminada', teamEmpty ? (list()[0]?.team ?? null) : undefined);
      }
      if (turnPlayerId === id && m.phase === 'playing') {
        if (stage === 'wait' && side && side.members.length) pushAll();
        else startTurn(!side || !side.members.length);
      } else {
        pushAll();
      }
    },
    stop() { m.stop(); },
  };
}

module.exports = { meta, create };
