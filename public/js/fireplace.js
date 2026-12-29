// APAGA LA LLAMA en la tele: un salón con chimenea por equipo.
// El salón se dibuja dos veces en caché (a oscuras y a la luz del fuego) y cada fotograma solo
// mezcla las dos según la fuerza de la llama: luz creíble casi gratis.
const FIRE_SPRITES = Array.from({ length: 10 }, (_, i) => {
  const l = 1 - i / 9; // 1 = recién nacida (amarillo claro) ... 0 = punta (rojo oscuro)
  const core = l > 0.6 ? [255, 205 + 45 * l, 90 + 120 * (l - 0.6)] : [255, 70 + 190 * l, 12 + 60 * l];
  return glowSprite([[0, `rgba(${core.map(Math.round)},${0.16 + 0.62 * l})`], [0.4, `rgba(255,${Math.round(60 + 90 * l)},10,${0.08 + 0.32 * l})`], [1, 'rgba(150,15,0,0)']], 96);
});
const SMOKE_SPRITE = glowSprite([[0, 'rgba(176,180,194,.6)'], [0.5, 'rgba(140,146,162,.26)'], [1, 'rgba(110,116,132,0)']], 96);
const FOAM_SPRITE = glowSprite([[0, 'rgba(255,255,255,.95)'], [0.45, 'rgba(220,238,255,.6)'], [1, 'rgba(200,225,255,0)']], 48);
const EMBER_SPRITE = glowSprite([[0, 'rgba(255,190,80,.95)'], [0.35, 'rgba(255,90,10,.6)'], [1, 'rgba(160,20,0,0)']], 64);
const BULBS = ['#ff5a5a', '#ffd166', '#5fd0ff', '#86f59a', '#ff9df0'];
const BULB_SPRITES = BULBS.map(c => glowSprite([[0, '#fff'], [0.16, c], [0.3, c + '66'], [1, c + '00']], 48));

// Avanza y limpia una lista de partículas sin crear listas nuevas en cada fotograma.
function advance(list, fn) {
  let n = 0;
  for (let i = 0; i < list.length; i++) { const p = list[i]; fn(p); if (p.life > 0) list[n++] = p; }
  list.length = n;
}

class Fireplace {
  constructor(team) {
    this.team = team; this.fire = []; this.sparks = []; this.smoke = []; this.foam = [];
    this.reset();
  }
  reset() {
    this.life = this.shown = this.heat = 1; this.kick = 0; this.out = false; this.t = Math.random() * 10; this.debt = 0;
    this.fire.length = this.sparks.length = this.smoke.length = this.foam.length = 0;
  }
  resize(W, H, k) {
    this.W = W; this.H = H; this.k = k;
    const fw = Math.min(W * 0.74, H * 0.66), fh = fw * 0.82, fx = (W - fw) / 2, fy = H * 0.9 - fh;
    const ow = fw * 0.6, oh = fh * 0.66, ox = fx + (fw - ow) / 2, oy = fy + fh - oh;
    this.g = { fx, fy, fw, fh, ox, oy, ow, oh, cx: W / 2, baseY: oy + oh - oh * 0.17 };
    const base = layer(W, H, k, x => this.drawRoom(x));
    const shade = (warm) => layer(W, H, k, x => {
      x.drawImage(base, 0, 0, W, H);
      x.globalCompositeOperation = 'multiply';
      if (warm) {
        const g = x.createRadialGradient(W / 2, this.g.baseY, 0, W / 2, this.g.baseY, Math.hypot(W / 2, H) * 0.85);
        g.addColorStop(0, '#fff3dc'); g.addColorStop(0.35, '#ffd9ae'); g.addColorStop(0.7, '#b98768'); g.addColorStop(1, '#6b4a48');
        x.fillStyle = g; x.fillRect(0, 0, W, H);
        x.globalCompositeOperation = 'soft-light';
        const s = x.createRadialGradient(W / 2, this.g.baseY, 0, W / 2, this.g.baseY, W * 0.75);
        s.addColorStop(0, 'rgba(255,170,60,.9)'); s.addColorStop(1, 'rgba(255,120,30,0)');
        x.fillStyle = s; x.fillRect(0, 0, W, H);
      } else { x.fillStyle = '#39415f'; x.fillRect(0, 0, W, H); }
    });
    this.dark = shade(false); this.lit = shade(true);
    const { ow: w, oh: h } = this.g;
    this.logs = layer(w, h * 0.34, k, x => this.drawLogs(x, w, h * 0.34));
    // El fuego va a media resolución: más suave y mucho más barato.
    this.buf = makeCanvas(w * 0.5, h * 0.5); this.bx = this.buf.getContext('2d');
    this.arch = new Path2D(); this.tracePath(this.arch, this.g);
    this.garland = Array.from({ length: 15 }, (_, i) => { const u = (i + 0.5) / 15; return { x: fx + fw * u, y: this.garlandY(u) + fw * 0.012, c: i % BULBS.length, p: i * 1.7 }; });
    this.candles = [0.1, 0.16, 0.84, 0.9].map((u, i) => ({ x: fx + fw * u, y: fy - fh * 0.1 - fw * [0.085, 0.06, 0.07, 0.1][i] }));
  }
  setLife(l) {
    if (l <= 0 && !this.out) this.extinguish();
    if (l > 0) this.out = false;
    this.life = l;
  }
  // Golpe visible en el mismo fotograma en que llega el toque: espuma y llama que se encoge.
  hit(n) {
    const { cx, ow, oh, baseY } = this.g, h = oh * (0.15 + 0.5 * this.shown);
    this.kick = Math.min(1, this.kick + 0.3 * n);
    for (let i = 0; i < Math.min(18, n * 6); i++) this.foam.push({ x: cx + (Math.random() - 0.5) * ow * 0.5, y: baseY - Math.random() * h, vx: (Math.random() - 0.5) * ow * 0.7, vy: -Math.random() * oh * 0.5, r: ow * (0.018 + Math.random() * 0.03), life: 1 });
  }
  extinguish() { // ¡Fsssh! bocanada de humo
    this.out = true;
    for (let i = 0; i < 46; i++) this.puff(2.4);
  }
  puff(k = 1) {
    const { cx, ow, oh, baseY } = this.g;
    this.smoke.push({ x: cx + (Math.random() - 0.5) * ow * 0.45, y: baseY - oh * 0.05, vx: (Math.random() - 0.5) * ow * 0.12 * k, vy: -oh * (0.18 + Math.random() * 0.3) * k, r: ow * (0.04 + Math.random() * 0.05), a: 0.45 + Math.random() * 0.4, life: 1 });
  }

