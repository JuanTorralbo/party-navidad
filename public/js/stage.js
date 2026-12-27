// Escenario de la tele: bucle de dibujo, hora a la que se dibuja y piezas comunes de las vistas.

// Muchas teles enseñan la imagen 20-150 ms tarde. «Ajustar la tele» mide ese retraso y aquí se
// compensa dibujando justo ese rato por delante todo lo que se puede predecir.
let displayLag = clamp(+localStorage.getItem('displayLag') || 0, 0, 250);
const viewNow = () => Clock.now() + displayLag;
function setDisplayLag(ms) { displayLag = ms; localStorage.setItem('displayLag', ms); }

// Solo funciona mientras hay partida.
const Stage = {
  canvas: $('stage'), view: null, raf: 0, last: 0, quality: 1, slow: 0,
  ctx: $('stage').getContext('2d', { alpha: false }),
  open(view) {
    this.close(); this.view = view; this.resize(); Clock.pace(250);
    this.last = performance.now(); this.slow = 0;
    this.raf = requestAnimationFrame(t => this.tick(t));
  },
  close() { cancelAnimationFrame(this.raf); if (this.view) Clock.pace(1000); this.view?.close?.(); this.view = null; $('panel').innerHTML = ''; $('panel').className = ''; },
  resize() {
    if (!this.view) return;
    const W = innerWidth, H = innerHeight;
    // Como mucho unos 3,7 megapíxeles (1440p): en una tele 4K no se nota y cuesta la mitad.
    this.k = Math.min(devicePixelRatio || 1, Math.sqrt(3.7e6 / (W * H))) * this.quality;
    // Dentro de un móvil la página va encogida: basta con los puntos que se ven de verdad.
    if (MINI) this.k = Math.min(Math.min(3, devicePixelRatio || 1) * (window.miniScale || 0.3), Math.sqrt(1.7e6 / (W * H))) * this.quality;
    this.canvas.width = Math.round(W * this.k); this.canvas.height = Math.round(H * this.k);
    this.view.resize(W, H, this.k);
  },
  tick(t) {
    const raw = t - this.last, dt = clamp(raw, 0, 100); this.last = t;
    if (window.miniOff) { this.raf = requestAnimationFrame(n => this.tick(n)); return; } // en el móvil, sin nadie mirando
    this.ctx.setTransform(this.k, 0, 0, this.k, 0, 0);
    this.view.frame(this.ctx, dt);
    // Si el equipo no llega a ~45 fps de forma sostenida, baja la resolución en vez de ir a tirones.
    this.slow = clamp(this.slow + (raw > 22 && raw < 250 ? 1 : -1), 0, 1000);
    if (this.slow > 60 && this.quality > 0.5) { this.quality *= 0.75; this.slow = 0; this.resize(); }
    this.raf = requestAnimationFrame(n => this.tick(n));
  },
};

