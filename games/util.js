// Utilidades compartidas por los juegos (servidor).

// Reloj del servidor en ms, monótono. Los clientes lo estiman con el evento `clock`.
const now = () => performance.now();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = list => list[Math.random() * list.length | 0];
function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// Agrupa llamadas sin perder nunca la última: la primera sale al instante y las que lleguen
// antes de `ms` se juntan en un único envío al final de la ventana.
function coalesce(fn, ms) {
  let last = -Infinity, timer = null;
  const run = () => { clearTimeout(timer); timer = null; last = now(); fn(); };
  const call = () => {
    if (timer) return;
    const wait = last + ms - now();
    if (wait <= 0) run(); else timer = setTimeout(run, wait);
  };
  call.flush = run;
  call.cancel = () => { clearTimeout(timer); timer = null; };
  return call;
}

const COUNTDOWN_MS = 5000; // tiempo para leer las instrucciones antes de empezar
const RESULTS_MS = 9000;   // tiempo que se ve el resultado antes de volver a la sala

// ---------- Compensación de retraso, a medida de cada móvil ----------
// `lag` = lo que tardan en llegar sus mensajes: sube de golpe con un pico y baja poco a poco.
const MIN_GRACE = 100, MAX_LAG = 250;
function noteLag(player, sentAt) {
  if (!player || !Number.isFinite(sentAt)) return;
  const late = clamp(now() - sentAt, 0, MAX_LAG);
  player.lag = Math.max(late, (player.lag ?? 0) * 0.995);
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
// winner: 0, 1 o null (empate). people: Map id -> jugador. noteFor(id) -> texto para su móvil.
// scoreOf(p) -> cuánto ha hecho esa persona (decide su puesto). En los juegos sin equipos, free: true,
// y gana quien tenga más puntos (o quienes, si empatan).
function announce(io, winner, { host = {}, note = '', people, noteFor, scoreOf = () => 0, free = false }) {
  const scored = [...people].map(([id, p]) => ({ id, name: p.name, look: p.look, color: p.color, team: p.team, bot: !!p.bot, score: scoreOf(p) }));
  const top = Math.max(0, ...scored.map(p => p.score)), wins = p => (free ? top > 0 && p.score === top : winner !== null && p.team === winner);
  const { podium, counts } = io.award(scored.map(p => ({ ...p, won: wins(p) })), !free), champs = podium.filter(p => p.won);
  io.toHost('game:over', { ...host, winner, note, free, podium, counts });
  for (const p of podium) {
    const won = free ? (podium.length > 1 && champs.length === podium.length ? null : p.won) : winner === null ? null : p.won;
    const title = !free || won === null ? '' : p.won ? (champs.length > 1 ? '¡Empate en cabeza!' : '¡Has ganado!') : champs.length === 1 ? `Gana ${champs[0].name}` : 'Esta vez no';
    io.toPlayer(p.id, 'game:over', { won, title, note: noteFor(p.id), place: p.place, of: podium.length, points: counts ? p.points : 0, general: p.general || 0 });
  }
}

function createMatch(io) {
  const timers = new Set();
  const clear = () => { timers.forEach(clearTimeout); timers.clear(); };
  const m = {
    startAt: now() + COUNTDOWN_MS, phase: 'countdown',
    after(ms, fn) { const t = setTimeout(() => { timers.delete(t); fn(); }, Math.max(0, ms)); timers.add(t); return t; },
    every(ms, fn) { const t = setInterval(fn, ms); timers.add(t); return t; },
    cancel(t) { clearTimeout(t); timers.delete(t); },
    finish(winner, result) {
      if (m.phase === 'finished') return;
      m.phase = 'finished'; clear();
      announce(io, winner, result);
      m.after(RESULTS_MS, () => io.end(winner));
    },
    stop() { m.phase = 'finished'; clear(); },
  };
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

// ---------- Juegos que valen para las dos cosas: cada cual para sí o por equipos ----------
const MODES = { choiceLabel: '¿Cómo jugáis?', choices: [{ id: 'solo', name: '👤 Cada cual para sí' }, { id: 'equipos', name: '👥 Por equipos' }], modes: true };
// Por equipos solo si lo han pedido y hay gente en los dos.
const byTeams = (room, opts) => opts.choice === 'equipos' && [0, 1].every(t => [...room.players.values()].some(p => p.team === t));
// Puntos de cada equipo. Si uno tiene menos gente, los suyos cuentan más: si no, siempre ganaría el grande.
function teamTotals(list, scoreOf) {
  const side = [0, 1].map(t => list.filter(p => p.team === t)), big = Math.max(1, ...side.map(s => s.length));
  return side.map(s => (s.length ? Math.round(s.reduce((a, p) => a + scoreOf(p), 0) * big / s.length) : 0));
}

const mean = list => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);
const leader = ([a, b], margin = 0) => (Math.abs(a - b) <= margin ? null : a > b ? 0 : 1);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

module.exports = { now, clamp, pick, shuffle, coalesce, noteLag, graceOf, stampOf, roster, announce, createMatch, createAway, mean, leader, plural, MODES, byTeams, teamTotals, COUNTDOWN_MS, RESULTS_MS };