  step(dt) {
    const s = dt / 1000, { cx, ow, oh, baseY } = this.g;
    this.t += s;
    this.shown = ease(this.shown, this.life, dt, 20);
    if (Math.abs(this.shown - this.life) < 0.004) this.shown = this.life;
    this.kick = ease(this.kick, 0, dt, 110);
    this.heat = ease(this.heat, this.out ? 0 : 1, dt, this.out ? 3500 : 300);
    const L = Math.max(0, this.shown), power = (0.28 + 0.72 * L) * (1 - 0.35 * this.kick);
    if (!this.out) {
      this.debt += s * (70 + 130 * L) * (this.rich ?? 1);
      for (; this.debt >= 1; this.debt--) {
        const u = (Math.random() + Math.random() - 1), w = ow * (0.12 + 0.24 * L);
        this.fire.push({ x: cx + u * w, y: baseY + oh * 0.03, vy: -oh * (0.7 + Math.random() * 0.75) * power * (1 - 0.55 * Math.abs(u)), r: ow * (0.075 + Math.random() * 0.06) * (0.45 + 0.6 * L), life: 1, decay: 1.15 + Math.random() * 0.8, p: Math.random() * TAU });
      }
      if (Math.random() < s * (4 + 14 * L)) this.sparks.push({ x: cx + (Math.random() - 0.5) * ow * 0.35, y: baseY - oh * 0.1, vx: (Math.random() - 0.5) * ow * 0.25, vy: -oh * (0.6 + Math.random() * 0.9) * power, life: 1 });
    }
    if (Math.random() < s * (this.out ? 3 + 11 * this.heat : (1 - L) * 14)) this.puff();
    advance(this.fire, p => { p.x += ((cx - p.x) * 1.5 + Math.sin(this.t * 6 + p.y * 0.03 + p.p * 0.4) * ow * 0.09) * s; p.y += p.vy * s; p.life -= p.decay * s; });
    advance(this.sparks, p => { p.x += (p.vx + Math.sin(this.t * 9 + p.y * 0.05) * ow * 0.1) * s; p.y += p.vy * s; p.life -= 0.8 * s; });
    advance(this.smoke, p => { p.x += (p.vx + Math.sin(this.t + p.y * 0.01) * ow * 0.03) * s; p.y += p.vy * s; p.r += ow * 0.055 * s; p.life -= 0.36 * s; });
    advance(this.foam, p => { p.vy += oh * 1.6 * s; p.x += p.vx * s; p.y += p.vy * s; p.life -= 2.4 * s; });
  }

