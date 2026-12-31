// Dibujo compartido: utilidades de canvas, sprites en caché, renos, trineo y paisaje nevado.
// Todo lo que no cambia se dibuja UNA vez en un canvas aparte y luego solo se copia.
const TEAM = [
  { name: 'Rojo', main: '#e23a4a', dark: '#8f1522', light: '#ff8f97' },
  { name: 'Verde', main: '#23a862', dark: '#0d5a32', light: '#86e5ae' },
];
// Color de cada reno dentro de su equipo (manta y etiqueta). El móvil muestra el mismo.
// Doce, para que con doce personas no se repita ninguno.
const RUNNER_COLORS = ['#ffd166', '#58c8ff', '#ff86cf', '#b795ff', '#ff9d4d', '#8df27f', '#ffffff', '#35e0d0', '#ff7070', '#d3a27c', '#d5f03c', '#8296ff'];
const runnerColor = slot => RUNNER_COLORS[slot % RUNNER_COLORS.length];

// Tinta de «Dibuja y adivina» (la última es la goma) y grosores, sobre un lienzo de 1000 x 1000.
const INK = ['#1f1b2e', '#e02f3f', '#2468d8', '#1f9a54', '#f5b915', '#8a5128', '#f27a1a', '#ffffff'];
const PEN = [9, 20, 46];
function inkLine(x, c, w, pts, from = null) {
  x.strokeStyle = x.fillStyle = INK[c]; x.lineWidth = PEN[w] * (c === 7 ? 1.8 : 1); x.lineCap = x.lineJoin = 'round';
  x.beginPath(); x.moveTo(...(from || pts)); for (let i = 0; i < pts.length; i += 2) x.lineTo(pts[i], pts[i + 1]);
  x.lineTo(pts.at(-2) + 0.01, pts.at(-1)); x.stroke();
}
// Las cuatro respuestas del quiz (y verdadero/falso): mismo color e icono en la tele y en el móvil.
const svg = d => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${d}</svg>`;
const OPTIONS = [
  { color: '#b56a00', icon: svg('<path d="M12 1.8l3.1 6.6 7.1.9-5.2 5 1.3 7.2L12 18l-6.3 3.5L7 14.300l-5.200-5 7.100-.9z"/>') },
  { color: '#16804a', icon: svg('<path d="M12 1l5.200 7h-2.700l4.300 5.500h-3L20.500 19H13.500v4h-3v-4H3.500l4.700-5.500h-3L9.500 8H6.800z"/>') },
  { color: '#7a45c4', icon: svg('<path d="M12 1.500a2 2 0 0 1 2 2v.4A7 7 0 0 1 19 10.600V16l2 2.500v1H3v-1L5 16v-5.400a7 7 0 0 1 5-6.700v-.4a2 2 0 0 1 2-2zM9.200 20.800h5.600a2.800 2.800 0 0 1-5.600 0z"/>') },
  { color: '#1f69c0', icon: svg('<path d="M2 7h4.400A3.400 3.400 0 0 1 12 3.400 3.400 3.400 0 0 1 17.600 7H22v5h-8.600V7.500h-2.800V12H2zM3.200 13.500h7.400V22H3.200zM13.400 13.500h7.400V22h-7.400zM9.200 4.700A1.300 1.300 0 0 0 8.600 7h2.200a2.400 2.400 0 0 0-1.600-2.300zm5.600 0A2.400 2.400 0 0 0 13.200 7h2.200a1.300 1.300 0 0 0-.6-2.300z"/>') },
];
const YES_NO = [
  { color: '#16804a', icon: svg('<path d="M9.300 19.600L2.200 12.500l3-3 4.100 4.100L18.800 4l3 3z"/>') },
  { color: '#c22a3b', icon: svg('<path d="M5 2l7 7 7-7 3 3-7 7 7 7-3 3-7-7-7 7-3-3 7-7-7-7z"/>') },
];
const optionStyle = (i, total) => (total === 2 ? YES_NO : OPTIONS)[i];

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
// Suavizado por tiempo real, no por fotograma: igual de rápido a 30, 60 o 120 Hz. tau en ms.
const ease = (from, to, dt, tau) => to + (from - to) * Math.exp(-dt / tau);

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return c;
}
// Azar repetible: el paisaje no cambia al redimensionar.
function seeded(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// Bola de luz difusa ya dibujada; se copia con drawImage en vez de crear un degradado cada vez.
function glowSprite(stops, size = 64) {
  const c = makeCanvas(size, size), x = c.getContext('2d'), g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [p, col] of stops) g.addColorStop(p, col);
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  return c;
}
// Canvas con la densidad de píxeles de la pantalla, ya dibujado.
function layer(w, h, k, draw) {
  const c = makeCanvas(w * k, h * k), x = c.getContext('2d');
  x.scale(k, k); draw(x, w, h);
  return c;
}
const stamp = (x, sprite, px, py, r) => x.drawImage(sprite, px - r, py - r, r * 2, r * 2);

function path(x, pts, close) {
  x.beginPath(); x.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) { const p = pts[i]; p.length === 2 ? x.lineTo(p[0], p[1]) : x.bezierCurveTo(...p); }
  if (close) x.closePath();
}

// ---------- Reno ----------
// Mira a la derecha. Unidades en metros; origen en el suelo bajo el centro del cuerpo.
// pose: { run: 0..1 fase del galope, null = quieto } | { air: 0..1 fase del salto } | { trip: true }
function drawReindeer(x, { color = '#ffd166', number = '', red = false, run = 0, air = null, trip = false } = {}) {
  const still = run === null && air === null, a = (run || 0) * TAU;
  const bob = air === null && !still ? Math.sin(a * 2 + 0.6) * 0.045 : 0;
  const pitch = air !== null ? lerp(-0.26, 0.24, air) : trip ? 0.3 : still ? 0 : Math.sin(a) * 0.055;
  x.save();
  x.translate(0, -1.02 + bob + (trip ? 0.16 : 0)); x.rotate(pitch);
  x.lineCap = x.lineJoin = 'round';

  const leg = (hx, hy, upper, lower, shade, w) => {
    const kx = hx + Math.sin(upper) * 0.46, ky = hy + Math.cos(upper) * 0.46;
    const fx = kx + Math.sin(lower) * 0.46, fy = ky + Math.cos(lower) * 0.46;
    x.strokeStyle = shade; x.lineWidth = w; x.beginPath(); x.moveTo(hx, hy); x.lineTo(kx, ky); x.stroke();
    x.lineWidth = w * 0.62; x.beginPath(); x.moveTo(kx, ky); x.lineTo(fx, fy); x.stroke();
    x.strokeStyle = '#2b1a12'; x.lineWidth = w * 0.8; x.beginPath(); x.moveTo(lerp(kx, fx, 0.88), lerp(ky, fy, 0.88)); x.lineTo(fx, fy); x.stroke();
  };
  const gallop = (hx, phase, back, shade, w) => {
    if (air !== null) {
      const tuck = Math.sin(air * Math.PI);
      if (back) leg(hx, 0.1, lerp(-0.4, -1.0, tuck), lerp(-0.7, -1.35, tuck), shade, w);
      else leg(hx, 0.12, lerp(0.5, 1.25, tuck), lerp(0.2, -0.15, tuck), shade, w);
      return;
    }
    if (still) return leg(hx, 0.1, back ? -0.12 : 0.04, back ? 0.1 : -0.02, shade, w);
    const s = Math.sin(a + phase), lift = Math.max(0, Math.cos(a + phase));
    const up = s * 0.85 + (back ? -0.08 : 0.06);
    leg(hx, 0.1, up, back ? up - 0.25 - lift * 0.75 + (1 - lift) * 0.3 : up - lift * 1.25, shade, w);
  };

  // patas del lado lejano
  gallop(-0.62, 0.9, true, '#5f3a24', 0.17); gallop(0.56, 3.9, false, '#5f3a24', 0.15);
  // cola
  x.fillStyle = '#f6ead9'; x.beginPath(); x.ellipse(-0.98, -0.26, 0.17, 0.1, -0.7, 0, TAU); x.fill();

  // cuerpo y cuello en una sola silueta
  const coat = x.createLinearGradient(0, -0.6, 0, 0.42);
  coat.addColorStop(0, '#b97a4b'); coat.addColorStop(0.55, '#94592f'); coat.addColorStop(1, '#6d3f22');
  x.fillStyle = coat;
  path(x, [[-0.95, -0.14], [-0.98, -0.44, -0.6, -0.45, -0.3, -0.4], [0.05, -0.36, 0.25, -0.38, 0.45, -0.5],
    [0.66, -0.64, 0.74, -0.86, 0.86, -1.04], [0.98, -1.1, 1.14, -1.02, 1.14, -0.86], [1.06, -0.55, 0.98, -0.25, 0.86, 0.02],
    [0.74, 0.3, 0.45, 0.32, 0.1, 0.28], [-0.3, 0.25, -0.4, 0.34, -0.68, 0.32], [-0.94, 0.26, -0.95, 0.05, -0.95, -0.14]], true);
  x.fill();
  // pecho claro
  x.fillStyle = 'rgba(246,230,208,.85)';
  path(x, [[1.1, -0.74], [1.04, -0.45, 0.98, -0.22, 0.86, 0], [0.8, 0.12, 0.7, 0.1, 0.72, -0.06], [0.78, -0.35, 0.92, -0.55, 1.1, -0.74]], true); x.fill();

  // patas cercanas
  gallop(-0.7, 0, true, '#8a5230', 0.2); gallop(0.6, 3.1, false, '#8a5230', 0.17);

  // manta del jugador
  x.fillStyle = color;
  path(x, [[-0.5, -0.45], [-0.2, -0.43, 0.02, -0.42, 0.2, -0.43], [0.26, -0.2, 0.25, 0, 0.2, 0.14], [-0.05, 0.2, -0.3, 0.2, -0.54, 0.16], [-0.6, -0.05, -0.58, -0.25, -0.5, -0.45]], true); x.fill();
  x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 0.05; x.beginPath(); x.moveTo(-0.52, 0.08); x.quadraticCurveTo(-0.16, 0.15, 0.2, 0.06); x.stroke();
  if (number !== '') {
    x.save(); x.translate(-0.17, -0.13); x.scale(0.01, 0.01); x.fillStyle = '#2a1620'; x.font = '900 40px system-ui,sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(number, 0, 0); x.restore();
  }
  // arnés y cascabel
  x.strokeStyle = '#c3263a'; x.lineWidth = 0.085; x.beginPath(); x.moveTo(0.5, -0.52); x.quadraticCurveTo(0.6, -0.1, 0.9, -0.1); x.stroke();
  x.fillStyle = '#ffd166'; x.beginPath(); x.arc(0.88, -0.06, 0.085, 0, TAU); x.fill();
  x.fillStyle = '#8a5a00'; x.beginPath(); x.arc(0.88, -0.04, 0.025, 0, TAU); x.fill();

  // cuernos
  const antler = (ox, shade, w) => {
    x.strokeStyle = shade; x.lineWidth = w;
    x.beginPath(); x.moveTo(0.98 + ox, -1.12); x.bezierCurveTo(0.8 + ox, -1.36, 0.72 + ox, -1.5, 0.82 + ox, -1.78); x.stroke();
    x.lineWidth = w * 0.8;
    for (const [sx, sy, ex, ey] of [[0.84, -1.34, 1.06, -1.5], [0.77, -1.5, 0.98, -1.72], [0.78, -1.42, 0.58, -1.6]]) { x.beginPath(); x.moveTo(sx + ox, sy); x.quadraticCurveTo(lerp(sx, ex, 0.8) + ox, sy, ex + ox, ey); x.stroke(); }
  };
  antler(0.12, '#a98a62', 0.065); antler(0, '#dcc092', 0.075);
  // cabeza
  x.fillStyle = '#a56a3e';
  path(x, [[0.84, -1.06], [0.88, -1.24, 1.12, -1.26, 1.24, -1.12], [1.38, -1.02, 1.52, -0.98, 1.54, -0.88], [1.54, -0.76, 1.38, -0.74, 1.2, -0.78], [1.02, -0.8, 0.84, -0.86, 0.84, -1.06]], true); x.fill();
  x.fillStyle = 'rgba(246,230,208,.9)'; x.beginPath(); x.ellipse(1.4, -0.85, 0.15, 0.085, 0.2, 0, TAU); x.fill();
  x.fillStyle = '#8a5230'; x.beginPath(); x.ellipse(0.82, -1.13, 0.17, 0.07, 0.35, 0, TAU); x.fill(); // oreja
  // ojo y nariz
  x.strokeStyle = x.fillStyle = '#1c100a';
  if (trip) { x.lineWidth = 0.035; x.beginPath(); x.moveTo(1.1, -1.08); x.lineTo(1.2, -0.98); x.moveTo(1.2, -1.08); x.lineTo(1.1, -0.98); x.stroke(); }
  else { x.beginPath(); x.ellipse(1.16, -1.03, 0.045, 0.06, 0, 0, TAU); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(1.175, -1.05, 0.018, 0, TAU); x.fill(); }
  x.fillStyle = red ? '#ff3344' : '#2b1a12'; x.beginPath(); x.arc(1.53, -0.9, red ? 0.1 : 0.07, 0, TAU); x.fill();
  if (red) { x.fillStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.arc(1.5, -0.935, 0.028, 0, TAU); x.fill(); }
  x.restore();
}

// Un fotograma de reno por color, postura y escala, dibujado la primera vez que hace falta.
const reindeerCache = new Map();
const RUN_FRAMES = 14, AIR_FRAMES = 8, SPRITE = { w: 3.9, h: 3.6, ox: 1.8, oy: 3.1 }; // metros
function reindeerSprite(scale, look, pose) {
  const s = Math.round(scale);
  const frame = pose.trip ? 't' : pose.air != null ? 'a' + Math.min(AIR_FRAMES - 1, pose.air * AIR_FRAMES | 0) : pose.run == null ? 's' : 'r' + ((pose.run % 1) * RUN_FRAMES | 0);
  const key = `${s}|${look.color}|${look.number}|${look.red ? 1 : 0}|${frame}`;
  let c = reindeerCache.get(key);
  if (!c) {
    if (reindeerCache.size > 700) reindeerCache.clear();
    c = makeCanvas(SPRITE.w * s, SPRITE.h * s);
    const x = c.getContext('2d'); x.scale(s, s); x.translate(SPRITE.ox, SPRITE.oy);
    const n = +frame.slice(1);
    drawReindeer(x, { ...look, trip: !!pose.trip, air: frame[0] === 'a' ? (n + 0.5) / AIR_FRAMES : null, run: frame[0] === 'r' ? n / RUN_FRAMES : null });
    reindeerCache.set(key, c);
  }
  return c;
}

// ---------- Trineo con Papá Noel (mira a la derecha; origen en el suelo, centro) ----------
// team: 0, 1 o unos colores propios { main, dark, light }.
function drawSleigh(x, team) {
  const t = TEAM[team] || team;
  x.save(); x.lineCap = x.lineJoin = 'round';
  // saco
  const sack = x.createRadialGradient(-1.05, -2.1, 0.1, -0.95, -1.8, 1); sack.addColorStop(0, '#b07a45'); sack.addColorStop(1, '#6b4423');
  x.fillStyle = sack; path(x, [[-1.6, -1.0], [-1.95, -1.9, -1.45, -2.45, -1.0, -2.5], [-0.5, -2.45, -0.2, -1.8, -0.35, -1.0]], true); x.fill();
  // regalos que asoman
  const gift = (gx, gy, s, c, r, rot) => { x.save(); x.translate(gx, gy); x.rotate(rot); x.fillStyle = c; x.fillRect(-s / 2, -s / 2, s, s); x.fillStyle = r; x.fillRect(-s * 0.09, -s / 2, s * 0.18, s); x.fillRect(-s / 2, -s * 0.09, s, s * 0.18); x.restore(); };
  gift(-1.25, -2.55, 0.5, '#58c8ff', '#fff', -0.3); gift(-0.75, -2.62, 0.44, '#ffd166', '#c3263a', 0.25);
  // Papá Noel
  const suit = x.createLinearGradient(0, -2.2, 0.8, -1); suit.addColorStop(0, '#e8394a'); suit.addColorStop(1, '#a31a2a');
  x.fillStyle = suit; path(x, [[-0.2, -0.95], [-0.3, -1.7, 0, -2.05, 0.35, -2.05], [0.75, -2.0, 0.95, -1.6, 0.9, -0.95]], true); x.fill();
  x.fillStyle = '#fff'; x.fillRect(0.28, -1.95, 0.16, 1);
  x.strokeStyle = '#c62838'; x.lineWidth = 0.27; x.beginPath(); x.moveTo(0.35, -1.72); x.quadraticCurveTo(0.72, -1.35, 1.12, -1.5); x.stroke();
  x.strokeStyle = '#fff'; x.lineWidth = 0.3; x.beginPath(); x.moveTo(1.06, -1.48); x.lineTo(1.1, -1.5); x.stroke();
  x.fillStyle = '#2b1a12'; x.beginPath(); x.arc(1.24, -1.53, 0.13, 0, TAU); x.fill();
  x.fillStyle = '#f3c3a2'; x.beginPath(); x.arc(0.42, -2.28, 0.31, 0, TAU); x.fill();
  x.fillStyle = '#fff'; path(x, [[0.14, -2.28], [0.1, -1.75, 0.4, -1.6, 0.62, -1.7], [0.86, -1.82, 0.84, -2.05, 0.74, -2.18], [0.6, -2.08, 0.4, -2.08, 0.14, -2.28]], true); x.fill();
  x.fillStyle = '#e8394a'; path(x, [[0.08, -2.4], [0.02, -2.85, 0.3, -3.0, 0.1, -3.02], [-0.25, -3.1, -0.42, -2.8, -0.4, -2.62], [-0.2, -2.8, 0.1, -2.9, 0.76, -2.42]], true); x.fill();
  x.fillStyle = '#fff'; x.beginPath(); x.roundRect(0.04, -2.52, 0.76, 0.17, 0.08); x.fill(); x.beginPath(); x.arc(-0.41, -2.58, 0.11, 0, TAU); x.fill();
  x.fillStyle = '#1c100a'; x.beginPath(); x.arc(0.6, -2.27, 0.035, 0, TAU); x.fill();
  x.fillStyle = '#e99a7e'; x.beginPath(); x.arc(0.73, -2.2, 0.06, 0, TAU); x.fill();
  // casco
  const hull = x.createLinearGradient(0, -1.35, 0, -0.35); hull.addColorStop(0, t.light); hull.addColorStop(0.25, t.main); hull.addColorStop(1, t.dark);
  x.fillStyle = hull;
  path(x, [[-1.95, -1.75], [-1.75, -1.3, -1.4, -1.15, -0.9, -1.12], [-0.2, -1.08, 0.5, -1.1, 0.95, -1.2], [1.25, -1.3, 1.4, -1.5, 1.62, -1.5], [1.9, -1.45, 1.85, -1.1, 1.68, -1.12], [1.6, -0.6, 1.1, -0.36, 0.5, -0.36], [-0.3, -0.34, -1, -0.34, -1.4, -0.42], [-1.95, -0.6, -2.15, -1.3, -1.95, -1.75]], true); x.fill();
  x.strokeStyle = '#ffd166'; x.lineWidth = 0.08; path(x, [[-1.95, -1.75], [-1.75, -1.3, -1.4, -1.15, -0.9, -1.12], [-0.2, -1.08, 0.5, -1.1, 0.95, -1.2], [1.25, -1.3, 1.4, -1.5, 1.62, -1.5]]); x.stroke();
  x.lineWidth = 0.05; x.beginPath(); x.arc(-0.95, -0.76, 0.2, 0, TAU); x.moveTo(0.05, -0.75); x.arc(-0.15, -0.75, 0.2, 0, TAU); x.moveTo(0.85, -0.77); x.arc(0.65, -0.77, 0.2, 0, TAU); x.stroke();
  // patines
  x.strokeStyle = '#e6c26a'; x.lineWidth = 0.09; path(x, [[-1.95, -0.06], [1.5, -0.06], [2.0, -0.06, 2.15, -0.4, 1.95, -0.62]]); x.stroke();
  x.beginPath(); x.moveTo(-1.1, -0.38); x.lineTo(-1.1, -0.06); x.moveTo(0.1, -0.36); x.lineTo(0.1, -0.06); x.moveTo(1.1, -0.45); x.lineTo(1.1, -0.06); x.stroke();
  x.restore();
}

// ---------- Paisaje ----------
function drawSky(x, W, H, { top, mid, low, aurora, seed = 1, moon = true }) {
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, top); g.addColorStop(0.55, mid); g.addColorStop(1, low);
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  const r = seeded(seed);
  for (let i = 0; i < W * H / 5200; i++) { x.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.7})`; const s = r() < 0.07 ? 2.2 : 1.1; x.beginPath(); x.arc(r() * W, r() * H * 0.7, s, 0, TAU); x.fill(); }
  x.save(); x.globalCompositeOperation = 'lighter';
  const strips = aurora.map(col => layer(1, 256, 1, c => {
    const ag = c.createLinearGradient(0, 0, 0, 256);
    ag.addColorStop(0, 'rgba(0,0,0,0)'); ag.addColorStop(0.8, col); ag.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = ag; c.fillRect(0, 0, 1, 256);
  }));
  for (let k = 0; k < 3; k++) { // aurora: cortinas verticales de luz (3 tiras cacheadas en vez de 1.150+ gradientes)
    const baseY = H * (0.3 + k * 0.1), ph = r() * 9, strip = strips[k % strips.length];
    for (let i = 0; i < W; i += 5) {
      const y = baseY + Math.sin(i / W * 5 + ph) * H * 0.07 + Math.sin(i / W * 13 + ph) * H * 0.02, h = H * (0.2 + 0.07 * Math.sin(i / W * 21 + ph));
      x.globalAlpha = 0.3 * (0.5 + 0.5 * Math.sin(i / W * 8 + ph * 2)) * Math.sin(i / W * Math.PI);
      x.drawImage(strip, i, y - h, 5, h);
    }
  }
  x.restore();
  if (moon) {
    const mx = W * 0.83, my = H * 0.2, mr = Math.min(W, H) * 0.055;
    const halo = x.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 5); halo.addColorStop(0, 'rgba(255,244,214,.35)'); halo.addColorStop(1, 'rgba(255,244,214,0)');
    x.fillStyle = halo; x.fillRect(mx - mr * 5, my - mr * 5, mr * 10, mr * 10);
    x.fillStyle = '#fff6dc'; x.beginPath(); x.arc(mx, my, mr, 0, TAU); x.fill();
    x.fillStyle = 'rgba(214,196,150,.35)'; for (const [a, b, c] of [[-.3, -.2, .22], [.3, .25, .28], [.1, -.45, .13]]) { x.beginPath(); x.arc(mx + a * mr, my + b * mr, c * mr, 0, TAU); x.fill(); }
  }
}

