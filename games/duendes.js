// DUENDES EN EL SALÓN (realidad aumentada): los duendes se esconden alrededor de la habitación y se ven
// con la cámara del móvil. Todos comparten los mismos: se los lleva quien antes los toque. La tele hace
// de radar. El cero de cada móvil es la tele: al empezar se apunta a ella para que el mapa coincida.
// Cada duende viaja con su recorrido completo, y móviles y tele lo dibujan con el reloj común.
const { now, clamp, pick, stampOf, graceOf, coalesce, roster, createMatch, mean, leader, plural, byTeams } = require('./util');

const SETUP_MS = 150000, GO_MS = 4000;
const REST_MS = 40000; // con la mitad ya lista, a los demás se les espera esto como mucho
const RUN_MS = 4000, RUN_FROM = 3, RUN_BONUS = 5; // racha: del tercero seguido en adelante, puntos extra
const THROW_MS = 220;             // entre un lanzamiento y otro
const MAX_YAW = 135;              // arco frontal de 270° centrado en la tele ([-135°, +135°])
const KINDS = {
  duende: { points: 10, life: [9000, 14000] },
  dorado: { points: 30, life: [5500, 7500] },
  carbon: { points: -15, life: [8000, 11000] },
};

const meta = {
  id: 'duendes', name: 'Duendes en el salón', emoji: '📸', minPlayers: 2, mode: 'equipos',
  time: { label: 'Duración', def: 75, list: [[45, '45 s'], [75, '1 min y cuarto'], [120, '2 min'], [180, '3 min'], [300, '5 min']] }, rounds: { label: '¿Cuántas partidas?', def: 1, list: [1, 2, 3, 5, 7, 10], series: true },
  description: 'Realidad aumentada: caza con la cámara los duendes escondidos en tu salón.',
  instructions: [
    '📸 Ponte de pie y mira alrededor con el móvil: hay duendes delante y a los lados de la tele, nunca detrás de ti.',
    '👆 Tócalos en la pantalla para cazarlos. Se los lleva quien llegue antes.',
    '🌟 El duende dorado corre mucho y vale el triple.',
    '🔥 Encadena tres sin parar y cada uno te da 5 puntos más.',
    '🪨 No toques el carbón: resta puntos.',
    '🛋️ Cuidado con los muebles y con los demás.',
  ],
};

