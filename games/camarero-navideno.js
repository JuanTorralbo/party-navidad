// EL CAMARERO NAVIDEÑO: lleva el móvil como una bandeja de chocolate caliente y copas por un salón
// lleno de curvas, baches y placas de hielo. Inclina el móvil en sentido contrario a cada sacudida para
// que no se caiga la torre: cuanto más aguantes sin tirarla, mayor multiplicador.
const { now, clamp, pick, coalesce, roster, createMatch, leader, plural, byTeams, teamTotals } = require('./util');
const { SERIES } = require('./options');

const STEP_MS = 40, PUSH_MS = 70, SETUP_MS = 25000;
const EVENTS = [
  { id: 'right', label: '↪️ ¡Curva a la derecha!', fx: 0.62, fy: 0.1, dur: 3200 },
  { id: 'left', label: '↩️ ¡Curva a la izquierda!', fx: -0.62, fy: 0.1, dur: 3200 },
  { id: 'brake', label: '🦌 ¡Frenazo! Pasa un reno', fx: 0, fy: -0.66, dur: 2500 },
  { id: 'accel', label: '🛷 ¡Cuesta abajo!', fx: 0, fy: 0.64, dur: 2700 },
  { id: 'ice', label: '🧊 ¡Placa de hielo!', fx: 0.46, fy: -0.4, dur: 3400 },
  { id: 'bump', label: '💨 ¡Corriente de aire!', fx: -0.48, fy: 0.36, dur: 2900 },
  { id: 'round', label: '🌀 ¡Giro en rotonda!', fx: 0.56, fy: 0.38, dur: 3000 },
  { id: 'dog', label: '🐕 ¡Perro cruzando el salón!', fx: -0.58, fy: -0.28, dur: 2600 },
  { id: 'cork', label: '🍾 ¡Descorche de champán!', fx: 0.32, fy: -0.58, dur: 2400 },
  { id: 'gifts', label: '🎁 ¡Bache de regalos!', fx: -0.34, fy: 0.56, dur: 2600 },
];

const meta = {
  id: 'camarero-navideno', name: 'El camarero navideño', emoji: '🥂', minPlayers: 2, mode: 'equipos',
  time: { label: 'Duración', def: 50, list: [[35, '35 s'], [50, '50 s'], [75, '1 min y cuarto'], [100, '1 min 40']] },
  rounds: SERIES,
  description: 'Sujeta el móvil como una bandeja de chocolate caliente y contrarresta las curvas del salón.',
  instructions: [
    '🥂 Coge el móvil plano en tu mano como si fuera una bandeja de camarero.',
    '⚖️ Inclínalo suavemente para mantener las tazas en el centro dorado.',
    '↪️ Cuando la tele avise de curvas, frenazos o hielo, inclina en sentido contrario para compensar.',
    '🔥 Cuanto más aguantes sin tirar la bandeja, más alta es la torre y más puntos da.',
  ],
};