// Sierra que casa consigo misma en los bordes para poder repetirla en el scroll.
function drawRidge(x, W, baseY, amp, color, cap, seed) {
  const r = seeded(seed), ph = [r() * TAU, r() * TAU, r() * TAU];
  const y = i => { const u = i / W * TAU; return baseY - amp * (0.5 + 0.28 * Math.sin(u * 2 + ph[0]) + 0.16 * Math.abs(Math.sin(u * 5 + ph[1])) + 0.08 * Math.sin(u * 11 + ph[2])); };
  const g = x.createLinearGradient(0, baseY - amp, 0, baseY); g.addColorStop(0, cap); g.addColorStop(0.55, color); g.addColorStop(1, color);
  x.fillStyle = g; x.beginPath(); x.moveTo(0, baseY + amp * 2);
  for (let i = 0; i <= W; i += 6) x.lineTo(i, y(i));
  x.lineTo(W, y(0)); x.lineTo(W, baseY + amp * 2); x.closePath(); x.fill();
}

function drawPine(x, px, py, h, dark, snow) {
  x.fillStyle = '#2a1a12'; x.fillRect(px - h * 0.03, py - h * 0.12, h * 0.06, h * 0.13);
  for (let i = 0; i < 4; i++) {
    const w = h * (0.27 - i * 0.052), y0 = py - h * (0.08 + i * 0.2), y1 = y0 - h * 0.34;
    x.fillStyle = dark; path(x, [[px - w, y0], [px - w * 0.5, y0 - h * 0.06, px - w * 0.2, y1 + h * 0.1, px, y1], [px + w * 0.2, y1 + h * 0.1, px + w * 0.5, y0 - h * 0.06, px + w, y0], [px + w * 0.4, y0 + h * 0.035, px - w * 0.4, y0 + h * 0.035, px - w, y0]], true); x.fill();
    x.fillStyle = snow; path(x, [[px - w * 0.62, y0 - h * 0.075], [px - w * 0.3, y0 - h * 0.14, px - w * 0.12, y1 + h * 0.08, px, y1], [px + w * 0.06, y1 + h * 0.12, px + w * 0.1, y0 - h * 0.15, px + w * 0.2, y0 - h * 0.12], [px, y0 - h * 0.15, px - w * 0.25, y0 - h * 0.06, px - w * 0.62, y0 - h * 0.075]], true); x.fill();
  }
}

