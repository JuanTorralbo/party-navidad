// Cartas de «La polilla tramposa»: los bichos y el dibujo de cada carta. Los usan la tele y el móvil.
const CARD = { // color de fondo, color fuerte y nombre
  num: { bg: ['#fffaf0', '#ffe9c7'], main: '#d8452f', name: '' },
  hormiga: { bg: ['#ffe8d6', '#f7b98a'], main: '#8c3b1a', name: 'Hormiga' },
  cucaracha: { bg: ['#fdf0c8', '#e9c260'], main: '#7a4a12', name: 'Cucaracha' },
  mosquito: { bg: ['#dff7f3', '#8fd8cc'], main: '#0f6b66', name: 'Mosquito' },
  arana: { bg: ['#efe3ff', '#bf9cf0'], main: '#5a2ea0', name: 'Araña' },
  polilla: { bg: ['#3a3270', '#15112f'], main: '#ffd98a', name: 'Polilla' },
};
const CARD_H = 1.42; // alto / ancho
const NUM_COLORS = ['#e23a4a', '#e8821e', '#23a05a', '#2c7be0', '#9b4fd0'];

// Ojos saltones, para que todos los bichos tengan cara.
function bugEyes(x, y, gap, r, c = '#1c1420') { for (const k of [-1, 1]) { dot(x, k * gap, y, r, '#fff'); dot(x, k * gap + r * 0.15, y + r * 0.1, r * 0.55, c); dot(x, k * gap + r * 0.32, y - r * 0.2, r * 0.18, '#fff'); } }
function bugLegs(x, rows, len, color, w = 0.09) { x.strokeStyle = color; x.lineWidth = w; x.lineCap = 'round'; x.lineJoin = 'round'; for (const k of [-1, 1]) for (const [x0, y0, bend, drop] of rows) { x.beginPath(); x.moveTo(k * x0, y0); x.lineTo(k * (x0 + len * 0.55), y0 + bend); x.lineTo(k * (x0 + len), y0 + drop); x.stroke(); } }
function feelers(x, y, dx, dy, color, w = 0.06, tip = 0.07) { x.strokeStyle = color; x.lineWidth = w; for (const k of [-1, 1]) { x.beginPath(); x.moveTo(k * 0.12, y); x.quadraticCurveTo(k * dx * 0.3, y + dy, k * dx, y + dy); x.stroke(); if (tip) dot(x, k * dx, y + dy, tip, color); } }

