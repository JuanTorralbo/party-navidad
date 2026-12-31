// CARRERA DE RENOS en la tele: dos pistas, un trineo por equipo tirado por sus jugadores.
// La posición se calcula en cada fotograma con la hora del servidor a partir del último estado
// (distancia + velocidad), así el movimiento va fluido y sin el retraso de la red.
const JUMP_HEIGHT = 1.6; // metros
const SNOW_SPRITE = glowSprite([[0, 'rgba(255,255,255,.95)'], [0.5, 'rgba(235,245,255,.6)'], [1, 'rgba(220,238,255,0)']], 32);
const RACE_GOLD = glowSprite([[0, 'rgba(255,242,175,.95)'], [0.45, 'rgba(255,204,70,.55)'], [1, 'rgba(255,190,40,0)']], 48);
const LANES = [
  { sky: { top: '#1a1038', mid: '#4a2552', low: '#a3566b', aurora: ['#ff7ab0', '#c06bff', '#ffa25e'], seed: 4 }, far: ['#5b3a63', '#c98fa5'], near: ['#3d2b52', '#83597f'], pine: ['#2a2444', 'rgba(244,214,230,.6)'], snow: ['#f7e6ee', '#b792b4'] },
  { sky: { top: '#061a2e', mid: '#0e4152', low: '#3f8f8c', aurora: ['#3dffb0', '#4fd2ff', '#a7ff7a'], seed: 12 }, far: ['#2a5f70', '#95cfd0'], near: ['#17475a', '#4f8f9a'], pine: ['#0c3440', 'rgba(210,244,238,.6)'], snow: ['#eafaf6', '#86b7bd'] },
];

class RaceView {
  constructor() { this.particles = []; }
  resize(W, H, k) { this.W = W; this.H = H; this.k = k; if (this.s) this.build(); }

  start(s) {
    this.s = s; this.phase = s.phase; this.points = s.points; this.coast = false; this.turboAt = []; this.particles.length = 0;
    this.runners = new Map(s.runners.map(r => [r.id, { ...r, takeoff: -1e9, trippedAt: -1e9, flashAt: -1e9, perfect: false }]));
    this.bumps = [new Map(), new Map()]; // obstáculo -> cuándo lo golpearon
    this.teams = s.teams.map(t => ({ d: t.d, v: t.v, magic: t.m || 0, glow: t.m || 0, turbo: t.u || 0, t: s.t, err: 0, pos: t.d }));
    this.size = [0, 1].map(i => Math.max(1, ...s.runners.filter(r => r.team === i).map(r => r.slot + 1)));
    this.build();
  }

