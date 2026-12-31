// ¡SOPLA EL REGALO!: sopla al micrófono del móvil para hacer subir tu globo navideño y recoger estrellas.
// Cuanto más fuerte soplas, más sube; al dejar de soplar planea hacia abajo. Esquiva las nubes tormentosas.
// Sin micrófono (o si alguien lo prefiere) se juega igual manteniendo/bombeando un fuelle en pantalla.
const { now, clamp, coalesce, roster, createMatch, leader, plural, byTeams, teamTotals } = require('./util');
const { SERIES } = require('./options');

const STEP_MS = 40, PUSH_MS = 70, SETUP_MS = 25000;

const meta = {
  id: 'sopla-el-regalo', name: '¡Sopla el regalo!', emoji: '💨', minPlayers: 2, mode: 'equipos',
  time: { label: 'Duración', def: 45, list: [[30, '30 s'], [45, '45 s'], [60, '1 min'], [90, '1 min y medio']] },
  rounds: SERIES,
  description: 'Sopla al micrófono del móvil para elevar tu globo con regalos y cazar estrellas en el cielo.',
  instructions: [
    '🎤 Activa el micrófono (nunca se graba nada, solo mide el aire al soplar).',
    '💨 Sopla al móvil para que tu globo suba; deja de soplar para bajar.',
    '⭐ Recoge estrellas doradas (+10 y +25) y esquiva las nubes de tormenta (−15).',
    '🏆 Gana quien más puntos sume cuando acabe el vuelo.',
  ],
};

