// Escenario de la tele: bucle de dibujo, hora a la que se dibuja y piezas comunes de las vistas.

// Muchas teles enseñan la imagen 20-150 ms tarde. «Ajustar la tele» mide ese retraso y aquí se
// compensa dibujando justo ese rato por delante todo lo que se puede predecir.
let displayLag = clamp(+localStorage.getItem('displayLag') || 0, 0, 250);
const viewNow = () => Clock.now() + displayLag;
function setDisplayLag(ms) { displayLag = ms; localStorage.setItem('displayLag', ms); }

// Solo funciona mientras hay partida.
const Stage = {
  canvas: $('stage'), view: null, raf: 0, last: 0, quality: 1, slow: 0, fast: 0, upgradedAt: 0, paused: false,
  _shake: 0, _flash: null, _sparks: [],
  ctx: $('stage').getContext('2d', { alpha: false }),
  shake(power = 0.5) { if (!MINI && !this.paused && !document.hidden && !window.miniOff) this._shake = Math.min(1.3, Math.max(this._shake, power)); },
  flash(color = '#ffffff', alpha = 0.24) { if (!MINI && !this.paused && !document.hidden && !window.miniOff) this._flash = { color, alpha, at: performance.now(), ms: 260 }; },
  burst(px, py, color = '#ffd166', n = 16, speed = 260) {
    if (MINI || this.paused || document.hidden || window.miniOff || !Number.isFinite(px) || !Number.isFinite(py) || this._sparks.length > 260) return;
    const u = Math.min(innerWidth / 1920, innerHeight / 1080) || 1;
    const sp = speed < 40 ? speed * 60 : speed;
    const list = Array.isArray(color) ? color : [color, '#ffffff'];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + (Math.random() - 0.5) * 0.45;
      const v = (sp * 0.35 + Math.random() * sp * 0.85) * u;
      this._sparks.push({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 55 * u, r: (3.5 + Math.random() * 5.5) * u, color: list[i % list.length], star: i % 3 === 0, life: 1, decay: 1.5 + Math.random() * 0.9 });
    }
  },
  open(view) {
    this.close(); this.view = view; this.paused = false; this.quality = 1; this.resize(); Clock.pace(MINI ? 1000 : 250);
    this.last = performance.now(); this.slow = 0; this.fast = 0; this.upgradedAt = 0;
    this._shake = 0; this._flash = null; this._sparks.length = 0; _scorePulse.v = [null, null]; _scorePulse.at = [0, 0];
    this.wake();
  },
  wake() {
    if (!this.view || this.raf || window.miniOff || document.hidden) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(t => this.tick(t));
  },
  close() { cancelAnimationFrame(this.raf); this.raf = 0; this.paused = false; this._shake = 0; this._flash = null; this._sparks.length = 0; if (this.view) Clock.pace(1000); this.view?.close?.(); this.view = null; $('panel').innerHTML = ''; $('panel').className = ''; },
  resize() {
    if (!this.view) return;
    const W = innerWidth, H = innerHeight;
    // Como mucho unos 3,7 megapíxeles (1440p): en una tele 4K no se nota y cuesta la mitad.
    this.k = Math.min(devicePixelRatio || 1, Math.sqrt(3.7e6 / (W * H))) * this.quality;
    // Dentro de un móvil la página va encogida: basta con los puntos que se ven de verdad.
    if (MINI) {
      let low = false;
      try { low = !!parent?.LOW_POWER; } catch {}
      this.k = Math.min(Math.min(low ? 1.25 : 2, devicePixelRatio || 1) * (window.miniScale || 0.3), Math.sqrt((low ? 0.9e6 : 1.7e6) / (W * H))) * this.quality;
    }
    if (this.canvas.style.display !== 'none') {
      this.canvas.width = Math.round(W * this.k); this.canvas.height = Math.round(H * this.k);
    }
    this.view.resize(W, H, this.k);
  },
  tick(t) {
    this.raf = 0;
    if (!this.view) return;
    const raw = t - this.last, dt = clamp(raw, 0, 100); this.last = t;
    if (window.miniOff || document.hidden) return; // dormido hasta que vuelva a verse (wake())
    if (this.paused) { this.raf = requestAnimationFrame(n => this.tick(n)); return; }
    const x = this.ctx, k = this.k, sec = dt / 1000;
    let ox = 0, oy = 0, z = 1;
    if (this._shake > 0.01) {
      const W = innerWidth, H = innerHeight;
      const mag = this._shake * 14 * Math.min(W / 1920, H / 1080);
      ox = Math.sin(t * 0.057) * mag;
      oy = Math.cos(t * 0.071) * mag * 0.85;
      // Ligero overscan centrado al vibrar para no dejar bordes congelados en los 4 lados
      z = 1 + (mag * 2.2) / Math.max(1, Math.min(W, H));
      this._shake *= Math.exp(-dt / 120);
      if (this._shake < 0.01) this._shake = 0;
    }
    const tx = ox + (innerWidth * (1 - z)) / 2, ty = oy + (innerHeight * (1 - z)) / 2;
    x.setTransform(k * z, 0, 0, k * z, tx * k, ty * k);
    this.view.frame(x, dt);
    if (this._sparks.length) {
      x.setTransform(k, 0, 0, k, 0, 0);
      advance(this._sparks, p => { p.x += p.vx * sec; p.y += p.vy * sec; p.vy += 420 * sec * (Math.min(innerWidth / 1920, innerHeight / 1080) || 1); p.vx *= 1 - 2.2 * sec; p.life -= p.decay * sec; });
      for (const p of this._sparks) {
        const a = clamp(p.life * 1.4), r = p.r * (0.45 + 0.55 * p.life);
        x.globalAlpha = a; x.fillStyle = p.color;
        if (p.star) {
          x.beginPath(); x.moveTo(p.x, p.y - r * 1.6); x.lineTo(p.x + r * 0.55, p.y - r * 0.55); x.lineTo(p.x + r * 1.6, p.y); x.lineTo(p.x + r * 0.55, p.y + r * 0.55); x.lineTo(p.x, p.y + r * 1.6); x.lineTo(p.x - r * 0.55, p.y + r * 0.55); x.lineTo(p.x - r * 1.6, p.y); x.lineTo(p.x - r * 0.55, p.y - r * 0.55); x.closePath(); x.fill();
        } else {
          x.beginPath(); x.arc(p.x, p.y, r, 0, TAU); x.fill();
        }
      }
      x.globalAlpha = 1;
    }
    if (this._flash) {
      const q = (performance.now() - this._flash.at) / this._flash.ms;
      if (q >= 1) this._flash = null;
      else {
        x.setTransform(k, 0, 0, k, 0, 0);
        x.globalAlpha = this._flash.alpha * (1 - q) * (1 - q);
        x.fillStyle = this._flash.color;
        x.fillRect(0, 0, innerWidth, innerHeight);
        x.globalAlpha = 1;
      }
    }
    // Si el equipo no llega a ~45 fps de forma sostenida, baja resolución; solo reintenta subir tras 30 s estables.
    if (raw > 22 && raw < 250) { this.slow = Math.min(1000, this.slow + 1); this.fast = 0; }
    else if (raw < 18) { this.slow = Math.max(0, this.slow - 1); if (this.quality < 1) this.fast++; }
    if (this.slow > 60 && this.quality > 0.5) { this.quality *= 0.75; this.slow = 0; this.fast = 0; this.upgradedAt = t; this.resize(); }
    else if (this.fast > 240 && this.quality < 1 && t - this.upgradedAt > 30000) { this.quality = Math.min(1, this.quality / 0.75); this.fast = 0; this.upgradedAt = t; this.resize(); }
    this.raf = requestAnimationFrame(n => this.tick(n));
  },
};
document.addEventListener('visibilitychange', () => { if (!document.hidden) Stage.wake(); });

