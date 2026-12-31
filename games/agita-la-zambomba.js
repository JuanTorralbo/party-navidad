// RITMO Y ZAMBOMBA: agita el móvil con el acelerómetro siguiendo las órdenes de la tele:
// ¡AGITA! (suma puntos), ¡DOBLE RITMO! (vale doble), ¡ARRIBA! (levanta el móvil) y ¡ESTATUA! (quiéto o restas).
const { now, clamp, pick, coalesce, roster, createMatch, leader, plural, byTeams, teamTotals } = require('./util');
const { SERIES } = require('./options');

const STEP_MS = 60, PUSH_MS = 90, SETUP_MS = 25000;
const MEGA_CUE = { id: 'double', label: '🔥 ¡MEGA FINAL ×3!', color: '#ff5e7e', dur: [6000, 6000], mega: true };
const CUES = [
  { id: 'shake', label: '🥁 ¡AGITA A TOPE!', color: '#ffd166', dur: [4000, 5600] },
  { id: 'double', label: '⚡ ¡DOBLE RITMO!', color: '#ff8a3d', dur: [3200, 4600] },
  { id: 'freeze', label: '❄️ ¡ESTATUA! ¡QUIETOS!', color: '#7fd0ff', dur: [2600, 3600] },
  { id: 'up', label: '🙌 ¡MÓVIL ARRIBA!', color: '#57e38d', dur: [2800, 3800] },
];

const meta = {
  id: 'agita-la-zambomba', name: 'Ritmo y zambomba', emoji: '🥁', minPlayers: 2, mode: 'equipos',
  time: { label: 'Duración', def: 50, list: [[35, '35 s'], [50, '50 s'], [75, '1 min y cuarto'], [100, '1 min 40']] },
  rounds: SERIES,
  description: 'Agita el móvil al ritmo de la fiesta, súbelo al cielo y congélate cuando salga ¡Estatua!',
  instructions: [
    '🥁 Cuando salga «¡AGITA!», sacude el móvil con energía (¡sujétalo bien!).',
    '❄️ Cuando salga «¡ESTATUA!», quédate quieto: moverlo resta puntos.',
    '🙌 Cuando salga «¡MÓVIL ARRIBA!», pon el móvil vertical hacia el techo.',
    '⚡ ¡DOBLE RITMO! multiplica tus sacudidas por dos.',
  ],
};