function create(room, io, opts = {}) {
  const m = createMatch(io), teams = byTeams(room, opts), PLAY_MS = (opts.time || 75) * 1000, GOLDS = Math.ceil(PLAY_MS / 12000);
  const people = new Map(roster(room).map(p => [p.id, { ...p, points: 0, caught: 0, coal: 0, run: 0, lastAt: 0, ready: p.bot ? 'bot' : '', yaw: 0, pitch: 0, throwAt: 0, lookAt: 0 }]));
  const list = () => [...people.values()];
  // De la segunda partida en adelante los móviles ya están preparados: se empieza sin más.
  const again = io.series?.n > 1, kept = (room.elfReady ||= new Map()); if (!again) kept.clear(); else for (const [id, p] of people) if (!p.bot) p.ready = kept.get(id) || '';
  const elves = new Map();
  let serial = 0, endAt = 0, golds = 0, rest = null, rushSent = false;
  m.phase = 'setup'; m.startAt = now() + SETUP_MS;

  const scores = () => teams && [0, 1].map(t => Math.round(mean(list().filter(p => p.team === t).map(p => p.points))));
  const hostState = () => ({
    id: meta.id, phase: m.phase, startAt: m.startAt, endAt, scores: scores(), elves: [...elves.values()], secure: !!io.secureUrl(),
    people: list().map(({ id, name, look, color, team, points, ready, yaw, pitch }) => ({ id, name, look, color, team, points, ready, yaw, pitch })),
  });
  const push = () => io.toHost('game:state', hostState());
  const forPlayer = p => ({ id: meta.id, setup: true, phase: m.phase, startAt: m.startAt, endAt, instructions: meta.instructions, secure: io.secureUrl(), elves: [...elves.values()], points: p.points, ready: p.ready });
  const toAll = (ev, d) => { io.toHost(ev, d); io.toPlayers(ev, d); };

  io.toHost('game:start', hostState());
  for (const p of list()) io.toPlayer(p.id, 'game:start', forPlayer(p));
  m.after(SETUP_MS, begin);
  if (list().every(p => p.ready)) m.after(again ? 400 : 1500, begin);

  // ---------- Preparación: cada cual abre su cámara y apunta a la tele ----------
  function ready(p, how) {
    if (!['camara', 'vision', 'dedo'].includes(how)) return;
    p.ready = how; kept.set(p.id, how); push(); checkReady();
  }
  function checkReady() {
    if (m.phase !== 'setup') return;
    const humans = list().filter(p => !p.bot && (room.players.get(p.id)?.moving || room.players.get(p.id)?.connected !== false));
    const ok = humans.filter(p => p.ready).length;
    if (!humans.length || ok === humans.length) return void m.after(600, begin);
    if (!rest && ok * 2 >= humans.length) rest = m.after(REST_MS, begin);
  }
  function begin() {
    if (m.phase !== 'setup') return;
    m.phase = 'countdown'; m.startAt = now() + GO_MS; endAt = m.startAt + PLAY_MS;
    io.toHost('game:start', hostState()); io.toPlayers('game:event', { type: 'go', startAt: m.startAt, endAt });
    m.after(GO_MS, () => { m.phase = 'playing'; push(); fill(); m.every(400, fill); list().filter(p => p.bot).forEach(botLoop); });
    m.after(GO_MS + PLAY_MS + Math.max(60, ...list().map(p => graceOf(room.players.get(p.id)))), finish);
  }

  // ---------- Duendes ----------
  // Recorrido: yaw = y0 + a·sin(w·t + f); pitch = p0 + b·|sin(2w·t)| (da saltitos). Grados; 0 = la tele.
  function spawn(kind) {
    const t = now(), [a, b] = KINDS[kind].life, gold = kind === 'dorado', taken = [...elves.values()].map(e => e.y0);
    const amp = +(gold ? 38 : kind === 'carbon' ? 0 : 6 + Math.random() * 12).toFixed(1), lim = +(MAX_YAW - amp).toFixed(1);
    // Lejos de los que ya hay y siempre dentro del arco frontal de 270° ([-135°, +135°]).
    const y0 = clamp(+Array.from({ length: 8 }, () => (Math.random() * 2 - 1) * lim).sort((p, q) => gap(q, taken) - gap(p, taken))[0].toFixed(1), -lim, lim);
    const e = { n: ++serial, kind, y0, p0: +(Math.random() * 34 - 16).toFixed(1), a: amp, b: gold ? 9 : kind === 'carbon' ? 0 : 5, w: +(gold ? 1.5 : 0.6 + Math.random() * 0.5).toFixed(2), f: +(Math.random() * 6.28).toFixed(2), d: +(1.6 + Math.random() * 1.8).toFixed(2), at: Math.round(t), until: Math.round(t + a + Math.random() * (b - a)) };
    elves.set(e.n, e); toAll('game:event', { type: 'elf', elf: e });
  }
  const gap = (y, all) => Math.min(180, ...all.map(o => { const d = Math.abs(y - o) % 360; return Math.min(d, 360 - d); }));
  function fill() {
    const t = now(); if (t > endAt - 1500) return;
    for (const e of elves.values()) if (t > e.until + 400) elves.delete(e.n);
    const rush = endAt - t <= 15000;
    if (rush && !rushSent) {
      rushSent = true;
      toAll('game:event', { type: 'rush' });
      spawn('dorado');
    }
    const alive = [...elves.values()], baseWant = clamp(Math.round(3 + list().length * 1.1), 4, 14);
    const want = rush ? Math.min(18, baseWant + 3) : baseWant;
    if (alive.filter(e => e.kind === 'duende').length < want) spawn('duende');
    if (alive.filter(e => e.kind === 'carbon').length < Math.ceil(baseWant / 5)) spawn('carbon');
    if (golds < GOLDS && !alive.some(e => e.kind === 'dorado') && t > m.startAt + 8000 + golds * 11000) { golds++; spawn('dorado'); }
  }

  const push2 = coalesce(() => io.toHost('game:state', { ...hostState(), elves: null }), 120);
  const dirtyLooks = new Map();
  const flushLooks = coalesce(() => {
    if (!dirtyLooks.size) return;
    io.toHost('game:event', { type: 'looks', l: [...dirtyLooks.entries()] });
    dirtyLooks.clear();
  }, 60);
  function grab(p, n, at) {
    if (m.phase !== 'playing' || at > endAt) return;
    const e = elves.get(n);
    if (at < p.throwAt) { if (e) io.toPlayer(p.id, 'game:event', { type: 'restore', elf: e }); return; }
    if (e && at < e.at) { io.toPlayer(p.id, 'game:event', { type: 'restore', elf: e }); return; }
    p.throwAt = at + THROW_MS;
    if (!e || at > e.until + 60) return io.toPlayer(p.id, 'game:event', { type: 'late', n });
    const good = KINDS[e.kind].points > 0; elves.delete(n);
    p.run = good ? (at - p.lastAt < RUN_MS ? p.run + 1 : 1) : 0; p.lastAt = at;
    const points = KINDS[e.kind].points + (p.run >= RUN_FROM ? RUN_BONUS : 0);
    p.points = Math.max(0, p.points + points); if (points > 0) p.caught++; else p.coal++;
    toAll('game:event', { type: 'gone', n, by: p.id, kind: e.kind, points, at: now() });
    io.toPlayer(p.id, 'game:event', { type: 'mine', points, total: p.points, kind: e.kind, run: p.run });
    push2();
  }

  function botLoop(p) {
    m.after(1500 + Math.random() * 3800, () => {
      if (!people.has(p.id)) return;
      const e = pick([...elves.values()].filter(o => o.kind !== 'carbon' && now() - o.at > 900));
      if (e) { p.yaw = e.y0; p.pitch = e.p0; dirtyLooks.set(p.id, Math.round(e.y0)); flushLooks(); m.after(700, () => grab(p, e.n, now())); }
      botLoop(p);
    });
  }

  function finish(winner = teams ? leader(scores()) : null) {
    if (m.phase === 'finished') return;
    push2.cancel(); flushLooks.cancel(); elves.clear();
    const best = list().sort((a, b) => b.points - a.points)[0];
    m.finish(winner, { teams, sides: scores(), host: { ...hostState(), phase: 'finished' }, people, scoreOf: p => p.points, note: best?.caught ? `${best.name}, con ${plural(best.caught, 'duende cazado', 'duendes cazados')}` : '', noteFor: id => { const p = people.get(id); return `${plural(p.caught, 'duende cazado', 'duendes cazados')}, ${p.points} puntos`; } });
  }

  return {
    input(id, data) {
      const p = people.get(id);
      if (!p) return;
      if (data.type === 'grab' && Number.isInteger(data.n)) grab(p, data.n, stampOf(room.players.get(id), data.t));
      else if (data.type === 'look' && Number.isFinite(data.yaw) && Number.isFinite(data.pitch)) {
        const t = now();
        if (t - p.lookAt < 65) return;
        p.lookAt = t;
        p.yaw = clamp(data.yaw, -360, 360); p.pitch = clamp(data.pitch, -90, 90);
        dirtyLooks.set(id, Math.round(p.yaw));
        flushLooks();
      }
      else if (data.type === 'ready') ready(p, data.how);
    },
    hostInput(data) { if (data.type === 'begin') begin(); }, // «Empezar ya»: sin esperar a quien falte
    hostState,
    playerState: id => (people.has(id) && m.phase !== 'finished' ? forPlayer(people.get(id)) : null),
    offline() { checkReady(); },
    leave(id) {
      const p = people.get(id);
      if (!p || m.phase === 'finished') return;
      people.delete(id);
      if (teams ? !list().some(o => o.team === p.team) : people.size < 2) {
        if (m.phase !== 'playing') { push2.cancel(); flushLooks.cancel(); m.stop(); io.end(null); return; }
        return finish(teams ? 1 - p.team : null);
      }
      push(); checkReady();
    },
    stop() { push2.cancel(); flushLooks.cancel(); m.stop(); },
  };
}

module.exports = { meta, create };
