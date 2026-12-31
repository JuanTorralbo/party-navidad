// APAGA LA LLAMA: 2 equipos. Cada toque en el móvil resta vida a la llama de tu equipo.
// Gana el equipo que apague antes su llama. La vida escala con el nº de jugadores del equipo
// para que sea justo aunque los equipos sean desiguales.
const { now, clamp, coalesce, stampOf, roster, createMatch, byTeams } = require('./util');

// Cada pocos segundos pasa algo, a la vez para los dos equipos: agua (cada toque vale doble) o viento
// (tocar aviva el fuego). Se avisa antes y se juzga con la hora real del toque.
const WARN_MS = 1000, WATER_MS = 2600, WIND_MS = 2200, WIND_GRACE = 220, WIND_COST = 2;
const MAX_TAPS_PER_SEC = 20; // anti-trampas básico
const PUSH_MS = 33;          // 30 Hz máx: la tele interpola suave a 60 FPS con ~50% menos tráfico de red

const meta = {
  id: 'apaga-la-llama', name: 'Apaga la llama', emoji: '🔥', minPlayers: 2, mode: 'equipos',
  time: { label: 'Tamaño del fuego', def: 120, list: [[60, 'Pequeño (unos 10 s)'], [120, 'Normal (unos 20 s)'], [240, 'Grande (unos 40 s)'], [360, 'Enorme (1 min)']], short: 'Fuego' }, rounds: { label: '¿Cuántas partidas?', def: 1, list: [1, 2, 3, 5, 7, 10], series: true },
  description: 'Toca sin parar para apagar la llama de tu equipo antes que el rival.',
  instructions: [
    '🔴🟢 Hay dos equipos, cada uno con su chimenea encendida.',
    '📱 Cuando acabe la cuenta atrás, toca la pantalla del móvil lo más rápido que puedas.',
    '🧯 Cada toque apaga un poquito la llama de tu equipo.',
    '🏆 Gana el equipo que apague antes su chimenea.',
    '💧 Cuando salga «¡AGUA!», cada toque vale doble.',
    '🌬️ Si sale «¡VIENTO!», no toques: avivarías el fuego.',
    '⚖️ Si un equipo tiene más gente, su fuego es más grande: ¡es justo!',
  ],
  rules: { solo: [
    '🔥 Cada persona tiene su propia chimenea en la tele, con su nombre.',
    '📱 Cuando acabe la cuenta atrás, toca la pantalla del móvil lo más rápido que puedas.',
    '🧯 Cada toque apaga un poquito tu llama.',
    '🏆 Gana quien apague antes la suya.',
    '💧 Cuando salga «¡AGUA!», cada toque vale doble.',
    '🌬️ Si sale «¡VIENTO!», no toques: avivarías el fuego.',
  ] },
};

