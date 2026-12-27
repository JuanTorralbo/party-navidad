// LA OCA (2 a 16 jugadores, cada cual para sí): clásico tablero español de 63 casillas en espiral.
// Ocas (5,9,14,18,23,27,32,36,41,45,50,54,59), Puentes (6↔12), Posada (19), Dados (26↔53),
// Pozo (31), Laberinto (42→30), Cárcel (56), Calavera (58→1) y Jardín de la Oca (63 exacto).
const { now, clamp, shuffle, roster, createMatch, createAway, byTeams } = require('./util');

const TURN_MS = 14000; // pasado el límite gana quien vaya más adelante
const OCAS = [5, 9, 14, 18, 23, 27, 32, 36, 41, 45, 50, 54, 59];

const meta = {
  id: 'oca', name: 'La Oca', emoji: '🪿', minPlayers: 2, patient: true, maxPlayers: 16, free: true, dots: true, mode: 'solo',
  time: { label: 'Duración máxima', def: 6, list: [[3, '3 min'], [6, '6 min'], [10, '10 min'], [15, '15 min']], short: 'Como mucho' }, rounds: { label: '¿Cuántas partidas?', def: 1, list: [1, 2, 3, 5, 7, 10], series: true },
  description: 'El tablero clásico de 63 casillas: de oca a oca y tiro porque me toca.',
  instructions: [
    '🎲 En tu turno, pulsa en tu móvil para tirar el dado y avanzar por la espiral.',
    '🪿 Ocas, puentes (6↔12) y dados (26↔53) te impulsan y te hacen repetir turno.',
    '💀 Evita la posada (19), el pozo (31), el laberinto (42), la cárcel (56) y la calavera (58).',
    '🏆 Gana quien llegue primero a la casilla 63 con tirada exacta (si te pasas, rebotas).',
  ],
};