  draw(x) {
    const { W, H, g } = this, L = Math.max(0, this.shown), t = this.t;
    const flick = 0.92 + 0.05 * Math.sin(t * 11) + 0.03 * Math.sin(t * 23.7);
    const glow = this.out ? this.heat * 0.22 : (0.3 + 0.7 * L) * flick;
    x.drawImage(this.dark, 0, 0, W, H);
    x.globalAlpha = clamp(glow); x.drawImage(this.lit, 0, 0, W, H); x.globalAlpha = 1;

    // Fuego en su propio lienzo, con mezcla aditiva
    const b = this.bx, q = 0.5;
    b.globalCompositeOperation = 'source-over'; b.clearRect(0, 0, this.buf.width, this.buf.height);
    b.globalCompositeOperation = 'lighter';
    for (const p of this.fire) {
      const r = p.r * q * (0.5 + 0.5 * p.life), px = (p.x - g.ox) * q, py = (p.y - g.oy) * q;
      b.drawImage(FIRE_SPRITES[Math.min(9, (1 - p.life) * 10 | 0)], px - r, py - r * 1.7, r * 2, r * 3.4);
    }
    x.save(); x.clip(this.arch);
    x.globalCompositeOperation = 'lighter';
    if (glow > 0.02) { x.globalAlpha = clamp(glow * 0.75); stamp(x, EMBER_SPRITE, g.cx, g.baseY, g.ow * 0.62); x.globalAlpha = 1; }
    x.drawImage(this.buf, g.ox, g.oy, g.ow, g.oh);
    for (const p of this.sparks) { x.globalAlpha = p.life; stamp(x, EMBER_SPRITE, p.x, p.y, g.ow * 0.012); }
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    x.drawImage(this.logs, g.ox, g.oy + g.oh * 0.69, g.ow, g.oh * 0.34);
    x.globalCompositeOperation = 'lighter'; // brasas
    for (let i = 0; i < 9; i++) { x.globalAlpha = (this.out ? this.heat : 1) * (0.45 + 0.35 * Math.sin(t * 3 + i * 2.1)); stamp(x, EMBER_SPRITE, g.cx + (i - 4) * g.ow * 0.072, g.baseY + g.oh * (0.055 + 0.04 * (i % 3)), g.ow * 0.05); }
    x.restore();

    for (const p of this.smoke) { x.globalAlpha = p.a * p.life; stamp(x, SMOKE_SPRITE, p.x, p.y, p.r); }
    for (const p of this.foam) { x.globalAlpha = p.life; stamp(x, FOAM_SPRITE, p.x, p.y, p.r); }
    x.globalAlpha = 1; x.globalCompositeOperation = 'lighter';
    for (const b of this.garland) { x.globalAlpha = 0.45 + 0.55 * Math.max(0, Math.sin(t * 1.8 + b.p)); stamp(x, BULB_SPRITES[b.c], b.x, b.y, g.fw * 0.026); }
    this.candles.forEach((c, i) => { x.globalAlpha = 0.8 + 0.2 * Math.sin(t * 13 + i * 2); x.drawImage(FIRE_SPRITES[1], c.x - g.fw * 0.014, c.y - g.fw * 0.045, g.fw * 0.028, g.fw * 0.06); x.globalAlpha *= 0.3; stamp(x, EMBER_SPRITE, c.x, c.y - g.fw * 0.015, g.fw * 0.07); });
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  }

  // ---------- Decorado (una vez por tamaño) ----------
  tracePath(p, g, m = 0) {
    const l = g.ox - m, r = g.ox + g.ow + m, top = g.oy - m, b = g.oy + g.oh, s = g.oy + g.ow * 0.3;
    p.moveTo(l, b); p.lineTo(l, s); p.bezierCurveTo(l, top + g.ow * 0.06, l + g.ow * 0.2, top, g.cx, top);
    p.bezierCurveTo(r - g.ow * 0.2, top, r, top + g.ow * 0.06, r, s); p.lineTo(r, b); p.closePath();
  }
  garlandY(u) { const g = this.g; return g.fy - g.fh * 0.015 + Math.abs(Math.sin(u * Math.PI * 3)) * g.fh * 0.075; }