const FONT = 'ui-rounded,"SF Pro Rounded",system-ui,sans-serif';
const probe = makeCanvas(1, 1).getContext('2d');
// Etiqueta con el nombre, dibujada una vez.
function nameTag(text, bg, fs, k, ink = '#20131c') {
  const font = `800 ${fs}px ${FONT}`; probe.font = font;
  const w = probe.measureText(text).width + fs * 1.1, h = fs * 1.55;
  return { w, h, c: layer(w, h, k, x => { x.fillStyle = bg; x.beginPath(); x.roundRect(0, 0, w, h, h / 2); x.fill(); x.fillStyle = ink; x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, h * 0.54); }) };
}
function outlined(x, text, px, py, size, fill, alpha = 1, maxWidth = 0) {
  x.globalAlpha = alpha; x.font = `900 ${size}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  x.lineWidth = size * 0.2; x.strokeStyle = 'rgba(16,10,30,.85)';
  if (maxWidth > 0) { x.strokeText(text, px, py, maxWidth); x.fillStyle = fill; x.fillText(text, px, py, maxWidth); }
  else { x.strokeText(text, px, py); x.fillStyle = fill; x.fillText(text, px, py); }
  x.globalAlpha = 1;
}
// Marcador superior: puntos de cada equipo (con rebote elástico al sumar) y reloj con latido en los últimos 10 s.
const _scorePulse = { v: [null, null], at: [0, 0] };
function scoreBar(x, W, u, values, left, label = '', calm = false) { // sin `values` (cada cual para sí), solo el reloj
  const now = performance.now();
  const w = (values ? 620 : label ? 340 : 210) * u, h = 92 * u, px = (W - w) / 2, py = 18 * u, secs = Math.max(0, Math.ceil(left / 1000)), hot = !calm && left < 10000 && left > 0;
  x.fillStyle = hot && !label ? 'rgba(66,14,28,.86)' : 'rgba(10,12,32,.78)'; x.beginPath(); x.roundRect(px, py, w, h, 28 * u); x.fill();
  if (hot && !label) { x.strokeStyle = `rgba(255,110,120,${0.45 + 0.45 * Math.sin(now / 120)})`; x.lineWidth = 3 * u; x.stroke(); }
  if (values) [0, 1].forEach(i => {
    const prev = _scorePulse.v[i], cur = values[i];
    if (prev !== null && cur !== prev && now - _scorePulse.at[i] > 320) {
      const pn = parseFloat(prev), cn = parseFloat(cur);
      if (!Number.isFinite(pn) || !Number.isFinite(cn) || cn > pn) _scorePulse.at[i] = now;
    }
    _scorePulse.v[i] = cur;
    const age = now - _scorePulse.at[i];
    const sc = age < 300 ? 1 + 0.13 * Math.sin((age / 300) * Math.PI) : 1;
    const cx = i ? px + w - 107 * u : px + 107 * u, cy = py + h * 0.5;
    x.save(); x.translate(cx, cy); x.scale(sc, sc);
    x.fillStyle = TEAM[i].main; x.beginPath(); x.roundRect(-99 * u, -h / 2 + 8 * u, 198 * u, h - 16 * u, 22 * u); x.fill();
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `900 ${50 * u}px ${FONT}`; x.fillText(cur, 0, h * 0.03, 176 * u);
    x.restore();
  });
  const beat = hot && !label ? 1 + 0.09 * Math.abs(Math.sin(now / 160)) : 1;
  x.save(); x.translate(W / 2, py + h * 0.54); x.scale(beat, beat);
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = label ? '#ffd166' : hot ? '#ff9a8f' : '#fff'; x.font = `900 ${(label ? 30 : 48) * u}px ${FONT}`;
  x.fillText(label || `${secs / 60 | 0}:${String(secs % 60).padStart(2, '0')}`, 0, 0, (values ? 196 : 300) * u);
  x.restore();
}
// Cada cual para sí: quién va en cabeza, en una fila bajo el reloj. list: [{ name, color, points }]
function rankRow(x, W, u, list, y = 122, max = 5) {
  x.save(); const top = [...list].sort((a, b) => b.points - a.points).slice(0, max), gap = 14 * u;
  const leadPts = top[0]?.points || 0;
  let fs = 30 * u; x.font = `900 ${fs}px ${FONT}`; x.textBaseline = 'middle';
  let parts = top.map((p, i) => ({ p, lead: i === 0 && leadPts > 0, text: `${i === 0 && leadPts > 0 ? '👑 ' : `${i + 1}. `}${p.name}  ${p.points}` })).map(o => ({ ...o, w: x.measureText(o.text).width + 34 * u }));
  let all = parts.reduce((a, o) => a + o.w + gap, -gap);
  if (all > W - 40 * u && all > 0) {
    const shrink = (W - 40 * u) / all;
    fs = Math.max(16 * u, fs * shrink); x.font = `900 ${fs}px ${FONT}`;
    parts = parts.map(o => ({ ...o, w: x.measureText(o.text).width + 26 * u }));
    all = parts.reduce((a, o) => a + o.w + gap, -gap);
  }
  let px = (W - all) / 2; for (const o of parts) { x.fillStyle = runnerColor(o.p.color); x.beginPath(); x.roundRect(px, y * u, o.w, 48 * u, 24 * u); x.fill(); if (o.lead) { x.strokeStyle = '#fff5cc'; x.lineWidth = 3 * u; x.stroke(); } x.fillStyle = '#20131c'; x.textAlign = 'left'; x.fillText(o.text, px + 13 * u, (y + 25) * u, o.w - 26 * u); px += o.w + gap; }
  x.restore();
}
// Confeti 3D con balanceo y estrellas, y nieve suave, para cualquier vista.
class Confetti {
  constructor() { this.list = []; }
  rain(W, H, x0 = 0, n = 160) { for (let i = 0; i < n; i++) this.list.push({ x: x0 + Math.random() * W, y: -Math.random() * H * 0.6, vx: (Math.random() - 0.5) * 140, vy: 140 + Math.random() * 230, r: 5 + Math.random() * 7, rot: Math.random() * TAU, phase: Math.random() * TAU, star: i % 6 === 0, color: RUNNER_COLORS[i % 8] }); }
  frame(x, dt, H) {
    if (!this.list.length) return;
    const now = performance.now(), sec = dt / 1000;
    advance(this.list, p => { p.x += (p.vx + Math.sin(now * 0.004 + p.phase) * 48) * sec; p.y += p.vy * sec; p.life = p.y < H + 24 ? 1 : 0; });
    for (const p of this.list) {
      x.save(); x.translate(p.x, p.y); x.rotate(p.rot + now * 0.005); x.fillStyle = p.color;
      if (p.star) { const r = p.r * 1.1; x.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? r * 0.42 : r; i ? x.lineTo(Math.cos(a) * q, Math.sin(a) * q) : x.moveTo(Math.cos(a) * q, Math.sin(a) * q); } x.closePath(); x.fill(); }
      else x.fillRect(-p.r / 2, -p.r, p.r, p.r * 2 * (0.2 + 0.8 * Math.abs(Math.cos(now * 0.006 + p.rot))));
      x.restore();
    }
  }
}
class Flakes {
  constructor(n = 70) { this.list = Array.from({ length: n }, () => ({ x: Math.random(), y: Math.random(), v: 0.03 + Math.random() * 0.06, r: 1.5 + Math.random() * 3.5, p: Math.random() * 9 })); }
  frame(x, dt, W, H) { const t = performance.now() / 1000; x.globalAlpha = 0.75; for (const f of this.list) { f.y = (f.y + f.v * dt / 1000) % 1.05; stamp(x, SNOW_SPRITE, (f.x + Math.sin(t * 0.5 + f.p) * 0.01) * W, f.y * H, f.r); } x.globalAlpha = 1; }
}
