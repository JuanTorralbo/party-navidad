// KARTS DE NAVIDAD: carrera en la que cada móvil es un volante. Al girarlo, gira el kart.
// El servidor lleva la física a 60 pasos por segundo y manda una foto a la tele cada 33 ms; la tele
// sigue desde esa foto con la misma física (kart-track.js) hasta la hora exacta a la que dibuja. En el
// móvil, además, usa su propio volante: el kart responde al momento aunque la conexión vaya lenta.
// Quien no tiene el volante listo, o pierde la conexión, sigue en piloto automático hasta que vuelve.
const { now, clamp, pick, shuffle, coalesce, roster, createMatch, plural, byTeams } = require('./util');
const { TRACKS, buildTrack, wrap, step: physics, DT, VMAX } = require('../public/js/kart-track');

const TICK = 1000 / 60, SNAP_EVERY = 2;
const SETUP_MS = 120000, REST_MS = 30000, GO_MS = 5000;  // preparar volantes; con la mitad lista, se espera poco más
const TAIL_MS = 25000;                  // duración máxima; margen tras llegar el primero
const RADIUS = 1.25, SILENT_MS = 1200;                   // tamaño del kart; sin noticias del móvil = automático
const ROLL_MS = 700, ROLL_TICKS = 45, QUIET_MS = 350;     // hasta cuándo se corrige un giro que llega tarde; silencio antes de soltar el volante
const PRIZE = [15, 12, 10, 8, 7, 6, 5, 4, 3, 2, 1, 1];      // puntos por puesto: con ellos se decide por equipos
const ITEMS = { turbo: 1700, nieve: 0, carbon: 0, estrella: 5000 };

const meta = {
  id: 'karts', name: 'Karts de Navidad', emoji: '🏎️', minPlayers: 2, maxPlayers: 12, free: true, dots: true, mode: 'solo',
  time: { label: 'Tiempo máximo', def: 0, list: [[0, 'Sin prisa'], [2, '2 min'], [3, '3 min'], [5, '5 min']], short: 'Como mucho' }, rounds: { label: '¿Cuántas vueltas?', def: 3, list: [1, 2, 3, 5, 7, 10], short: 'Vueltas' },
  description: 'Carrera de karts: tu móvil es el volante. ¡Gíralo para conducir!',
  choiceLabel: 'Circuito',
  choices: [{ id: 'sorpresa', name: '🎲 Sorpresa' }, ...Object.entries(TRACKS).map(([id, t]) => ({ id, name: t.name }))],
  instructions: [
    '🏎️ Tu móvil es el volante: cógelo tumbado con las dos manos y gíralo para conducir.',
    '⚡ El kart acelera solo. Frena en las curvas cerradas con el botón izquierdo.',
    '🎁 Pasa por los regalos para coger un objeto y lánzalo con el botón derecho.',
    '❄️ La bola de nieve persigue al de delante, el carbón se queda detrás y la estrella te hace invencible.',
    '🏁 Gana quien cruce primero la meta.',
  ],
};

const TRACK_CACHE = new Map();
function getTrack(id) {
  let t = TRACK_CACHE.get(id);
  if (!t) { t = buildTrack(id); TRACK_CACHE.set(id, t); }
  return t;
}

