// Utilidades compartidas por los juegos (servidor).
const { AsyncLocalStorage } = require('async_hooks');
const roomClock = new AsyncLocalStorage();

// Reloj virtual por sala: al pausar una partida se congela el tiempo del juego sin romper ningún temporizador.
function createClock() {
  let pausedAt = null, pausedMs = 0;
  const pauseHooks = new Set(), resumeHooks = new Set();
  return {
    now: () => (pausedAt !== null ? pausedAt : performance.now()) - pausedMs,
    pause() {
      if (pausedAt !== null) return;
      pausedAt = performance.now();
      for (const fn of [...pauseHooks]) fn();
    },
    resume() {
      if (pausedAt === null) return 0;
      const shift = performance.now() - pausedAt;
      pausedMs += shift; pausedAt = null;
      for (const fn of [...resumeHooks]) fn(shift);
      return shift;
    },
    onPause(fn) { pauseHooks.add(fn); return () => pauseHooks.delete(fn); },
    onResume(fn) { resumeHooks.add(fn); return () => resumeHooks.delete(fn); },
    get paused() { return pausedAt !== null; },
    get pausedMs() { return pausedMs; },
  };
}
const withClock = (clock, fn) => (clock ? roomClock.run(clock, fn) : fn());

// Reloj del servidor en ms, monótono (pausable por sala). Los clientes lo estiman con el evento `clock`.
const now = () => { const c = roomClock.getStore(); return c ? c.now() : performance.now(); };
const clamp = (v, a, b) => (Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : v === Infinity ? b : a);
const pick = list => list[Math.random() * list.length | 0];
function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// Agrupa llamadas sin perder nunca la última: la primera sale al instante y las que lleguen
// antes de `ms` se juntan en un único envío al final de la ventana.
function coalesce(fn, ms) {
  let last = -Infinity, timer = null, offResume = null;
  const initClock = roomClock.getStore() || null;
  const cancelResume = () => { if (offResume) { offResume(); offResume = null; } };
  const deferUntilResume = clock => {
    if (!offResume) offResume = clock.onResume(() => { cancelResume(); timer = setTimeout(run, 0); });
  };
  const run = () => {
    clearTimeout(timer); timer = null;
    const clock = roomClock.getStore() || initClock;
    if (clock?.paused) {
      deferUntilResume(clock);
      return;
    }
    cancelResume();
    withClock(clock, () => { last = now(); fn(); });
  };
  const call = () => {
    if (timer || offResume) return;
    const clock = roomClock.getStore() || initClock;
    if (clock?.paused) {
      deferUntilResume(clock);
      return;
    }
    const wait = last + ms - now();
    if (wait <= 0) run(); else timer = setTimeout(run, wait);
  };
  call.flush = run;
  call.cancel = () => { clearTimeout(timer); timer = null; cancelResume(); };
  return call;
}

const COUNTDOWN_MS = 5000; // tiempo para leer las instrucciones antes de empezar
const RESULTS_MS = 11000;  // tiempo que se ve el resultado antes de volver a la sala
const NEXT_MS = 7500;      // y el de cada partida, cuando se juegan varias seguidas

// ---------- Compensación de retraso, a medida de cada móvil ----------
// `lag` = lo que tardan en llegar sus mensajes: sube de golpe con un pico y baja poco a poco.
const MIN_GRACE = 100, MAX_LAG = 250;
function noteLag(player, sentAt) {
  if (!player || !Number.isFinite(sentAt)) return;
  const t = now();
  const late = clamp(t - sentAt, 0, MAX_LAG);
  const dt = Math.max(0, t - (player._lagAt ?? t));
  player._lagAt = t;
  // Decaimiento por tiempo real (tau = 4 s): un pico aislado de 250 ms vuelve a lo normal en ~4.5 s en vez de minutos.
  player.lag = Math.max(late, (player.lag ?? 0) * Math.exp(-dt / 4000));
}
// Cuánto hay que esperar antes de castigar, por si su toque viene de camino. 100 ms cubren los picos
// sueltos de una WiFi normal; solo a quien la tiene peor se le da más. Acertar no espera nunca.
const graceOf = player => (!player || player.bot ? 0 : clamp((player.lag ?? 0) + 20, MIN_GRACE, MAX_LAG));
// Hora real del toque según el móvil, sin dejar que nadie se invente una.
function stampOf(player, t) {
  noteLag(player, t);
  const n = now();
  return Number.isFinite(t) ? clamp(t, n - graceOf(player), n) : n;
}

// ---------- Ciclo de vida común: cuenta atrás -> juego -> resultado ----------
const roster = room => [...room.players.values()].map(p => ({ id: p.id, name: p.name, team: p.team, look: p.look, color: p.color, bot: !!p.bot }));

