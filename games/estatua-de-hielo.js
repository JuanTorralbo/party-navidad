// ESTATUAS DE HIELO: la tele propone una postura física real en el salón y luego hay que quedarse
// congelado como una estatua: el acelerómetro/giroscopio mide el menor temblor del móvil.
const { now, clamp, pick, shuffle, coalesce, roster, createMatch, leader, plural, byTeams, teamTotals } = require('./util');

const STEP_MS = 60, PUSH_MS = 90;
const SETUP_MS = 25000, POSE_MS = 5000, RESULT_MS = 3500;
const SAB_TIPS = [
  '😂 ¡Haz reír a los congelados SIN tocarles!',
  '👀 ¡Ponte delante y haz tu peor mueca!',
  '🎶 ¡Canta un villancico con voz de ardilla!',
  '🗣️ ¡Suelta un chiste malísimo en voz alta!',
  '🕺 ¡Baila ridículo justo delante de quien aguanta!',
];
const POSES = [
  '🦩 ¡A la pata coja con el móvil en una mano!',
  '🙆 ¡Brazo completamente estirado al frente!',
  '👑 ¡Sujeta el móvil apoyado sobre tu cabeza!',
  '🤏 ¡Sujeta el móvil solo con dos dedos!',
  '🏋️ ¡En media sentadilla con el móvil en la palma!',
  '🙈 ¡Ojos cerrados y móvil quieto frente al pecho!',
  '✋ ¡Móvil en equilibrio sobre el dorso de la mano!',
  '🕺 ¡De puntillas con el móvil en alto!',
  '🤖 ¡Posición de robot con ambos codos doblados!',
  '🧘 ¡Sentado en el suelo con el móvil sobre la rodilla!',
  '🦸 ¡Pose de superhéroe con una mano en la cintura!',
  '✈️ ¡Un brazo en cruz como un avión y el otro con el móvil!',
  '🗽 ¡Estatua de la Libertad con el móvil hacia el techo!',
  '🤸 ¡Inclinado hacia delante con una pierna atrás!',
  '🙏 ¡Manos juntas rezando con el móvil entre las palmas!',
  '💪 ¡Sacando bola con el móvil apoyado en el hombro!',
  '🩰 ¡Pose de bailarina con los talones juntos!',
  '🕵️ ¡Agachado como un espía mirando a un lado!',
  '🦒 ¡Cuello estirado y móvil pegado a la barbilla!',
  '🎸 ¡Pose de estrella de rock con rodillas flexionadas!',
];

const meta = {
  id: 'estatua-de-hielo', name: 'Estatuas de hielo', emoji: '🧊', minPlayers: 2, mode: 'solo',
  time: { label: 'Duración congelados', def: 12, list: [[8, '8 s'], [12, '12 s'], [16, '16 s'], [22, '22 s']], short: 'Aguante' },
  rounds: { label: 'Posturas', def: 4, list: [3, 4, 5, 7], short: 'Posturas' },
  description: 'Adopta posturas locas en el salón y quédate inmóvil como una estatua de hielo sin que tiemble el móvil.',
  instructions: [
    '🕺 La tele dirá una postura física divertida (tienes 5 s para colocarte).',
    '🧊 Al sonar la señal, ¡NO MUEVAS EL MÓVIL ni un milímetro!',
    '💥 El sensor detecta temblores y giros: si se agrieta tu bloque de hielo, pierdes la ronda.',
    '🏆 Quien más quieto aguante se lleva la máxima puntuación.',
  ],
};