function create(room, io, opts = {}) {
  const m = createMatch(io), teamed = byTeams(room, opts), TAPS_PER_PLAYER = opts.time || 120;
  const startAt = m.startAt;
  const runners = new Map(roster(room).map((p, i) => [p.id, { ...p, fire: teamed ? p.team : i, taps: 0, net: 0, burned: 0, recent: [] }]));
  const gusts = []; // { kind, warn, from, to }
  for (let t = startAt + 3500, i = 0; i < 64; i++) {
    const kind = i % 2 ? 'viento' : 'agua', from = t + WARN_MS, to = from + (kind === 'agua' ? WATER_MS : WIND_MS);
    gusts.push({ kind, warn: t, from, to }); t = to + 1200 + Math.random() * 1600;
  }
  const gustAt = t => gusts.find(g => t >= g.from && t < g.to);
  let bucketDone = false;
  // Una chimenea por equipo o, si cada cual va para sí, una por persona.
  const teams = [...Array(teamed ? 2 : runners.size).keys()].map(t => {
    const size = [...runners.values()].filter(r => r.fire === t).length;
    return { taps: 0, size, goal: Math.max(1, size) * TAPS_PER_PLAYER, mark: 100 };
  });

  const state = (withOwners = false) => ({
    id: meta.id, phase: m.phase, startAt, teamed,
    ...(withOwners ? { owners: teamed ? null : [...runners.values()].map(({ name, look, color, team, fire }) => ({ name, look, color, team, fire })) } : {}),
    teams: teams.map(t => ({ taps: t.taps, goal: t.goal, size: t.size, life: Math.max(0, +(1 - t.taps / t.goal).toFixed(4)) })),
  });
  const push = coalesce(() => io.toHost('game:state', state(false)), PUSH_MS);

  io.toHost('game:start', { ...state(true), gusts });
  io.toPlayers('game:start', { id: meta.id, startAt, gusts, instructions: meta.instructions });

  m.after(startAt - now(), () => {
    m.phase = 'playing'; push.flush();
    const bots = [...room.players.values()].filter(p => p.bot); // ~5-9 toques/seg
    if (bots.length) m.every(110, () => bots.forEach(b => Math.random() < (gustAt(now())?.kind === 'viento' ? 0.05 : 0.7) && tap(b.id, now())));
    // Tope de seguridad (3 min) por si nadie toca la pantalla
    m.after(180000, () => {
      if (m.phase !== 'playing') return;
      const pcts = teams.map(t => t.taps / Math.max(1, t.goal));
      finish(teamed ? (pcts[0] === pcts[1] ? null : pcts[0] > pcts[1] ? 0 : 1) : null);
    });
  });

  function finish(winner) {
    if (m.phase === 'finished') return;
    push.cancel();
    const mvp = [...runners.values()].sort((a, b) => b.net - a.net)[0];
    m.finish(teamed ? winner : null, { teams: teamed, sides: teamed && teams.map(t => Math.round(Math.min(1, t.taps / t.goal) * 100)), unit: ' %', host: { ...state(), phase: 'finished' }, people: runners, scoreOf: r => Math.max(0, r.net), note: mvp?.taps ? `${mvp.name}, con ${mvp.taps} toques` : '', noteFor: id => `Has dado ${runners.get(id).taps} toques${runners.get(id).burned ? ` y ${runners.get(id).burned} avivaron el fuego` : ''}` });
  }

  function tap(id, at) {
    const me = runners.get(id);
    if (m.phase !== 'playing' || !me) return;
    const t = now();
    while (me.recent.length && t - me.recent[0] >= 1000) me.recent.shift();
    if (me.recent.length >= MAX_TAPS_PER_SEC) return;
    me.recent.push(t);
    me.taps++;
    const team = teams[me.fire];
    const g = gustAt(at), worth = !g ? 1 : g.kind === 'agua' ? 2 : at < g.from + WIND_GRACE ? 0 : -WIND_COST;
    if (worth < 0) me.burned++;
    me.net = Math.max(teamed ? -1e9 : 0, me.net + worth);
    team.taps = clamp(team.taps + worth, 0, team.goal);
    const pct = Math.max(0, Math.ceil((1 - team.taps / team.goal) * 100));
    const step = pct <= 10 ? 10 : pct <= 25 ? 25 : pct <= 50 ? 50 : pct <= 75 ? 75 : 100;
    if (step < team.mark) {
      team.mark = step;
      for (const r of runners.values()) if (r.fire === me.fire) io.toPlayer(r.id, 'game:event', { type: 'life', pct: step });
    }
    if (team.taps >= team.goal) return finish(me.fire);
    if (teamed && !bucketDone) {
      const p0 = teams[0].taps / teams[0].goal, p1 = teams[1].taps / teams[1].goal;
      if (Math.max(p0, p1) >= 0.55 && Math.abs(p0 - p1) >= 0.22) {
        bucketDone = true;
        const behind = p0 < p1 ? 0 : 1;
        teams[behind].taps = Math.min(teams[behind].goal - 1, teams[behind].taps + Math.round(teams[behind].goal * 0.14));
        io.toHost('game:event', { type: 'bucket', team: behind });
        for (const r of runners.values()) if (r.fire === behind) io.toPlayer(r.id, 'game:event', { type: 'bucket' });
      }
    }
    push();
  }

  return {
    input(id, data) { if (data?.type === 'tap') tap(id, stampOf(room.players.get(id), data.t)); },
    hostState: () => ({ ...state(true), gusts }),
    playerState: id => runners.has(id) && m.phase !== 'finished'
      ? { id: meta.id, startAt, gusts, instructions: meta.instructions, taps: runners.get(id).taps } : null,
    // Alguien se ha ido del todo: se reescala la meta conservando el % de llama restante (sin regalar victorias).
    leave(id) {
      const me = runners.get(id);
      if (!me || m.phase === 'finished') return;
      runners.delete(id);
      if (!teamed) {
        if (runners.size < 2) return m.phase === 'playing' ? finish(null) : (push.cancel(), m.stop(), io.end(null));
        return io.toHost('game:state', state(true));
      }
      const team = teams[me.team];
      team.size--;
      if (team.size === 0) return m.phase === 'playing' ? finish(1 - me.team) : (push.cancel(), m.stop(), io.end(null));
      const life = Math.max(0, 1 - team.taps / team.goal);
      team.goal = Math.max(1, team.size) * TAPS_PER_PLAYER;
      team.taps = Math.min(team.goal - 1, Math.round(team.goal * (1 - life)));
      io.toHost('game:state', state(true));
    },
    stop() { push.cancel(); m.stop(); },
  };
}

module.exports = { meta, create };
