// GUERRA DE BOLAS DE NIEVE: arrastra como un tirachinas para apuntar y suelta para lanzar. Mientras
// apuntas asomas por encima del muro y te pueden dar; agachado eres intocable.
// Las bolas siguen una parábola exacta: la tele la dibuja sola a partir de la hora de lanzamiento.
const { now, clamp, pick, coalesce, roster, createMatch, leader, plural, byTeams, evenSides } = require('./util');

const W = 26;              // metros de campo
const G = 14;              // gravedad
const HAND = 1.9;          // altura desde la que sale la bola
const SUDDEN_MS = 20000;
const RELOAD_MS = 550, EXPOSED_MS = 380, FREEZE_MS = 1900, SAFE_MS = 900;
const REACH = 0.85;        // y lo que se adelanta la mano
const FORT = { back: 0.7, front: 0.8, h: 1.3 }; // muro de nieve de cada jugador (front = hacia el centro)
const SLEIGH = { every: 14000, first: 11000, dur: 6500, y: 10, r: 1.5, points: 30 };
const GIANT_AT = 4;        // entre bolazos dados y recibidos, los que dan una bola gigante
const STEP_MS = 16, HIT = 10;

const meta = {
  id: 'bolas-de-nieve', name: 'Guerra de bolas de nieve', emoji: '❄️', minPlayers: 2, mode: 'equipos',
  time: { label: 'Duración', def: 60, list: [[30, '30 s'], [60, '1 min'], [90, '1 min y medio'], [120, '2 min'], [180, '3 min']] }, rounds: { label: '¿Cuántas partidas?', def: 1, list: [1, 2, 3, 5, 7, 10], series: true },
  description: 'Apunta con el móvil como un tirachinas, lanza y agáchate a tiempo.',
  instructions: [
    '👆 Pon el dedo en el móvil y arrastra hacia atrás, como un tirachinas.',
    '🎯 Suelta para lanzar. Cuanto más arrastres, más fuerte.',
    '🧱 Mientras apuntas asomas la cabeza: ¡te pueden dar! Con el dedo fuera estás a cubierto.',
    '🧊 Si te dan, te quedas congelado un momento.',
    '☃️ Cada cuatro bolazos, dados o recibidos, te toca una bola gigante: ¡atraviesa los muros!',
    '🛷 Si pasa el trineo dorado, dale: vale el triple.',
  ],
};

const speedOf = p => 8 + 14 * p;

