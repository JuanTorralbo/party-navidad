// GALLINITA CIEGA (el «un, dos, tres» de siempre, con Papá Noel): mantén pulsado para andar hacia el árbol mientras Papá Noel está de
// espaldas. Si se gira y te mueves, retrocedes. Gana el equipo que antes reúne a todos.
// Los giros se deciden con antelación y se mandan a la tele con su hora exacta, así que se ven a
// tiempo. Soltar cuenta a la hora en que levantas el dedo.
const { now, clamp, coalesce, graceOf, stampOf, roster, createMatch, mean, leader, plural, byTeams } = require('./util');

const WALK_MS = 12500;     // tiempo andando para llegar al árbol
const TAIL_MS = 15000;     // cada cual para sí: tras llegar el primero, lo que se espera a los demás
const TURN_MS = 420;       // lo que tarda en girarse: es el aviso
const FAKE_MS = 560;       // lo que dura un amago
const REACT_MS = 140;      // margen humano tras girarse
const PENALTY = 0.2;       // lo que retrocedes si te pillan
const STEP_MS = 16, PUSH_MS = 100;

const meta = {
  id: 'papa-noel', name: 'Gallinita ciega', emoji: '🎅', minPlayers: 2, mode: 'equipos',
  time: { label: 'Tiempo máximo', def: 90, list: [[45, '45 s'], [60, '1 min'], [90, '1 min y medio'], [120, '2 min'], [180, '3 min']], short: 'Como mucho' }, rounds: { label: '¿Cuántas partidas?', def: 1, list: [1, 2, 3, 5, 7, 10], series: true },
  description: 'Avanza cuando no mira y quédate quieto cuando se gira.',
  instructions: [
    '👆 Mantén el dedo en el móvil para andar hacia el árbol.',
    '🎅 Papá Noel está de espaldas contando: «Un, dos, tres…».',
    '🛑 Cuando se gire, ¡suelta! Si te pilla moviéndote, retrocedes.',
    '😏 ¡Ojo! A veces amaga y no se gira del todo.',
    '🎁 Gana el equipo que antes consiga que lleguen todos.',
  ],
  rules: { solo: [
    '👆 Mantén el dedo en el móvil para andar hacia el árbol.',
    '🎅 Papá Noel está de espaldas contando: «Un, dos, tres…».',
    '🛑 Cuando se gire, ¡suelta! Si te pilla moviéndote, retrocedes.',
    '😏 ¡Ojo! A veces amaga y no se gira del todo.',
    '🎁 Gana quien llegue antes. A los demás les quedan 15 segundos para llegar.',
  ] },
};