function drawCabin(x, px, py, s) {
  x.fillStyle = '#4a2c1d'; x.fillRect(px - s * 0.5, py - s * 0.5, s, s * 0.5);
  x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = s * 0.02; for (let i = 1; i < 5; i++) { x.beginPath(); x.moveTo(px - s * 0.5, py - s * 0.1 * i); x.lineTo(px + s * 0.5, py - s * 0.1 * i); x.stroke(); }
  x.fillStyle = '#5c3a28'; x.fillRect(px + s * 0.2, py - s * 1.02, s * 0.14, s * 0.35);
  x.fillStyle = '#eef6ff'; path(x, [[px - s * 0.66, py - s * 0.44], [px, py - s * 0.98], [px + s * 0.66, py - s * 0.44], [px + s * 0.6, py - s * 0.36, px + s * 0.5, py - s * 0.46, px, py - s * 0.8], [px - s * 0.5, py - s * 0.46, px - s * 0.6, py - s * 0.36, px - s * 0.66, py - s * 0.44]], true); x.fill();
  x.save(); x.shadowColor = '#ffb84d'; x.shadowBlur = s * 0.35; x.fillStyle = '#ffd27a'; x.fillRect(px - s * 0.36, py - s * 0.37, s * 0.2, s * 0.2); x.fillRect(px + s * 0.16, py - s * 0.37, s * 0.2, s * 0.2); x.restore();
  x.fillStyle = '#2d1a10'; x.fillRect(px - s * 0.09, py - s * 0.34, s * 0.18, s * 0.34);
}