function create(room, io, opts = {}) {
  const m = createMatch(io), teams = byTeams(room, opts), DURATION_MS = (opts.time || 60) * 1000;
  const people = new Map();
  const count = [0, 0], slots = [0, 0];
  const all = teams ? roster(room) : evenSides(roster(room)); // cada cual para sí: dos trincheras parejas, pero los puntos son de cada uno
  all.forEach(p => count[p.team]++);
  for (const p of all) {
    const i = slots[p.team]++, n = count[p.team], gap = Math.min(2.7, 8.2 / Math.max(1, n)), x = 0.6 + (i + 0.5) * gap + (3 - Math.min(3, n)) * 0.7;
    people.set(p.id, { ...p, x: p.team ? W - x : x, up: false, a: p.team ? Math.PI - 0.7 : 0.7, p: 0, reloadAt: 0, downAt: Infinity, exposedUntil: 0, frozenUntil: 0, safeUntil: 0, points: 0, hits: 0, thrown: 0, taken: 0, charge: 0, giant: false });
  }
  const list = () => [...people.values()];
  // Con equipos desiguales, cada acierto del equipo pequeño vale más.
  const calcWorth = () => {
    const c = [0, 1].map(t => list().filter(p => p.team === t).length);
    return [0, 1].map(t => (!teams ? HIT : Math.round(HIT * Math.max(...c) / Math.max(1, c[t]))));
  };
  let worth = calcWorth();
  const scores = [0, 0], balls = new Map();
  let endAt = m.startAt + DURATION_MS, sudden = false, blizzard = false, nextBall = 1;
  const sleighs = []; // pasadas del trineo: { t0, dir }
  for (let t = SLEIGH.first, d = 1; t < DURATION_MS - 4000; t += SLEIGH.every, d = -d) sleighs.push({ t0: m.startAt + t, dir: d, gone: false });

  const aims = () => Object.fromEntries(list().map(p => [p.id, [p.up ? 1 : 0, +p.a.toFixed(3), +p.p.toFixed(3)]]));
  const state = () => ({ phase: m.phase, scores: teams ? scores : null, points: teams ? null : list().map(p => [p.id, p.points]), worth, endAt, sudden, blizzard, aims: aims() });
  const hostState = () => ({
    id: meta.id, startAt: m.startAt, width: W, g: G, hand: HAND, reach: REACH, fort: FORT, worth, sleigh: SLEIGH, sleighs,
    people: list().map(({ id, name, team, look, color, x, frozenUntil, giant }) => ({ id, name, team, look, color, x, frozenUntil, giant })), ...state(),
  });
  const push = coalesce(() => io.toHost('game:state', state()), 33);
  const toBoth = (p, ev) => { io.toHost('game:event', { ...ev, id: p.id }); io.toPlayer(p.id, 'game:event', ev); };

  io.toHost('game:start', hostState());
  for (const p of list()) io.toPlayer(p.id, 'game:start', { id: meta.id, startAt: m.startAt, instructions: meta.instructions, endAt, side: p.team });
  m.after(m.startAt - now(), () => {
    m.phase = 'playing'; push.flush();
    m.every(STEP_MS, step);
    for (const p of list()) if (p.bot) botTurn(p);
  });

  const sleighX = (s, t) => { const k = (t - s.t0) / SLEIGH.dur; return s.dir > 0 ? -3 + k * (W + 6) : W + 3 - k * (W + 6); };

  function setAim(p, a, power) {
    if (m.phase !== 'playing' || now() < p.frozenUntil || !Number.isFinite(a) || !Number.isFinite(power)) return;
    p.a = a; p.p = clamp(power, 0, 1);
    if (!p.up) { p.up = true; }
    p.downAt = Infinity;
    push();
  }
  function duck(p) { p.up = false; p.p = 0; p.downAt = Infinity; p.exposedUntil = 0; if (m.phase === 'playing') push(); }
  function playerDuck(p) {
    if (m.phase !== 'playing') return;
    if (now() < p.exposedUntil) { p.p = 0; p.downAt = p.exposedUntil; return push(); }
    duck(p);
  }

  function launch(p, a, power) {
    const t = now();
    if (m.phase !== 'playing' || t < p.frozenUntil) return;
    if (!Number.isFinite(a) || !Number.isFinite(power) || power < 0.08 || t < p.reloadAt) return playerDuck(p);
    const v = speedOf(clamp(power, 0, 1)), side = p.team ? -1 : 1;
    const ball = { n: nextBall++, owner: p.id, team: p.team, t0: t, x0: p.x + side * REACH, y0: HAND, vx: v * Math.cos(a), vy: v * Math.sin(a), last: t, big: p.giant };
    if (p.giant) { p.giant = false; p.charge = 0; }
    balls.set(ball.n, ball);
    p.thrown++; p.up = true; p.a = a; p.p = 0; p.reloadAt = t + RELOAD_MS; p.downAt = p.exposedUntil = t + EXPOSED_MS;
    const { n, owner, team, t0, x0, y0, vx, vy, big } = ball;
    io.toHost('game:event', { type: 'throw', ball: { n, owner, team, t0: Math.round(t0), x0: +x0.toFixed(2), y0: +y0.toFixed(2), vx: +vx.toFixed(2), vy: +vy.toFixed(2), big } });
    push.flush();
  }

  const at = (b, t) => { const s = (t - b.t0) / 1000; return [b.x0 + b.vx * s, b.y0 + b.vy * s - G * s * s / 2]; };
  const near = (x, y, cx, cy, r) => (x - cx) ** 2 + (y - cy) ** 2 < r * r;

  function step() {
    if (m.phase !== 'playing') return;
    const t = now();
    if (!blizzard && !sudden && DURATION_MS >= 30000 && endAt - t <= 15000) {
      blizzard = true;
      io.toHost('game:event', { type: 'blizzard' });
      io.toPlayers('game:event', { type: 'blizzard' });
      push();
    }
    for (const p of people.values()) if (t >= p.downAt) duck(p);
    for (const b of balls.values()) {
      if (m.phase !== 'playing') return;
      for (let k = b.last; k < t && balls.has(b.n) && m.phase === 'playing';) { k = Math.min(t, k + 8); collide(b, k); }
      b.last = t;
    }
    if (m.phase === 'playing' && t >= endAt) timeUp();
  }

  function charge(p) {
    if (!p || p.giant || ++p.charge < GIANT_AT) return;
    p.giant = true; toBoth(p, { type: 'giant' });
  }
  function endBall(b, how, x, y, t, extra) {
    balls.delete(b.n);
    io.toHost('game:event', { type: 'land', n: b.n, how, x: +x.toFixed(2), y: +y.toFixed(2), t: Math.round(t), ...extra });
  }
  function collide(b, t) {
    const sSec = (t - b.t0) / 1000;
    const x = b.x0 + b.vx * sSec, y = b.y0 + b.vy * sSec - G * sSec * sSec / 2;
    const owner = people.get(b.owner);
    let hitSleigh = null, passIdx = -1;
    for (let i = 0; i < sleighs.length; i++) {
      const s = sleighs[i];
      if (!s.gone && t >= s.t0 && t <= s.t0 + SLEIGH.dur) { hitSleigh = s; passIdx = i; break; }
    }
    if (hitSleigh && near(x, y, sleighX(hitSleigh, t), SLEIGH.y, SLEIGH.r)) { hitSleigh.gone = true; endBall(b, 'sleigh', x, y, t, { pass: passIdx }); return point(owner, b.team, Math.round(worth[b.team] * SLEIGH.points / HIT), 'sleigh'); }
    for (const p of people.values()) {
      const ahead = (x - p.x) * (p.team ? -1 : 1);
      const more = b.big ? 0.5 : 0, wall = y < FORT.h + more && ahead > -FORT.back && ahead < FORT.front;
      const struck = (p.up && (near(x, y, p.x, 2.25, 0.68 + more) || near(x, y, p.x, 1.6, 0.55 + more))) || (b.big && wall);
      if (p.team !== b.team && t > p.safeUntil && struck) {
        p.frozenUntil = t + FREEZE_MS; p.safeUntil = p.frozenUntil + SAFE_MS; p.taken++;
        duck(p); endBall(b, 'hit', x, y, t, { victim: p.id, big: b.big }); charge(p); charge(owner);
        toBoth(p, { type: 'frozen', until: p.frozenUntil, by: owner?.name || '' });
        return point(owner, b.team, worth[b.team] * (blizzard ? 2 : 1), 'hit');
      }
      if (!b.big && p.team !== b.team && y < FORT.h && ahead > -FORT.back && ahead < FORT.front) return endBall(b, 'wall', x, y, t);
    }
    if (y <= 0.05) return endBall(b, 'ground', x, y, t);
    if (x < -4 || x > W + 4) balls.delete(b.n);
  }

  function point(p, team, points, how) {
    scores[team] += points;
    if (p) { p.hits++; p.points += points; toBoth(p, { type: 'score', points, how }); }
    push.flush();
    if (sudden) finish();
  }

  function timeUp() {
    if (teams && scores[0] === scores[1] && !sudden) { // empate: el siguiente acierto gana
      sudden = true; endAt = now() + SUDDEN_MS; push.flush();
      io.toHost('game:event', { type: 'sudden' }); io.toPlayers('game:event', { type: 'sudden' });
      return;
    }
    finish();
  }
  function finish(winner = teams ? leader(scores) : null) {
    push.cancel();
    const best = list().sort((a, b) => b.hits - a.hits || a.taken - b.taken)[0];
    m.finish(winner, { teams, sides: teams && scores, host: state(), people, scoreOf: p => p.points * 10 - Math.min(9, p.taken), ptsOf: p => p.points, note: best?.hits ? `${best.name}, con ${plural(best.hits, 'acierto', 'aciertos')}` : '', noteFor: id => { const p = people.get(id); return `${plural(p.hits, 'acierto', 'aciertos')} de ${plural(p.thrown, 'bola', 'bolas')}`; } });
  }

  // Bots: se agachan, asoman, apuntan con algo de error y lanzan.
  function botTurn(p) {
    m.after(700 + Math.random() * 1900, () => {
      if (!people.has(p.id)) return;
      const foes = list().filter(o => o.team !== p.team);
      const exposed = foes.filter(o => o.up && now() >= o.safeUntil);
      const target = exposed.length && Math.random() < 0.7 ? pick(exposed) : (foes.length && pick(foes));
      if (!target || now() < p.frozenUntil) return botTurn(p);
      const power = 0.55 + Math.random() * 0.35, v = speedOf(power), dx = Math.abs(target.x - p.x) - REACH, dy = 2.1 - HAND;
      const disc = v ** 4 - G * (G * dx * dx + 2 * dy * v * v);
      const up = disc > 0 ? Math.atan((v * v - Math.sqrt(disc)) / (G * dx)) : 0.75;
      const tilt = up + (Math.random() + Math.random() - 1) * 0.09, a = p.team ? Math.PI - tilt : tilt;
      const hold = 350 + Math.random() * 500, t0 = now();
      const wobble = () => { const k = (now() - t0) / hold; if (k >= 1) { launch(p, a, power); return botTurn(p); } setAim(p, a + (1 - k) * 0.3 * Math.sin(k * 9), power * Math.min(1, 0.3 + k)); m.after(33, wobble); };
      wobble();
    });
  }

  return {
    input(id, data) {
      const p = people.get(id);
      if (!p) return;
      if (data?.type === 'aim') setAim(p, data.a, data.p);
      else if (data?.type === 'throw') launch(p, data.a, data.p);
      else if (data?.type === 'duck') playerDuck(p);
    },
    hostState,
    playerState: id => {
      const p = people.get(id);
      return p && m.phase !== 'finished' ? { id: meta.id, startAt: m.startAt, instructions: meta.instructions, endAt, side: p.team, giant: p.giant, frozenUntil: p.frozenUntil } : null;
    },
    leave(id) {
      const p = people.get(id);
      if (!p || m.phase === 'finished') return;
      people.delete(id);
      io.toHost('game:event', { type: 'leave', id });
      if (!list().some(o => o.team === p.team)) return m.phase === 'playing' ? finish(teams ? 1 - p.team : null) : (push.cancel(), m.stop(), io.end(null));
      if (teams) { worth = calcWorth(); push(); }
    },
    pause(on) {
      if (!on) return;
      let any = false;
      for (const p of people.values()) {
        if (p.up) { playerDuck(p); any = true; }
      }
      if (any && m.phase === 'playing') push.flush();
    },
    stop() { push.cancel(); m.stop(); },
  };
}

module.exports = { meta, create };