function create(room, io, opts = {}) {
  const m = createMatch(io), teams = byTeams(room, opts), LIMIT_MS = (opts.time || 90) * 1000;
  const people = new Map(roster(room).map(p => [p.id, { ...p, pos: 0, on: false, since: m.startAt, pressAt: 0, stunUntil: 0, done: false, caught: 0 }]));
  let endAt = m.startAt + LIMIT_MS;
  let cycle = plan(m.startAt), last = 0, lastPush = 0;

  // { from: empieza a contar, turnAt: empieza a girarse, lookAt: ya mira, end: vuelve a darse la vuelta }
  function plan(from) {
    const turnAt = from + 1500 + Math.random() ** 1.2 * 3900, lookAt = turnAt + TURN_MS;
    // A veces amaga: hace como que se gira y sigue contando. Quien suelta de más, pierde tiempo.
    const room = turnAt - from - 1700, fakeAt = room > 200 && Math.random() < 0.6 ? from + 700 + Math.random() * room : 0;
    return { from, turnAt, fakeAt, fakeMs: FAKE_MS, lookAt, end: lookAt + 1300 + Math.random() * 1300 };
  }
  const list = () => [...people.values()];
  const progress = () => [0, 1].map(t => mean(list().filter(p => p.team === t).map(p => p.pos)));
  const state = () => ({ phase: m.phase, t: Math.round(now()), endAt, cycle, people: list().map(p => [p.id, +p.pos.toFixed(4), p.on ? 1 : 0, p.done ? 1 : 0]) });
  const hostState = () => ({
    id: meta.id, startAt: m.startAt, endAt, walkMs: WALK_MS, turnMs: TURN_MS,
    teams, roster: list().map(({ id, name, team, look, color }) => ({ id, name, team, look, color })), ...state(),
  });
  const push = coalesce(() => { lastPush = now(); io.toHost('game:state', state()); }, 16);

  io.toHost('game:start', hostState());
  io.toPlayers('game:start', { id: meta.id, startAt: m.startAt, instructions: meta.instructions });
  m.after(m.startAt - now(), () => { m.phase = 'playing'; last = now(); push.flush(); m.every(STEP_MS, step); list().filter(p => p.bot).forEach(botPlan); });

  const move = (p, ms) => { if (!p.done) p.pos = clamp(p.pos + ms / WALK_MS, 0, 1); };
  let prevCycle = null;
  const watchingIn = (c, t) => !!c && t > c.lookAt + REACT_MS && t < c.end;
  const watching = t => watchingIn(cycle, t) || watchingIn(prevCycle, t);

  function hold(p, on, at) {
    const t = now();
    if (m.phase !== 'playing' || p.done || t < p.stunUntil || p.on === on) return;
    p.on = on;
    let mark;
    if (on) {
      const floor = Math.max(m.startAt, p.stunUntil, p.since || 0);
      p.pressAt = clamp(at, floor, t);
      p.since = t;
      mark = p.pressAt;
      move(p, t - p.pressAt);
    } else {
      const stopAt = clamp(at, p.pressAt || m.startAt, t);
      const delta = Math.min(100, stopAt - (p.since || t));
      p.since = stopAt;
      mark = stopAt;
      move(p, delta);
    }
    if (watching(at) || watching(mark)) return caught(p); // se movió, o seguía moviéndose, con Papá Noel mirando
    if (!watching(on ? t : mark)) arrive(p);
    push();
  }
  function caught(p) {
    p.on = false; p.caught++; p.stunUntil = cycle.end + 250; p.since = Math.max(p.since || 0, now());
    p.pos = Math.max(0, p.pos - PENALTY);
    io.toHost('game:event', { type: 'caught', id: p.id }); io.toPlayer(p.id, 'game:event', { type: 'caught', until: p.stunUntil });
    push();
  }
  function arrive(p) {
    if (p.done || p.pos < 1) return;
    p.done = true; p.on = false; p.doneAt = now();
    io.toHost('game:event', { type: 'arrive', id: p.id }); io.toPlayer(p.id, 'game:event', { type: 'arrive' });
    if (teams) { if (list().filter(o => o.team === p.team).every(o => o.done)) finish(p.team); return; }
    const left = list().filter(o => !o.done);
    if (!left.length) finish(null); else endAt = Math.min(endAt, now() + (left.every(o => o.bot) ? 2500 : TAIL_MS));
  }

  function step() {
    const t = now(), dt = Math.min(100, Math.max(0, t - last)); last = t;
    if (t >= cycle.end) { prevCycle = cycle; cycle = plan(cycle.end + 250); for (const p of people.values()) if (p.bot) botPlan(p); push(); }
    let anyMoving = false;
    for (const p of people.values()) {
      if (p.bot) botStep(p, t);
      if (!p.on) continue;
      anyMoving = true;
      const adv = clamp(t - Math.max(p.since || 0, t - dt), 0, 100);
      p.since = t;
      move(p, adv);
      // Esperamos por si el aviso de que ha soltado viene de camino.
      if (t < cycle.end && t > cycle.lookAt + REACT_MS + graceOf(room.players.get(p.id))) caught(p);
      else if (!watching(t)) arrive(p);
      if (m.phase === 'finished') return;
    }
    if (t >= endAt) return finish(teams ? leader(progress(), 0.005) : null);
    if (anyMoving && t - lastPush >= PUSH_MS) push();
  }

  function botPlan(p) {
    p.go = cycle.from + 150 + Math.random() * 600;
    p.halt = Math.random() < 0.12 ? cycle.lookAt + 400 : cycle.turnAt - 250 + Math.random() * 600;
    p.fakePause = cycle.fakeAt && Math.random() < 0.35 ? cycle.fakeAt + 120 + Math.random() * 140 : 0;
    p.fakeEnd = p.fakePause ? p.fakePause + 340 + Math.random() * 260 : 0;
  }
  function botStep(p, t) {
    const feinted = p.fakePause && t >= p.fakePause && t < p.fakeEnd;
    const on = t >= p.go && t < p.halt && !feinted;
    if (on !== p.on) hold(p, on, t);
  }

  function finish(winner) {
    push.cancel();
    const best = list().filter(p => winner === null || p.team === winner).sort((a, b) => b.pos - a.pos || a.caught - b.caught)[0];
    const trips = n => (n ? `${plural(n, 'pillada', 'pilladas')}` : 'sin que le pillen');
    m.finish(winner, { teams, sides: teams && progress().map(v => Math.round(v * 100)), unit: ' %', host: state(), people, scoreOf: p => (p.done ? 1000 + (m.startAt + LIMIT_MS - p.doneAt) / 10 : p.pos * 900), ptsOf: p => (p.done ? 100 + (m.startAt + LIMIT_MS - p.doneAt) / 1000 : p.pos * 90), note: best ? `${best.name}, ${trips(best.caught)}` : '', noteFor: id => { const p = people.get(id); return `${p.done ? 'Llegaste al árbol' : `Te quedaste al ${Math.round(p.pos * 100)} %`}. ${p.caught ? `Te han pillado ${plural(p.caught, 'vez', 'veces')}` : 'No te han pillado'}`; } });
  }

  return {
    input(id, data) {
      const p = people.get(id);
      if (p && data?.type === 'hold') hold(p, !!data.on, stampOf(room.players.get(id), data.t));
    },
    hostState,
    playerState(id) {
      const p = people.get(id);
      if (!p || m.phase === 'finished') return null;
      if (p.on) { p.on = false; p.since = Math.max(p.since || 0, now()); push(); }
      return { id: meta.id, startAt: m.startAt, instructions: meta.instructions, done: p.done, stunUntil: p.stunUntil };
    },
    offline(id) {
      const p = people.get(id);
      if (p && p.on) { p.on = false; p.since = Math.max(p.since || 0, now()); push(); }
    },
    leave(id) {
      const p = people.get(id);
      if (!p || m.phase === 'finished') return;
      people.delete(id);
      io.toHost('game:event', { type: 'leave', id });
      const mates = list().filter(o => o.team === p.team);
      if (!teams) {
        if (people.size < 2) return m.phase === 'playing' ? finish(null) : (push.cancel(), m.stop(), io.end(null));
        if (list().every(o => o.done)) finish(null);
      } else if (!mates.length) {
        return m.phase === 'playing' ? finish(1 - p.team) : (push.cancel(), m.stop(), io.end(null));
      } else if (mates.every(o => o.done)) finish(p.team);
    },
    pause(on) {
      if (!on) return;
      const t = now();
      let any = false;
      for (const p of people.values()) {
        if (p.on) { p.on = false; p.since = Math.max(p.since || 0, t); any = true; }
      }
      if (any) push.flush();
    },
    stop() { push.cancel(); m.stop(); },
  };
}

module.exports = { meta, create };