  drawRoom(x) {
    const { W, H, g, team } = this, r = seeded(5 + team), red = team === 0;
    // Papel pintado
    x.fillStyle = red ? '#7a2734' : '#22573f'; x.fillRect(0, 0, W, H);
    const cell = W / 14;
    for (let i = 0; i < 15; i++) { x.fillStyle = `rgba(255,255,255,${i % 2 ? 0.035 : 0})`; x.fillRect(i * cell, 0, cell, H); }
    x.fillStyle = 'rgba(255,226,170,.15)';
    for (let i = 0; i < 15; i++) for (let j = 0; j < H / cell; j++) {
      const px = (i + 0.5) * cell, py = (j + (i % 2) / 2 + 0.3) * cell, s = cell * 0.15;
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; x.beginPath(); x.ellipse(px + Math.cos(a) * s, py + Math.sin(a) * s, s * 0.85, s * 0.34, a, 0, TAU); x.fill(); }
    }
    // Zócalo de madera
    const zy = H * 0.66; x.fillStyle = '#4b2c1c'; x.fillRect(0, zy, W, H);
    x.fillStyle = '#6f4429'; x.fillRect(0, zy, W, H * 0.014);
    for (let i = 0; i < W; i += W / 9) { x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(i + W * 0.012, zy + H * 0.035, W / 9 - W * 0.024, H * 0.18); x.fillStyle = '#573421'; x.fillRect(i + W * 0.016, zy + H * 0.041, W / 9 - W * 0.032, H * 0.168); }
    // Suelo
    const sy = H * 0.9; x.fillStyle = '#6a4226'; x.fillRect(0, sy, W, H - sy);
    for (let i = -10; i <= 10; i++) { x.strokeStyle = 'rgba(30,14,6,.5)'; x.lineWidth = 2; x.beginPath(); x.moveTo(W / 2 + i * W * 0.065, sy); x.lineTo(W / 2 + i * W * 0.12, H); x.stroke(); }
    x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, sy, W, 4);
    // Alfombra
    x.save(); x.beginPath(); x.rect(0, sy, W, H - sy); x.clip();
    for (const [k, c] of [[1, TEAM[team].dark], [0.93, '#f2dfb8'], [0.89, TEAM[team].main]]) { x.fillStyle = c; x.beginPath(); x.ellipse(W / 2, H * 0.995, W * 0.36 * k, H * 0.062 * k, 0, 0, TAU); x.fill(); }
    x.restore();

    // Ladrillo con bisel
    const bh = g.fh / 15, bw = bh * 2.35;
    x.save(); x.beginPath(); x.rect(g.fx, g.fy, g.fw, g.fh); x.clip();
    x.fillStyle = '#6b5a52'; x.fillRect(g.fx, g.fy, g.fw, g.fh);
    for (let j = 0; j < 16; j++) for (let i = -1; i < g.fw / bw + 1; i++) {
      const px = g.fx + i * bw + (j % 2) * bw / 2, py = g.fy + j * bh, v = r();
      x.fillStyle = `hsl(${10 + v * 8},${44 + r() * 14}%,${33 + r() * 11}%)`; x.beginPath(); x.roundRect(px + 1.5, py + 1.5, bw - 3, bh - 3, 3); x.fill();
      x.fillStyle = 'rgba(255,220,190,.16)'; x.fillRect(px + 3, py + 2, bw - 6, bh * 0.1);
      x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(px + 3, py + bh - 2 - bh * 0.13, bw - 6, bh * 0.13);
      for (let d = 0; d < 4; d++) { x.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,210,180'},.13)`; x.fillRect(px + r() * bw, py + r() * bh, 2 + r() * 5, 2); }
    }
    x.restore();

    // Arco de piedra y hueco
    const m = g.ow * 0.085;
    x.fillStyle = '#b3a596'; x.beginPath(); this.tracePath(x, g, m); x.fill();
    x.save(); x.beginPath(); this.tracePath(x, g, m); x.clip();
    x.strokeStyle = 'rgba(50,36,28,.6)'; x.lineWidth = 3;
    for (let i = 0; i <= 12; i++) { const a = Math.PI + i / 12 * Math.PI, cy = g.oy + g.ow * 0.34; x.beginPath(); x.moveTo(g.cx + Math.cos(a) * g.ow * 0.3, cy + Math.sin(a) * g.ow * 0.2); x.lineTo(g.cx + Math.cos(a) * g.ow, cy + Math.sin(a) * g.ow); x.stroke(); }
    for (let y = g.oy + g.ow * 0.36; y < g.oy + g.oh; y += g.oh * 0.15) { x.beginPath(); x.moveTo(g.ox - m, y); x.lineTo(g.ox + g.ow + m, y); x.stroke(); }
    x.restore();
    x.fillStyle = '#2a1611'; x.beginPath(); this.tracePath(x, g); x.fill();
    x.save(); x.beginPath(); this.tracePath(x, g); x.clip();
    for (let j = 0, ih = g.oh / 13; j < 14; j++) for (let i = -1; i < 9; i++) { x.fillStyle = `hsl(14,${30 + r() * 12}%,${11 + r() * 5 + j * 0.9}%)`; x.fillRect(g.ox + i * g.ow / 7 + (j % 2) * g.ow / 14 + 1, g.oy + j * ih + 1, g.ow / 7 - 2, ih - 2); }
    const soot = x.createLinearGradient(0, g.oy, 0, g.oy + g.oh); soot.addColorStop(0, 'rgba(0,0,0,.85)'); soot.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = soot; x.fillRect(g.ox, g.oy, g.ow, g.oh);
    x.strokeStyle = 'rgba(0,0,0,.65)'; x.lineWidth = g.ow * 0.05; x.beginPath(); this.tracePath(x, g); x.stroke();
    x.restore();
    // Hogar de piedra
    x.fillStyle = '#8f8276'; x.beginPath(); x.roundRect(g.fx - g.fw * 0.05, g.fy + g.fh - g.fh * 0.005, g.fw * 1.1, g.fh * 0.055, 5); x.fill();
    x.fillStyle = 'rgba(255,255,255,.2)'; x.fillRect(g.fx - g.fw * 0.045, g.fy + g.fh - g.fh * 0.002, g.fw * 1.09, 3);

    // Repisa
    const my = g.fy - g.fh * 0.1, mh = g.fh * 0.1, mx = g.fx - g.fw * 0.055, mw = g.fw * 1.11;
    x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(g.fx, g.fy, g.fw, g.fh * 0.045);
    const wood = x.createLinearGradient(0, my, 0, my + mh); wood.addColorStop(0, '#a8693a'); wood.addColorStop(0.3, '#7f4b28'); wood.addColorStop(1, '#4f2b16');
    x.fillStyle = wood; x.beginPath(); x.roundRect(mx, my, mw, mh, 6); x.fill();
    x.strokeStyle = 'rgba(40,18,8,.35)'; x.lineWidth = 1.5; for (let i = 0; i < 6; i++) { const y = my + mh * (0.3 + i * 0.11); x.beginPath(); x.moveTo(mx + 8, y); x.bezierCurveTo(mx + mw * 0.3, y + r() * 8 - 4, mx + mw * 0.6, y + r() * 8 - 4, mx + mw - 8, y); x.stroke(); }

    this.candles0(x, my);
    this.drawWreath(x, g.cx, my - g.fw * 0.15, Math.min(g.fw * 0.1, H * 0.075), r);
    this.drawGarland(x, r);
    [0.2, 0.5, 0.8].forEach((u, i) => this.drawStocking(x, g.fx + g.fw * u, this.garlandY(u) + g.fh * 0.015, g.fw * 0.066, [TEAM[team].main, '#f1e4cf', TEAM[team].main][i], [TEAM[team].light, TEAM[team].main, TEAM[team].light][i]));
    // Regalos a los lados
    const gy = H * 0.945, u = W * 0.1;
    this.drawGift(x, W * 0.075, gy, u * 1.15, u * 0.95, TEAM[team].main, '#ffd166'); this.drawGift(x, W * 0.085, gy - u * 0.95, u * 0.75, u * 0.6, '#3d7fc4', '#fff'); this.drawGift(x, W * 0.165, gy + H * 0.012, u * 0.7, u * 0.6, '#f1e4cf', TEAM[team].main);
    this.drawGift(x, W * 0.925, gy, u * 1.05, u * 1.25, '#d99a2b', '#fff6dc'); this.drawGift(x, W * 0.845, gy + H * 0.012, u * 0.8, u * 0.62, TEAM[team].main, '#fff');
  }
  candles0(x, my) { // cuerpos de las velas (la llama es dinámica)
    const { fx, fw } = this.g;
    [0.1, 0.16, 0.84, 0.9].forEach((u, i) => { const h = fw * [0.085, 0.06, 0.07, 0.1][i], w = fw * 0.032, px = fx + fw * u - w / 2; x.fillStyle = '#c9a24a'; x.fillRect(px - w * 0.3, my - fw * 0.008, w * 1.6, fw * 0.01); const c = x.createLinearGradient(px, 0, px + w, 0); c.addColorStop(0, '#fff8e8'); c.addColorStop(1, '#d9c8a8'); x.fillStyle = c; x.beginPath(); x.roundRect(px, my - h, w, h - 2, 3); x.fill(); });
  }
  needles(x, px, py, r, len, n) {
    for (let i = 0; i < n; i++) { const a = r() * TAU, l = len * (0.5 + r() * 0.6); x.strokeStyle = `hsl(${128 + r() * 26},${42 + r() * 18}%,${17 + r() * 22}%)`; x.lineWidth = Math.max(1.4, len * 0.085); x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
  }
  drawGarland(x, r) {
    const { fx, fw } = this.g; x.lineCap = 'round';
    for (let i = 0; i <= 110; i++) { const u = i / 110; this.needles(x, fx + fw * u, this.garlandY(u), r, fw * 0.034, 13); }
    for (let i = 0; i < 26; i++) { const u = r(); x.fillStyle = '#d8283c'; x.beginPath(); x.arc(fx + fw * u, this.garlandY(u) + (r() - 0.5) * fw * 0.025, fw * 0.0065, 0, TAU); x.fill(); }
  }
  drawWreath(x, cx, cy, R, r) {
    x.lineCap = 'round';
    for (let i = 0; i < 80; i++) { const a = i / 80 * TAU; this.needles(x, cx + Math.cos(a) * R, cy + Math.sin(a) * R, r, R * 0.42, 12); }
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + 0.2, c = ['#ffd166', '#e8394a', '#f5f5f5'][i % 3], px = cx + Math.cos(a) * R, py = cy + Math.sin(a) * R; x.fillStyle = c; x.beginPath(); x.arc(px, py, R * 0.1, 0, TAU); x.fill(); x.fillStyle = 'rgba(255,255,255,.6)'; x.beginPath(); x.arc(px - R * 0.03, py - R * 0.03, R * 0.03, 0, TAU); x.fill(); }
    this.drawBow(x, cx, cy + R * 1.02, R * 0.55, TEAM[this.team].main, TEAM[this.team].dark);
  }
  drawBow(x, cx, cy, s, c, d) {
    x.fillStyle = d; path(x, [[cx, cy], [cx - s * 0.5, cy + s * 1.1], [cx - s * 0.15, cy + s * 0.95], [cx, cy + s * 0.3], [cx + s * 0.15, cy + s * 0.95], [cx + s * 0.5, cy + s * 1.1]], true); x.fill();
    x.fillStyle = c; for (const k of [-1, 1]) { path(x, [[cx, cy], [cx + k * s * 0.4, cy - s * 0.7, cx + k * s * 1.2, cy - s * 0.55, cx + k * s, cy], [cx + k * s * 1.2, cy + s * 0.5, cx + k * s * 0.4, cy + s * 0.4, cx, cy]], true); x.fill(); }
    x.fillStyle = d; x.beginPath(); x.arc(cx, cy, s * 0.2, 0, TAU); x.fill();
  }
  drawStocking(x, px, py, s, c, trim) {
    x.save(); x.translate(px, py); x.rotate(0.05);
    x.fillStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.ellipse(s * 0.25, s * 2.5, s * 1.1, s * 0.3, 0, 0, TAU); x.fill();
    const shape = new Path2D(); shape.moveTo(-s * 0.55, 0); shape.lineTo(s * 0.55, 0); shape.lineTo(s * 0.55, s * 1.5); shape.bezierCurveTo(s * 0.8, s * 1.65, s * 1.5, s * 1.7, s * 1.5, s * 2.2); shape.bezierCurveTo(s * 1.45, s * 2.65, s * 0.6, s * 2.6, 0, s * 2.5); shape.bezierCurveTo(-s * 0.6, s * 2.4, -s * 0.55, s * 1.8, -s * 0.55, 0);
    x.fillStyle = c; x.fill(shape); x.save(); x.clip(shape);
    x.fillStyle = trim; x.beginPath(); x.arc(s * 1.45, s * 2.2, s * 0.5, 0, TAU); x.fill(); x.beginPath(); x.arc(-s * 0.5, s * 2.15, s * 0.42, 0, TAU); x.fill();
    x.strokeStyle = trim; x.lineWidth = s * 0.1; for (const y of [0.85, 1.15]) { x.beginPath(); for (let i = -6; i <= 6; i++) x.lineTo(i * s * 0.1, y * s + (i % 2 ? s * 0.07 : -s * 0.07)); x.stroke(); }
    const sh = x.createLinearGradient(-s * 0.6, 0, s * 0.7, 0); sh.addColorStop(0, 'rgba(0,0,0,.28)'); sh.addColorStop(0.5, 'rgba(255,255,255,.08)'); sh.addColorStop(1, 'rgba(0,0,0,.12)'); x.fillStyle = sh; x.fillRect(-s, 0, s * 3, s * 3);
    x.restore();
    x.fillStyle = '#fbf7ef'; x.beginPath(); x.roundRect(-s * 0.7, -s * 0.12, s * 1.4, s * 0.55, s * 0.2); x.fill();
    x.restore();
  }
  drawGift(x, cx, by, w, h, c, rib) {
    x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(cx, by, w * 0.6, h * 0.08, 0, 0, TAU); x.fill();
    x.fillStyle = c; x.beginPath(); x.roundRect(cx - w / 2, by - h, w, h, 4); x.fill();
    const s = x.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0); s.addColorStop(0, 'rgba(255,255,255,.16)'); s.addColorStop(1, 'rgba(0,0,0,.22)'); x.fillStyle = s; x.fillRect(cx - w / 2, by - h, w, h);
    x.fillStyle = 'rgba(0,0,0,.14)'; x.fillRect(cx - w / 2, by - h * 0.78, w, 3);
    x.fillStyle = rib; x.fillRect(cx - w * 0.07, by - h, w * 0.14, h); this.drawBow(x, cx, by - h - w * 0.04, w * 0.2, rib, 'rgba(0,0,0,.35)');
  }
  drawLogs(x, w, h) {
    const log = (cx, cy, L, T, rot) => {
      x.save(); x.translate(cx, cy); x.rotate(rot);
      const g = x.createLinearGradient(0, -T / 2, 0, T / 2); g.addColorStop(0, '#7a4e2f'); g.addColorStop(0.5, '#4c2d1a'); g.addColorStop(1, '#1f110a');
      x.fillStyle = g; x.beginPath(); x.roundRect(-L / 2, -T / 2, L, T, T * 0.35); x.fill();
      x.strokeStyle = 'rgba(15,7,3,.55)'; x.lineWidth = 2; for (let i = 0; i < 5; i++) { const y = -T * 0.36 + i * T * 0.18; x.beginPath(); x.moveTo(-L * 0.46, y); x.bezierCurveTo(-L * 0.2, y + T * 0.07, L * 0.1, y - T * 0.07, L * 0.42, y); x.stroke(); }
      x.fillStyle = '#d3a874'; x.beginPath(); x.ellipse(L / 2 - T * 0.12, 0, T * 0.24, T * 0.47, 0, 0, TAU); x.fill();
      x.strokeStyle = '#8c5f38'; x.lineWidth = 1.5; for (const k of [0.3, 0.6]) { x.beginPath(); x.ellipse(L / 2 - T * 0.12, 0, T * 0.24 * k, T * 0.47 * k, 0, 0, TAU); x.stroke(); }
      x.restore();
    };
    log(w * 0.42, h * 0.62, w * 0.62, h * 0.32, 0.1); log(w * 0.58, h * 0.64, w * 0.6, h * 0.32, -0.12); log(w * 0.5, h * 0.4, w * 0.56, h * 0.3, 0.03);
    x.strokeStyle = '#191413'; x.lineWidth = h * 0.06; x.lineCap = 'round'; // morillos
    for (const k of [0.22, 0.78]) { x.beginPath(); x.moveTo(w * k, h * 0.3); x.lineTo(w * k, h * 0.92); x.moveTo(w * 0.14, h * 0.86); x.lineTo(w * 0.86, h * 0.86); x.stroke(); }
  }
}

