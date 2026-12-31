// BANDEJA DE NIEVE: mantén el móvil completamente plano (pantalla hacia arriba) para acumular la nieve que cae.
// El otro bando hace de saboteador: retos reales en el salón (hacer reír, soplar, distraer sin tocar el móvil)
// y poderes desde su móvil (ráfagas de viento helado que empujan las bandejas y falsas alarmas que vibran).
// A cada ronda se cambian los papeles para que todos acumulen y saboteen.
const { now, clamp, pick, coalesce, roster, createMatch, mean, leader, plural, byTeams, evenSides } = require('./util');

const STEP_MS = 50, PUSH_MS = 85;
const SETUP_MS = 25000, SWITCH_MS = 4500;
const CHALLENGES = [
  '😂 ¡Hazles reír SIN tocarles ni empujarles!',
  '🌬️ ¡Sopla fuerte hacia su cara desde un paso!',
  '🐧 ¡Baila como un pingüino delante de ellos!',
  '🗣️ ¡Cuéntales el chiste más malo que sepas!',
  '📣 ¡Grita «¡SE CAE!» o «¡CUIDADO!» de golpe!',
  '👀 ¡Mírales fijamente haciendo muecas raras!',
  '🎶 ¡Canta un villancico desafinando a propósito!',
  '❓ ¡Hazles preguntas rápidas de matemáticas!',
  '🦖 ¡Imita un T-Rex intentando abrir un regalo!',
  '🎭 ¡Canta ópera dramática mirándoles a los ojos!',
  '🐒 ¡Imita un mono emocionado por la Navidad!',
  '🤫 ¡Susurra cosas rarísimas a un paso de distancia!',
  '🕺 ¡Haz tu peor paso de baile a cámara lenta!',
  '🥶 ¡Haz que tiriten fingiendo una ventisca polar!',
  '🎤 ¡Narra el partido como comentarista de fútbol!',
  '🐔 ¡Cacarea como una gallina al ritmo de Jingle Bells!',
  '🧙 ¡Lánzales un hechizo inventado con voz grave!',
  '🤖 ¡Muévete como un robot averiado frente a ellos!',
  '👏 ¡Aplaude sin parar gritando «¡OTRA, OTRA!»!',
  '🎅 ¡Imita la risa «JO JO JO» de Papá Noel sin parar!',
];
const FAKE_ORDERS = ['¡INCLINA A LA IZQUIERDA!', '¡PONLO DE PIE!', '¡GIRA EL MÓVIL YA!', '¡SUÉLTALO!', '¡INCLINA A LA DERECHA!'];

const meta = {
  id: 'bandeja-de-nieve', name: 'Bandeja de nieve', emoji: '❄️', minPlayers: 2, mode: 'equipos',
  time: { label: 'Cada turno', def: 30, list: [[20, '20 s'], [30, '30 s'], [45, '45 s'], [60, '1 min']], short: 'Turno' },
  rounds: { label: 'Turnos totales', def: 2, list: [2, 4, 6], short: 'Turnos' },
  description: 'Mantén el móvil plano boca arriba para acumular nieve mientras los rivales intentan desestabilizarte.',
  instructions: [
    '📱 Cuando te toque acumular: pon el móvil PLANO con la pantalla hacia arriba.',
    '❄️ Cuanto más plano esté, más nieve se acumula. ¡Si lo inclinas demasiado, resbala y se cae!',
    '😈 Cuando te toque sabotear: haz reír o distrae al rival en el salón (¡sin tocar su móvil!) y agita/pulsa para lanzarle ráfagas de viento y sustos.',
    '🔄 En cada turno se cambian los papeles. ¡Gana quien más nieve junte!',
  ],
};