function create(room, io, opts = {}) {
  const m = createMatch(io), teams = byTeams(room, opts);
  const HOLD_MS = (opts.time || 12) * 1000, TOTAL = opts.rounds || 4;
  const people = new Map(roster(room).map(p => [p.id, {
    ...p, points: 0, hp: 100, broken: false, tremor: 0, survived: 0, gained: 0, lastAt: 0, lastHpSent: 100, lastHpAt: 0, booCd: 0, sabTip: '', lastBooBy: null, lastBooAt: 0,
    ready: !!p.bot, offline: !p.bot && room.players.get(p.id)?.connected === false,
  }]));
  const list = () => [...people.values()];
  const poses = shuffle(POSES).slice(0, TOTAL);

  let round = 0, pose = '', from = now(), until = from, last = 0, stepTimer = null, phaseTimer = null, prepTimer = null;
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
    id: meta.id, phase: done ? 'finished' : m.phase, startAt: m.startAt,
    round, total: TOTAL, pose, from, until, scores: scores(), teams, ...readyStats(),
    people: list().map(p => ({ id: p.id, name: p.name, look: p.look, color: p.color, team: p.team, points: Math.round(p.points), hp: Math.round(p.hp), broken: p.broken, tremor: +p.tremor.toFixed(2), gained: p.gained, ready: p.ready })),
  });
  const forPlayer = p => ({
    id: meta.id, setup: true, ready: p.ready, startAt: m.startAt, instructions: meta.instructions, secure: io.secureUrl(),
    phase: m.phase, round, total: TOTAL, pose, from, until, hp: Math.round(p.hp), broken: p.broken, points: Math.round(p.points), gained: p.gained, booCd: p.booCd, sabTip: p.sabTip,
  });
  const push = coalesce(() => io.toHost('game:state', hostState()), PUSH_MS);
  const syncAll = () => { push.flush(); for (const p of list()) io.toPlayer(p.id, 'game:event', { type: 'state', ...forPlayer(p) }); };

  const prepMs = readyStats().readyTotal > 0 ? SETUP_MS : 1500;
  from = now(); until = from + prepMs;
  io.toHost('game:start', hostState());
  for (const p of list()) io.toPlayer(p.id, 'game:start', forPlayer(p));
  prepTimer = m.after(prepMs, startPose);

  function checkReady() {
    if (m.phase !== 'prep') return;
    const { ready, readyTotal } = readyStats();
    if ((readyTotal > 0 && ready >= readyTotal) || !list().some(p => !p.bot)) {
      m.cancel(prepTimer); prepTimer = null;
      startPose();
    } else {
      push();
    }
  }

  function startPose() {
    if (m.phase === 'finished') return;
    m.cancel(prepTimer); prepTimer = null;
    if (round >= TOTAL) return finish();
    pose = poses[round++];
    m.phase = 'pose'; from = now(); until = from + POSE_MS;
    for (const p of list()) { p.hp = 100; p.broken = false; p.tremor = 0; p.gained = 0; p.booCd = 0; p.sabTip = ''; p.lastBooBy = null; p.lastBooAt = 0; }
    syncAll();
    phaseTimer = m.after(POSE_MS, startHold);
  }

  function startHold() {
    if (m.phase !== 'pose') return;
    m.phase = 'hold'; from = now(); until = from + HOLD_MS; last = from;
    for (const p of list()) { p.tremor = 0; p.lastAt = 0; p.lastHpSent = 100; p.lastHpAt = from; }
    syncAll();
    if (!stepTimer) stepTimer = m.every(STEP_MS, step);
    phaseTimer = m.after(HOLD_MS, endHold);
  }

  function crackPlayer(p, t) {
    p.broken = true; p.sabTip = pick(SAB_TIPS);
    io.toHost('game:event', { type: 'crack', id: p.id });
    io.toPlayer(p.id, 'game:event', { type: 'crack', sabTip: p.sabTip });
    if (p.lastBooBy && t - p.lastBooAt <= 2500) {
      const sab = people.get(p.lastBooBy);
      if (sab && sab.id !== p.id && (!teams || sab.team !== p.team)) {
        sab.points += 40;
        io.toHost('game:event', { type: 'booHit', by: sab.id, byName: sab.name, to: p.id, toName: p.name, pts: 40 });
        io.toPlayer(sab.id, 'game:event', { type: 'booHit', toName: p.name, pts: 40, points: Math.round(sab.points) });
      }
    }
  }

  function step() {
    if (m.phase !== 'hold') return;
    const t = now(), dt = Math.min(0.12, Math.max(0, (t - last) / 1000));
    last = t;
    if (t >= until) return endHold();

    const holdElapsed = t - from;
    let aliveCount = 0;
    for (const p of list()) {
      if (p.broken) continue;
      if (p.bot) {
        p.tremor = Math.random() < 0.08 ? 0.35 + Math.random() * 0.4 : Math.random() * 0.1;
      } else {
        if (holdElapsed > 1500 && (p.offline || t - p.lastAt > 1500)) {
          p.tremor = Math.max(p.tremor, 0.35);
          p.hp = Math.max(0, p.hp - 22 * dt);
          if (p.hp <= 0) { crackPlayer(p, t); continue; }
          if (!p.bot && Math.round(p.hp) !== p.lastHpSent && t - p.lastHpAt >= 180) {
            p.lastHpSent = Math.round(p.hp); p.lastHpAt = t;
            io.toPlayer(p.id, 'game:event', { type: 'hp', hp: p.lastHpSent });
          }
          aliveCount++;
          continue;
        }
        if (t - p.lastAt > 450) p.tremor *= Math.exp(-dt * 5);
      }
      if (holdElapsed >= 350 && p.tremor > 0.11) {
        p.hp = Math.max(0, p.hp - (p.tremor - 0.1) * 105 * dt);
        if (p.hp <= 0) { crackPlayer(p, t); continue; }
      }
      if (!p.bot && Math.round(p.hp) !== p.lastHpSent && t - p.lastHpAt >= 180) {
        p.lastHpSent = Math.round(p.hp); p.lastHpAt = t;
        io.toPlayer(p.id, 'game:event', { type: 'hp', hp: p.lastHpSent });
      }
      aliveCount++;
    }
    push();
    if (aliveCount === 0) endHold();
  }

  function endHold() {
    if (m.phase !== 'hold') return;
    m.cancel(phaseTimer);
    if (stepTimer) { m.cancel(stepTimer); stepTimer = null; }
    for (const p of list()) {
      if (!p.broken) {
        p.survived++;
        p.gained = Math.round(120 + p.hp * 2.5);
        p.points += p.gained;
      } else {
        p.gained = 0;
      }
    }
    m.phase = 'result'; from = now(); until = from + RESULT_MS;
    syncAll();
    phaseTimer = m.after(RESULT_MS, round >= TOTAL ? finish : startPose);
  }

  function finish(winner = undefined) {
    if (m.phase === 'finished') return;
    push.cancel(); m.cancel(phaseTimer); m.cancel(prepTimer);
    const best = list().sort((a, b) => b.points - a.points)[0];
    m.finish(teams ? (winner !== undefined ? winner : leader(scores())) : null, {
      teams, sides: scores(), host: hostState(true), people,
      scoreOf: p => Math.round(p.points),
      note: best?.survived ? `${best.name} aguantó ${plural(best.survived, 'postura', 'posturas')} sin romperse` : '',
      noteFor: id => { const p = people.get(id); return `${plural(p.survived, 'estatua intacta', 'estatuas intactas')}, ${Math.round(p.points)} puntos`; },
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
      if (m.phase !== 'hold') return;
      if (data.type === 'boo' && p.broken) {
        const t = now();
        if (t < p.booCd) return;
        const alive = list().filter(o => !o.broken && o.id !== p.id && (!teams || o.team !== p.team));
        if (!alive.length) return;
        p.booCd = t + 4000;
        const target = pick(alive);
        target.lastBooBy = p.id; target.lastBooAt = t;
        io.toHost('game:event', { type: 'boo', by: p.name, to: target.id, toName: target.name });
        io.toPlayer(target.id, 'game:event', { type: 'boo', by: p.name });
        io.toPlayer(p.id, 'game:event', { type: 'booCd', until: p.booCd });
        return;
      }
      if (p.broken) return;
      if (data.type === 'tremor' && Number.isFinite(data.v)) {
        p.tremor = clamp(data.v, 0, 1);
        p.lastAt = now();
      }
    },
    hostInput(data) {
      if (data?.type === 'begin' && m.phase === 'prep') startPose();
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
      if (p) p.offline = true;
      checkReady();
    },
    leave(id) {
      const p = people.get(id);
      if (!p || m.phase === 'finished') return;
      people.delete(id);
      if (teams ? !list().some(o => o.team === p.team) : people.size < 2) {
        return m.phase === 'countdown' || m.phase === 'prep' ? (push.cancel(), m.stop(), io.end(null)) : finish(teams ? 1 - p.team : null);
      }
      io.toHost('game:state', hostState());
      checkReady();
    },
    pause(on) {
      if (on) for (const p of list()) p.tremor = 0;
    },
    stop() { push.cancel(); m.stop(); },
  };
}

module.exports = { meta, create };
