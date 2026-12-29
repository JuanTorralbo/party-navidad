// Lo que se elige antes de empezar cualquier juego: individual o por equipos, cuánto tiempo y cuántas rondas.
// Cada juego dice en su `meta` qué admite; aquí se comprueba lo que llega y se encadenan las partidas.
//   meta.mode   'solo' | 'equipos' (lo habitual en ese juego)
//   meta.time   { label, def, list: [[valor, nombre], …] }
//   meta.rounds { label, def, list: [...], series: true si cada ronda es una partida entera }
const { teamsHere, roomClock, withClock } = require('./util');
const ranking = require('../ranking');

const SERIES = { label: '¿Cuántas partidas?', def: 1, list: [1, 2, 3, 5, 7, 10], series: true };
const DOTS = ['🔴 ', '🟢 '];
const value = o => (Array.isArray(o) ? o[0] : o);
const choose = (set, v) => (set ? (set.list.some(o => value(o) === v) ? v : set.def) : undefined);

function settings(meta, room, opts = {}) {
  const both = teamsHere(room), want = ['solo', 'equipos'].includes(opts.mode) ? opts.mode : meta.mode;
  return { choice: opts.choice, mode: both && want === 'equipos' ? 'equipos' : 'solo', time: choose(meta.time, opts.time), rounds: choose(meta.rounds, opts.rounds) };
}
// Las instrucciones del móvil, con lo que se ha elegido de verdad.
function rulesOf(meta, s, customBase = null) {
  const labelOf = (set, v) => { const o = set?.list.find(x => value(x) === v); return o === undefined ? v : Array.isArray(o) ? o[1] : String(o); };
  const time = meta.time ? labelOf(meta.time, s.time) : '';
  const rounds = meta.rounds ? labelOf(meta.rounds, s.rounds) : '';
  const base = customBase || meta.rules?.[s.mode] || meta.instructions;
  const facts = [time && `${meta.time.short || 'Tiempo'}: ${time}`, rounds && `${meta.rounds.short || 'Partidas'}: ${rounds}`].filter(Boolean).join(' · ');
  return [s.mode === 'equipos' ? '👥 Por equipos: cuentan los puntos de todos los tuyos.' : '👤 Individual: cada cual juega para sí.', ...base, ...(facts ? [`⚙️ ${facts}`] : [])];
}

function create(Game, room, io, opts) {
  if (Game.meta.hidden) return Game.create(room, io, opts || {});
  const { meta } = Game, s = settings(meta, room, opts), rules = rulesOf(meta, s), total = meta.rounds?.series ? s.rounds : 1;
  const clock = roomClock.getStore() || null;
  let n = 0, inner = null, stopped = false, closeTimer = null;
  const tally = { sum: new Map(), wins: [0, 0], sides: [0, 0] };
  const dress = d => ({ ...d, mode: s.mode, ...(d.instructions ? { instructions: d.instructions !== meta.instructions ? rulesOf(meta, s, d.instructions) : rules } : {}), ...(total > 1 ? { match: { n, total } } : {}) });
  // Por equipos, en los juegos que no pintan el equipo, cada nombre lleva su bola de color en la tele.
  const dot = p => (p.names ? { ...p, names: p.names.map(o => ({ ...o, name: mark(o.id) + o.name })) } : { ...p, name: DOTS[p.team] + p.name }), mark = id => DOTS[room.players.get(id)?.team] || '';
  const paint = d => (meta.dots && s.mode === 'equipos' && d?.people ? { ...d, people: d.people.map(dot) } : d);
  const wrap = (ev, d) => (ev === 'game:start' ? dress(d) : d);
  const series = total > 1 ? { tally, total, get n() { return n; }, get last() { return n >= total || !enough(); } } : null;
  const enough = () => room.players.size >= meta.minPlayers && (s.mode !== 'equipos' || teamsHere(room));

  function next() {
    n++;
    io._onStart?.();
    inner = Game.create(room, {
      ...io, series,
      toHost: (ev, d) => io.toHost(ev, ev === 'game:event' ? d : paint(wrap(ev, d))), toPlayers: (ev, d) => io.toPlayers(ev, wrap(ev, d)), toPlayer: (id, ev, d) => io.toPlayer(id, ev, wrap(ev, d)),
      // Entre partida y partida solo se enseña cómo va: el ranking se reparte una vez, al final.
      rate: (results, teams) => ({ podium: ranking.rate(results, teams), counts: false }),
      end: winner => {
        if (stopped) return;
        if (!series || series.closed) return io.end(winner);
        if (enough()) return withClock(clock, next);
        if (!series.close) return io.end(winner);
        io._onFinish?.(true);
        const w = series.close();
        closeTimer = setTimeout(() => { if (!stopped) withClock(clock, () => io.end(w)); }, 7000); // se ha ido gente: se cierra con lo que había
      },
    }, s);
  }
  next();
  return {
    input: (id, d) => inner.input(id, d), hostInput: d => inner.hostInput?.(d), hostState: () => paint(dress(inner.hostState())),
    playerState: id => { const d = inner.playerState(id); return d && dress(d); },
    offline: id => inner.offline?.(id), leave: id => inner.leave?.(id),
    pause: on => inner?.pause?.(on),
    stop() { stopped = true; clearTimeout(closeTimer); closeTimer = null; inner.stop(); }, get test() { return inner.test; },
  };
}

module.exports = { create, settings, rulesOf, SERIES };