  build() { // capas fijas, una vez por tamaño
    const { W, H, k } = this, n = Math.max(...this.size), train = n * this.s.gap + 4.5;
    this.view = Math.max(29, train + 17);       // metros visibles
    this.m = W / this.view;                      // píxeles por metro
    this.leadX = (train + 1.2) * this.m;
    const lh = this.lh = H / 2, gy = this.gy = lh * 0.8;
    this.layers = LANES.map((c, i) => ({
      sky: layer(W, gy + 4, k, x => drawSky(x, W, gy, c.sky)),
      far: layer(W, lh * 0.5, k, x => drawRidge(x, W, lh * 0.42, lh * 0.34, c.far[0], c.far[1], 31 + i)),
      near: layer(W, lh * 0.45, k, x => {
        drawRidge(x, W, lh * 0.4, lh * 0.16, c.near[0], c.near[1], 47 + i);
        const r = seeded(60 + i);
        for (let j = 0; j < 30; j++) { const h = lh * (0.13 + r() * 0.18); drawPine(x, h * 0.3 + r() * (W - h * 0.6), lh * (0.39 + r() * 0.04), h, ...c.pine); }
        drawCabin(x, W * (0.3 + 0.35 * i), lh * 0.42, lh * 0.13);
      }),
      ground: layer(W, lh - gy + lh * 0.06, k, x => {
        const h = lh - gy + lh * 0.06, g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, c.snow[0]); g.addColorStop(1, c.snow[1]);
        const wave = u => lh * 0.02 + Math.sin(u * TAU * 3) * lh * 0.008 + Math.sin(u * TAU * 7 + 1) * lh * 0.005;
        x.fillStyle = g; x.beginPath(); x.moveTo(0, h); for (let j = 0; j <= W; j += 8) x.lineTo(j, wave(j / W)); x.lineTo(W, wave(1)); x.lineTo(W, h); x.fill();
        const r = seeded(80 + i);
        for (let j = 0; j < 90; j++) { const y = lh * 0.07 + r() * (h - lh * 0.07), w = W * (0.008 + r() * 0.03), px = w + r() * (W - w * 2); x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.5)' : 'rgba(90,90,140,.1)'; x.beginPath(); x.ellipse(px, y, w, 2 + r() * 2.5, 0, 0, TAU); x.fill(); }
        x.fillStyle = 'rgba(80,80,130,.16)'; x.fillRect(0, lh * 0.055, W, 3); x.fillRect(0, lh * 0.078, W, 4); // huellas del trineo
      }),
    }));
    const m = this.m;
    this.sleighs = [0, 1].map(t => layer(4.8 * m, 3.6 * m, k, x => { x.scale(m, m); x.translate(2.4, 3.3); drawSleigh(x, t); }));
    this.obstacles = [0, 1, 2, 3].map(type => layer(2 * m, 1.7 * m, k, x => { x.scale(m, m); x.translate(1, 1.5); drawObstacle(x, type); }));
    this.finish = layer(3.4 * m, 5.4 * m, k, x => { x.scale(m, m); x.translate(1.7, 5.2); x.scale(0.82, 0.82); drawFinish(x); });
    const fs = clamp(m * 0.36, 13, 26);
    for (const r of this.runners.values()) r.tag = nameTag(r.name, runnerColor(r.color), fs, this.k);
    this.hudBase = null;
  }

  state(s) {
    this.phase = s.phase;
    if (s.points) this.points = s.points;
    s.teams.forEach((t, i) => {
      const me = this.teams[i], shown = me.pos;
      me.d = t.d; me.v = t.v; me.t = s.t; me.magic = t.m || 0; me.turbo = t.u || 0;
      me.err = shown - this.predict(me); // la corrección se reparte en ~80 ms, sin saltos
      if (Math.abs(me.err) > 4) me.err = 0;
    });
  }
  predict(t) { return t.d + t.v * clamp(viewNow() - t.t, 0, 300 + displayLag) / 1000; }

  event(e) {
    if (e.type === 'turbo') {
      this.turboAt = this.turboAt || []; this.turboAt[e.team] = performance.now();
      Stage.flash('#ffd166', 0.18);
      if (this.W && this.lh) Stage.burst(this.leadX || this.W * 0.4, e.team * this.lh + this.gy - this.m * 1.2, ['#ffd166', '#fff5cc', '#ffffff'], 22, 6);
      Sound.sleigh(); return;
    }
    const r = this.runners.get(e.id);
    if (!r) return;
    if (e.type === 'leave') { this.runners.delete(e.id); return; }
    if (e.type === 'jump') { r.takeoff = e.t; this.burst(r, 5, 2); Sound.jump(); }
    if (e.type === 'clear') { r.flashAt = performance.now(); r.perfect = e.perfect; if (e.perfect) this.sparkle(r); Sound.clear(e.perfect); }
    if (e.type === 'hit') { r.trippedAt = performance.now(); r.takeoff = -1e9; this.bumps[r.team].set(e.index, performance.now()); this.burst(r, 22, 5); Stage.shake(0.45); Sound.crash(); }
  }
  over(s) { this.state(s); this.phase = 'finished'; this.coast = true; this.winner = s.sled ?? s.winner; if (this.winner === 0 || this.winner === 1) this.confetti(this.winner); else { this.confetti(0); this.confetti(1); } }

  runnerX(r) { return this.leadX - r.slot * this.s.gap * this.m; }
  burst(r, n, power) {
    const m = this.m, px = this.runnerX(r), py = r.team * this.lh + this.gy;
    for (let i = 0; i < n; i++) this.particles.push({ x: px + (Math.random() - 0.3) * m, y: py, vx: (Math.random() - 0.75) * power * m, vy: -Math.random() * power * m * 0.9, g: 9 * m, r: m * (0.07 + Math.random() * 0.12), life: 1, decay: 1.6 });
  }
  sparkle(r) {
    const m = this.m, px = this.runnerX(r), py = r.team * this.lh + this.gy - 1.5 * m;
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * TAU, v = (1.5 + Math.random() * 3.5) * m;
      this.particles.push({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.8 * m, g: 4 * m, r: m * (0.14 + Math.random() * 0.14), life: 1, decay: 1.8, gold: true });
    }
  }
  confetti(team) {
    for (let i = 0; i < 150; i++) this.particles.push({ x: Math.random() * this.W, y: team * this.lh - Math.random() * this.lh * 0.5, vx: (Math.random() - 0.5) * 120, vy: 90 + Math.random() * 170, g: 0, r: 5 + Math.random() * 6, life: 1.4, decay: 0.32, color: RUNNER_COLORS[i % 8], rot: Math.random() * TAU, lane: team });
  }

  frame(x, dt) {
    const s = dt / 1000, now = performance.now();
    this.teams.forEach(t => {
      if (this.coast) { t.v = ease(t.v, 0, dt, 1100); t.pos += t.v * s; return; } // deslizarse tras la meta
      t.err = ease(t.err, 0, dt, 80); t.pos = Math.max(t.pos, this.predict(t) + t.err);
    });
    for (let i = 0; i < 2; i++) { x.save(); x.beginPath(); x.rect(0, i * this.lh, this.W, this.lh); x.clip(); x.translate(0, i * this.lh); this.lane(x, i, now, s, dt); x.restore(); }
    advance(this.particles, p => { p.vy += p.g * s; p.x += p.vx * s; p.y += p.vy * s; p.life -= p.decay * s; });
    for (const p of this.particles) {
      x.globalAlpha = clamp(p.life);
      if (p.color) { if (p.y < p.lane * this.lh || p.y > (p.lane + 1) * this.lh) continue; x.save(); x.translate(p.x, p.y); x.rotate(p.rot + now * 0.004); x.fillStyle = p.color; x.fillRect(-p.r / 2, -p.r, p.r, p.r * 2 * Math.abs(Math.cos(now * 0.005 + p.rot))); x.restore(); }
      else stamp(x, p.gold ? RACE_GOLD : SNOW_SPRITE, p.x, p.y, p.r);
    }
    x.globalAlpha = 1;
    x.fillStyle = '#0b0a18'; x.fillRect(0, this.lh - 3, this.W, 6);
    this.hud(x);
  }

  scroll(x, img, y, h, offset) {
    // Redondeado a píxel real: con fracciones se ve una costura entre las dos copias.
    const W = this.W, o = Math.round((((offset % W) + W) % W) * this.k) / this.k;
    x.drawImage(img, -o, y, W, h); if (o > 0) x.drawImage(img, W - o, y, W, h);
  }

  lane(x, i, now, s, dt) {
    const { W, lh, gy, m } = this, L = this.layers[i], T = this.teams[i], pos = T.pos, moving = T.v > 0.4 && this.phase !== 'countdown';
    x.drawImage(L.sky, 0, 0, W, gy + 4);
    this.scroll(x, L.far, gy - lh * 0.42, lh * 0.5, pos * m * 0.08);
    this.scroll(x, L.near, gy - lh * 0.41, lh * 0.45, pos * m * 0.28);
    this.scroll(x, L.ground, gy - lh * 0.05, lh - gy + lh * 0.06, pos * m);
    if (moving && T.v > 9.8) { // líneas suaves de velocidad cuando el trineo va lanzado
      x.fillStyle = `rgba(255,255,255,${clamp((T.v - 9.8) / 8, 0, 0.22)})`;
      for (let k = 0; k < 7; k++) { const lx = W - (((pos * m * 1.9 + k * W * 0.19) % (W + 160)) + W + 160) % (W + 160); x.fillRect(lx, lh * (0.14 + k * 0.095), 70 + (k % 3) * 45, 2.5); }
    }

    const at = d => this.leadX + (d - pos) * m;
    const fx = at(this.s.length);
    if (fx < W + 3 * m && fx > -3 * m) x.drawImage(this.finish, fx - 1.7 * m, gy - 5.2 * m, 3.4 * m, 5.4 * m);
    this.s.course.forEach((d, j) => {
      const px = at(d); if (px < -2 * m || px > W + 2 * m) return;
      const since = now - (this.bumps[i].get(j) ?? -1e9), shake = since < 450 ? Math.sin(since * 0.045) * 0.22 * (1 - since / 450) : 0;
      x.fillStyle = 'rgba(50,40,90,.22)'; x.beginPath(); x.ellipse(px, gy + 0.04 * m, 0.95 * m, 0.14 * m, 0, 0, TAU); x.fill();
      x.save(); x.translate(px, gy); x.rotate(shake); x.drawImage(this.obstacles[(j * 7 + 3) % 4], -m, -1.5 * m, 2 * m, 1.7 * m); x.restore();
    });

    if (this._lanesSz !== this.runners.size) {
      this._lanesSz = this.runners.size;
      this._lanes = [0, 1].map(ti => [...this.runners.values()].filter(r => r.team === ti).sort((a, b) => b.slot - a.slot));
      this._leads = this._lanes.map(arr => arr.length ? arr[arr.length - 1].slot : 0);
    }
    const mine = this._lanes[i];
    const server = viewNow();
    for (const r of mine) {
      const p = (server - r.takeoff) / this.s.jumpMs;
      r.air = p >= 0 && p < 1 ? p : null; r.y = r.air === null ? 0 : JUMP_HEIGHT * 4 * p * (1 - p);
    }
    // Trineo y riendas
    const sx = this.leadX - this.size[i] * this.s.gap * m - 0.9 * m, bob = moving ? Math.sin(pos * 1.7) * 0.05 * m : 0;
    x.fillStyle = 'rgba(50,40,90,.25)'; x.beginPath(); x.ellipse(sx, gy + 0.05 * m, 2.1 * m, 0.18 * m, 0, 0, TAU); x.fill();
    x.strokeStyle = '#8f1f2e'; x.lineWidth = Math.max(2, 0.05 * m); x.beginPath(); x.moveTo(sx + 1.2 * m, gy - 1.5 * m + bob);
    for (const r of mine) { const px = this.runnerX(r); x.quadraticCurveTo(px - 1.3 * m, gy - (1.0 + r.y) * m, px + 0.55 * m, gy - (1.45 + r.y) * m); }
    x.stroke();
    x.drawImage(this.sleighs[i], sx - 2.4 * m, gy - 3.3 * m + bob, 4.8 * m, 3.6 * m);

    const turbo = moving && server < T.turbo;
    if (turbo && Math.random() < s * 60) this.particles.push({ x: sx - 1.4 * m, y: i * lh + gy - (0.4 + Math.random() * 1.6) * m, vx: -(2 + Math.random() * 5) * m, vy: (Math.random() - 0.6) * 1.4 * m, g: 1.2 * m, r: m * (0.12 + Math.random() * 0.2), life: 1, decay: 1.5, gold: true });
    this.magic(x, i, T, turbo ? (T.turbo - server) / 3000 : 0, dt);
    const lead = this._leads[i];
    for (const r of mine) {
      const px = this.runnerX(r), tripped = now - r.trippedAt < 420, y = gy - r.y * m;
      const k = 1 - 0.4 * r.y / JUMP_HEIGHT;
      x.fillStyle = 'rgba(50,40,90,.28)'; x.beginPath(); x.ellipse(px, gy + 0.04 * m, 1.05 * m * k, 0.14 * m * k, 0, 0, TAU); x.fill();
      const pose = tripped ? { trip: true } : r.air !== null ? { air: r.air } : { run: moving ? pos / 3.3 + r.slot * 0.37 : null };
      const img = reindeerSprite(m * this.k, { color: runnerColor(r.color), number: r.slot + 1, red: r.slot === lead }, pose);
      x.drawImage(img, px - SPRITE.ox * m, y - SPRITE.oy * m, SPRITE.w * m, SPRITE.h * m);
      if (moving && r.air === null && Math.random() < s * 14) this.particles.push({ x: px - 0.6 * m, y: i * lh + gy, vx: -T.v * m * 0.25, vy: -Math.random() * 1.6 * m, g: 7 * m, r: m * (0.04 + Math.random() * 0.07), life: 1, decay: 2.4 });
    }
    for (const r of mine) { // etiquetas por encima de todo
      const px = this.runnerX(r) + 0.5 * m, ty = gy - (r.y + 3.05 + (this.m < 58 && r.slot % 2 ? 0.75 : 0)) * m - r.tag.h;
      x.drawImage(r.tag.c, px - r.tag.w / 2, ty, r.tag.w, r.tag.h);
      const since = now - r.flashAt;
      if (since < 650 || now - r.trippedAt < 650) {
        const bad = now - r.trippedAt < 650, q = (bad ? now - r.trippedAt : since) / 650;
        x.globalAlpha = 1 - q * q; x.font = `900 ${0.5 * m}px ui-rounded,system-ui,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
        x.lineWidth = 0.1 * m; x.strokeStyle = 'rgba(20,10,30,.8)'; x.fillStyle = bad ? '#ff8f97' : r.perfect ? '#ffd166' : '#fff';
        const text = bad ? '¡Ay!' : r.perfect ? '¡Perfecto!' : '¡Bien!'; x.strokeText(text, px, ty - (0.15 + q * 0.5) * m); x.fillText(text, px, ty - (0.15 + q * 0.5) * m); x.globalAlpha = 1;
      }
    }
  }

  // Barra de magia de cada trineo, arriba a la izquierda de su pista.
  magic(x, i, T, turbo, dt) {
    const u = this.H / 1080, px = 34 * u, py = (i === 0 && this.s.teamed === false ? 72 : 30) * u, w = 330 * u, h = 30 * u, since = performance.now() - (this.turboAt?.[i] ?? -1e9);
    T.glow = ease(T.glow, turbo || T.magic, dt, 75);
    x.fillStyle = 'rgba(12,10,28,.6)'; x.beginPath(); x.roundRect(px, py, w, h, h / 2); x.fill();
    const len = clamp(T.glow) * (w - 8 * u); if (len > h * 0.6) { x.fillStyle = turbo ? '#fff0a8' : '#ffc93d'; x.beginPath(); x.roundRect(px + 4 * u, py + 4 * u, len, h - 8 * u, h / 2); x.fill(); }
    x.font = `800 ${22 * u}px ${FONT}`; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(turbo ? '✨ ¡Turbo!' : '✨ Magia', px + w + 14 * u, py + h / 2);
    if (since < 1300) outlined(x, '¡TURBO MÁGICO!', this.W * 0.72, this.lh * 0.3, this.lh * 0.13, '#ffd166', clamp((1300 - since) / 400));
  }
  hud(x) {
    const { W, H } = this, u = H / 1080, w = W * 0.62, px = (W - w) / 2, h = 88 * u, py = this.lh - h - 10 * u, // sobre la nieve: no tapa los saltos
       x0 = px + 150 * u, x1 = px + w - 70 * u;
    if (!this.hudBase) this.hudBase = layer(w, h, this.k, c => {
      c.fillStyle = 'rgba(12,10,28,.72)'; c.beginPath(); c.roundRect(0, 0, w, h, 26 * u); c.fill();
      c.font = `800 ${24 * u}px ui-rounded,system-ui,sans-serif`; c.textBaseline = 'middle';
      [0, 1].forEach(i => { const y = h * (0.3 + 0.4 * i); c.fillStyle = TEAM[i].light; c.fillText(this.s.teamed === false ? `Trineo ${i + 1}` : TEAM[i].name, 30 * u, y); c.strokeStyle = 'rgba(255,255,255,.2)'; c.lineCap = 'round'; c.lineWidth = 10 * u; c.beginPath(); c.moveTo(x0 - px, y); c.lineTo(x1 - px, y); c.stroke(); });
      const q = 9 * u, fx = x1 - px + 16 * u; for (let a = 0; a < 3; a++) for (let b = 0; b < 8; b++) { c.fillStyle = (a + b) % 2 ? '#fff' : '#1a1630'; c.fillRect(fx + a * q, h / 2 + (b - 4) * q, q, q); }
    });
    x.drawImage(this.hudBase, px, py, w, h);
    x.lineCap = 'round';
    this.teams.forEach((t, i) => {
      const y = py + h * (0.3 + 0.4 * i), ex = lerp(x0, x1, clamp(t.pos / this.s.length));
      x.strokeStyle = TEAM[i].main; x.lineWidth = 10 * u; x.beginPath(); x.moveTo(x0, y); x.lineTo(ex, y); x.stroke();
      const iw = 62 * u; x.drawImage(this.sleighs[i], ex - iw / 2, y - iw * 0.52, iw, iw * 0.75);
    });
    if (this.points && this.phase === 'playing') rankRow(x, this.W, this.H / 1080, this.points.map(([id, points]) => ({ ...this.runners.get(id), points })).filter(p => p.name), 10, 4);
  }
}

// Origen en el suelo, centro; ~1 m de alto.
function drawObstacle(x, type) {
  x.lineCap = x.lineJoin = 'round';
  const cap = (cx, cy, w, h) => { x.fillStyle = '#fff'; x.beginPath(); x.ellipse(cx, cy, w, h, 0, Math.PI, TAU); x.fill(); };
  if (type === 0) { // troncos nevados
    for (const [cx, cy] of [[-0.36, -0.28], [0.36, -0.28], [0, -0.78]]) {
      x.fillStyle = '#5f3a22'; x.beginPath(); x.arc(cx, cy, 0.34, 0, TAU); x.fill(); x.fillStyle = '#dcb27c'; x.beginPath(); x.arc(cx, cy, 0.26, 0, TAU); x.fill();
      x.strokeStyle = '#a87745'; x.lineWidth = 0.03; for (const r of [0.09, 0.17]) { x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.stroke(); }
    }
    cap(0, -1.0, 0.3, 0.16); cap(-0.55, -0.48, 0.16, 0.1); cap(0.55, -0.48, 0.16, 0.1);
  } else if (type === 1) { // regalos caídos
    const box = (cx, by, w, h, c, r) => { x.fillStyle = c; x.beginPath(); x.roundRect(cx - w / 2, by - h, w, h, 0.05); x.fill(); x.fillStyle = 'rgba(0,0,0,.15)'; x.fillRect(cx, by - h, w / 2, h); x.fillStyle = r; x.fillRect(cx - 0.06, by - h, 0.12, h); x.fillRect(cx - w / 2, by - h * 0.6, w, 0.1); x.strokeStyle = r; x.lineWidth = 0.07; x.beginPath(); x.ellipse(cx - 0.12, by - h - 0.08, 0.12, 0.07, 0.4, 0, TAU); x.ellipse(cx + 0.12, by - h - 0.08, 0.12, 0.07, -0.4, 0, TAU); x.stroke(); };
    box(-0.38, 0, 0.72, 0.6, '#e23a4a', '#fff1c9'); box(0.4, 0, 0.66, 0.5, '#2f86d6', '#fff'); box(-0.05, -0.58, 0.58, 0.42, '#f0b429', '#c3263a');
  } else if (type === 2) { // muñeco de nieve
    const ball = (cy, r) => { const g = x.createRadialGradient(-r * 0.3, cy - r * 0.4, r * 0.1, 0, cy, r); g.addColorStop(0, '#fff'); g.addColorStop(1, '#b9cfe6'); x.fillStyle = g; x.beginPath(); x.arc(0, cy, r, 0, TAU); x.fill(); };
    ball(-0.4, 0.44); ball(-0.98, 0.29); x.strokeStyle = '#e23a4a'; x.lineWidth = 0.11; x.beginPath(); x.moveTo(-0.24, -0.78); x.quadraticCurveTo(0, -0.68, 0.24, -0.78); x.stroke(); x.beginPath(); x.moveTo(0.16, -0.74); x.lineTo(0.26, -0.46); x.stroke();
    x.fillStyle = '#1c1420'; for (const [a, b, r] of [[-0.14, -1.04, 0.035], [0.02, -1.04, 0.035], [0, -0.5, 0.04], [0, -0.3, 0.04]]) { x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); }
    x.fillStyle = '#ff8a2a'; x.beginPath(); x.moveTo(-0.08, -1.0); x.lineTo(-0.4, -0.93); x.lineTo(-0.07, -0.91); x.fill();
  } else { // valla de bastones de caramelo
    for (const cx of [-0.58, 0.58]) { x.strokeStyle = '#fff'; x.lineWidth = 0.17; x.beginPath(); x.moveTo(cx, 0); x.lineTo(cx, -1.1); x.stroke(); x.strokeStyle = '#e23a4a'; x.lineWidth = 0.08; for (let y = 0.05; y < 1.1; y += 0.24) { x.beginPath(); x.moveTo(cx - 0.06, -y); x.lineTo(cx + 0.06, -y - 0.12); x.stroke(); } }
    x.fillStyle = '#a5642f'; x.beginPath(); x.roundRect(-0.72, -0.95, 1.44, 0.2, 0.05); x.fill(); x.beginPath(); x.roundRect(-0.72, -0.52, 1.44, 0.18, 0.05); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); x.roundRect(-0.7, -1.03, 1.4, 0.13, 0.06); x.fill();
  }
}

function drawFinish(x) {
  for (const cx of [-1.35, 1.35]) { x.lineCap = 'round'; x.strokeStyle = '#fff'; x.lineWidth = 0.24; x.beginPath(); x.moveTo(cx, 0); x.lineTo(cx, -4.6); x.stroke(); x.strokeStyle = '#e23a4a'; x.lineWidth = 0.11; for (let y = 0.1; y < 4.5; y += 0.36) { x.beginPath(); x.moveTo(cx - 0.08, -y); x.lineTo(cx + 0.08, -y - 0.17); x.stroke(); } }
  x.fillStyle = '#c3263a'; x.beginPath(); x.roundRect(-1.6, -5.0, 3.2, 0.95, 0.12); x.fill();
  for (let a = 0; a < 16; a++) for (let b = 0; b < 2; b++) { x.fillStyle = (a + b) % 2 ? '#fff' : '#1a1630'; x.fillRect(-1.6 + a * 0.2, -4.05 + b * 0.2, 0.2, 0.2); }
  x.save(); x.translate(0, -4.5); x.scale(0.01, 0.01); x.fillStyle = '#fff'; x.font = '900 74px ui-rounded,system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('META', 0, 0); x.restore();
}