function create(room, io, opts = {}) {
  const m = createMatch(io), teams = byTeams(room, opts), PLAY_MS = (opts.time || 45) * 1000;
  if (io.series?.n === 1) room.readyCache?.delete(meta.id);
  const cachedReady = io.series && io.series.n > 1 ? (room.readyCache?.get(meta.id) || null) : null;
  const base = roster(room);
  const cols = Math.min(6, Math.max(1, base.length)); // con más gente, más calles, para que no se pisen
  const laneX = idx => (cols === 1 ? 0.24 : 0.08 + (idx % cols) * 0.092 + (idx >= cols ? 0.046 : 0));
  const people = new Map(base.map((p, i) => [p.id, {
    ...p, lane: i, px: laneX(i), y: 0.48 + ((i % 3) - 1) * 0.08, vy: 0, blow: 0, lastBlowAt: 0, points: 0, stars: 0, hits: 0, stunUntil: 0,
    ready: !!p.bot || !!cachedReady?.has(p.id), offline: !p.bot && room.players.get(p.id)?.connected === false,
  }]));
  const list = () => [...people.values()];
  const items = new Map();
  let serial = 0, endAt = 0, last = 0, nextSpawn = 0, prepTimer = null, rainSent = false;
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
  const hostState = (done = m.phase === 'finished') => {
    const ps = list();
    return {
      id: meta.id, phase: done ? 'finished' : m.phase, startAt: m.startAt, endAt, scores: scores(), teams, rain: rainSent, ...readyStats(),
      people: ps.map(p => ({ id: p.id, name: p.name, look: p.look, color: p.color, team: p.team, px: +p.px.toFixed(3), y: +p.y.toFixed(3), blow: +p.blow.toFixed(2), points: p.points, stun: now() < p.stunUntil, ready: p.ready })),
      items: [...items.values()].map(o => ({ n: o.n, k: o.k, x: +o.x.toFixed(3), y: +o.y.toFixed(3), v: +o.speed.toFixed(3) })),
    };
  };
  const forPlayer = p => ({
    id: meta.id, setup: true, ready: p.ready, startAt: m.startAt, endAt, instructions: meta.instructions, secure: io.secureUrl(),
    phase: m.phase, points: p.points,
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
    last = now(); endAt = last + PLAY_MS; nextSpawn = last + 400;
    io.toPlayers('game:event', { type: 'phase', phase: 'playing', endAt });
    m.every(STEP_MS, step);
    push.flush();
  }

  function spawn(t, rain) {
    const roll = Math.random();
    const k = rain
      ? (roll < 0.14 ? 'gift' : roll < 0.44 ? 'gold' : roll < 0.60 ? 'storm' : 'star')
      : (roll < 0.08 ? 'gift' : roll < 0.22 ? 'gold' : roll < 0.46 ? 'storm' : 'star');
    const y = 0.14 + Math.random() * 0.72;
    const speed = k === 'gift' ? 0.3 : k === 'gold' ? 0.34 : k === 'storm' ? 0.25 : 0.27;
    items.set(++serial, { n: serial, k, x: 1.06, y, speed, caught: new Set() });
    nextSpawn = t + (rain ? 340 + Math.random() * 260 : 520 + Math.random() * 480);
  }

  function step() {
    if (m.phase !== 'playing') return;
    const t = now(), dt = Math.min(0.1, Math.max(0, (t - last) / 1000));
    last = t;
    if (t >= endAt) return finish();
    const rain = endAt - t <= 12000;
    if (rain && !rainSent) {
      rainSent = true;
      io.toHost('game:event', { type: 'rain' });
      io.toPlayers('game:event', { type: 'rain' });
    }
    if (t >= nextSpawn && items.size < (rain ? 22 : 16)) spawn(t, rain);

    for (const o of items.values()) {
      o.x -= o.speed * dt;
      if (o.x < -0.08) items.delete(o.n);
    }

    const ps = list();
    ps.forEach(p => {
      const px = p.px;
      if (p.bot) {
        const ahead = [...items.values()].filter(o => !o.caught.has(p.id) && o.x > px - 0.04 && o.x < px + 0.42);
        const good = ahead.filter(o => o.k !== 'storm').sort((a, b) => a.x - b.x)[0];
        const bad = ahead.filter(o => o.k === 'storm').sort((a, b) => a.x - b.x)[0];
        let wantY = good ? good.y : 0.48;
        if (bad && Math.abs(bad.x - px) < 0.18 && Math.abs(bad.y - p.y) < 0.14) wantY = bad.y > 0.5 ? 0.22 : 0.78;
        p.blow = clamp((p.y - wantY) * 2.8 + 0.42 + (Math.random() - 0.5) * 0.12, 0, 1);
      } else if (t - p.lastBlowAt > 500) {
        p.blow *= Math.exp(-dt * 6);
      }
      const lift = p.blow > 0.08 ? (p.blow - 0.06) * 2.15 : 0;
      p.vy += (0.88 - lift) * dt;
      p.vy *= Math.exp(-dt * 2.8);
      p.y = clamp(p.y + p.vy * dt, 0.1, 0.88);
      if (p.y <= 0.1 || p.y >= 0.88) p.vy *= -0.25;
    });

    // Colisiones justas: estrellas/doradas las puede coger cada jugador al pasar por su columna (sin ventaja del carril derecho); regalos siguen siendo únicos.
    for (const o of [...items.values()]) {
      if (o.k === 'storm') {
        for (const p of ps) {
          if (Math.abs(o.x - p.px) < 0.055 && Math.abs(o.y - p.y) < 0.075 && t >= p.stunUntil) {
            p.stunUntil = t + 1100; p.hits++; p.points = Math.max(0, p.points - 15);
            io.toHost('game:event', { type: 'hit', id: p.id, k: o.k, x: p.px, y: o.y, pts: -15 });
            io.toPlayer(p.id, 'game:event', { type: 'hit', pts: -15, points: p.points });
          }
        }
      } else if (o.k === 'gift') {
        for (const p of ps) {
          if (o.caught.has(p.id)) continue;
          if (Math.abs(o.x - p.px) < 0.055 && Math.abs(o.y - p.y) < 0.075) {
            const first = !o.gusted;
            o.caught.add(p.id); o.gusted = true;
            p.points += 40; p.stars++;
            io.toHost('game:event', { type: 'hit', id: p.id, k: o.k, x: p.px, y: o.y, pts: 40 });
            io.toPlayer(p.id, 'game:event', { type: 'hit', pts: 40, points: p.points });
            if (first) {
              const targets = ps.filter(other => other.id !== p.id && (!teams || other.team !== p.team));
              if (targets.length) {
                for (const other of targets) {
                  other.vy += (Math.random() < 0.5 ? -0.52 : 0.52);
                  io.toPlayer(other.id, 'game:event', { type: 'gust', by: p.name });
                }
                io.toHost('game:event', { type: 'gust', by: p.id, name: p.name });
              }
            }
          }
        }
        if (o.caught.size >= ps.length) items.delete(o.n);
      } else {
        const pts = o.k === 'gold' ? 25 : 10;
        for (const p of ps) {
          if (o.caught.has(p.id)) continue;
          if (Math.abs(o.x - p.px) < 0.055 && Math.abs(o.y - p.y) < 0.075) {
            o.caught.add(p.id);
            p.points += pts; p.stars++;
            io.toHost('game:event', { type: 'hit', id: p.id, k: o.k, x: p.px, y: o.y, pts });
            io.toPlayer(p.id, 'game:event', { type: 'hit', pts, points: p.points });
          }
        }
        if (o.caught.size >= ps.length) items.delete(o.n);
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
      scoreOf: p => p.points,
      note: best?.stars ? `${best.name} cazó ${plural(best.stars, 'estrella', 'estrellas')}` : '',
      noteFor: id => { const p = people.get(id); return `${plural(p.stars, 'estrella', 'estrellas')}, ${p.points} puntos`; },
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
      if (data.type === 'blow' && Number.isFinite(data.v)) { p.blow = clamp(data.v, 0, 1); p.lastBlowAt = now(); }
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
      if (p) { p.offline = true; p.blow = 0; }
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
      if (on) for (const p of list()) p.blow = 0;
    },
    stop() { push.cancel(); m.stop(); },
  };
}

module.exports = { meta, create };