function create(room, io, opts = {}) {
  const m = createMatch(io), teams = byTeams(room, opts);
  const TURN_MS = (opts.time || 30) * 1000, TOTAL = opts.rounds || 2;
  const base = teams ? roster(room) : evenSides(roster(room));
  const people = new Map(base.map(p => [p.id, {
    ...p, snow: 0, total: 0, deg: 0, gx: 0, gy: 0, spills: 0, sabotages: 0,
    windX: 0, windY: 0, windUntil: 0, scareUntil: 0, scareText: '', cdWind: 0, cdScare: 0,
    ready: !!p.bot, offline: !p.bot && room.players.get(p.id)?.connected === false, lastTiltAt: 0, lastSnowAt: 0, rest: false,
    botTarget: 0, botNext: 0,
  }]));
  const list = () => [...people.values()];

  let round = 0, carrierSide = 0, endAt = 0, challenge = '', challengeAt = 0, goldUntil = 0, last = 0, stepTimer = null, prepTimer = null;
  m.phase = 'prep';

  const carriers = () => list().filter(p => p.team === carrierSide);
  const saboteurs = () => list().filter(p => p.team !== carrierSide);
  const scores = () => teams && [0, 1].map(t => Math.round(mean(list().filter(p => p.team === t).map(p => p.total + p.snow))));
  const readyStats = () => {
    const humans = list().filter(p => {
      if (p.bot) return false;
      const rp = room.players.get(p.id);
      return rp?.moving || (!p.offline && rp?.connected !== false);
    });
    return { ready: humans.filter(p => p.ready).length, readyTotal: humans.length };
  };

  const hostState = (done = m.phase === 'finished') => {
    const t = now();
    return {
      id: meta.id, phase: done ? 'finished' : m.phase, startAt: m.startAt, endAt,
      round, total: TOTAL, carrierSide, challenge, gold: t < goldUntil,
      scores: scores(), teams, ...readyStats(),
      people: list().map(p => {
        const wOn = t < p.windUntil;
        const effX = p.gx + (wOn ? p.windX : 0), effY = p.gy + (wOn ? p.windY : 0);
        const effDeg = p.deg > 90 ? p.deg : Math.asin(clamp(Math.hypot(effX, effY), 0, 1)) * 180 / Math.PI;
        return {
          id: p.id, name: p.name, look: p.look, color: p.color, team: p.team,
          role: p.team === carrierSide ? 'carrier' : 'saboteur',
          snow: Math.round(p.snow), total: Math.round(p.total),
          deg: Math.round(effDeg), gx: +clamp(effX, -1, 1).toFixed(2), gy: +clamp(effY, -1, 1).toFixed(2),
          wind: wOn, scared: t < p.scareUntil, ready: p.ready,
          active: p.bot || (t - p.lastTiltAt < 1800), rest: p.rest,
        };
      }),
    };
  };
  const forPlayer = p => ({
    id: meta.id, setup: true, ready: p.ready, startAt: m.startAt, endAt, instructions: meta.instructions, secure: io.secureUrl(),
    phase: m.phase, round, total: TOTAL, role: p.team === carrierSide ? 'carrier' : 'saboteur',
    snow: Math.round(p.snow), totalSnow: Math.round(p.total), challenge, gold: now() < goldUntil,
    cdWind: p.cdWind, cdScare: p.cdScare, windUntil: p.windUntil, scareUntil: p.scareUntil,
    wx: p.windX, wy: p.windY, scareText: p.scareText,
    targets: carriers().map(c => ({ id: c.id, name: c.name })),
  });
  const pushHost = coalesce(() => io.toHost('game:state', hostState()), PUSH_MS);
  const syncPlayers = () => { for (const p of list()) io.toPlayer(p.id, 'game:event', { type: 'role', ...forPlayer(p) }); };

  const prepMs = readyStats().readyTotal > 0 ? SETUP_MS : 1500;
  endAt = now() + prepMs;
  io.toHost('game:start', hostState());
  for (const p of list()) io.toPlayer(p.id, 'game:start', forPlayer(p));
  prepTimer = m.after(prepMs, startRound);

  function checkReady() {
    if (m.phase !== 'prep') return;
    const { ready, readyTotal } = readyStats();
    if ((readyTotal > 0 && ready >= readyTotal) || !list().some(p => !p.bot)) {
      m.cancel(prepTimer); prepTimer = null;
      startRound();
    } else {
      pushHost();
    }
  }

  function startRound() {
    if (m.phase === 'finished') return;
    m.cancel(prepTimer); prepTimer = null;
    round++;
    carrierSide = (round - 1) % 2;
    m.phase = 'playing';
    const t = now();
    endAt = t + TURN_MS;
    last = t;
    challenge = pick(CHALLENGES);
    challengeAt = t + 9500;
    goldUntil = 0;
    for (const p of list()) {
      p.snow = 0; p.deg = 0; p.gx = 0; p.gy = 0; p.windX = 0; p.windY = 0; p.windUntil = 0; p.scareUntil = 0; p.scareText = ''; p.cdWind = 0; p.cdScare = 0; p.lastTiltAt = 0; p.spillCd = 0; p.rest = false;
    }
    pushHost.flush();
    syncPlayers();
    if (!stepTimer) stepTimer = m.every(STEP_MS, step);
  }

  function endRound() {
    if (m.phase !== 'playing') return;
    for (const p of carriers()) { p.total += p.snow; p.snow = 0; }
    if (round >= TOTAL) return finish();
    m.phase = 'switch';
    endAt = now() + SWITCH_MS;
    pushHost.flush();
    syncPlayers();
    m.after(SWITCH_MS, startRound);
  }

  function pickTarget(targetId, byLeader) {
    const cs = carriers();
    if (!cs.length) return null;
    if (typeof targetId === 'string') {
      const chosen = cs.find(c => c.id === targetId);
      if (chosen) return chosen;
    }
    const t = now();
    const activeCs = cs.filter(p => p.bot || (t - p.lastTiltAt < 1800));
    const pool = activeCs.length ? activeCs : cs;
    return byLeader ? [...pool].sort((a, b) => b.snow - a.snow)[0] : pick(pool);
  }

  function castWind(sab, targetId) {
    const t = now();
    if (m.phase !== 'playing' || sab.team === carrierSide || t < sab.cdWind) return;
    const target = pickTarget(targetId, true);
    if (!target) return;
    sab.cdWind = t + 3200;
    sab.sabotages++;
    const ang = Math.random() * Math.PI * 2;
    target.windX = Math.cos(ang) * 0.46;
    target.windY = Math.sin(ang) * 0.46;
    target.windUntil = t + 2100;
    io.toHost('game:event', { type: 'wind', by: sab.id, to: target.id, name: sab.name, toName: target.name });
    io.toPlayer(target.id, 'game:event', { type: 'wind', by: sab.name, until: target.windUntil, wx: target.windX, wy: target.windY });
    io.toPlayer(sab.id, 'game:event', { type: 'cd', kind: 'wind', until: sab.cdWind });
  }

  function castScare(sab, targetId) {
    const t = now();
    if (m.phase !== 'playing' || sab.team === carrierSide || t < sab.cdScare) return;
    const target = pickTarget(targetId, false);
    if (!target) return;
    sab.cdScare = t + 4500;
    sab.sabotages++;
    target.scareUntil = t + 2200;
    const text = pick(FAKE_ORDERS);
    target.scareText = text;
    io.toHost('game:event', { type: 'scare', by: sab.id, to: target.id, name: sab.name, toName: target.name });
    io.toPlayer(target.id, 'game:event', { type: 'scare', by: sab.name, text, until: target.scareUntil });
    io.toPlayer(sab.id, 'game:event', { type: 'cd', kind: 'scare', until: sab.cdScare });
  }

  function step() {
    if (m.phase !== 'playing') return;
    const t = now(), dt = Math.min(0.12, Math.max(0, (t - last) / 1000));
    last = t;
    if (t >= endAt) return endRound();
    if (t >= challengeAt) {
      const prev = challenge;
      challenge = pick(CHALLENGES.filter(c => c !== prev));
      challengeAt = t + 9500;
      io.toHost('game:event', { type: 'challenge', text: challenge });
      for (const p of saboteurs()) io.toPlayer(p.id, 'game:event', { type: 'challenge', text: challenge });
    }
    if (t > goldUntil + 6000 && Math.random() < dt * 0.14) {
      goldUntil = t + 4200;
      io.toHost('game:event', { type: 'gold', until: goldUntil });
      for (const p of carriers()) io.toPlayer(p.id, 'game:event', { type: 'gold', until: goldUntil });
    }
    const mult = t < goldUntil ? 2.2 : 1;

    for (const p of carriers()) {
      if (p.bot) {
        if (t > p.botNext) { p.botNext = t + 800 + Math.random() * 1400; p.botTarget = Math.random() < 0.18 ? 26 + Math.random() * 12 : Math.random() * 11; }
        p.deg += (p.botTarget - p.deg) * Math.min(1, dt * 4);
        p.gx = Math.sin(p.deg * Math.PI / 180) * 0.7; p.gy = Math.sin(p.deg * Math.PI / 180) * 0.5;
      }
      const active = p.bot || (t - p.lastTiltAt < 1800 && !p.rest); // apoyado en una mesa no acumula
      const wOn = t < p.windUntil;
      const effX = p.gx + (wOn ? p.windX : 0), effY = p.gy + (wOn ? p.windY : 0);
      const effDeg = p.deg > 90 ? p.deg : Math.asin(clamp(Math.hypot(effX, effY), 0, 1)) * 180 / Math.PI;
      if (effDeg <= 13) {
        if (active) p.snow += 24 * mult * dt;
      } else if (effDeg <= 24) {
        if (active) p.snow += 13 * mult * dt;
      } else {
        const spill = (effDeg - 22) * 1.45 * dt;
        const before = p.snow;
        p.snow = Math.max(0, p.snow - spill);
        if (before > 12 && spill > 1.2 && t >= (p.spillCd || 0)) { p.spillCd = t + 450; p.spills++; io.toHost('game:event', { type: 'spill', id: p.id }); }
      }
      if (!p.bot && t - p.lastSnowAt >= 320) {
        const sn = Math.round(p.snow), gd = t < goldUntil;
        if (sn !== p._sentSnow || gd !== p._sentGold) {
          p.lastSnowAt = t; p._sentSnow = sn; p._sentGold = gd;
          io.toPlayer(p.id, 'game:event', { type: 'snow', snow: sn, gold: gd });
        }
      }
    }
    for (const s of saboteurs()) {
      if (s.bot && Math.random() < dt * 0.45) (Math.random() < 0.65 ? castWind : castScare)(s);
    }
    pushHost();
  }

  function finish(winner = undefined) {
    if (m.phase === 'finished') return;
    pushHost.cancel();
    for (const p of list()) { p.total += p.snow; p.snow = 0; }
    const best = list().sort((a, b) => b.total - a.total)[0];
    m.finish(teams ? (winner !== undefined ? winner : leader(scores())) : null, {
      teams, sides: teams && scores(), unit: ' g',
      host: hostState(true), people,
      scoreOf: p => Math.round(p.total),
      note: best?.total ? `${best.name} acumuló ${Math.round(best.total)} g de nieve` : '',
      noteFor: id => { const p = people.get(id); return `${Math.round(p.total)} g de nieve acumulados · ${plural(p.sabotages, 'sabotaje', 'sabotajes')}`; },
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
      if (m.phase !== 'playing') return;
      if (data.type === 'tilt' && p.team === carrierSide && Number.isFinite(data.deg) && Number.isFinite(data.gx) && Number.isFinite(data.gy)) {
        p.deg = clamp(data.deg, 0, 180);
        p.gx = clamp(data.gx, -1, 1);
        p.gy = clamp(data.gy, -1, 1);
        p.lastTiltAt = now(); p.rest = !!data.rest;
      } else if (data.type === 'wind') castWind(p, data.to);
      else if (data.type === 'scare') castScare(p, data.to);
    },
    hostInput(data) {
      if (data?.type === 'begin' && m.phase === 'prep') startRound();
    },
    hostState: () => hostState(),
    playerState(id) {
      const p = people.get(id);
      if (!p || m.phase === 'finished') return null;
      p.offline = false;
      if (m.phase === 'prep') pushHost();
      return forPlayer(p);
    },
    offline(id) {
      const p = people.get(id);
      if (!p) return;
      p.offline = true;
      p.lastTiltAt = 0;
      checkReady();
    },
    leave(id) {
      const p = people.get(id);
      if (!p || m.phase === 'finished') return;
      people.delete(id);
      if (!list().some(o => o.team === p.team) || people.size < 2) {
        return m.phase === 'countdown' || m.phase === 'prep' ? (pushHost.cancel(), m.stop(), io.end(null)) : finish(teams ? 1 - p.team : null);
      }
      checkReady();
      pushHost();
    },
    stop() { pushHost.cancel(); m.stop(); },
  };
}

module.exports = { meta, create };