class FlameView {
  resize(W, H, k) { this.W = W; this.H = H; this.k = k; if (this.fires) this.build(); }
  // Una chimenea por equipo o, si cada cual va para sí, una por persona en cuadrícula.
  build() {
    const { W, H, k } = this, n = this.fires.length, cols = n <= 3 ? n : n <= 8 ? Math.ceil(n / 2) : Math.ceil(n / 3), rows = Math.ceil(n / cols), w = W / cols, h = H / rows;
    this.cells = this.fires.map((f, i) => { const row = i / cols | 0, inRow = Math.min(cols, n - row * cols); return { x: (W - inRow * w) / 2 + (i % cols) * w, y: row * h }; }); this.cw = w; this.ch = h;
    this.fires.forEach(f => { f.rich = n > 4 ? 0.45 : 1; f.resize(w, h, k); });
    // Gradientes del HUD en caché (evita crear 4 gradientes en cada fotograma)
    const u = this.u = Math.min(h / 1080 * (rows === 1 ? 1 : rows === 2 ? 1.5 : 1.9), w / (n > 2 ? 620 : 900)), bw = this.bw = w * (n > 2 ? 0.8 : 0.66), bh = 34 * u;
    this.hudShade = layer(w, 210 * u, k, x => { const g = x.createLinearGradient(0, 0, 0, 210 * u); g.addColorStop(0, 'rgba(8,4,6,.75)'); g.addColorStop(1, 'rgba(8,4,6,0)'); x.fillStyle = g; x.fillRect(0, 0, w, 210 * u); });
    this.barFill = layer(bw, bh, k, x => { const fill = x.createLinearGradient(0, 0, bw, 0); fill.addColorStop(0, '#ff5a1f'); fill.addColorStop(1, '#ffd34d'); x.fillStyle = fill; x.fillRect(0, 0, bw, bh); });
  }
  start(s) {
    this.gusts = s.gusts || []; this.gustOn = null; this.done = false; this.owners = s.owners; this.bucketFx = null;
    this.fires = s.teams.map((_, i) => new Fireplace(s.owners ? s.owners.find(o => o.fire === i)?.team ?? i % 2 : i)); if (this.W) this.build();
    this.taps = s.teams.map(t => t.taps); this.state(s);
  }
  state(s) {
    if (s.owners) this.owners = s.owners;
    s.teams.forEach((t, i) => {
      const n = t.taps - this.taps[i]; this.taps[i] = t.taps;
      if (n > 0) { this.fires[i].hit(n); if (this.fires.length <= 4 || Math.random() < 0.3) Sound.hiss(); }
      if (t.life <= 0 && this.fires[i].life > 0) {
        Sound.fizzle();
        Stage.shake(0.5); Stage.flash('#9be7ff', 0.22);
        const cell = this.cells?.[i];
        if (cell) Stage.burst(cell.x + this.cw / 2, cell.y + this.ch * 0.62, ['#a9dcff', '#ffffff', '#ffd166'], 26, 6);
      }
      this.fires[i].setLife(t.life);
    });
  }
  event(e) {
    if (e.type === 'bucket') {
      this.bucketFx = { team: e.team, at: viewNow() };
      Stage.flash('#8ce0ff', 0.25); Stage.shake(0.45);
      const cell = this.cells?.[e.team];
      if (cell) Stage.burst(cell.x + this.cw / 2, cell.y + this.ch * 0.52, ['#8ce0ff', '#e8f7ff', '#ffffff'], 28, 6.2);
      Sound.gold();
      if (TEAM[e.team]) Sound.say(`¡Cubo de agua para el equipo ${TEAM[e.team].name}!`, { rate: 1.1, priority: true });
    }
  }
  over(s) { this.state(s); this.done = true; }
  frame(x, dt) {
    const { W, H } = this; x.fillStyle = '#120a08'; x.fillRect(0, 0, W, H);
    this.fires.forEach((f, i) => {
      f.step(dt);
      const c = this.cells[i]; x.save(); x.beginPath(); x.rect(c.x, c.y, this.cw, this.ch); x.clip(); x.translate(c.x, c.y);
      f.draw(x); this.hud(x, f, i); x.restore();
    });
    x.strokeStyle = '#1a0e0a'; x.lineWidth = 10; for (const c of this.cells) x.strokeRect(c.x, c.y, this.cw, this.ch);
    x.strokeStyle = '#c99a3f'; x.lineWidth = 3; for (const c of this.cells) x.strokeRect(c.x, c.y, this.cw, this.ch);
    if (!this.done) this.gust(x);
    if (this.bucketFx) {
      const age = viewNow() - this.bucketFx.at;
      if (age >= 2400) this.bucketFx = null;
      else if (age >= 0) {
        const q = age / 2400, tName = TEAM[this.bucketFx.team]?.name || '';
        outlined(x, `💧 ¡CUBO DE AGUA! (${tName})`, W / 2, H * 0.44 - q * H * 0.04, H * 0.082, '#8ce0ff', clamp((1 - q) * 3));
      }
    }
  }
  // Agua (doble) y viento (¡quietos!): el mismo aviso a la vez en los dos lados.
  gust(x) {
    const { W, H } = this, t = viewNow(), g = this.gusts.find(o => t >= o.warn && t < o.to);
    if (!g) { this.gustOn = null; return; }
    const on = t >= g.from, wind = g.kind === 'viento', key = g.warn + (on ? 'on' : '');
    if (this.gustOn !== key) {
      this.gustOn = key;
      if (!on) Sound.tick();
      else if (wind) { Stage.shake(0.32); Stage.flash('#ff7a6b', 0.14); Sound.alert(); Sound.say('¡Viento! ¡Quietos!', { rate: 1.15, priority: true }); }
      else { Stage.flash('#8ce0ff', 0.16); Sound.gold(); Sound.say('¡Agua! ¡Vale doble!', { rate: 1.12, priority: true }); }
    }
    if (on) {
      x.fillStyle = wind ? 'rgba(190,40,40,.2)' : 'rgba(60,160,255,.16)'; x.fillRect(0, 0, W, H);
      x.strokeStyle = wind ? 'rgba(255,240,225,.4)' : 'rgba(160,215,255,.6)'; x.lineCap = 'round'; x.lineWidth = H * 0.004; x.beginPath();
      for (let i = 0; i < 44; i++) {
        const a = (i * 0.618) % 1, b = (i * 0.377 + t / (wind ? 700 : 520) * (0.7 + a * 0.6)) % 1;
        if (wind) { const px = b * W * 1.2 - W * 0.1, py = a * H; x.moveTo(px, py); x.lineTo(px + W * 0.06, py - H * 0.006); }
        else { const px = a * W, py = b * H * 1.1 - H * 0.05; x.moveTo(px, py); x.lineTo(px - H * 0.004, py + H * 0.035); }
      }
      x.stroke();
    }
    const size = H * (on ? 0.12 + 0.006 * Math.sin(t / 70) : 0.07);
    outlined(x, on ? (wind ? '¡VIENTO! ¡QUIETOS!' : '¡AGUA! VALE DOBLE') : (wind ? 'Viene viento…' : 'Llega el agua…'), W / 2, H * 0.3, size, wind ? '#ffb09a' : '#a9dcff');
  }
  hud(x, f, i) {
    const w = this.cw, u = this.u, bw = this.bw, top = !MINI && this.cells[i].y === 0 ? 48 * this.H / 1080 : 0, own = this.owners?.find(o => o.fire === i), tone = own ? runnerColor(own.color) : this.owners ? '#6e7688' : TEAM[i].main, bh = 34 * u, bx = (w - bw) / 2, by = 92 * u + top, life = clamp(f.shown);
    x.drawImage(this.hudShade, 0, 0, w, 210 * u);
    x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.font = `800 ${44 * u}px ui-rounded,system-ui,sans-serif`;
    x.textAlign = 'left'; fitText(x, own ? own.name : this.owners ? '—' : `Equipo ${TEAM[i].name}`, bx, 54 * u + top, bw * 0.68, 44 * u, 800, 'left');
    x.font = `800 ${44 * u}px ui-rounded,system-ui,sans-serif`; x.textBaseline = 'middle'; x.textAlign = 'right'; x.fillStyle = f.out ? '#ffd166' : '#fff'; x.fillText(f.out ? '¡APAGADA!' : `${Math.ceil(clamp(f.life) * 100)}%`, bx + bw, 54 * u + top);
    x.fillStyle = 'rgba(0,0,0,.6)'; x.beginPath(); x.roundRect(bx, by, bw, bh, bh / 2); x.fill();
    if (life > 0.002) {
      const len = Math.max(bh - 8 * u, (bw - 8 * u) * life);
      x.save(); x.beginPath(); x.roundRect(bx + 4 * u, by + 4 * u, len, bh - 8 * u, bh / 2); x.clip();
      x.drawImage(this.barFill, bx, by, bw, bh); x.restore();
      x.globalAlpha = f.kick * 0.9; stamp(x, FOAM_SPRITE, bx + 4 * u + len, by + bh / 2, bh * 0.75); x.globalAlpha = 1; // brillo en la punta con cada toque
    }
    x.strokeStyle = f.out ? '#ffd166' : tone; x.lineWidth = 3 * u; x.beginPath(); x.roundRect(bx, by, bw, bh, bh / 2); x.stroke();
  }
}
