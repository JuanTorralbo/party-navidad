// Personajes: las 6 cabezas, el cuerpo y Papá Noel. Los usan la tele y el móvil.
const LOOKS = ['Elfo', 'Muñeco de nieve', 'Reno', 'Pingüino', 'Galleta', 'Oso polar'];

const dot = (x, cx, cy, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); };
const oval = (x, cx, cy, rx, ry, c, rot = 0) => { x.fillStyle = c; x.beginPath(); x.ellipse(cx, cy, rx, ry, rot, 0, TAU); x.fill(); };
function ball3d(x, cx, cy, r, light, dark) { const g = x.createRadialGradient(cx - r * 0.35, cy - r * 0.45, r * 0.1, cx, cy, r * 1.05); g.addColorStop(0, light); g.addColorStop(1, dark); dot(x, cx, cy, r, g); }

// Cabeza de radio 1 centrada en el origen, mirando un poco a la derecha.
function drawHead(x, look, mood = 'ok') {
  x.save(); x.lineCap = x.lineJoin = 'round';
  const eyes = (c, y = -0.08, gap = 0.36, r = 0.12) => {
    if (mood === 'bad') { x.strokeStyle = c; x.lineWidth = 0.09; for (const k of [-1, 1]) { const cx = 0.12 + k * gap; x.beginPath(); x.moveTo(cx - 0.12, y - 0.12); x.lineTo(cx + 0.12, y + 0.12); x.moveTo(cx + 0.12, y - 0.12); x.lineTo(cx - 0.12, y + 0.12); x.stroke(); } return; }
    for (const k of [-1, 1]) { oval(x, 0.12 + k * gap, y, r, r * 1.3, c); dot(x, 0.16 + k * gap, y - r * 0.5, r * 0.35, '#fff'); }
  };
  const smile = (c, y = 0.3, w = 0.3) => { x.strokeStyle = c; x.lineWidth = 0.085; x.beginPath(); if (mood === 'bad') x.arc(0.14, y + 0.28, w * 0.8, Math.PI * 1.2, Math.PI * 1.8); else x.arc(0.14, y, w, 0.25, Math.PI - 0.25); x.stroke(); };
  const cheeks = (c, y = 0.22) => { oval(x, -0.46, y, 0.16, 0.1, c); oval(x, 0.7, y, 0.14, 0.1, c); };
  if (look === 0) { // elfo
    for (const k of [-1, 1]) { x.fillStyle = '#eeb48a'; path(x, [[k * 0.8, -0.2], [k * 1.15, -0.3, k * 1.35, -0.42, k * 1.5, -0.6], [k * 1.4, -0.1, k * 1.15, 0.2, k * 0.8, 0.22]], true); x.fill(); }
    ball3d(x, 0, 0, 0.95, '#ffe0c2', '#eeb48a'); cheeks('rgba(240,110,100,.4)'); eyes('#2b1a12'); smile('#a8452f'); dot(x, 0.16, 0.14, 0.1, '#e79b76');
    x.fillStyle = '#1f9d55'; path(x, [[-1, -0.38], [-0.95, -1.1, -0.35, -1.65, 0.35, -2.0], [0.55, -2.1, 1.0, -1.95, 1.15, -1.6], [0.8, -1.72, 0.65, -1.6, 0.72, -1.35], [0.85, -1.05, 0.98, -0.8, 1, -0.38]], true); x.fill();
    x.fillStyle = '#e23a4a'; x.beginPath(); x.roundRect(-1.08, -0.62, 2.16, 0.36, 0.18); x.fill(); dot(x, 1.15, -1.55, 0.17, '#ffd166');
  } else if (look === 1) { // muñeco de nieve
    ball3d(x, 0, 0, 0.97, '#ffffff', '#b9cfe6'); eyes('#1c1420'); if (mood === 'bad') smile('#1c1420', 0.35); else for (let i = 0; i < 5; i++) { const a = Math.PI * (0.22 + i * 0.14); dot(x, 0.14 + Math.cos(a) * 0.42, 0.26 + Math.sin(a) * 0.34, 0.055, '#1c1420'); }
    x.fillStyle = '#ff8a2a'; path(x, [[0.1, 0.04], [0.92, 0.2], [0.12, 0.28]], true); x.fill();
    x.fillStyle = '#262036'; x.beginPath(); x.roundRect(-1.05, -0.86, 2.1, 0.24, 0.12); x.fill(); x.beginPath(); x.roundRect(-0.66, -1.85, 1.32, 1.1, 0.12); x.fill(); x.fillStyle = '#e23a4a'; x.fillRect(-0.66, -1.12, 1.32, 0.26);
  } else if (look === 2) { // reno
    x.strokeStyle = '#d9bb8b'; for (const k of [-1, 1]) { x.lineWidth = 0.17; x.beginPath(); x.moveTo(k * 0.4, -0.8); x.bezierCurveTo(k * 0.55, -1.2, k * 0.9, -1.3, k * 0.85, -1.85); x.stroke(); x.lineWidth = 0.13; x.beginPath(); x.moveTo(k * 0.66, -1.2); x.lineTo(k * 0.32, -1.6); x.moveTo(k * 0.82, -1.42); x.lineTo(k * 1.2, -1.62); x.stroke(); }
    for (const k of [-1, 1]) oval(x, k * 1.02, -0.5, 0.36, 0.18, '#8a5230', k * -0.5);
    ball3d(x, 0, 0, 0.95, '#c98a5a', '#8a5230'); oval(x, 0.18, 0.4, 0.62, 0.45, '#f0dcc0'); eyes('#1c100a', -0.2); smile('#6b3a22', 0.45, 0.24); ball3d(x, 0.2, 0.18, 0.24, '#ff8a8f', '#e0182c');
  } else if (look === 3) { // pingüino
    ball3d(x, 0, 0, 0.97, '#3d4d74', '#19223e'); x.fillStyle = '#fff'; for (const k of [-1, 1]) { x.beginPath(); x.ellipse(0.12 + k * 0.34, -0.06, 0.42, 0.52, 0, 0, TAU); x.fill(); } oval(x, 0.12, 0.36, 0.66, 0.48, '#fff');
    eyes('#19223e', -0.1, 0.32); x.fillStyle = '#ffa02e'; path(x, [[-0.1, 0.12], [0.12, 0.02, 0.28, 0.02, 0.5, 0.12], [0.34, 0.4, 0.2, 0.46, 0.2, 0.46], [0.1, 0.4, 0, 0.3, -0.1, 0.12]], true); x.fill();
    x.strokeStyle = '#e23a4a'; x.lineWidth = 0.15; x.beginPath(); x.arc(0, -0.05, 1.02, Math.PI * 1.08, Math.PI * 1.92); x.stroke(); for (const k of [-1, 1]) ball3d(x, k * 0.98, -0.05, 0.31, '#ff7b84', '#b51f30');
  } else if (look === 4) { // galleta de jengibre
    ball3d(x, 0, 0, 0.97, '#d08a4c', '#9c5a28'); x.strokeStyle = '#fff6e4'; x.lineWidth = 0.1; x.beginPath(); for (let i = 0; i <= 24; i++) { const a = Math.PI * (1.02 + 0.96 * i / 24), r = 0.8 + (i % 2 ? 0.07 : -0.07); x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.stroke();
    eyes('#fff6e4', -0.1, 0.36, 0.13); for (const k of [-1, 1]) if (mood !== 'bad') dot(x, 0.15 + k * 0.36, -0.08, 0.06, '#3b1d0c'); smile('#fff6e4', 0.25, 0.36); cheeks('rgba(226,58,74,.65)', 0.26);
  } else { // oso polar
    for (const k of [-1, 1]) { ball3d(x, k * 0.72, -0.68, 0.34, '#fff', '#d5dfe8'); dot(x, k * 0.72, -0.64, 0.17, '#f3b8c4'); }
    ball3d(x, 0, 0, 0.97, '#ffffff', '#cfdbe6'); oval(x, 0.18, 0.34, 0.46, 0.36, '#eef4f8'); eyes('#1c1420', -0.12); oval(x, 0.2, 0.16, 0.2, 0.14, '#1c1420'); smile('#5a5568', 0.36, 0.2);
    x.fillStyle = '#3d8fe0'; x.beginPath(); x.arc(0, -0.34, 0.86, Math.PI, TAU); x.fill(); x.fillStyle = '#eaf4ff'; x.beginPath(); x.roundRect(-0.96, -0.5, 1.92, 0.3, 0.15); x.fill(); dot(x, 0, -1.24, 0.2, '#eaf4ff');
  }
  x.restore();
}

// Persona entera. Metros; origen en el suelo; mira a la derecha. Cabeza a 1,45 m.
// pose: { kind: 'stand' | 'run' | 'crouch' | 'cheer' | 'frozen', run: 0..1, arm: ángulo o null }
function drawBuddy(x, p, { kind = 'stand', run = 0, arm = null } = {}) {
  const coat = runnerColor(p.color), team = TEAM[p.team], a = run * TAU, running = kind === 'run', low = kind === 'crouch';
  const bob = running ? Math.abs(Math.sin(a)) * 0.06 : 0, drop = low ? 0.42 : 0;
  x.save(); x.lineCap = x.lineJoin = 'round';
  x.translate(0, -bob);
  const leg = (hx, s, shade) => { x.strokeStyle = shade; x.lineWidth = 0.19; x.beginPath(); x.moveTo(hx, -0.46 + drop * 0.6); if (low) { x.lineTo(hx + 0.22, -0.2); x.lineTo(hx + 0.02, -0.08); } else x.lineTo(hx + s * 0.26, -0.1 - Math.max(0, -s) * 0.08); x.stroke(); oval(x, hx + (low ? 0.08 : s * 0.28 + 0.06), low ? -0.07 : -0.08 - Math.max(0, -s) * 0.1, 0.17, 0.09, '#2b2030'); };
  const s = running ? Math.sin(a) : 0;
  leg(-0.13, -s, '#2f2a48'); leg(0.13, s, '#3b355a');
  x.translate(0, drop);
  const limb = (hx, hy, ex, ey, shade) => { x.strokeStyle = shade; x.lineWidth = 0.17; x.beginPath(); x.moveTo(hx, hy); x.lineTo(ex, ey); x.stroke(); dot(x, ex, ey, 0.105, team.dark); };
  if (kind === 'cheer') limb(-0.24, -0.9, -0.52, -1.42, coat); else limb(-0.22, -0.9, -0.36 - s * 0.2, -0.56, coat); // brazo lejano
  const g = x.createLinearGradient(-0.4, 0, 0.4, 0); g.addColorStop(0, coat); g.addColorStop(1, coat); x.fillStyle = g;
  path(x, [[-0.27, -1.06], [-0.36, -0.8, -0.4, -0.6, -0.4, -0.4], [-0.2, -0.3, 0.2, -0.3, 0.4, -0.4], [0.4, -0.6, 0.36, -0.8, 0.27, -1.06]], true); x.fill();
  const sh = x.createLinearGradient(-0.4, 0, 0.4, 0); sh.addColorStop(0, 'rgba(0,0,0,.26)'); sh.addColorStop(0.55, 'rgba(0,0,0,0)'); x.fillStyle = sh; x.fill();
  x.fillStyle = 'rgba(255,255,255,.92)'; x.beginPath(); x.roundRect(-0.42, -0.47, 0.84, 0.12, 0.06); x.fill();
  for (const y of [-0.82, -0.64]) dot(x, 0.1, y, 0.035, 'rgba(40,20,30,.7)');
  x.save(); x.translate(0.02, -1.45); x.scale(0.42, 0.42); drawHead(x, p.look, kind === 'frozen' ? 'bad' : 'ok'); x.restore();
  x.strokeStyle = team.main; x.lineWidth = 0.17; x.beginPath(); x.moveTo(-0.26, -1.06); x.quadraticCurveTo(0, -0.95, 0.28, -1.06); x.stroke(); // bufanda del equipo
  x.lineWidth = 0.14; x.beginPath(); x.moveTo(-0.22, -1.03); x.quadraticCurveTo(-0.46, -0.96, running ? -0.66 : -0.4, running ? -1.02 - s * 0.05 : -0.74); x.stroke();
  if (arm !== null) limb(0.2, -0.92, 0.2 + Math.cos(arm) * 0.46, -0.92 - Math.sin(arm) * 0.46, coat);
  else if (kind === 'cheer') limb(0.24, -0.9, 0.52, -1.42, coat); else limb(0.22, -0.9, 0.36 + s * 0.2, -0.56, coat);
  if (kind === 'frozen') { // bloque de hielo
    x.fillStyle = 'rgba(150,215,255,.5)'; x.strokeStyle = 'rgba(235,250,255,.95)'; x.lineWidth = 0.06; x.beginPath(); x.roundRect(-0.66, -2.2, 1.32, 2.2, 0.14); x.fill(); x.stroke();
    x.strokeStyle = 'rgba(255,255,255,.8)'; x.lineWidth = 0.08; x.beginPath(); x.moveTo(-0.45, -1.8); x.lineTo(-0.2, -2.02); x.moveTo(-0.45, -1.45); x.lineTo(-0.02, -1.85); x.stroke();
  }
  x.restore();
}

const BUDDY = { w: 2.4, h: 3, ox: 1.2, oy: 2.8 }, buddyCache = new Map();
// Un dibujo por persona, postura y escala, hecho la primera vez que hace falta.
function buddySprite(scale, p, kind, run = 0) {
  const s = Math.round(scale), f = kind === 'run' ? (run % 1 + 1) % 1 * 10 | 0 : 0, key = `${s}|${p.look}|${p.color}|${p.team}|${kind}|${f}`;
  let c = buddyCache.get(key);
  if (!c) {
    if (buddyCache.size > 600) buddyCache.clear();
    c = layer(BUDDY.w, BUDDY.h, s, x => { x.translate(BUDDY.ox, BUDDY.oy); drawBuddy(x, p, { kind, run: f / 10 }); });
    buddyCache.set(key, c);
  }
  return c;
}
function putBuddy(x, m, k, p, px, py, kind, run, flip) {
  const img = buddySprite(m * k, p, kind, run);
  if (!flip) return x.drawImage(img, px - BUDDY.ox * m, py - BUDDY.oy * m, BUDDY.w * m, BUDDY.h * m);
  x.save(); x.translate(px, py); x.scale(-1, 1); x.drawImage(img, -BUDDY.ox * m, -BUDDY.oy * m, BUDDY.w * m, BUDDY.h * m); x.restore();
}

// Avatar redondo para usar en HTML.
const avatarCache = new Map();
function avatar(p, size = 96) {
  const key = `${p.look}|${p.color}|${size}`;
  if (!avatarCache.has(key)) {
    const c = layer(size, size, 1, x => { x.scale(size / 100, size / 100); x.beginPath(); x.arc(50, 50, 50, 0, TAU); x.clip(); x.fillStyle = runnerColor(p.color); x.fillRect(0, 0, 100, 100); x.fillStyle = 'rgba(255,255,255,.2)'; x.fillRect(0, 0, 100, 50); x.translate(50, 62); x.scale(27, 27); drawHead(x, p.look); });
    avatarCache.set(key, c.toDataURL());
  }
  return avatarCache.get(key);
}
const avatarImg = (p, cls = 'av') => `<img class="${cls}" src="${avatar(p)}" alt="">`;

// Papá Noel de pie, ~3,4 m. back = de espaldas; angry = te ha visto.
function drawSanta(x, { back = false, angry = false } = {}) {
  x.save(); x.lineCap = x.lineJoin = 'round';
  for (const k of [-1, 1]) { x.fillStyle = '#b51f30'; x.beginPath(); x.roundRect(k * 0.42 - 0.3, -1.0, 0.6, 0.75, 0.1); x.fill(); x.fillStyle = '#241a26'; x.beginPath(); x.roundRect(k * 0.42 - 0.34, -0.5, 0.68, 0.5, 0.14); x.fill(); oval(x, k * 0.5, -0.06, 0.42, 0.13, '#17101a'); }
  const suit = x.createLinearGradient(-1, 0, 1, 0); suit.addColorStop(0, '#b51f30'); suit.addColorStop(0.45, '#f0475a'); suit.addColorStop(1, '#a51a2b');
  const arm = k => { x.strokeStyle = '#c92c3e'; x.lineWidth = 0.46; x.beginPath(); x.moveTo(k * 0.78, -2.05); if (back) { x.quadraticCurveTo(k * 1.6, -2.15, k * 0.42, -2.62); x.stroke(); return; } x.quadraticCurveTo(k * 1.5, -1.75, k * 0.95, -1.25); x.stroke(); dot(x, k * 0.95, -1.25, 0.27, '#fff'); dot(x, k * 0.9, -1.11, 0.2, '#241a26'); };
  if (!back) { arm(-1); arm(1); }
  x.fillStyle = suit; path(x, [[-0.72, -2.35], [-1.15, -1.9, -1.2, -1.2, -0.98, -0.72], [-0.5, -0.52, 0.5, -0.52, 0.98, -0.72], [1.2, -1.2, 1.15, -1.9, 0.72, -2.35]], true); x.fill();
  x.fillStyle = '#fff'; x.beginPath(); x.roundRect(-1.05, -0.86, 2.1, 0.3, 0.15); x.fill(); if (!back) x.fillRect(-0.12, -2.3, 0.24, 1.5);
  x.fillStyle = '#241a26'; x.beginPath(); x.roundRect(-1.1, -1.42, 2.2, 0.26, 0.08); x.fill(); if (!back) { x.strokeStyle = '#ffd166'; x.lineWidth = 0.08; x.strokeRect(-0.2, -1.45, 0.4, 0.32); }
  if (back) { arm(-1); arm(1); ball3d(x, 0, -2.66, 0.6, '#fff', '#d3d8e4'); x.strokeStyle = 'rgba(150,160,185,.5)'; x.lineWidth = 0.05; for (const k of [-0.28, 0, 0.28]) { x.beginPath(); x.moveTo(k, -2.5); x.quadraticCurveTo(k * 1.15, -2.3, k * 0.9, -2.14); x.stroke(); } } else {
    dot(x, 0, -2.66, 0.55, '#f6c9a4'); x.fillStyle = '#fff'; path(x, [[-0.56, -2.66], [-0.75, -2.1, -0.4, -1.62, 0, -1.55], [0.4, -1.62, 0.75, -2.1, 0.56, -2.66], [0.36, -2.42, -0.36, -2.42, -0.56, -2.66]], true); x.fill();
    for (const k of [-1, 1]) { x.fillStyle = '#fff'; x.beginPath(); x.ellipse(k * 0.2, -2.38, 0.24, 0.11, k * 0.25, 0, TAU); x.fill(); oval(x, k * 0.36, -2.58, 0.1, 0.07, 'rgba(240,90,90,.5)'); }
    dot(x, 0, -2.54, 0.11, '#ee9478');
    for (const k of [-1, 1]) { if (angry) { dot(x, k * 0.21, -2.74, 0.12, '#fff'); dot(x, k * 0.21 - 0.03, -2.73, 0.06, '#c81428'); } else dot(x, k * 0.2, -2.74, 0.065, '#241a26'); x.strokeStyle = '#fff'; x.lineWidth = 0.08; x.beginPath(); x.moveTo(k * 0.34, angry ? -2.95 : -2.9); x.lineTo(k * 0.08, angry ? -2.84 : -2.92); x.stroke(); }
    if (angry) oval(x, 0, -2.2, 0.12, 0.09, '#7a1420'); else { x.strokeStyle = '#b0404a'; x.lineWidth = 0.05; x.beginPath(); x.arc(0, -2.28, 0.12, 0.2, Math.PI - 0.2); x.stroke(); }
  }
  x.fillStyle = suit; path(x, [[-0.6, -2.9], [-0.62, -3.35, -0.2, -3.72, 0.25, -3.75], [0.75, -3.78, 1.05, -3.4, 1.02, -3.05], [0.85, -3.3, 0.65, -3.3, 0.6, -2.9]], true); x.fill();
  x.fillStyle = '#fff'; x.beginPath(); x.roundRect(-0.7, -3.06, 1.4, 0.26, 0.13); x.fill(); ball3d(x, 1.02, -2.98, 0.17, '#fff', '#d8dce6');
  x.restore();
}

// Árbol de Navidad decorado, altura h, base en (px, py).
function drawXmasTree(x, px, py, h, seed = 3) {
  const r = seeded(seed);
  x.fillStyle = '#4a2c1a'; x.fillRect(px - h * 0.035, py - h * 0.12, h * 0.07, h * 0.12);
  for (let i = 0; i < 5; i++) {
    const w = h * (0.36 - i * 0.06), y0 = py - h * (0.08 + i * 0.155), y1 = y0 - h * 0.28, g = x.createLinearGradient(px - w, 0, px + w, 0); g.addColorStop(0, '#0d4a2c'); g.addColorStop(0.45, '#238a52'); g.addColorStop(1, '#0c4027');
    x.fillStyle = g; path(x, [[px - w, y0], [px - w * 0.5, y0 - h * 0.05, px - w * 0.2, y1 + h * 0.08, px, y1], [px + w * 0.2, y1 + h * 0.08, px + w * 0.5, y0 - h * 0.05, px + w, y0], [px + w * 0.5, y0 + h * 0.045, px - w * 0.5, y0 + h * 0.045, px - w, y0]], true); x.fill();
    x.strokeStyle = '#ffd166'; x.lineWidth = h * 0.008; x.beginPath(); x.moveTo(px - w * 0.72, y0 - h * 0.035); x.quadraticCurveTo(px, y0 + h * 0.03, px + w * 0.6, y0 - h * 0.05); x.stroke();
    for (let j = 0; j < 6 - i; j++) ball3d(x, px + (r() - 0.5) * w * 1.35, y0 - r() * h * 0.08, h * 0.017, ['#ff8a8f', '#ffe9a8', '#a8e0ff', '#ffb3e6'][j % 4], ['#b51f30', '#c9912a', '#2f7fc4', '#b04a90'][j % 4]);
  }
  x.save(); x.shadowColor = '#ffe08a'; x.shadowBlur = h * 0.1; x.fillStyle = '#ffd84d'; x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = h * (i % 2 ? 0.022 : 0.055); x.lineTo(px + Math.cos(a) * q, py - h * 0.99 + Math.sin(a) * q); } x.closePath(); x.fill(); x.restore();
}