function create(room, io, opts = {}) {
  const LAPS = opts.rounds || 3, CAP_MS = opts.time ? opts.time * 60000 : 60000 * LAPS + 30000, teams = byTeams(room, opts);
  const m = createMatch(io);
  const trackId = Object.hasOwn(TRACKS, opts.choice) ? opts.choice : pick(Object.keys(TRACKS));
  const T = getTrack(trackId);
  const karts = shuffle(roster(room)).slice(0, 12).map((p, n) => ({
    ...p, n, ready: p.bot ? 'bot' : '', wheel: 0, brake: false, wheels: [], log: [], dirty: Infinity, heard: 0, item: '', itemAt: 0, useAt: 0,
    x: 0, z: 0, h: 0, d: 0, v: 0, st: 0, yaw: 0, i: 0, s: 0, lat: 0, prog: 0, lap: 1, place: n + 1, best: 0, lapAt: 0, time: 0, hits: 0,
    boost: 0, star: 0, spin: 0, safe: 0, off: false, wrongAt: 0, stuckAt: 0, wrong: false, wallAt: 0, line: 0, lineAt: 0, skill: 0.89 + Math.random() * 0.08, gone: false,
  }));
  const people = new Map(karts.map(p => [p.id, p]));
  let activeKarts = karts.slice();
  const racing = () => activeKarts;
  const boxes = T.boxes.map(b => ({ ...b, back: 0 }));
  let balls = [], coals = [], serial = 0, simT = 0, ticks = 0, endAt = 0, rest = null, finished = 0;
  m.phase = 'setup'; m.startAt = now() + SETUP_MS;

  // Parrilla de dos en dos, detrás de la línea.
  karts.forEach((p, n) => {
    const s = -5 - Math.floor(n / 2) * 5.5 - (n % 2) * 2.4, lat = n % 2 ? 2.6 : -2.6, q = T.point(s, lat);
    Object.assign(p, { x: q.x, z: q.z, h: q.h, d: q.h, i: q.i, s: ((s % T.L) + T.L) % T.L, lat, prog: s, line: n % 2 ? 0.35 : -0.35 });
  });

  const auto = (p, t = simT || now()) => p.bot || p.time > 0 || !p.ready || t - p.heard > SILENT_MS;
  const person = (p, t = now()) => ({ id: p.id, n: p.n, name: p.name, look: p.look, color: p.color, team: p.team, bot: p.bot, ready: p.ready, place: p.place, lap: p.lap, item: p.item, time: p.time, gone: p.gone, away: !p.bot && !p.time && auto(p, t) });
  const hostState = () => { const t = simT || now(); return { id: meta.id, phase: m.phase, startAt: m.startAt, endAt, track: trackId, laps: LAPS, secure: !!io.secureUrl(), people: karts.map(p => person(p, t)), snap: snapshot(t), boxes: boxes.map(b => (b.back > simT ? 0 : 1)) }; };
  const forPlayer = p => ({
    id: meta.id, setup: true, phase: m.phase, startAt: m.startAt, instructions: meta.instructions, secure: io.secureUrl(),
    ready: p.ready, laps: LAPS, track: T.name, ...hud(p),
  });
  const hud = (p, t = simT || now()) => ({ place: p.place, of: activeKarts.length, lap: p.lap, item: p.item, time: p.time, wrong: p.wrong, auto: !p.time && auto(p, t) });
  const push = () => io.toHost('game:state', hostState());
  const push2 = coalesce(push, 90);
  const tell = (p, d) => { if (!p.bot) io.toPlayer(p.id, 'game:event', d); };
  // El móvil solo recibe algo cuando le cambia el puesto, la vuelta o el objeto.
  const told = new Map();
  function report() {
    let any = false;
    for (const p of racing()) {
      const d = hud(p), key = `${d.place}|${d.of}|${d.lap}|${d.item}|${d.time}|${d.wrong ? 1 : 0}|${d.auto ? 1 : 0}`;
      if (told.get(p.id) !== key) { told.set(p.id, key); any = true; tell(p, { type: 'hud', ...d }); }
    }
    if (any) push2();
  }
  const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
  function snapshot(t = simT || now()) {
    return {
      t: Math.round(t),
      k: karts.map(p => {
        const ai = auto(p, t);
        return [r2(p.x), r2(p.z), r3(p.h), r3(p.d), r2(p.v), r3(p.yaw), r2(p.st), (p.spin > simT ? 1 : 0) | (p.boost > simT ? 2 : 0) | (p.star > simT ? 4 : 0) | (p.off ? 8 : 0) | (p.wrong ? 16 : 0) | (p.brake && !ai ? 32 : 0) | (p.gone ? 64 : 0) | (ai ? 128 : 0), r2(p.prog)];
      }),
      b: balls.map(b => [b.n, r2(b.x), r2(b.z), r3(b.h)]), c: coals.map(c => [c.n, r2(c.x), r2(c.z)]),
    };
  }

  io.toHost('game:start', hostState());
  for (const p of karts) io.toPlayer(p.id, 'game:start', forPlayer(p));

  // ---------- Preparación: cada cual coge su volante, y en la tele se ve girar ----------
  m.after(SETUP_MS, begin);
  if (karts.every(p => p.bot)) m.after(1500, begin);
  const wheels = m.every(66, () => { if (m.phase === 'setup') io.toHost('game:event', { type: 'wheels', w: karts.map(p => r2(p.wheel)) }); });
  let readyTimer = null;
  function checkReady() {
    if (m.phase !== 'setup') return;
    const humans = racing().filter(p => !p.bot && room.players.get(p.id)?.connected !== false);
    const ok = humans.filter(p => p.ready).length;
    if (!humans.length || ok === humans.length) {
      if (!readyTimer) readyTimer = m.after(1200, () => {
        readyTimer = null;
        const cur = racing().filter(p => !p.bot && room.players.get(p.id)?.connected !== false);
        if (!cur.length || cur.every(p => p.ready)) begin();
      });
      return;
    }
    if (readyTimer) { m.cancel(readyTimer); readyTimer = null; }
    if (!rest && ok * 2 >= humans.length) rest = m.after(REST_MS, begin);
  }
  function begin() {
    if (m.phase !== 'setup') return;
    m.cancel(wheels); m.cancel(readyTimer); readyTimer = null;
    m.phase = 'countdown'; m.startAt = now() + GO_MS; endAt = m.startAt + CAP_MS;
    io.toHost('game:start', hostState()); io.toPlayers('game:event', { type: 'go', startAt: m.startAt });
    m.after(GO_MS, () => {
      m.phase = 'playing'; simT = now(); karts.forEach(p => { p.lapAt = simT; p.stuckAt = simT; });
      push(); m.every(16, run);
    });
  }

  // ---------- Física ----------
  function run() {
    const t = now(); let n = 0;
    if (t - simT > 400) simT = t - 400; // el equipo se ha dormido un momento: no se recupera de golpe
    for (const p of karts) if (p.dirty < Infinity) replay(p);
    while (simT + TICK <= t && m.phase === 'playing' && n++ < 30) { simT += TICK; step(); }
  }
  function step() {
    ticks++;
    const all = racing(), lead = Math.max(...all.map(p => p.prog));
    for (const p of all) move(p, lead);
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) bump(all[i], all[j]);
    things(all);
    for (const p of all) if (!p.bot && p.log.length) { const e = p.log[p.log.length - 1]; e.dx = p.x - e.x; e.dz = p.z - e.z; e.dv = p.v - e.v; e.after = keep(p); }
    if (ticks % 6 === 0) { rank(); report(); }
    if (ticks % SNAP_EVERY === 0) io.toHost('game:event', { type: 'snap', ...snapshot(simT) });
    if (simT > endAt) finish();
  }

  function move(p, lead) {
    const ai = auto(p, simT), spin = p.spin > simT, star = p.star > simT, boost = p.boost > simT;
    let want = 0, brake = false, gas = 1;
    if (ai) ({ want, brake, gas } = drive(p)); else ({ want, brake } = wheelAt(p, simT));
    // Con mucha ventaja se corre un pelín menos y muy atrás un poco más: así todos siguen en la carrera.
    const gap = (lead - p.prog) / T.L, help = lead === p.prog ? 0.985 : 1 + clamp(gap * 0.3, 0, 0.08), ctl = { want, brake, gas, help, boost, star, spin, done: p.time > 0, ai };
    const hard = physics(T, p, ctl);
    if (!p.bot) { p.log.push({ t: simT, ctl, x: p.x, z: p.z, v: p.v }); if (p.log.length > ROLL_TICKS) p.log.shift(); }
    if (hard > 5 && simT - p.wallAt > 500) { p.wallAt = simT; io.toHost('game:event', { type: 'wall', n: p.n, k: r2(hard / VMAX) }); tell(p, { type: 'bump' }); }

    // Al revés o atascado: se le vuelve a colocar mirando adelante.
    if (p.time) return;
    const back = Math.cos(p.h - T.S[p.i].h) < -0.25 && !spin;
    if (!back) p.wrongAt = 0; else if (!p.wrongAt) p.wrongAt = simT;
    p.wrong = back && simT - p.wrongAt > 500;
    if (p.v > 3 || p.brake || spin) p.stuckAt = simT;
    if (back && simT - p.wrongAt > 2600 || simT - p.stuckAt > 2000) place(p);

    if (p.prog >= p.lap * T.L) {
      const lap = simT - p.lapAt; p.lapAt = simT; p.best = p.best ? Math.min(p.best, lap) : lap;
      if (p.lap >= LAPS) return cross(p);
      p.lap++;
      const final = p.lap === LAPS;
      io.toHost('game:event', { type: 'lap', n: p.n, lap: p.lap, final }); tell(p, { type: 'lap', lap: p.lap, final });
    }
  }

  // ---------- Giros que llegan tarde ----------
  // Cada giro trae la hora a la que se hizo. Si la conexión lo retrasa, el kart de esa persona vuelve a ese
  // momento y repite el camino con el giro ya puesto: un parón corto de la red no le saca de la pista.
  function wheelAt(p, t) {
    const w = p.wheels; let i = w.length - 1; while (i > 0 && w[i].t > t) i--;
    const e = w[i]; if (!e || e.t > t) return { want: 0, brake: false };
    const late = t - e.t - QUIET_MS; // sin noticias, el volante se suelta poco a poco en vez de quedarse girado
    return late <= 0 ? { want: e.a, brake: e.b } : { want: e.a * Math.max(0, 1 - late / 300), brake: false };
  }
  const keep = p => [p.x, p.z, p.h, p.d, p.v, p.st, p.yaw, p.i, p.s, p.lat, p.prog, p.off];
  function restore(p, a) {
    p.x = a[0]; p.z = a[1]; p.h = a[2]; p.d = a[3]; p.v = a[4]; p.st = a[5];
    p.yaw = a[6]; p.i = a[7]; p.s = a[8]; p.lat = a[9]; p.prog = a[10]; p.off = a[11];
  }
  function replay(p) {
    const from = p.dirty; p.dirty = Infinity; const { log } = p;
    let j = log.findIndex(e => e.t >= from); if (j < 0) return; if (j === 0) j = 1; // el primero no tiene estado anterior
    if (j >= log.length || p.time) return;
    restore(p, log[j - 1].after);
    for (; j < log.length; j++) {
      const e = log[j], c = e.ctl; if (!c.ai) { const w = wheelAt(p, e.t); c.want = w.want; c.brake = w.brake; }
      physics(T, p, c); e.x = p.x; e.z = p.z; e.v = p.v;
      p.x += e.dx; p.z += e.dz; p.v = Math.max(0, p.v + e.dv); e.after = keep(p); // empujones y turbos, como fueron
    }
  }
  function place(p) {
    const q = T.point(p.s, clamp(p.lat, -3, 3));
    Object.assign(p, { x: q.x, z: q.z, h: q.h, d: q.h, v: 7, wrongAt: 0, wrong: false, stuckAt: simT, safe: simT + 1500, log: [], off: false });
    io.toHost('game:event', { type: 'reset', n: p.n });
  }
  function bump(a, b) {
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01, over = RADIUS * 2 - d;
    if (over <= 0) return;
    const ux = dx / d, uz = dz / d, wa = b.star > simT ? 1 : a.star > simT ? 0 : 0.5;
    a.x -= ux * over * wa; a.z -= uz * over * wa; b.x += ux * over * (1 - wa); b.z += uz * over * (1 - wa);
    const rel = (Math.sin(a.d) * a.v - Math.sin(b.d) * b.v) * ux + (Math.cos(a.d) * a.v - Math.cos(b.d) * b.v) * uz;
    if (rel <= 0) return;
    if (a.star > simT) return hurt(b, a, 'estrella'); if (b.star > simT) return hurt(a, b, 'estrella');
    // Un toque por detrás empuja al de delante y frena al de atrás; de lado, solo separa.
    const fa = Math.sin(a.d) * ux + Math.cos(a.d) * uz, fb = Math.sin(b.d) * ux + Math.cos(b.d) * uz;
    a.v = Math.max(0, a.v - rel * 0.45 * Math.max(0, fa)); b.v = clamp(b.v + rel * 0.45 * Math.max(0, fb), 0, VMAX * 1.5);
    if (rel > 3 && simT - Math.max(a.wallAt, b.wallAt) > 400) { a.wallAt = b.wallAt = simT; io.toHost('game:event', { type: 'touch', n: a.n, o: b.n }); tell(a, { type: 'bump' }); tell(b, { type: 'bump' }); }
  }

  // ---------- Objetos ----------
  function hurt(p, by, how) {
    if (p.star > simT || p.safe > simT || p.time) return false;
    p.spin = simT + 1100; p.safe = simT + 2600; p.boost = 0; p.stuckAt = simT + 1100; if (by && by !== p) by.hits++;
    io.toHost('game:event', { type: 'hit', n: p.n, by: by ? by.n : -1, how }); tell(p, { type: 'hit', how, by: by && by !== p ? by.name : '' });
    if (by && by !== p) tell(by, { type: 'struck', name: p.name });
    return true;
  }
  function things(all) {
    for (const p of all) {
      if (p.time) continue;
      for (const pad of T.pads) if (p.boost < simT + 300 && Math.abs(p.lat - pad.lat) < 2.4 && Math.abs(wrap((p.s - pad.s) / T.L * Math.PI * 2)) * T.L / Math.PI / 2 < 2.6) speed(p, 1100);
      if (!p.item) for (let k = 0; k < boxes.length; k++) {
        const b = boxes[k];
        if (b.back > simT || Math.abs(b.x - p.x) > 1.9 || Math.abs(b.z - p.z) > 1.9) continue;
        b.back = simT + 5000; p.item = draw(p); p.itemAt = simT; p.useAt = simT + 900 + Math.random() * 5000;
        io.toHost('game:event', { type: 'box', n: p.n, b: k, item: p.item }); tell(p, { type: 'item', item: p.item }); break;
      }
      if (p.item && auto(p, simT) && simT > p.useAt) use(p);
    }
    for (const b of balls) {
      const target = b.to >= 0 ? karts[b.to] : null;
      b.s += 46 * DT;
      const near = target && !target.gone && target.prog - b.s < 9;
      if (near) { // ya lo tiene cerca: va derecha a por él
        const a = Math.atan2(target.x - b.x, target.z - b.z); b.h = a; b.x += Math.sin(a) * 46 * DT; b.z += Math.cos(a) * 46 * DT; b.s = Math.min(b.s, target.prog);
      } else { b.lat += ((target ? target.lat : 0) - b.lat) * 1.5 * DT; const q = T.point(b.s, b.lat); b.x = q.x; b.z = q.z; b.h = q.h; }
      for (const p of all) if (p.n !== b.by && !p.time && (!teams || p.team !== karts[b.by]?.team) && Math.hypot(p.x - b.x, p.z - b.z) < 1.9) { hurt(p, karts[b.by], 'nieve'); b.dead = true; io.toHost('game:event', { type: 'splat', x: r2(b.x), z: r2(b.z) }); break; }
      if (simT > b.until) b.dead = true;
    }
    for (const c of coals) for (const p of all) if ((p.n !== c.by || simT > c.at + 900) && (!teams || p.n === c.by || p.team !== karts[c.by]?.team) && Math.hypot(p.x - c.x, p.z - c.z) < 1.7 && !p.time) { c.dead = true; hurt(p, karts[c.by], 'carbon'); break; }
    if (balls.some(b => b.dead)) balls = balls.filter(b => !b.dead);
    if (coals.some(c => c.dead || simT > c.at + 45000)) coals = coals.filter(c => !c.dead && simT <= c.at + 45000);
  }
  function speed(p, ms) {
    const fresh = p.boost < simT, prevV = p.v;
    p.boost = simT + ms; p.v = Math.max(p.v, 20);
    if (p.log.length && p.log[p.log.length - 1].after) { const last = p.log[p.log.length - 1]; last.dv += p.v - prevV; last.after = keep(p); }
    if (fresh) { io.toHost('game:event', { type: 'boost', n: p.n }); tell(p, { type: 'boost' }); }
  }
  // A quien va detrás le tocan objetos mejores.
  function draw(p) {
    const q = racing().length > 1 ? (p.place - 1) / (racing().length - 1) : 0.5, bag = { turbo: 2 + q * 3, nieve: q ? 2.5 : 0, carbon: 3 - q * 2.4, estrella: q > 0.45 ? q * 1.6 : 0 };
    let r = Math.random() * Object.values(bag).reduce((a, b) => a + b, 0);
    for (const [k, w] of Object.entries(bag)) if ((r -= w) <= 0) return k;
    return 'turbo';
  }
  function use(p) {
    if (!p.item || m.phase !== 'playing' || p.time || p.spin > simT || simT - p.itemAt < 350) return;
    const it = p.item; p.item = '';
    if (it === 'turbo') speed(p, ITEMS.turbo);
    else if (it === 'estrella') { p.star = simT + ITEMS.estrella; }
    else if (it === 'carbon') { const x = p.x - Math.sin(p.h) * 2.9, z = p.z - Math.cos(p.h) * 2.9; coals.push({ n: ++serial, by: p.n, x, z, at: simT }); }
    else {
      const ahead = racing().filter(o => o !== p && !o.time && (!teams || o.team !== p.team) && o.prog > p.prog && o.prog - p.prog < 170).sort((a, b) => a.prog - b.prog)[0];
      balls.push({ n: ++serial, by: p.n, to: ahead ? ahead.n : -1, s: p.prog + 2.5, lat: p.lat, x: p.x, z: p.z, h: p.h, until: simT + 5000 });
    }
    io.toHost('game:event', { type: 'use', n: p.n, item: it }); tell(p, { type: 'used', item: it }); report();
  }

  // ---------- Piloto automático: bots, quien ya ha llegado y quien no tiene el volante listo ----------
  function drive(p) {
    if (simT > p.lineAt) { p.lineAt = simT + 1500 + Math.random() * 3000; p.line = clamp(p.line + (Math.random() - 0.5) * 0.9, -0.6, 0.6); }
    const far = T.point(p.s + 6 + p.v * 0.5, p.line * T.S[p.i].w);
    let lat = 0; for (const c of coals) { const q = T.where(c.x, c.z, p.i); if (q.s - p.s > 1 && q.s - p.s < 20 && Math.abs(q.lat - p.lat) < 2.2) lat = q.lat > p.lat ? -1 : 1; }
    const want = clamp(wrap(p.h - Math.atan2(far.x - p.x, far.z - p.z)) * 2.3 + lat * 0.5, -1, 1);
    let k = 0; for (let j = 2; j < 13; j++) k = Math.max(k, Math.abs(T.S[(p.i + j) % T.N].k));
    const safe = Math.min(VMAX * 1.5, 1.32 / Math.max(k, 0.01));
    return { want, brake: p.v > safe + 2.5, gas: p.bot ? p.skill : p.time ? 1 : 0.86 };
  }

  // ---------- Puestos y final ----------
  function rank() {
    const order = racing().sort((a, b) => (a.time && b.time ? a.time - b.time : a.time ? -1 : b.time ? 1 : b.prog - a.prog));
    order.forEach((p, k) => { p.place = k + 1; });
    return order;
  }
  function cross(p) {
    p.time = Math.max(1, simT - m.startAt); p.item = ''; finished++; rank(); report();
    io.toHost('game:event', { type: 'goal', n: p.n, place: p.place, time: p.time }); tell(p, { type: 'goal', place: p.place, time: p.time });
    if (finished === 1) endAt = Math.min(endAt, simT + TAIL_MS);
    checkEnd(); push2();
  }
  function checkEnd() { // si ya han llegado todas las personas, no hay que esperar a los bots
    const left = racing().filter(p => !p.time), humans = racing().some(p => !p.bot);
    if (!left.length || humans && left.every(p => p.bot)) endAt = Math.min(endAt, simT + 2500);
  }
  const clock = ms => `${ms / 60000 | 0}:${String((ms / 1000 % 60).toFixed(1)).padStart(4, '0')}`;
  function finish(winner = undefined) {
    if (m.phase === 'finished') return;
    push2.cancel();
    const order = rank(), n = order.length, win = order[0];
    m.finish(winner, {
      teams, ptsOf: p => PRIZE[p.place - 1] || 1, people: new Map(order.map(p => [p.id, p])), host: { ...hostState(), phase: 'finished', plainNote: true }, scoreOf: p => (teams ? PRIZE[p.place - 1] || 1 : n - p.place + 1),
      note: win?.time ? `${win.name} gana en ${clock(win.time)}` : '',
      noteFor: id => { const p = people.get(id); return `${p.time ? `Tiempo: ${clock(p.time)}` : `Vuelta ${p.lap} de ${LAPS}`}${p.best ? ` · Mejor vuelta: ${clock(p.best)}` : ''}${p.hits ? ` · ${plural(p.hits, 'golpe dado', 'golpes dados')}` : ''}`; },
    });
  }

  return {
    input(id, data) {
      const p = people.get(id);
      if (!p || p.gone || p.bot) return;
      if (data.type === 'w' && Number.isFinite(data.a)) {
        const t = now(), w = p.wheels, last = w.length ? w[w.length - 1].t : 0;
        const prevW = p.wheel, prevB = p.brake;
        p.heard = t; p.wheel = clamp(data.a, -1, 1); p.brake = !!data.b;
        const at = Number.isFinite(data.t) ? clamp(data.t, t - ROLL_MS, t) : t;
        if (w.length && at <= last) w[w.length - 1] = { t: last, a: p.wheel, b: p.brake };
        else w.push({ t: at, a: p.wheel, b: p.brake });
        while (w.length > 90 || (w.length > 2 && w[1].t < t - 1500)) w.shift();
        // Solo forzamos rollback si el paquete llega del pasado y realmente cambió el giro o el freno.
        if (simT && at < simT && (p.wheel !== prevW || p.brake !== prevB)) p.dirty = Math.min(p.dirty, at);
      }
      else if (data.type === 'item') { const t = now(); p.heard = t; if (!auto(p, t)) use(p); }
      else if (data.type === 'ready' && ['giro', 'dedo'].includes(data.how)) { p.heard = now(); p.ready = data.how; push(); checkReady(); }
      else if (data.type === 'unready' && m.phase === 'setup') { p.ready = ''; if (readyTimer) { m.cancel(readyTimer); readyTimer = null; } push(); }
    },
    hostInput(data) { if (data.type === 'begin') begin(); }, // «Empezar ya»: sin esperar a quien falte
    hostState,
    playerState: id => (people.has(id) && !people.get(id).gone && m.phase !== 'finished' ? forPlayer(people.get(id)) : null),
    offline() { checkReady(); },
    leave(id) {
      const p = people.get(id);
      if (!p || p.gone || m.phase === 'finished') return;
      p.gone = true;
      activeKarts = karts.filter(k => !k.gone);
      if (teams ? !racing().some(o => o.team === p.team) : racing().length < 2) return m.phase === 'playing' ? finish(teams ? 1 - p.team : null) : (push2.cancel(), m.stop(), io.end(null));
      rank(); push(); checkReady(); if (m.phase === 'playing') { report(); checkEnd(); }
    },
    pause(on) {
      if (!on) return;
      const t = now();
      for (const p of karts) {
        if (p.brake) {
          p.brake = false;
          if (p.wheels.length) {
            const last = p.wheels[p.wheels.length - 1];
            if (last.b) p.wheels.push({ t: Math.max(last.t + 0.01, t), a: p.wheel, b: false });
          }
        }
      }
    },
    stop() { push2.cancel(); m.stop(); },
  };
}

module.exports = { meta, create };
