// BUSCA EL COLOR: apunta con la cámara de tu móvil a objetos reales del salón que sean del color pedido.
// La imagen nunca sale del móvil: solo se comprueba el color del centro y se envía la muestra RGB encontrada.
// Quien no tenga cámara puede jugar con una paleta táctil de tonos.
const { now, clamp, pick, shuffle, roster, createMatch, leader, plural, byTeams, teamTotals } = require('./util');

const COLORS = [
  { id: 'rojo', name: 'ROJO', hex: '#e63946', emoji: '🔴' },
  { id: 'verde', name: 'VERDE', hex: '#1fa85f', emoji: '🟢' },
  { id: 'azul', name: 'AZUL', hex: '#2b7de9', emoji: '🔵' },
  { id: 'amarillo', name: 'AMARILLO', hex: '#f4c430', emoji: '🟡' },
  { id: 'naranja', name: 'NARANJA', hex: '#f27a1a', emoji: '🟠' },
  { id: 'morado', name: 'MORADO', hex: '#8b46d6', emoji: '🟣' },
  { id: 'blanco', name: 'BLANCO', hex: '#f5f7fc', emoji: '⚪' },
  { id: 'negro', name: 'NEGRO', hex: '#232836', emoji: '⚫' },
];
const SETUP_MS = 25000, REVEAL_MS = 3800;

const meta = {
  id: 'caza-el-color', name: 'Busca el color', emoji: '🎨', minPlayers: 2, mode: 'solo',
  time: { label: 'Tiempo por color', def: 22, list: [[14, '14 s'], [22, '22 s'], [30, '30 s'], [45, '45 s']], short: 'Por color' },
  rounds: { label: 'Colores a buscar', def: 6, list: [4, 6, 8, 10], short: 'Colores' },
  description: 'Corre por el salón enfocando con la cámara objetos reales del color que salga en la tele.',
  instructions: [
    '📸 Activa la cámara del móvil (la imagen no sale de tu teléfono).',
    '🎨 La tele pedirá un color: busca algo real de ese color en la habitación.',
    '🎯 Mantén el círculo central sobre ese objeto un instante hasta llenarlo.',
    '⚡ Cuanto antes lo encuentres, más puntos te llevas.',
  ],
};