// Da el resultado a la tele y a los móviles y reparte los puntos del ranking.
// winner: 0, 1 o null (empate) si se juega por equipos; undefined = lo deciden los puntos de cada equipo.
// people: Map id -> jugador. noteFor(id) -> texto para su móvil. scoreOf(p) -> cuánto ha hecho (decide su puesto).
// ptsOf(p) -> los puntos que se enseñan (si no son los mismos). sides/unit -> marcador de equipos propio del juego.
// Todo el mundo ve siempre las dos cosas: lo suyo y lo de los equipos, se juegue como se juegue.
function announce(io, winner, { host = {}, note = '', people, noteFor, scoreOf = () => 0, ptsOf = scoreOf, sides = null, unit = '', free = false, teams = !free }) {
  const S = io.series, T = S?.tally, last = !S || S.last, raw = p => Math.max(0, scoreOf(p) || 0);
  const all = [...people].map(([id, p]) => ({ id, name: p.name, look: p.look, color: p.color, team: p.home ?? p.team, bot: !!p.bot, score: raw(p), pts: Math.max(0, Math.round(ptsOf(p)) || 0) }));
  const both = [0, 1].every(t => all.some(p => p.team === t)), byPts = both ? teamTotals(all, p => p.pts) : null;
  if (!teams || !sides) { sides = byPts; unit = ''; }
  if (!teams) winner = null; else if (winner === undefined) winner = both ? leader(teamTotals(all, p => p.score)) : null;
  if (T) {
    for (const p of all) { const o = T.sum.get(p.id) || { pts: 0 }; o.pts += p.pts; T.sum.set(p.id, o); }
    if (winner === 0 || winner === 1) T.wins[winner]++;
    if (byPts) byPts.forEach((v, t) => { T.sides[t] += v; });
  }
  const notes = new Map(all.map(p => [p.id, noteFor(p.id)]));

  // final: el resultado de la noche (o de la serie entera); si no, cómo va la serie tras esta partida.
  function publish(final) {
    const list = all.map(p => { const o = T?.sum.get(p.id); return o && final ? { ...p, score: o.pts, pts: o.pts, total: o.pts } : { ...p, total: o ? o.pts : p.pts }; }); // la serie se gana con la suma de lo que se ha ido viendo
    const champ = T && final ? (teams ? leader(T.wins) ?? leader(T.sides) : null) : winner;
    const top = Math.max(0, ...list.map(p => p.score)), wins = p => (teams ? champ !== null && p.team === champ : top > 0 && p.score === top);
    const { podium, counts } = (final ? io.award : io.rate)(list.map(p => ({ ...p, won: wins(p) })), teams), champs = podium.filter(p => p.won);
    const common = { winner: champ, byTeams: teams, sides: T && final ? (both ? T.sides : null) : sides, unit: T && final ? '' : unit, wins: T && teams ? [...T.wins] : null, match: S ? { n: S.n, total: S.total } : null, partial: !final };
    io.toHost('game:over', { ...host, note, free: !teams, podium, counts, ...common });
    for (const p of podium) {
      const won = teams ? (champ === null ? null : p.won) : (podium.length <= 1 && !top) || (podium.length > 1 && champs.length === podium.length) ? null : p.won;
      const title = teams || won === null ? '' : p.won ? (champs.length > 1 ? '¡Empate en cabeza!' : '¡Has ganado!') : champs.length === 1 ? `Gana ${champs[0].name}` : 'Esta vez no';
      io.toPlayer(p.id, 'game:over', { won, title, note: T && final ? '' : notes.get(p.id), place: p.place, of: podium.length, points: counts ? p.points : 0, general: p.general || 0, pts: p.pts, total: p.total, team: p.team, ...common });
    }
    if (S && final) S.closed = true;
    return champ;
  }
  if (S) S.close = () => publish(true);
  return publish(last);
}
const resultsMs = io => (io.series && !io.series.closed ? NEXT_MS : RESULTS_MS);