function create(room, io, opts = {}) {
  const m = createMatch(io), teams = byTeams(room, opts), PLAY_MS = (opts.time || 50) * 1000;
  if (io.series?.n === 1) room.readyCache?.delete(meta.id);
  const cachedReady = io.series && io.series.n > 1 ? (room.readyCache?.get(meta.id) || null) : null;
  const people = new Map(roster(room).map(p => [p.id, {
    ...p, bx: 0, by: 0, vx: 0, vy: 0, tx: 0, ty: 0,
    points: 0, streak: 0, drops: 0, recoverUntil: 0, lastAt: 0, lastCupAt: 0, nudgeCd: 0,
    ready: !!p.bot || !!cachedReady?.has(p.id), offline: !p.bot && room.players.get(p.id)?.connected === false,
  }]));
  const list = () => [...people.values()];

  let endAt = 0, last = 0, ev = null, evFrom = 0, evUntil = 0, nextEvAt = 0, prepTimer = null;
  m.phase = 'prep';

  const scores = () => teams && teamTotals(list(), p => Math.round(p.points));
  const readyStats = () => {
    const humans = list().filter(p => {
      if (p.bot) return false;
      const rp = room.players.get(p.id);
      return rp?.moving || (!p.offline && rp?.connected !== false);
    });
    return { ready: humans.filter(p => p.ready).length, readyTotal: humans.length };
  };
  const tierOf = p => (p.streak >= 14 ? 3 : p.streak >= 6 ? 2 : 1);
  const hostState = (done = m.phase === 'finished') => ({
    id: meta.id, phase: done ? 'finished' : m.phase, startAt: m.startAt, endAt, scores: scores(), teams, ...readyStats(),
    event: ev ? { id: ev.id, label: ev.label, fx: ev.fx, fy: ev.fy, from: evFrom, until: evUntil } : null,
    people: list().map(p => ({
      id: p.id, name: p.name, look: p.look, color: p.color, team: p.team,
      bx: +p.bx.toFixed(2), by: +p.by.toFixed(2),
      points: Math.round(p.points), tier: tierOf(p),
      recover: now() < p.recoverUntil, ready: p.ready,
    })),
  });
  const forPlayer = p => ({
    id: meta.id, setup: true, ready: p.ready, startAt: m.startAt, endAt, instructions: meta.instructions, secure: io.secureUrl(),
    phase: m.phase, points: Math.round(p.points),
    bx: +p.bx.toFixed(2), by: +p.by.toFixed(2), tier: tierOf(p), recoverUntil: p.recoverUntil, nudgeCd: p.nudgeCd,
    event: ev ? { id: ev.id, label: ev.label, fx: ev.fx, fy: ev.fy, from: evFrom, until: evUntil } : null,
  });
  const push = coalesce(() => io.toHost('game:state', hostState()), PUSH_MS);

  const rs0 = readyStats();
  const prepMs = rs0.readyTotal > 0 ? (rs0.ready >= rs0.readyTotal ? 600 : SETUP_MS) : 1500;
  endAt = now() + prepMs;
  io.toHost('game:start', hostState());
  for (const p of list()) io.toPlayer(p.id, 'game:start', forPlayer(p));
  prepTimer = m.after(prepMs, beginPlay);

  function checkReady() {
    if (m.phase !== 'prep') return;
    const { ready, readyTotal } = readyStats();
    if ((readyTotal > 0 && ready >= readyTotal) || !list().some(p => !p.bot)) {
      m.cancel(prepTimer); prepTimer = null;
      beginPlay();
    } else {
      push();
    }
  }

  function beginPlay() {
    if (m.phase !== 'prep') return;
    m.cancel(prepTimer); prepTimer = null;
    m.phase = 'playing';
    last = now(); endAt = last + PLAY_MS; nextEvAt = last + 3200;
    io.toPlayers('game:event', { type: 'phase', phase: 'playing', endAt });
    m.every(STEP_MS, step);
    push.flush();
  }

  function triggerNudge(p, t) {
    if (tierOf(p) < 2 || t < p.nudgeCd || t < p.recoverUntil) return;
    const rivals = list().filter(o => o.id !== p.id && (!teams || o.team !== p.team) && t >= o.recoverUntil);
    if (!rivals.length) return;
    const target = [...rivals].sort((a, b) => b.points - a.points)[0];
    p.nudgeCd = t + 7000;
    const ang = Math.random() * Math.PI * 2;
    target.vx += Math.cos(ang) * 0.58;
    target.vy += Math.sin(ang) * 0.58;
    io.toHost('game:event', { type: 'nudge', by: p.name, to: target.id, toName: target.name });
    io.toPlayer(target.id, 'game:event', { type: 'nudge', by: p.name });
    if (!p.bot) io.toPlayer(p.id, 'game:event', { type: 'nudgeCd', until: p.nudgeCd });
  }

  function step() {
    if (m.phase !== 'playing') return;
    const t = now(), dt = Math.min(0.1, Math.max(0, (t - last) / 1000));
    last = t;
    if (t >= endAt) return finish();

    if (ev && t >= evUntil) {
      ev = null; nextEvAt = t + (endAt - t < 15000 ? 1100 + Math.random() * 1100 : 2000 + Math.random() * 1800);
      io.toHost('game:event', { type: 'calm' });
      io.toPlayers('game:event', { type: 'calm' });
    } else if (!ev && t >= nextEvAt && t < endAt - 2500) {
      ev = pick(EVENTS); evFrom = t; evUntil = Math.min(endAt, t + ev.dur);
      io.toHost('game:event', { type: 'hazard', event: { id: ev.id, label: ev.label, fx: ev.fx, fy: ev.fy, from: evFrom, until: evUntil } });
      io.toPlayers('game:event', { type: 'hazard', event: { id: ev.id, label: ev.label, fx: ev.fx, fy: ev.fy, from: evFrom, until: evUntil } });
    }

    const fx = ev ? ev.fx : 0, fy = ev ? ev.fy : 0;
    const damp = ev?.id === 'ice' ? 1.25 : 2.3;

    for (const p of list()) {
      const dropped = t < p.recoverUntil;
      if (!dropped) {
        if (p.bot) {
          p.skill ??= 0.35 + Math.random() * 0.5; // cada bot tiene su pulso
          p.tx = clamp(-fx * p.skill - p.bx * 0.6 * p.skill + (Math.random() - 0.5) * 0.9, -1, 1);
          p.ty = clamp(-fy * p.skill - p.by * 0.6 * p.skill + (Math.random() - 0.5) * 0.9, -1, 1);
          if (tierOf(p) >= 2 && t >= p.nudgeCd && Math.random() < dt * 0.32) triggerNudge(p, t);
        } else if (t - p.lastAt > 1800) {
          p.tx *= Math.exp(-dt * 5); p.ty *= Math.exp(-dt * 5);
        }
        p.vx += (p.tx * 1.45 + fx) * 1.9 * dt;
        p.vy += (p.ty * 1.45 + fy) * 1.9 * dt;
        p.vx *= Math.exp(-dt * damp);
        p.vy *= Math.exp(-dt * damp);
        p.bx += p.vx * dt;
        p.by += p.vy * dt;

        const dist = Math.hypot(p.bx, p.by);
        if (dist >= 1) {
          p.drops++; p.streak = 0; p.bx = 0; p.by = 0; p.vx = 0; p.vy = 0; p.recoverUntil = t + 1800;
          io.toHost('game:event', { type: 'drop', id: p.id });
          io.toPlayer(p.id, 'game:event', { type: 'drop', until: p.recoverUntil, points: Math.round(p.points) });
        } else if (p.bot || (t - p.lastAt < 1800)) {
          p.streak += dt;
          const tier = tierOf(p);
          const zone = dist < 0.42 ? 1.5 : 0.85;
          p.points += 14 * tier * zone * dt;
        }
      }
      if (!p.bot && t - p.lastCupAt >= 150) {
        const bx = +p.bx.toFixed(2), by = +p.by.toFixed(2), tr = tierOf(p), pts = Math.round(p.points), dr = t < p.recoverUntil;
        const key = `${bx}|${by}|${tr}|${pts}|${dr ? 1 : 0}`;
        if (key !== p._cupKey) {
          p.lastCupAt = t; p._cupKey = key;
          io.toPlayer(p.id, 'game:event', { type: 'cup', bx, by, tier: tr, points: pts, dropped: dr });
        }
      }
    }
    push();
  }

  function finish(winner = undefined) {
    if (m.phase === 'finished') return;
    push.cancel();
    const best = list().sort((a, b) => b.points - a.points)[0];
    m.finish(teams ? (winner !== undefined ? winner : leader(scores())) : null, {
      teams, sides: scores(), host: hostState(true), people,
      scoreOf: p => Math.round(p.points),
      note: best?.points ? `${best.name} sirvió con maestría (${Math.round(best.points)} pts)` : '',
      noteFor: id => { const p = people.get(id); return `${Math.round(p.points)} puntos · ${p.drops ? plural(p.drops, 'bandeja caída', 'bandejas caídas') : '¡sin tirar ni una copa!'}`; },
    });
  }

  return {
    input(id, data) {
      const p = people.get(id);
      if (!p) return;
      p.offline = false;
      if (data.type === 'ready') {
        if (!p.ready) {
          p.ready = true;
          room.readyCache ||= new Map();
          if (!room.readyCache.has(meta.id)) room.readyCache.set(meta.id, new Set());
          room.readyCache.get(meta.id).add(p.id);
          checkReady();
        }
        return;
      }
      if (m.phase !== 'playing') return;
      if (data.type === 'tray' && Number.isFinite(data.x) && Number.isFinite(data.y)) {
        p.tx = clamp(data.x, -1, 1);
        p.ty = clamp(data.y, -1, 1);
        p.lastAt = now();
      } else if (data.type === 'nudge') {
        triggerNudge(p, now());
      }
    },
    hostInput(data) {
      if (data?.type === 'begin' && m.phase === 'prep') beginPlay();
    },
    hostState: () => hostState(),
    playerState(id) {
      const p = people.get(id);
      if (!p || m.phase === 'finished') return null;
      p.offline = false;
      if (m.phase === 'prep') push();
      return forPlayer(p);
    },
    offline(id) {
      const p = people.get(id);
      if (p) { p.offline = true; p.tx = 0; p.ty = 0; p.lastAt = 0; }
      checkReady();
    },
    leave(id) {
      const p = people.get(id);
      if (!p || m.phase === 'finished') return;
      people.delete(id);
      if (teams ? !list().some(o => o.team === p.team) : people.size < 2) {
        return m.phase === 'countdown' || m.phase === 'prep' ? (push.cancel(), m.stop(), io.end(null)) : finish(teams ? 1 - p.team : null);
      }
      checkReady();
      push();
    },
    pause(on) {
      if (on) for (const p of list()) { p.tx = 0; p.ty = 0; }
    },
    stop() { push.cancel(); m.stop(); },
  };
}

module.exports = { meta, create };