function create(room, io, opts = {}) {
  const m = createMatch(io), teams = byTeams(room, opts);
  const ROUND_MS = (opts.time || 22) * 1000, TOTAL = opts.rounds || 6;
  const people = new Map(roster(room).map(p => [p.id, {
    ...p, points: 0, found: 0, fastest: 0, sample: null, gained: 0,
    ready: !!p.bot, offline: !p.bot && room.players.get(p.id)?.connected === false,
  }]));
  const list = () => [...people.values()];
  const bag = [];
  while (bag.length < TOTAL) {
    const next = shuffle(COLORS);
    if (bag.length && next[0].id === bag[bag.length - 1].id) [next[0], next[1]] = [next[1], next[0]];
    bag.push(...next);
  }
  const queue = bag.slice(0, TOTAL);

  let round = 0, target = null, from = now(), until = from, timer = null, prepTimer = null, revealPending = false, botTimers = [];
  m.phase = 'prep';

  const scores = () => teams && teamTotals(list(), p => p.points);
  const readyStats = () => {
    const humans = list().filter(p => {
      if (p.bot) return false;
      const rp = room.players.get(p.id);
      return rp?.moving || (!p.offline && rp?.connected !== false);
    });
    return { ready: humans.filter(p => p.ready).length, readyTotal: humans.length };
  };
  const hostState = (done = m.phase === 'finished') => ({
    id: meta.id, phase: done ? 'finished' : m.phase, startAt: m.startAt,
    round, total: TOTAL, target, from, until, scores: scores(), ...readyStats(),
    people: list().map(({ id, name, look, color, team, points, found, sample, gained, ready }) => ({ id, name, look, color, team, points, found, sample, gained, ready })),
  });
  const forPlayer = p => ({
    id: meta.id, setup: true, ready: p.ready, startAt: m.startAt, instructions: meta.instructions, secure: io.secureUrl(),
    phase: m.phase, round, total: TOTAL, target, from, until,
    found: !!p.sample, points: p.points, gained: p.gained,
  });
  const sync = () => { io.toHost('game:state', hostState()); for (const p of list()) io.toPlayer(p.id, 'game:event', { type: 'state', ...forPlayer(p) }); };

  const prepMs = readyStats().readyTotal > 0 ? SETUP_MS : 1500;
  from = now(); until = from + prepMs;
  io.toHost('game:start', hostState());
  for (const p of list()) io.toPlayer(p.id, 'game:start', forPlayer(p));
  prepTimer = m.after(prepMs, nextRound);

  function checkReady() {
    if (m.phase !== 'prep') return;
    const { ready, readyTotal } = readyStats();
    if ((readyTotal > 0 && ready >= readyTotal) || !list().some(p => !p.bot)) {
      m.cancel(prepTimer); prepTimer = null;
      nextRound();
    } else {
      io.toHost('game:state', hostState());
    }
  }

  function clearBots() { botTimers.forEach(t => m.cancel(t)); botTimers = []; }

  function nextRound() {
    clearBots(); m.cancel(prepTimer); prepTimer = null;
    if (m.phase === 'finished') return;
    if (round >= TOTAL) return finish();
    target = queue[round++];
    revealPending = false;
    m.phase = 'hunt';
    from = now(); until = from + ROUND_MS;
    for (const p of list()) { p.sample = null; p.gained = 0; }
    sync();
    timer = m.after(ROUND_MS, reveal);
    const r = round;
    for (const p of list()) {
      if (!p.bot) continue;
      const delay = 2200 + Math.random() * Math.max(2000, ROUND_MS * 0.65);
      botTimers.push(m.after(delay, () => {
        if (m.phase !== 'hunt' || round !== r || !people.has(p.id)) return;
        if (Math.random() < 0.85) found(p, target.id, target.hex);
      }));
    }
  }

  function found(p, colorId, rgb, touch = false) {
    if (m.phase !== 'hunt' || p.sample || !target || colorId !== target.id) return;
    const t = now(), k = clamp((until - t) / ROUND_MS, 0, 1);
    const first = !touch && !list().some(o => o.sample); // con la paleta se tarda un segundo: ni extra ni puntos enteros
    p.sample = typeof rgb === 'string' && /^#[0-9a-f]{6}$/i.test(rgb) ? rgb : target.hex;
    p.gained = Math.round((400 + 600 * k) * (touch ? 0.5 : 1)) + (first ? 150 : 0);
    p.points += p.gained; p.found++; if (first) p.fastest++;
    io.toHost('game:event', { type: 'found', id: p.id, name: p.name, rgb: p.sample, gained: p.gained, points: p.points, scores: scores(), first });
    io.toPlayer(p.id, 'game:event', { type: 'found', gained: p.gained, points: p.points, first });
    if (first) {
      for (const o of list()) {
        if (o.id !== p.id && !o.sample) io.toPlayer(o.id, 'game:event', { type: 'hurry', by: p.name });
      }
    }
    checkAll();
  }

  function checkAll() {
    if (m.phase !== 'hunt' || revealPending) return;
    const activeHumans = list().filter(p => {
      if (p.bot) return false;
      const rp = room.players.get(p.id);
      return rp?.moving || (!p.offline && rp?.connected !== false);
    });
    const bots = list().filter(p => p.bot);
    const pool = activeHumans.length ? activeHumans : bots;
    if (pool.length && pool.every(p => p.sample)) {
      revealPending = true;
      m.cancel(timer);
      const waitMs = activeHumans.length && bots.some(b => !b.sample) ? Math.min(1800, Math.max(600, until - now())) : 600;
      timer = m.after(waitMs, reveal);
    }
  }

  function reveal() {
    if (m.phase !== 'hunt') return;
    revealPending = false;
    clearBots(); m.cancel(timer);
    m.phase = 'reveal'; from = now(); until = from + REVEAL_MS;
    sync();
    timer = m.after(REVEAL_MS, round >= TOTAL ? finish : nextRound);
  }

  function finish(winner = undefined) {
    if (m.phase === 'finished') return;
    clearBots(); m.cancel(timer); m.cancel(prepTimer);
    const best = list().sort((a, b) => b.points - a.points)[0];
    m.finish(teams ? (winner !== undefined ? winner : leader(scores())) : null, {
      teams, sides: scores(), host: hostState(true), people,
      scoreOf: p => p.points,
      note: best?.found ? `${best.name} encontró ${plural(best.found, 'color', 'colores')}` : '',
      noteFor: id => { const p = people.get(id); return `${plural(p.found, 'color encontrado', 'colores encontrados')}, ${p.points} puntos`; },
    });
  }

  return {
    input(id, data) {
      const p = people.get(id);
      if (!p) return;
      p.offline = false;
      if (data.type === 'ready') {
        if (!p.ready) { p.ready = true; checkReady(); }
        return;
      }
      if (data.type === 'found') found(p, data.color, data.rgb, !!data.touch);
    },
    hostInput(data) {
      if (data?.type === 'begin' && m.phase === 'prep') nextRound();
    },
    hostState: () => hostState(),
    playerState(id) {
      const p = people.get(id);
      if (!p || m.phase === 'finished') return null;
      p.offline = false;
      if (m.phase === 'prep') io.toHost('game:state', hostState());
      return forPlayer(p);
    },
    offline(id) {
      const p = people.get(id);
      if (p) p.offline = true;
      checkReady();
      checkAll();
    },
    leave(id) {
      const p = people.get(id);
      if (!p || m.phase === 'finished') return;
      people.delete(id);
      if (teams ? !list().some(o => o.team === p.team) : people.size < 2) {
        return m.phase === 'countdown' || m.phase === 'prep' ? (clearBots(), m.stop(), io.end(null)) : finish(teams ? 1 - p.team : null);
      }
      io.toHost('game:state', hostState());
      checkReady();
      checkAll();
    },
    stop() { clearBots(); m.stop(); },
  };
}

module.exports = { meta, create, COLORS };