function createMatch(io) {
  const timeouts = new Set(), intervals = new Set();
  const clock = roomClock.getStore() || null;
  let paused = !!clock?.paused, dead = false;
  const run = fn => withClock(clock, fn);
  const armTimeout = e => {
    if (dead || paused) return;
    e.fireAt = performance.now() + e.left;
    e.id = setTimeout(() => { e.id = null; timeouts.delete(e); if (!dead && !paused) run(e.fn); }, e.left);
  };
  const startInterval = e => {
    e.nextAt = performance.now() + e.ms;
    e.id = setInterval(() => {
      if (!e.alive || dead || paused) return;
      e.nextAt = performance.now() + e.ms;
      run(e.fn);
    }, e.ms);
  };
  const armInterval = e => {
    if (!e.alive || dead || paused) return;
    e.nextAt = performance.now() + e.left;
    e.delayId = setTimeout(() => {
      e.delayId = null;
      if (!e.alive || dead || paused) return;
      e.nextAt = performance.now() + e.ms;
      e.left = e.ms;
      run(e.fn);
      if (e.alive && !dead && !paused) startInterval(e);
    }, e.left);
  };
  const clear = () => {
    timeouts.forEach(e => { clearTimeout(e.id); e.id = null; }); timeouts.clear();
    intervals.forEach(e => { e.alive = false; clearInterval(e.id); clearTimeout(e.delayId); e.id = e.delayId = null; }); intervals.clear();
  };
  const m = {
    startAt: now() + COUNTDOWN_MS, phase: 'countdown',
    after(ms, fn) {
      const e = { fn, left: Math.max(0, ms), fireAt: 0, id: null };
      timeouts.add(e);
      if (!paused && !dead) armTimeout(e);
      return e;
    },
    every(ms, fn) {
      const e = {
        fn, ms, left: ms, nextAt: performance.now() + ms, id: null, delayId: null, alive: true,
        clear() { e.alive = false; clearInterval(e.id); clearTimeout(e.delayId); e.id = e.delayId = null; intervals.delete(e); },
      };
      intervals.add(e);
      if (!paused && !dead) startInterval(e);
      return e;
    },
    cancel(e) {
      if (!e) return;
      if (timeouts.delete(e)) { clearTimeout(e.id); e.id = null; }
      else if (intervals.has(e)) e.clear();
      else clearTimeout(e);
    },
    setPaused(on) {
      on = !!on;
      if (on === paused) return;
      paused = on;
      if (paused) {
        const t = performance.now();
        for (const e of timeouts) { e.left = Math.max(0, e.fireAt - t); clearTimeout(e.id); e.id = null; }
        for (const e of intervals) { clearInterval(e.id); clearTimeout(e.delayId); e.id = e.delayId = null; e.left = Math.max(0, e.nextAt - t); }
      } else if (!dead) {
        for (const e of [...timeouts]) armTimeout(e);
        for (const e of [...intervals]) armInterval(e);
      }
    },
    finish(winner, result) {
      if (m.phase === 'finished') return;
      m.phase = 'finished'; clear();
      io._onFinish?.(!io.series || !!io.series.last);
      const champ = announce(io, winner, result);
      m.after(resultsMs(io), () => { io?._matches?.delete(m); io.end(champ); });
    },
    stop() { dead = true; m.phase = 'finished'; clear(); io?._matches?.delete(m); },
  };
  io?._matches?.add(m);
  return m;
}

// ---------- Quien no está ----------
// Si alguien deja pasar un turno entero sin tocar nada (o se ha quedado sin conexión), sus turnos se
// juegan solos y deprisa hasta que vuelva a tocar el móvil. Así nadie deja a los demás esperando.
const AWAY_MS = 1100;
function createAway(room) {
  const out = new Set();
  const is = p => !!p && !p.bot && (out.has(p.id) || !room.players.get(p.id)?.connected);
  return {
    is,
    mark: p => { if (p && !p.bot) out.add(p.id); },
    back: p => out.delete(p.id),                    // true si estaba fuera y acaba de volver
    wait: (p, ms) => (is(p) ? AWAY_MS : ms),        // cuánto se le espera
  };
}

// ---------- Cada cual para sí o por equipos ----------
// Por equipos solo si lo han pedido y hay gente en los dos.
const teamsHere = room => [0, 1].every(t => [...room.players.values()].some(p => p.team === t));
const byTeams = (room, opts) => opts?.mode === 'equipos' && teamsHere(room);
// Dos bandos parejos para los juegos que se juegan uno contra otro aunque cada cual vaya para sí.
// `home` guarda el equipo de verdad.
const evenSides = people => shuffle(people).map((p, i) => ({ ...p, home: p.team, team: i % 2 }));
// Puntos de cada equipo. Si uno tiene menos gente, los suyos cuentan más: si no, siempre ganaría el grande.
function teamTotals(list, scoreOf) {
  const side = [0, 1].map(t => list.filter(p => p.team === t)), big = Math.max(1, ...side.map(s => s.length));
  return side.map(s => (s.length ? Math.round(s.reduce((a, p) => a + scoreOf(p), 0) * big / s.length) : 0));
}

const mean = list => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);
const leader = ([a, b], margin = 0) => (Math.abs(a - b) <= margin ? null : a > b ? 0 : 1);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

module.exports = { now, roomClock, createClock, withClock, clamp, pick, shuffle, coalesce, noteLag, graceOf, stampOf, roster, announce, resultsMs, createMatch, createAway, mean, leader, plural, teamsHere, byTeams, evenSides, teamTotals, COUNTDOWN_MS };