function create(room, io, opts = {}) {
  const m = createMatch(io), teams = byTeams(room, opts), PLAY_MS = (opts.time || 50) * 1000;
  if (io.series?.n === 1) room.readyCache?.delete(meta.id);
  const cachedReady = io.series && io.series.n > 1 ? (room.readyCache?.get(meta.id) || null) : null;
  const people = new Map(roster(room).map(p => [p.id, {
    ...p, points: 0, energy: 0, gy: 0, shakes: 0, fouls: 0, upBonus: false, wasUp: false,
    lastShakeAt: 0, foulCd: 0, lastPtsSent: 0, lastPtsAt: 0,
    ready: !!p.bot || !!cachedReady?.has(p.id), offline: !p.bot && room.players.get(p.id)?.connected === false,
  }]));
  const list = () => [...people.values()];

  let endAt = 0, last = 0, cue = CUES[0], cueFrom = 0, cueUntil = 0, nextCue = null, prepTimer = null, fever = false, feverCd = 0, megaDone = false;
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
  const hostState = (done = m.phase === 'finished') => ({
    id: meta.id, phase: done ? 'finished' : m.phase, startAt: m.startAt, endAt, scores: scores(), teams, ...readyStats(), fever,
    cue: { id: cue.id, label: cue.label, color: cue.color, mega: !!cue.mega, from: cueFrom, until: cueUntil },
    people: list().map(p => ({ id: p.id, name: p.name, look: p.look, color: p.color, team: p.team, points: Math.round(p.points), energy: +p.energy.toFixed(2), gy: +p.gy.toFixed(2), up: p.upBonus, ready: p.ready })),
  });
  const forPlayer = p => ({
    id: meta.id, setup: true, ready: p.ready, startAt: m.startAt, endAt, instructions: meta.instructions, secure: io.secureUrl(),
    phase: m.phase, cue: { id: cue.id, label: cue.label, color: cue.color, mega: !!cue.mega, from: cueFrom, until: cueUntil },
    points: Math.round(p.points),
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
    last = now(); endAt = last + PLAY_MS;
    io.toPlayers('game:event', { type: 'phase', phase: 'playing', endAt });
    setCue(CUES[0], last);
    m.every(STEP_MS, step);
    push.flush();
  }

  function setCue(c, t) {
    cue = c; cueFrom = t;
    const [a, b] = c.dur;
    cueUntil = Math.min(endAt, t + a + Math.random() * (b - a));
    for (const p of list()) { p.upBonus = false; p.wasUp = p.gy > 0.72; }
    nextCue = pick(CUES.filter(x => x.id !== c.id));
    io.toHost('game:event', { type: 'cue', cue: { id: cue.id, label: cue.label, color: cue.color, mega: !!cue.mega, from: cueFrom, until: cueUntil } });
    io.toPlayers('game:event', { type: 'cue', cue: { id: cue.id, label: cue.label, color: cue.color, mega: !!cue.mega, from: cueFrom, until: cueUntil } });
  }

  function step() {
    if (m.phase !== 'playing') return;
    const t = now(), dt = Math.min(0.12, Math.max(0, (t - last) / 1000));
    last = t;
    if (t >= endAt) return finish();
    if (!megaDone && endAt - t <= 6200) {
      megaDone = true;
      setCue(MEGA_CUE, t);
    } else if (t >= cueUntil) {
      setCue(nextCue || pick(CUES), t);
    }

    const grace = t - cueFrom < 550; // 550ms de reacción justa al cambiar a ¡ESTATUA!
    const ps = list();
    const activeShakers = (cue.id === 'shake' || cue.id === 'double') ? ps.filter(p => p.energy > 0.48).length : 0;
    const prevFever = fever;
    fever = ps.length >= 2 && activeShakers >= Math.max(2, Math.ceil(ps.length * 0.75));
    if (fever && !prevFever && t >= feverCd) {
      feverCd = t + 5000;
      io.toHost('game:event', { type: 'fever' });
      io.toPlayers('game:event', { type: 'fever' });
    }
    for (const p of ps) {
      if (p.bot) {
        if (cue.id === 'shake' || cue.id === 'double') p.energy = 0.5 + Math.random() * 0.45;
        else if (cue.id === 'freeze') p.energy = Math.random() < 0.06 ? 0.45 : 0.02;
        else if (cue.id === 'up') {
          p.energy = t - cueFrom > 500 && Math.random() < 0.18 ? 0.35 : 0.08;
          p.gy = t - cueFrom > 500 && Math.random() < 0.9 ? 0.9 : 0.2;
        }
      } else if (cue.id === 'freeze' || t - p.lastShakeAt > 160) {
        p.energy *= Math.exp(-dt * (cue.id === 'freeze' ? 12 : 7));
      }

      if (cue.id === 'shake' || cue.id === 'double') {
        if (p.energy > 0.12) {
          const mult = (cue.mega ? 3 : cue.id === 'double' ? 2 : 1) * (fever ? 1.5 : 1);
          p.points += p.energy * 38 * mult * dt;
          if (p.energy > 0.45) p.shakes++;
        }
      } else if (cue.id === 'freeze' && !grace) {
        if (p.energy > 0.24) {
          p.points = Math.max(0, p.points - p.energy * 42 * dt);
          if (t >= p.foulCd) {
            p.foulCd = t + 650;
            p.fouls++;
            const pts = Math.round(p.points);
            p.lastPtsSent = pts; p.lastPtsAt = t;
            io.toHost('game:event', { type: 'foul', id: p.id });
            io.toPlayer(p.id, 'game:event', { type: 'foul', points: pts });
          }
        }
      } else if (cue.id === 'up') {
        if (p.gy < 0.55) p.wasUp = false;
        if (!p.upBonus && p.gy > 0.82 && (!p.wasUp || p.energy > 0.25)) {
          p.upBonus = true;
          p.points += 35;
          const pts = Math.round(p.points);
          p.lastPtsSent = pts; p.lastPtsAt = t;
          io.toHost('game:event', { type: 'up', id: p.id });
          io.toPlayer(p.id, 'game:event', { type: 'up', pts: 35, points: pts });
        }
      }

      const rounded = Math.round(p.points);
      if (!p.bot && rounded !== p.lastPtsSent && t - p.lastPtsAt >= 450) {
        p.lastPtsSent = rounded; p.lastPtsAt = t;
        io.toPlayer(p.id, 'game:event', { type: 'score', points: rounded });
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
      note: best?.points ? `${best.name} arrasó con ${Math.round(best.points)} puntos` : '',
      noteFor: id => { const p = people.get(id); return `${Math.round(p.points)} puntos · ${p.fouls ? plural(p.fouls, 'despiste en estatua', 'despistes en estatua') : '¡ni un fallo en estatua!'}`; },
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
      if (data.type === 'shake') {
        if (Number.isFinite(data.e)) {
          p.energy = clamp(data.e, 0, 1);
          p.lastShakeAt = now();
        }
        if (Number.isFinite(data.gy)) p.gy = clamp(data.gy, -1, 1);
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
      if (p) { p.offline = true; p.energy = 0; }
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
      if (on) { fever = false; for (const p of list()) p.energy = 0; }
    },
    stop() { push.cancel(); m.stop(); },
  };
}

module.exports = { meta, create };