function create(room, io, opts = {}) {
  const m = createMatch(io), away = createAway(room), teams = byTeams(room, opts), LIMIT_MS = (opts.time || 6) * 60000;
  const order = shuffle(roster(room)).slice(0, 16);
  const pace = clamp(7 / order.length, 0.62, 1); // con mucha gente, las pausas se acortan
  const people = new Map(order.map(p => [p.id, { ...p, pos: 0, skip: 0, well: false, rolls: 0 }]));
  const list = () => [...people.values()];
  const endAt = m.startAt + LIMIT_MS;
  let turnIdx = 0, turnUntil = 0, turnTimer = null, busy = false;
  let lastRoll = null, banner = '¡Comienza la carrera al Jardín de la Oca!';

  const current = () => list()[turnIdx % list().length];
  const hostState = () => ({
    id: meta.id, phase: m.phase, startAt: m.startAt,
    turn: current()?.id || null, turnUntil, endAt, lastRoll, banner,
    people: list().map(p => ({ id: p.id, name: p.name, look: p.look, color: p.color, team: p.team, pos: p.pos, skip: p.skip, well: p.well, away: away.is(p) })),
  });
  const forPlayer = p => ({
    id: meta.id, phase: m.phase, startAt: m.startAt, instructions: meta.instructions,
    turn: current()?.id || null, turnUntil, lastRoll, banner,
    me: { pos: p.pos, skip: p.skip, well: p.well }, away: away.is(p),
    turnName: current()?.name || '',
  });
  const pushAll = () => {
    io.toHost('game:state', hostState());
    for (const p of list()) io.toPlayer(p.id, 'game:event', { type: 'sync', ...forPlayer(p) });
  };

  io.toHost('game:start', hostState());
  for (const p of list()) io.toPlayer(p.id, 'game:start', forPlayer(p));

  m.after(m.startAt - now(), () => {
    m.phase = 'playing';
    nextTurn(false);
  });

  function nextTurn(advance = true) {
    if (m.phase !== 'playing') return;
    if (turnTimer) m.cancel(turnTimer);
    busy = false;
    if (advance) turnIdx = (turnIdx + 1) % list().length;
    const p = current();
    if (!p) return finish();
    if (now() > endAt) { const top = list().sort((a, b) => b.pos - a.pos)[0]; return finish(`Se acabó el tiempo: ${top.name} iba en cabeza (${top.pos})`); }
    // Si tiene turnos perdidos, los consume automáticamente con aviso
    if (p.skip > 0) {
      banner = `${p.name} pierde turno (${p.well ? 'Pozo' : p.pos === 19 ? 'Posada' : 'Cárcel'})`;
      p.skip--;
      if (p.skip === 0) p.well = false;
      io.toHost('game:event', { type: 'skip', id: p.id, banner });
      pushAll();
      turnTimer = m.after(1100 * pace, () => nextTurn(true));
      return;
    }
    arm(p);
  }
  function arm(p) {
    if (turnTimer) m.cancel(turnTimer);
    const ms = p.bot ? (850 + Math.random() * 550) * pace : away.wait(p, TURN_MS);
    turnUntil = now() + (p.bot ? TURN_MS : ms);
    turnTimer = m.after(ms, () => { away.mark(p); roll(p); });
    pushAll();
  }

  function roll(p) {
    if (m.phase !== 'playing' || busy || current()?.id !== p.id) return;
    busy = true;
    if (turnTimer) m.cancel(turnTimer);
    const die = 1 + (Math.random() * 6 | 0);
    p.rolls++;
    const from = p.pos;
    let to = from + die;
    let bounced = false;
    if (to > 63) { to = 63 - (to - 63); bounced = true; }

    // Si alguien pasa o cae por el pozo (31), libera a quien estuviera atrapado
    if (from < 31 && to >= 31) {
      for (const o of list()) if (o.id !== p.id && o.well) { o.well = false; o.skip = 0; }
    }

    let finalPos = to, extraTurn = false, msg = `${p.name} saca ${die} → casilla ${to}`;
    if (bounced) msg = `${p.name} saca ${die}, rebota → casilla ${to}`;

    const ocaIdx = OCAS.indexOf(to);
    if (to === 63) {
      msg = `🏆 ¡${p.name} llega al Jardín de la Oca!`;
    } else if (ocaIdx >= 0) {
      if (ocaIdx < OCAS.length - 1) {
        finalPos = OCAS[ocaIdx + 1];
        msg = `🪿 ¡De oca a oca (${to} → ${finalPos}) y tiro porque me toca!`;
      } else {
        finalPos = 63;
        msg = `🪿 ¡De oca al Jardín (59 → 63)! ¡${p.name} gana!`;
      }
      extraTurn = finalPos < 63;
    } else if (to === 6 || to === 12) {
      finalPos = to === 6 ? 12 : 6;
      extraTurn = true;
      msg = `🌉 ¡De puente a puente (${to} → ${finalPos}) y tiro porque me lleva la corriente!`;
    } else if (to === 19) {
      p.skip = 1;
      msg = `🏨 ${p.name} cae en la Posada (19): pierde 1 turno`;
    } else if (to === 26 || to === 53) {
      finalPos = to === 26 ? 53 : 26;
      extraTurn = true;
      msg = `🎲 ¡De dado a dado (${to} → ${finalPos}) y tiro porque me ha tocado!`;
    } else if (to === 31) {
      p.skip = 2; p.well = true;
      msg = `🕳️ ${p.name} cae al Pozo (31): 2 turnos sin tirar`;
    } else if (to === 42) {
      finalPos = 30;
      msg = `🌀 ${p.name} se pierde en el Laberinto (42 → 30)`;
    } else if (to === 56) {
      p.skip = 2;
      msg = `⛓️ ${p.name} va a la Cárcel (56): 2 turnos sin tirar`;
    } else if (to === 58) {
      finalPos = 1;
      msg = `💀 ¡Calavera! ${p.name} vuelve a la casilla 1`;
    }

    p.pos = finalPos;
    lastRoll = { id: p.id, die, from, mid: to, to: finalPos, at: now() };
    banner = msg;
    io.toHost('game:event', { type: 'roll', ...lastRoll, extraTurn, banner });
    pushAll();

    if (finalPos === 63) {
      turnTimer = m.after(1300, () => finish(`¡${p.name} conquista el Jardín de la Oca!`));
      return;
    }
    const wait = (finalPos !== to ? 1450 : 1050) * pace;
    turnTimer = m.after(wait, () => nextTurn(!extraTurn));
  }

  function finish(note = '') {
    if (m.phase === 'finished') return;
    if (turnTimer) m.cancel(turnTimer);
    m.finish(undefined, {
      teams,
      host: { ...hostState(), plainNote: true },
      people,
      scoreOf: p => p.pos,
      note,
      noteFor: id => {
        const p = people.get(id);
        return p.pos === 63 ? '¡Llegaste a la casilla 63!' : `Llegaste hasta la casilla ${p.pos}`;
      },
    });
  }

  return {
    input(id, data) {
      const p = people.get(id);
      if (!p || m.phase !== 'playing') return;
      if (away.back(p)) { if (current() === p && !busy) arm(p); else pushAll(); }
      if (data.type === 'roll') roll(p);
    },
    hostState,
    playerState: id => (people.has(id) && m.phase !== 'finished' ? forPlayer(people.get(id)) : null),
    leave(id) {
      const idx = list().findIndex(p => p.id === id);
      if (idx < 0 || m.phase === 'finished') return;
      const wasCurrent = idx === turnIdx % list().length;
      people.delete(id);
      if (people.size < 2) return finish('Partida terminada');
      if (idx < turnIdx) turnIdx--;
      turnIdx = ((turnIdx % list().length) + list().length) % list().length;
      if (wasCurrent && m.phase === 'playing') nextTurn(false); else pushAll();
    },
    stop() { m.stop(); },
  };
}

module.exports = { meta, create };