// Origen en el centro; caben en un círculo de radio ~1.
const BUGS = {
  num(x, v) { // mariquita con tantos lunares como su número
    const c = NUM_COLORS[v - 1];
    bugLegs(x, [[0.6, -0.15, -0.12, 0.02], [0.66, 0.15, 0, 0.14], [0.56, 0.45, 0.06, 0.3]], 0.36, '#241a26', 0.1);
    feelers(x, -0.72, 0.36, -0.28, '#241a26'); dot(x, 0, -0.5, 0.42, '#241a26'); bugEyes(x, -0.6, 0.19, 0.15);
    ball3d(x, 0, 0.16, 0.74, c, c); const g = x.createRadialGradient(-0.28, -0.16, 0.05, 0, 0.16, 0.8); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(0.4, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.28)'); dot(x, 0, 0.16, 0.74, g);
    x.strokeStyle = '#241a26'; x.lineWidth = 0.06; x.beginPath(); x.moveTo(0, -0.56); x.lineTo(0, 0.89); x.stroke();
    const spots = { 1: [[0, 0.2]], 2: [[-0.34, 0.2], [0.34, 0.2]], 3: [[-0.36, 0.0], [0.36, 0.0], [0, 0.48]], 4: [[-0.33, -0.08], [0.33, -0.08], [-0.33, 0.44], [0.33, 0.44]], 5: [[-0.36, -0.08], [0.36, -0.08], [0, 0.2], [-0.34, 0.48], [0.34, 0.48]] }[v];
    for (const [a, b] of spots) dot(x, a, b, 0.14, '#241a26');
  },
  hormiga(x) {
    bugLegs(x, [[0.16, -0.12, -0.18, 0.1], [0.18, 0.06, -0.02, 0.24], [0.16, 0.2, 0.1, 0.46]], 0.62, '#6b2a12', 0.08);
    feelers(x, -0.78, 0.46, -0.2, '#6b2a12');
    ball3d(x, 0, 0.56, 0.42, '#d9703a', '#8c3b1a'); ball3d(x, 0, 0.04, 0.26, '#d9703a', '#8c3b1a'); ball3d(x, 0, -0.48, 0.38, '#e07c44', '#9a441f');
    bugEyes(x, -0.54, 0.17, 0.14); x.strokeStyle = '#4a1a0a'; x.lineWidth = 0.05; x.beginPath(); x.arc(0, -0.38, 0.12, 0.3, Math.PI - 0.3); x.stroke();
  },
  cucaracha(x) {
    bugLegs(x, [[0.42, -0.2, -0.18, -0.02], [0.48, 0.12, -0.02, 0.2], [0.42, 0.42, 0.14, 0.44]], 0.52, '#5a3208', 0.08);
    feelers(x, -0.74, 0.8, -0.16, '#5a3208', 0.05, 0);
    const g = x.createLinearGradient(-0.5, 0, 0.5, 0); g.addColorStop(0, '#7a4410'); g.addColorStop(0.45, '#c77f2c'); g.addColorStop(1, '#6b3a0c'); oval(x, 0, 0.2, 0.52, 0.76, g);
    x.strokeStyle = 'rgba(60,28,4,.6)'; x.lineWidth = 0.05; x.beginPath(); x.moveTo(0, -0.3); x.lineTo(0, 0.95); x.stroke(); for (const y of [0.3, 0.52, 0.72]) { x.beginPath(); x.moveTo(-0.42, y); x.quadraticCurveTo(0, y + 0.14, 0.42, y); x.stroke(); }
    oval(x, 0, -0.5, 0.4, 0.3, '#8f5418'); bugEyes(x, -0.56, 0.18, 0.15); x.strokeStyle = '#3c1c04'; x.lineWidth = 0.05; x.beginPath(); x.arc(0, -0.42, 0.11, 0.3, Math.PI - 0.3); x.stroke();
  },
  mosquito(x) {
    for (const k of [-1, 1]) { x.save(); x.scale(k, 1); x.globalAlpha = 0.75; oval(x, 0.56, -0.16, 0.56, 0.2, '#ffffff', -0.45); oval(x, 0.5, 0.14, 0.44, 0.15, '#eafffb', 0.1); x.globalAlpha = 1; x.strokeStyle = '#0f6b66'; x.lineWidth = 0.03; x.beginPath(); x.ellipse(0.56, -0.16, 0.56, 0.2, -0.45, 0, TAU); x.stroke(); x.beginPath(); x.ellipse(0.5, 0.14, 0.44, 0.15, 0.1, 0, TAU); x.stroke(); x.restore(); }
    bugLegs(x, [[0.1, 0.0, 0.24, 0.62], [0.1, 0.1, 0.4, 0.86]], 0.62, '#123c3a', 0.05);
    const g = x.createLinearGradient(0, 0, 0, 1); g.addColorStop(0, '#2aa198'); g.addColorStop(1, '#0c4b48'); oval(x, 0, 0.42, 0.17, 0.5, g); x.strokeStyle = 'rgba(255,255,255,.4)'; x.lineWidth = 0.05; for (const y of [0.25, 0.45, 0.65]) { x.beginPath(); x.moveTo(-0.14, y); x.lineTo(0.14, y); x.stroke(); }
    ball3d(x, 0, -0.02, 0.24, '#3bbbb0', '#0c5c58'); ball3d(x, 0, -0.46, 0.3, '#3bbbb0', '#0c5c58'); bugEyes(x, -0.54, 0.18, 0.17);
    x.strokeStyle = '#0c3f3c'; x.lineWidth = 0.06; x.beginPath(); x.moveTo(0, -0.34); x.lineTo(0.06, 0.06); x.stroke(); feelers(x, -0.72, 0.34, -0.2, '#0c3f3c', 0.045, 0.05);
  },
  arana(x) {
    x.strokeStyle = 'rgba(90,46,160,.4)'; x.lineWidth = 0.04; x.beginPath(); x.moveTo(0, -1.2); x.lineTo(0, -0.4); x.stroke();
    bugLegs(x, [[0.4, -0.1, -0.5, -0.24], [0.46, 0.06, -0.3, 0.16], [0.46, 0.22, -0.02, 0.42], [0.4, 0.36, 0.2, 0.62]], 0.56, '#3b1c70', 0.085);
    ball3d(x, 0, 0.16, 0.56, '#9a68e0', '#42207c'); x.fillStyle = 'rgba(255,255,255,.75)'; path(x, [[-0.16, 0.34], [0.16, 0.34], [-0.1, 0.62], [0.1, 0.62], [-0.16, 0.34]], true); x.globalAlpha = 0.35; x.fill(); x.globalAlpha = 1;
    bugEyes(x, 0.02, 0.2, 0.18); for (const k of [-1, 1]) dot(x, k * 0.4, -0.18, 0.06, '#fff'); x.strokeStyle = '#1e0c40'; x.lineWidth = 0.05; x.beginPath(); x.arc(0, 0.26, 0.13, 0.2, Math.PI - 0.2); x.stroke();
  },
  polilla(x) { // con antifaz, que para eso es la tramposa
    for (const k of [-1, 1]) {
      x.save(); x.scale(k, 1);
      const g = x.createRadialGradient(0.5, -0.2, 0.05, 0.4, -0.1, 0.95); g.addColorStop(0, '#f6dfb0'); g.addColorStop(0.6, '#c79a5c'); g.addColorStop(1, '#8a6434');
      x.fillStyle = g; path(x, [[0.08, -0.12], [0.3, -0.75, 0.85, -0.85, 1.05, -0.62], [1.1, -0.3, 0.9, 0.12, 0.1, 0.16]], true); x.fill();
      x.fillStyle = g; path(x, [[0.08, 0.1], [0.6, 0.12, 0.9, 0.35, 0.78, 0.72], [0.55, 0.95, 0.2, 0.7, 0.08, 0.35]], true); x.fill();
      ball3d(x, 0.68, -0.4, 0.2, '#fff3d0', '#e0bb7c'); dot(x, 0.68, -0.4, 0.1, '#4a2c5e'); dot(x, 0.52, 0.5, 0.11, '#4a2c5e'); x.restore();
    }
    ball3d(x, 0, 0.26, 0.24, '#f0e2c8', '#a98a5c'); oval(x, 0, 0.46, 0.18, 0.34, '#b8986a'); x.strokeStyle = 'rgba(90,60,30,.5)'; x.lineWidth = 0.04; for (const y of [0.4, 0.54, 0.68]) { x.beginPath(); x.moveTo(-0.15, y); x.lineTo(0.15, y); x.stroke(); }
    ball3d(x, 0, -0.16, 0.34, '#fff3dc', '#cdae7c');
    x.strokeStyle = '#8a6434'; x.lineWidth = 0.06; for (const k of [-1, 1]) { x.beginPath(); x.moveTo(k * 0.1, -0.46); x.quadraticCurveTo(k * 0.16, -0.8, k * 0.46, -0.92); x.stroke(); for (let i = 1; i < 5; i++) { const t = i / 5, px = k * (0.1 + 0.36 * t), py = -0.46 - 0.46 * Math.sqrt(t); x.beginPath(); x.moveTo(px, py); x.lineTo(px + k * 0.1, py + 0.08); x.stroke(); } }
    x.fillStyle = '#1d1630'; x.beginPath(); x.roundRect(-0.36, -0.3, 0.72, 0.25, 0.12); x.fill(); for (const k of [-1, 1]) { dot(x, k * 0.15, -0.175, 0.095, '#fff'); dot(x, k * 0.15 + 0.03, -0.17, 0.05, '#1d1630'); }
    x.strokeStyle = '#6b4a26'; x.lineWidth = 0.045; x.beginPath(); x.moveTo(-0.08, 0.04); x.quadraticCurveTo(0.06, 0.1, 0.14, -0.01); x.stroke();
  },
  chinche(x) { // la guardiana, con gorra y lupa
    bugLegs(x, [[0.5, -0.05, -0.1, 0.08], [0.56, 0.2, 0, 0.2], [0.5, 0.46, 0.1, 0.34]], 0.36, '#1d3a5e', 0.1);
    ball3d(x, 0, 0.22, 0.66, '#6fb7ff', '#1f5fa8'); x.strokeStyle = 'rgba(12,40,80,.5)'; x.lineWidth = 0.05; x.beginPath(); x.moveTo(-0.5, -0.06); x.lineTo(0, 0.4); x.lineTo(0.5, -0.06); x.moveTo(0, 0.4); x.lineTo(0, 0.86); x.stroke();
    ball3d(x, 0, -0.4, 0.4, '#8cc8ff', '#2a6cb5'); bugEyes(x, -0.38, 0.18, 0.15); x.strokeStyle = '#0e2c52'; x.lineWidth = 0.055; x.beginPath(); x.moveTo(-0.1, -0.16); x.lineTo(0.12, -0.18); x.stroke();
    x.fillStyle = '#15305a'; path(x, [[-0.46, -0.62], [-0.5, -0.98, 0.5, -0.98, 0.46, -0.62]], true); x.fill(); x.fillStyle = '#0c1f3e'; x.beginPath(); x.roundRect(-0.5, -0.68, 1, 0.12, 0.05); x.fill(); dot(x, 0, -0.8, 0.09, '#ffd166');
    x.save(); x.translate(0.72, 0.16); x.strokeStyle = '#7a4a1c'; x.lineWidth = 0.14; x.beginPath(); x.moveTo(0.1, 0.2); x.lineTo(0.28, 0.56); x.stroke(); dot(x, 0, 0, 0.28, 'rgba(225,245,255,.75)'); x.strokeStyle = '#ffd166'; x.lineWidth = 0.09; x.beginPath(); x.arc(0, 0, 0.28, 0, TAU); x.stroke(); x.restore();
  },
};