// Fondo de la sala: se dibuja una vez por tamaño con estética cálida de cuento navideño.
function drawWinterScene(canvas) {
  const W = canvas.width, H = canvas.height, x = canvas.getContext('2d');
  drawSky(x, W, H * 0.86, { top: '#050c1f', mid: '#0d2346', low: '#22476b', aurora: ['#2fe6a0', '#48bfff', '#a67aff'], seed: 7 });
  drawRidge(x, W, H * 0.8, H * 0.28, '#173454', '#5c89b0', 3);
  drawRidge(x, W, H * 0.86, H * 0.17, '#112945', '#395f85', 11);
  const r = seeded(21);
  for (let i = 0; i < 52; i++) drawPine(x, r() * W, H * (0.86 + r() * 0.03), H * (0.08 + r() * 0.09), '#0c2938', 'rgba(210,232,250,.55)');
  const snow = x.createLinearGradient(0, H * 0.84, 0, H); snow.addColorStop(0, '#c2daf0'); snow.addColorStop(1, '#688cb0');
  x.fillStyle = snow; path(x, [[0, H * 0.9], [W * 0.25, H * 0.82, W * 0.45, H * 0.93, W * 0.68, H * 0.87], [W * 0.82, H * 0.84, W * 0.92, H * 0.88, W, H * 0.86], [W, H], [0, H]], true); x.fill();
  // Cabañas cálidas con brillo dorado en la nieve y humo suave de chimenea
  for (const [cx, cy, cs] of [[W * 0.11, H * 0.895, H * 0.085], [W * 0.9, H * 0.885, H * 0.108]]) {
    const pool = x.createRadialGradient(cx, cy, cs * 0.1, cx, cy, cs * 1.15);
    pool.addColorStop(0, 'rgba(255,198,98,.38)'); pool.addColorStop(1, 'rgba(255,198,98,0)');
    x.fillStyle = pool; x.fillRect(cx - cs * 1.2, cy - cs * 0.6, cs * 2.4, cs * 1.2);
    x.fillStyle = 'rgba(225,238,255,.16)';
    for (let k = 0; k < 4; k++) { x.beginPath(); x.arc(cx + cs * (0.28 + k * 0.07), cy - cs * (1.1 + k * 0.18), cs * (0.07 + k * 0.045), 0, TAU); x.fill(); }
    drawCabin(x, cx, cy, cs);
  }
  drawPine(x, W * 0.03, H * 0.94, H * 0.18, '#0a2330', 'rgba(232,244,255,.85)');
  drawPine(x, W * 0.972, H * 0.93, H * 0.21, '#0a2330', 'rgba(232,244,255,.85)');
  // Guirnaldas cálidas con bokeh dorado en las esquinas superiores
  const bulbs = (x0, y0, x1, y1, sag, n) => {
    x.strokeStyle = 'rgba(255,220,150,.28)'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(x0, y0); x.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag, x1, y1); x.stroke();
    for (let i = 1; i < n; i++) {
      const t = i / n, bx = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * ((x0 + x1) / 2) + t * t * x1;
      const by = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * ((y0 + y1) / 2 + sag) + t * t * y1;
      const glow = x.createRadialGradient(bx, by, 1, bx, by, 26);
      glow.addColorStop(0, 'rgba(255,228,150,.85)'); glow.addColorStop(0.35, 'rgba(255,186,80,.35)'); glow.addColorStop(1, 'rgba(255,186,80,0)');
      x.fillStyle = glow; x.fillRect(bx - 26, by - 26, 52, 52);
      x.fillStyle = '#fff5d1'; x.beginPath(); x.arc(bx, by, 4.5, 0, TAU); x.fill();
    }
  };
  bulbs(-20, H * 0.02, W * 0.34, -10, H * 0.11, 9);
  bulbs(W * 0.66, -10, W + 20, H * 0.02, H * 0.11, 9);
}