const FONT = 'ui-rounded,"SF Pro Rounded",system-ui,sans-serif';
const probe = makeCanvas(1, 1).getContext('2d');
// Etiqueta con el nombre, dibujada una vez.
function nameTag(text, bg, fs, k, ink = '#20131c') {
  const font = `800 ${fs}px ${FONT}`; probe.font = font;
  const w = probe.measureText(text).width + fs * 1.1, h = fs * 1.55;
  return { w, h, c: layer(w, h, k, x => { x.fillStyle = bg; x.beginPath(); x.roundRect(0, 0, w, h, h / 2); x.fill(); x.fillStyle = ink; x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, h * 0.54); }) };
}
function outlined(x, text, px, py, size, fill, alpha = 1) {
  x.globalAlpha = alpha; x.font = `900 ${size}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  x.lineWidth = size * 0.2; x.strokeStyle = 'rgba(16,10,30,.85)'; x.strokeText(text, px, py); x.fillStyle = fill; x.fillText(text, px, py); x.globalAlpha = 1;
}
// Marcador superior: puntos de cada equipo y tiempo en medio.
function scoreBar(x, W, u, values, left, label = '') { // sin `values` (cada cual para sí), solo el reloj
  const w = (values ? 620 : label ? 340 : 210) * u, h = 92 * u, px = (W - w) / 2, py = 18 * u, secs = Math.max(0, Math.ceil(left / 1000)), hot = left < 10000 && left > 0;
  x.fillStyle = 'rgba(10,12,32,.78)'; x.beginPath(); x.roundRect(px, py, w, h, 28 * u); x.fill();
  if (values) [0, 1].forEach(i => { x.fillStyle = TEAM[i].main; x.beginPath(); x.roundRect(i ? px + w - 206 * u : px + 8 * u, py + 8 * u, 198 * u, h - 16 * u, 22 * u); x.fill(); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `900 ${50 * u}px ${FONT}`; x.fillText(values[i], i ? px + w - 107 * u : px + 107 * u, py + h * 0.53); });
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = label ? '#ffd166' : hot ? '#ff9a8f' : '#fff'; x.font = `900 ${(label ? 30 : 48) * u}px ${FONT}`;
  x.fillText(label || `${secs / 60 | 0}:${String(secs % 60).padStart(2, '0')}`, W / 2, py + h * 0.54);
}
// Cada cual para sí: quién va en cabeza, en una fila bajo el reloj. list: [{ name, color, points }]
function rankRow(x, W, u, list, y = 122, max = 5) {
  x.save(); const top = [...list].sort((a, b) => b.points - a.points).slice(0, max), fs = 30 * u, gap = 14 * u; x.font = `900 ${fs}px ${FONT}`; x.textBaseline = 'middle';
  const parts = top.map((p, i) => ({ p, text: `${i + 1}. ${p.name}  ${p.points}` })).map(o => ({ ...o, w: x.measureText(o.text).width + 34 * u })), all = parts.reduce((a, o) => a + o.w + gap, -gap);
  let px = (W - all) / 2; for (const o of parts) { x.fillStyle = runnerColor(o.p.color); x.beginPath(); x.roundRect(px, y * u, o.w, 48 * u, 24 * u); x.fill(); x.fillStyle = '#20131c'; x.textAlign = 'left'; x.fillText(o.text, px + 17 * u, (y + 25) * u); px += o.w + gap; }
  x.restore();
}
// Confeti y nieve que cae, para cualquier vista.
class Confetti {
  constructor() { this.list = []; }
  rain(W, H, x0 = 0, n = 160) { for (let i = 0; i < n; i++) this.list.push({ x: x0 + Math.random() * W, y: -Math.random() * H * 0.6, vx: (Math.random() - 0.5) * 100, vy: 150 + Math.random() * 220, r: 5 + Math.random() * 7, rot: Math.random() * TAU, color: RUNNER_COLORS[i % 8] }); }
  frame(x, dt, H) {
    if (!this.list.length) return;
    const now = performance.now();
    advance(this.list, p => { p.x += p.vx * dt / 1000; p.y += p.vy * dt / 1000; p.life = p.y < H + 20 ? 1 : 0; });
    for (const p of this.list) { x.save(); x.translate(p.x, p.y); x.rotate(p.rot + now * 0.004); x.fillStyle = p.color; x.fillRect(-p.r / 2, -p.r, p.r, p.r * 2 * Math.abs(Math.cos(now * 0.005 + p.rot))); x.restore(); }
  }
}
class Flakes {
  constructor(n = 70) { this.list = Array.from({ length: n }, () => ({ x: Math.random(), y: Math.random(), v: 0.03 + Math.random() * 0.06, r: 1.5 + Math.random() * 3.5, p: Math.random() * 9 })); }
  frame(x, dt, W, H) { const t = performance.now() / 1000; x.globalAlpha = 0.75; for (const f of this.list) { f.y = (f.y + f.v * dt / 1000) % 1.05; stamp(x, SNOW_SPRITE, (f.x + Math.sin(t * 0.5 + f.p) * 0.01) * W, f.y * H, f.r); } x.globalAlpha = 1; }
}