// Carta de ancho w con la esquina en el origen.
function drawCard(x, c, w) {
  const h = w * CARD_H, r = w * 0.1, s = CARD[c.k], dark = c.k === 'polilla', ink = c.k === 'num' ? NUM_COLORS[c.v - 1] : s.main;
  x.save();
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, s.bg[0]); g.addColorStop(1, s.bg[1]);
  x.fillStyle = '#fff'; x.beginPath(); x.roundRect(0, 0, w, h, r); x.fill();
  x.fillStyle = g; x.beginPath(); x.roundRect(w * 0.045, w * 0.045, w * 0.91, h - w * 0.09, r * 0.75); x.fill();
  if (dark) { const q = seeded(4); for (let i = 0; i < 16; i++) dot(x, w * (0.1 + q() * 0.8), h * (0.08 + q() * 0.84), w * 0.008, 'rgba(255,255,255,.7)'); }
  x.save(); x.translate(w / 2, h * (s.name ? 0.49 : 0.53)); x.scale(w * 0.36, w * 0.36); BUGS[c.k](x, c.v); x.restore();
  x.fillStyle = ink; x.textBaseline = 'middle'; x.textAlign = 'center'; x.font = `900 ${w * 0.27}px ui-rounded,"SF Pro Rounded",system-ui,sans-serif`;
  if (!dark) { x.fillText(c.v, w * 0.19, w * 0.22); if (!s.name) { x.save(); x.translate(w * 0.81, h - w * 0.22); x.rotate(Math.PI); x.fillText(c.v, 0, 0); x.restore(); } }
  if (s.name) { x.font = `900 ${w * 0.115}px ui-rounded,"SF Pro Rounded",system-ui,sans-serif`; x.fillText(s.name.toUpperCase(), w * 0.5, h - w * 0.16); }
  x.restore();
}
function drawCardBack(x, w) {
  const h = w * CARD_H, r = w * 0.1; x.save();
  x.fillStyle = '#fff'; x.beginPath(); x.roundRect(0, 0, w, h, r); x.fill();
  const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#c62b40'); g.addColorStop(1, '#7a1226'); x.fillStyle = g; x.beginPath(); x.roundRect(w * 0.06, w * 0.06, w * 0.88, h - w * 0.12, r * 0.7); x.fill(); x.clip();
  x.strokeStyle = 'rgba(255,209,102,.45)'; x.lineWidth = w * 0.02; for (let i = -6; i < 14; i++) { x.beginPath(); x.moveTo(i * w * 0.18, 0); x.lineTo(i * w * 0.18 + h, h); x.moveTo(i * w * 0.18, 0); x.lineTo(i * w * 0.18 - h, h); x.stroke(); }
  dot(x, w / 2, h / 2, w * 0.27, '#ffd166'); x.translate(w / 2, h / 2); x.scale(w * 0.2, w * 0.2); BUGS.polilla(x); x.restore();
}
// Dibujadas una vez por tamaño.
const cardCache = new Map();
function cardSprite(c, w, k = 1) {
  const s = Math.round(w), key = `${c ? c.k + c.v : 'dorso'}|${s}|${k}`;
  if (!cardCache.has(key)) { if (cardCache.size > 300) cardCache.clear(); cardCache.set(key, layer(s, s * CARD_H, k, x => (c ? drawCard(x, c, s) : drawCardBack(x, s)))); }
  return cardCache.get(key);
}
const cardUrls = new Map();
function cardUrl(c) { const key = c ? c.k + c.v : 'dorso'; if (!cardUrls.has(key)) cardUrls.set(key, cardSprite(c, 180, 1).toDataURL()); return cardUrls.get(key); }
let guardUrl = ''; // insignia de la chinche
const guardBadge = () => (guardUrl ||= layer(96, 96, 1, x => { x.translate(46, 52); x.scale(42, 42); BUGS.chinche(x); }).toDataURL());
