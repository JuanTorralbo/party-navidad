// Vistas de tele para los 4 clásicos de mesa y fiesta: Dominó, La Oca, Parchís y El Ahorcado.

// ---------- Helpers compartidos ----------
const PIP_POS = {
  0: [],
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};

// Mezcla un color #rrggbb con blanco (k > 0) o con negro (k < 0).
function tint(hex, k) {
  const n = parseInt(hex.slice(1), 16), to = k > 0 ? 255 : 0, q = Math.abs(k);
  return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(v + (to - v) * q)).join()})`;
}
function drawDie(x, cx, cy, size, val, accent = '#ffd166', spin = 0) {
  const r = size * 0.2;
  x.save(); x.translate(cx, cy); oval(x, size * 0.04, size * 0.56, size * 0.56, size * 0.13, 'rgba(0,0,0,.35)');
  x.rotate(spin);
  x.fillStyle = '#cfc4ad'; x.beginPath(); x.roundRect(-size / 2, -size / 2 + size * 0.07, size, size, r); x.fill();
  const g = x.createLinearGradient(-size / 2, -size / 2, size / 2, size / 2); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#eee4d0');
  x.fillStyle = g; x.strokeStyle = accent; x.lineWidth = Math.max(2, size * 0.035);
  x.beginPath(); x.roundRect(-size / 2, -size / 2, size, size, r); x.fill(); x.stroke();
  const spread = size * 0.27, pr = size * 0.09;
  for (const [px, py] of PIP_POS[val] || []) { dot(x, px * spread, py * spread, pr, '#1b2038'); dot(x, px * spread - pr * 0.25, py * spread + pr * 0.3, pr * 0.45, 'rgba(120,130,170,.45)'); }
  x.restore();
}
// El dado rueda un momento antes de enseñar el número.
const DIE_ROLL_MS = 480;
function drawRollingDie(x, cx, cy, size, val, rolledAt, accent) {
  const t = performance.now() - (rolledAt ?? -1e9);
  if (t > DIE_ROLL_MS) return drawDie(x, cx, cy, size, val, accent);
  const k = 1 - t / DIE_ROLL_MS;
  drawDie(x, cx, cy - Math.abs(Math.sin(k * 9)) * size * 0.35 * k, size, 1 + (Math.floor(t / 55) * 5 + val) % 6, accent, k * 5);
}

// Mesa de madera con luz cálida y ramas de abeto en las esquinas. Se dibuja una sola vez.
function drawTable(x, W, H, u, warm, dark, seed = 5) {
  const r = seeded(seed), plank = H / 7;
  x.fillStyle = dark; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 7; i++) {
    x.fillStyle = `rgba(${r() < 0.5 ? '255,214,160' : '20,8,4'},${0.03 + r() * 0.07})`; x.fillRect(0, i * plank, W, plank);
    x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, i * plank, W, 2.5 * u); x.fillStyle = 'rgba(255,220,170,.07)'; x.fillRect(0, i * plank + 2.5 * u, W, 2 * u);
    x.strokeStyle = 'rgba(0,0,0,.13)'; x.lineWidth = 1.6 * u;
    for (let j = 0; j < 6; j++) { const y = i * plank + (0.12 + r() * 0.8) * plank, a = r() * 14 * u; x.beginPath(); x.moveTo(0, y); for (let q = 1; q <= 8; q++) x.lineTo(W * q / 8, y + Math.sin(q * 1.7 + j) * a * 0.5); x.stroke(); }
  }
  const g = x.createRadialGradient(W * 0.45, H * 0.45, H * 0.1, W * 0.45, H * 0.5, W * 0.68); g.addColorStop(0, warm); g.addColorStop(1, 'rgba(4,4,14,.72)');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  const glow = glowSprite([[0, 'rgba(255,226,150,.9)'], [0.25, 'rgba(255,190,90,.4)'], [1, 'rgba(255,170,60,0)']]);
  const sprig = (px, py, a, len) => {
    x.save(); x.translate(px, py); x.rotate(a); x.lineCap = 'round';
    x.strokeStyle = '#3d2716'; x.lineWidth = 7 * u; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(len * 0.5, 10 * u, len, 0); x.stroke();
    for (let q = 0; q < 1; q += 0.022) for (const k of [-1, 1]) { const l = (46 - 26 * q) * u, ox = len * q, oy = Math.sin(q * Math.PI) * 5 * u; x.strokeStyle = ['#17623a', '#1f7d4a', '#0f4a2b', '#2f9a5e'][r() * 4 | 0]; x.lineWidth = 3.2 * u; x.beginPath(); x.moveTo(ox, oy); x.lineTo(ox + l * 0.75, oy + k * l * (0.5 + r() * 0.35)); x.stroke(); }
    x.restore();
  };
  for (const [cx, cy, a] of [[0, 0, 0.35], [W, 0, Math.PI - 0.35], [0, H, -0.35], [W, H, Math.PI + 0.35]]) {
    sprig(cx, cy, a, 250 * u); sprig(cx, cy, a + (a > 0 ? 0.5 : -0.5) * (cx ? -1 : 1), 200 * u); sprig(cx, cy, a - (a > 0 ? 0.3 : -0.3) * (cx ? -1 : 1), 170 * u);
    const sx = cx ? -1 : 1, sy = cy ? -1 : 1, balls = [['#ff8a8f', '#a51a2b'], ['#ffe9a8', '#b57f1a'], ['#a8d8ff', '#1f5fa8']];
    balls.forEach(([l, d], q) => ball3d(x, cx + sx * (34 + q * 58) * u, cy + sy * (74 - q * 26) * u, (25 - q * 4) * u, l, d));
    for (let q = 0; q < 6; q++) { const px = cx + sx * (20 + r() * 230) * u, py = cy + sy * (10 + r() * 80) * u; stamp(x, glow, px, py, 34 * u); dot(x, px, py, 4.5 * u, '#fff6d8'); }
  }
}
// Marco de madera con bisel y esquinas doradas alrededor de un tablero.
function drawFrame(x, bx, by, bw, bh, u) {
  const m = 24 * u;
  x.save(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 44 * u; x.shadowOffsetY = 16 * u; x.fillStyle = '#5a361b'; x.beginPath(); x.roundRect(bx - m, by - m, bw + m * 2, bh + m * 2, 22 * u); x.fill(); x.restore();
  const g = x.createLinearGradient(bx, by - m, bx + bw * 0.3, by + bh + m); g.addColorStop(0, '#b0743f'); g.addColorStop(0.5, '#7c4a24'); g.addColorStop(1, '#4d2c14');
  x.fillStyle = g; x.beginPath(); x.roundRect(bx - m, by - m, bw + m * 2, bh + m * 2, 22 * u); x.fill();
  x.strokeStyle = 'rgba(255,225,170,.45)'; x.lineWidth = 2.5 * u; x.beginPath(); x.roundRect(bx - m + 3 * u, by - m + 3 * u, bw + m * 2 - 6 * u, bh + m * 2 - 6 * u, 20 * u); x.stroke();
  x.strokeStyle = 'rgba(20,8,2,.7)'; x.lineWidth = 5 * u; x.strokeRect(bx - 2 * u, by - 2 * u, bw + 4 * u, bh + 4 * u);
  for (const [cx, cy] of [[bx - m * 0.5, by - m * 0.5], [bx + bw + m * 0.5, by - m * 0.5], [bx - m * 0.5, by + bh + m * 0.5], [bx + bw + m * 0.5, by + bh + m * 0.5]]) ball3d(x, cx, cy, 8 * u, '#fff0bd', '#a86f14');
}
// Ficha redonda con volumen (se dibuja una vez por color y tamaño).
const chipCache = new Map();
function drawChip(x, px, py, r, color, k, active) {
  const key = `${color}|${Math.round(r * k)}`;
  if (!chipCache.has(key)) {
    if (chipCache.size > 60) chipCache.clear();
    chipCache.set(key, layer(r * 2.6, r * 2.8, k, c => {
      c.translate(r * 1.3, r * 1.3); oval(c, 0, r * 0.42, r * 1.06, r * 0.98, 'rgba(0,0,0,.38)');
      dot(c, 0, r * 0.18, r, tint(color, -0.45));
      const g = c.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.1, 0, 0, r * 1.05); g.addColorStop(0, tint(color, 0.5)); g.addColorStop(0.55, color); g.addColorStop(1, tint(color, -0.22)); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = r * 0.07; c.beginPath(); c.arc(0, 0, r * 0.8, 0, TAU); c.stroke();
    }));
  }
  if (active) { const q = 1.12 + 0.07 * Math.sin(performance.now() / 160); x.strokeStyle = '#fff3c4'; x.lineWidth = r * 0.17; x.beginPath(); x.arc(px, py, r * q, 0, TAU); x.stroke(); }
  x.drawImage(chipCache.get(key), px - r * 1.3, py - r * 1.3, r * 2.6, r * 2.8);
}
// Reloj de la partida, para los juegos con límite de tiempo.
function drawClock(x, u, endAt, phase) {
  if (!endAt || phase !== 'playing') return;
  const left = Math.max(0, Math.ceil((endAt - viewNow()) / 1000)), hot = left <= 30;
  x.fillStyle = 'rgba(8,14,36,.84)'; x.beginPath(); x.roundRect(22 * u, 22 * u, 142 * u, 60 * u, 18 * u); x.fill();
  x.fillStyle = hot ? '#ff9a8f' : '#fff'; x.font = `900 ${34 * u}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(`${left / 60 | 0}:${String(left % 60).padStart(2, '0')}`, 93 * u, 54 * u);
}
const shortName = (p, n) => (p.away ? '💤 ' : '') + p.name.slice(0, p.away ? n - 2 : n);

function drawDominoTile(x, a, b, cx, cy, w, h, vertical = false, glow = false) {
  x.save();
  x.translate(cx, cy);
  if (vertical) x.rotate(Math.PI / 2);
  const r = Math.min(w, h) * 0.16;
  const lift = Math.min(w, h) * 0.09, [dx, dy] = vertical ? [lift, 0] : [0, lift]; // el canto, siempre hacia abajo
  x.fillStyle = 'rgba(0,0,0,.32)';
  x.beginPath(); x.roundRect(-w / 2 + dx * 1.9 + 2, -h / 2 + dy * 1.9 + 2, w, h, r); x.fill();
  x.fillStyle = '#a99b7c'; x.beginPath(); x.roundRect(-w / 2 + dx, -h / 2 + dy, w, h, r); x.fill();
  x.fillStyle = '#fdf9ef';
  x.strokeStyle = glow ? '#ffd166' : '#c8bfa6';
  x.lineWidth = glow ? 4 : 2;
  x.beginPath(); x.roundRect(-w / 2, -h / 2, w, h, r); x.fill(); x.stroke();
  // Línea divisoria
  x.strokeStyle = '#9b9178'; x.lineWidth = Math.max(1.5, h * 0.04);
  x.beginPath(); x.moveTo(0, -h * 0.4); x.lineTo(0, h * 0.4); x.stroke();
  const half = w / 4, spread = Math.min(w / 4, h / 2) * 0.56, pr = Math.max(2.2, Math.min(w, h) * 0.085);
  for (const [val, ox] of [[a, -half], [b, half]]) {
    for (const [px, py] of PIP_POS[val] || []) { dot(x, ox + px * spread, py * spread, pr, '#191d32'); dot(x, ox + px * spread + pr * 0.2, py * spread + pr * 0.25, pr * 0.5, 'rgba(110,120,160,.4)'); }
  }
  x.restore();
}

function drawBannerBar(x, W, u, text, sub = '', progress = null) {
  const bw = Math.min(W * 0.78, 1280 * u), bh = 68 * u, bx = (W - bw) / 2, by = 18 * u;
  x.fillStyle = 'rgba(8,14,36,.84)';
  x.strokeStyle = 'rgba(255,209,102,.35)';
  x.lineWidth = 2 * u;
  x.beginPath(); x.roundRect(bx, by, bw, bh, 20 * u); x.fill(); x.stroke();
  if (progress !== null) {
    x.fillStyle = 'rgba(255,209,102,.25)';
    x.beginPath(); x.roundRect(bx + 4 * u, by + bh - 8 * u, (bw - 8 * u) * clamp(progress, 0, 1), 5 * u, 3 * u); x.fill();
  }
  x.fillStyle = '#fff';
  x.font = `900 ${30 * u}px ${FONT}`;
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, W / 2, by + (sub ? 25 * u : bh / 2), bw - 40 * u);
  if (sub) {
    x.fillStyle = '#ffd166';
    x.font = `800 ${19 * u}px ${FONT}`;
    x.fillText(sub, W / 2, by + 51 * u);
  }
}

// ============================================================================
// 1. DOMINÓ
// ============================================================================
class DominoView {
  constructor() { this.confetti = new Confetti(); }
  start(s) { $('panel').innerHTML = ''; this.s = s; }
  state(s) { this.s = s; }
  event(e) {
    if (e.type === 'play') { Sound.card(); this.fresh = { id: e.tile.id, at: performance.now() }; }
    else if (e.type === 'draw') Sound.pop();
    else if (e.type === 'pass') Sound.wrong();
  }
  over(s) { this.s = { ...this.s, ...s }; this.confetti.rain(this.W, this.H); }
  resize(W, H, k) {
    Object.assign(this, { W, H, k, u: Math.min(W / 1920, H / 1080) });
    this.back = layer(W, H, k, x => {
      drawTable(x, W, H, this.u, 'rgba(255,200,120,.12)', '#4a2c18', 11);
      const u = this.u, m = 74 * u, by = 100 * u, bh = H * 0.745 - 20 * u; drawFrame(x, m, by, W - m * 2, bh, u);
      const g = x.createRadialGradient(W / 2, H * 0.45, H * 0.05, W / 2, H * 0.45, W * 0.55); g.addColorStop(0, '#2a8a5c'); g.addColorStop(1, '#0c3d27'); x.fillStyle = g; x.fillRect(m, by, W - m * 2, bh);
      const r = seeded(4); x.fillStyle = 'rgba(255,255,255,.035)'; for (let i = 0; i < 1400; i++) x.fillRect(m + r() * (W - m * 2), by + r() * bh, 2 * u, 2 * u);
    });
  }
  frame(x, dt) {
    const { W, H, u, s } = this;
    x.drawImage(this.back, 0, 0, W, H);
    if (!s) return;
    const cur = s.people.find(p => p.id === s.turn);
    const prog = s.turnUntil ? clamp((s.turnUntil - viewNow()) / 22000, 0, 1) : null;
    drawBannerBar(x, W, u, cur ? `Turno de ${cur.name}` : 'Dominó', s.lastMsg || `Pozo: ${s.boneyard} fichas`, prog);

    // Tablero de fichas en serpiente horizontal (hasta 4 filas de 7 fichas)
    const board = s.board || [];
    if (!board.length) {
      outlined(x, 'Coloca la primera ficha desde tu móvil', W / 2, H * 0.48, 40 * u, '#ffe7a8');
    } else {
      // La cadena va de lado a lado y dobla en los bordes; los dobles, cruzados. Siempre lo más grande que quepa.
      const L = W * 0.07, R = W * 0.93, top = H * 0.195, areaH = H * 0.6, gap = 6 * u;
      let tw = 236 * u, spots, rows;
      for (; ; tw *= 0.94) {
        const th = tw * 0.52; let dir = 1, edge = L; spots = []; rows = 0;
        for (const tile of board) {
          const dbl = tile.a === tile.b, w = dbl ? th : tw;
          if (dir > 0 ? edge + w > R : edge - w < L) { rows++; edge -= dir * gap; dir = -dir; }
          spots.push({ dbl, row: rows, rev: dir < 0, cx: edge + dir * w / 2 }); edge += dir * (w + gap);
        }
        if ((rows + 1) * tw * 1.06 <= areaH || tw < 50 * u) break;
      }
      const th = tw * 0.52, rowH = tw * 1.06, y0 = top + (areaH - rows * rowH) / 2;
      const half = q => (q.dbl ? th : tw) / 2, shift = rows ? 0 : W / 2 - (spots[0].cx - half(spots[0]) + spots.at(-1).cx + half(spots.at(-1))) / 2;
      board.forEach((tile, i) => {
        const q = spots[i], isEnd = i === 0 || i === board.length - 1;
        const t = this.fresh?.id === tile.id ? clamp((performance.now() - this.fresh.at) / 240) : 1, z = 1 + (1 - t) * (1 - t) * 0.5;
        drawDominoTile(x, q.rev ? tile.b : tile.a, q.rev ? tile.a : tile.b, q.cx + shift, y0 + q.row * rowH - (z - 1) * 60 * u, tw * z, th * z, q.dbl, isEnd);
      });
    }

    // Extremos abiertos y pozo
    if (s.ends) {
      x.fillStyle = 'rgba(8,14,36,.78)';
      x.beginPath(); x.roundRect(100 * u, H * 0.125, 230 * u, 60 * u, 16 * u); x.fill();
      x.fillStyle = '#ffd166'; x.font = `900 ${26 * u}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(`Extremos: ${s.ends[0]}  |  ${s.ends[1]}`, 215 * u, H * 0.125 + 30 * u);
    }
    x.fillStyle = 'rgba(8,14,36,.78)';
    x.beginPath(); x.roundRect(W - 296 * u, H * 0.125, 196 * u, 60 * u, 16 * u); x.fill();
    x.fillStyle = '#cfe0ff'; x.font = `800 ${24 * u}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(`Pozo: ${s.boneyard}`, W - 198 * u, H * 0.125 + 30 * u);

    // Jugadores abajo (1 fila hasta 8, 2 filas compactas de 9 a 16)
    const n = s.people.length, rowsP = n > 8 ? 2 : 1, colsP = Math.ceil(n / rowsP);
    const gapP = 12 * u, pw = Math.min(340 * u, (W * 0.92 - (colsP - 1) * gapP) / Math.max(1, colsP));
    const ph = rowsP === 1 ? 104 * u : 62 * u;
    const baseY = H - rowsP * ph - (rowsP - 1) * 10 * u - 20 * u;
    s.people.forEach((p, i) => {
      const r = Math.floor(i / colsP), c = i % colsP;
      const inRow = Math.min(colsP, n - r * colsP);
      const rowW = inRow * pw + (inRow - 1) * gapP, sx = (W - rowW) / 2;
      const px = sx + c * (pw + gapP), py = baseY + r * (ph + 10 * u), active = p.id === s.turn;
      x.fillStyle = active ? 'rgba(62,84,150,.92)' : 'rgba(8,14,36,.8)';
      x.strokeStyle = active ? '#ffd166' : 'rgba(255,255,255,.18)';
      x.lineWidth = (active ? 4.5 : 1.8) * u;
      x.beginPath(); x.roundRect(px, py, pw, ph, 16 * u); x.fill(); x.stroke();
      const avR = rowsP === 1 ? 26 * u : 17 * u;
      x.save(); x.translate(px + avR + 14 * u, py + ph / 2); x.scale(avR * 0.95, avR * 0.95);
      dot(x, 0, 0, 1.35, runnerColor(p.color)); drawHead(x, p.look); x.restore();
      const tx = px + avR * 2 + 24 * u;
      x.fillStyle = '#fff'; x.font = `900 ${(rowsP === 1 ? 25 : 18) * u}px ${FONT}`; x.textAlign = 'left'; x.textBaseline = 'middle';
      x.fillText(shortName(p, rowsP === 1 ? 11 : 9), tx, py + ph * 0.34);
      x.fillStyle = '#ffd166'; x.font = `800 ${(rowsP === 1 ? 21 : 16) * u}px ${FONT}`;
      x.fillText(`${p.count} ${p.count === 1 ? 'ficha' : 'fichas'}${p.pips !== null ? ` (${p.pips})` : ''}`, tx, py + ph * 0.72);
    });
    this.confetti.frame(x, dt, H);
  }
}

// ============================================================================
// 2. LA OCA (espiral 9×7 = 63 casillas exactas)
// ============================================================================
const OCA_SPECIAL = {
  5: ['🪿', '#f7c948'], 9: ['🪿', '#f7c948'], 14: ['🪿', '#f7c948'], 18: ['🪿', '#f7c948'],
  23: ['🪿', '#f7c948'], 27: ['🪿', '#f7c948'], 32: ['🪿', '#f7c948'], 36: ['🪿', '#f7c948'],
  41: ['🪿', '#f7c948'], 45: ['🪿', '#f7c948'], 50: ['🪿', '#f7c948'], 54: ['🪿', '#f7c948'], 59: ['🪿', '#f7c948'],
  6: ['🌉', '#4ea8de'], 12: ['🌉', '#4ea8de'],
  19: ['🏨', '#d97757'], 26: ['🎲', '#9b6bff'], 53: ['🎲', '#9b6bff'],
  31: ['🕳️', '#52607a'], 42: ['🌀', '#c77dff'], 56: ['⛓️', '#6c757d'],
  58: ['💀', '#d9384a'], 63: ['🏆', '#ffd166'],
};

function buildOcaSpiral() {
  const cols = 9, rows = 7;
  const cells = []; // index 0 -> casilla 1 ... index 62 -> casilla 63
  let left = 0, right = cols - 1, top = 0, bottom = rows - 1;
  while (left <= right && top <= bottom) {
    for (let c = left; c <= right; c++) cells.push([c, bottom]);
    bottom--;
    for (let r = bottom; r >= top; r--) cells.push([right, r]);
    right--;
    if (top <= bottom) { for (let c = right; c >= left; c--) cells.push([c, top]); top++; }
    if (left <= right) { for (let r = top; r <= bottom; r++) cells.push([left, r]); left++; }
  }
  return { cols, rows, cells };
}
const OCA_SPIRAL = buildOcaSpiral();

class OcaView {
  constructor() { this.confetti = new Confetti(); this.anim = new Map(); }
  start(s) { $('panel').innerHTML = ''; this.s = s; this.anim.clear(); for (const p of s.people) this.anim.set(p.id, p.pos); }
  state(s) { this.s = s; }
  event(e) {
    if (e.type === 'roll') { this.rolledAt = performance.now(); e.to > e.mid ? Sound.gold() : e.to < e.mid ? Sound.wrong() : Sound.pop(); }
    if (e.type === 'skip') Sound.wrong();
  }
  over(s) { this.s = { ...this.s, ...s }; this.confetti.rain(this.W, this.H); }
  cellXY(pos) {
    const { bx, by, cw, ch } = this.grid;
    if (pos <= 0) return [bx - cw * 0.42, by + (OCA_SPIRAL.rows - 0.5) * ch];
    const [c, r] = OCA_SPIRAL.cells[clamp(pos - 1, 0, 62)];
    return [bx + (c + 0.5) * cw, by + (r + 0.5) * ch];
  }
  resize(W, H, k) {
    Object.assign(this, { W, H, k, u: Math.min(W / 1920, H / 1080) });
    const cw = Math.min((W * 0.72) / 9, (H * 0.8) / 7), ch = cw * 0.94;
    const bw = cw * 9, bh = ch * 7;
    this.grid = { cw, ch, bw, bh, bx: 78 * this.u + (W * 0.72 - bw) / 2, by: 108 * this.u + (H * 0.82 - bh) / 2 };
    this.back = layer(W, H, k, x => {
      drawTable(x, W, H, this.u, 'rgba(255,205,130,.14)', '#3f2a1c', 7);
      const { bx, by, cw: w, ch: h } = this.grid;
      drawFrame(x, bx, by, bw, bh, this.u); x.fillStyle = '#3a2412'; x.fillRect(bx, by, bw, bh);
      OCA_SPIRAL.cells.forEach(([c, r], idx) => {
        const num = idx + 1, px = bx + c * w, py = by + r * h, sp = OCA_SPECIAL[num];
        x.fillStyle = sp ? sp[1] : (num % 2 ? '#f6ebd2' : '#e6d3ad');
        x.strokeStyle = '#6b4d2b'; x.lineWidth = 2.5 * this.u;
        x.beginPath(); x.roundRect(px + 2 * this.u, py + 2 * this.u, w - 4 * this.u, h - 4 * this.u, 10 * this.u); x.fill(); x.stroke();
        x.fillStyle = 'rgba(255,255,255,.28)'; x.beginPath(); x.roundRect(px + 6 * this.u, py + 5 * this.u, w - 12 * this.u, 5 * this.u, 3 * this.u); x.fill(); x.fillStyle = 'rgba(60,30,5,.16)'; x.beginPath(); x.roundRect(px + 6 * this.u, py + h - 11 * this.u, w - 12 * this.u, 5 * this.u, 3 * this.u); x.fill();
        // Número
        x.fillStyle = sp && ['#52607a', '#6c757d', '#d9384a', '#9b6bff'].includes(sp[1]) ? '#fff' : '#2a1d10';
        x.font = `900 ${19 * this.u}px ${FONT}`; x.textAlign = 'left'; x.textBaseline = 'top';
        x.fillText(String(num), px + 8 * this.u, py + 6 * this.u);
        if (sp) {
          x.font = `${Math.round(w * 0.42)}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
          x.fillText(sp[0], px + w * 0.54, py + h * 0.58);
        }
      });
    });
  }
  frame(x, dt) {
    const { W, H, u, s } = this;
    x.drawImage(this.back, 0, 0, W, H);
    if (!s) return;
    const cur = s.people.find(p => p.id === s.turn);
    const prog = s.turnUntil ? clamp((s.turnUntil - viewNow()) / 14000, 0, 1) : null;
    drawBannerBar(x, W, u, s.banner || 'La Oca', cur ? `Turno de ${cur.name}` : '', prog);

    // Fichas con interpolación suave
    const byCell = new Map();
    for (const p of s.people) {
      const prev = this.anim.get(p.id) ?? p.pos;
      const diff = p.pos - prev;
      const next = Math.abs(diff) < 0.05 ? p.pos : prev + diff * Math.min(1, dt / 120);
      this.anim.set(p.id, next);
      const key = Math.round(next);
      if (!byCell.has(key)) byCell.set(key, []);
      byCell.get(key).push({ p, pos: next });
    }
    const tr = this.grid.cw * 0.24;
    for (const group of byCell.values()) {
      group.forEach(({ p, pos }, idx) => {
        const i0 = Math.floor(pos), i1 = Math.ceil(pos), f = pos - i0;
        const [x0, y0] = this.cellXY(i0), [x1, y1] = this.cellXY(i1);
        const angle = (idx / Math.max(1, group.length)) * TAU;
        const off = group.length > 1 ? tr * 0.72 : 0;
        const px = lerp(x0, x1, f) + Math.cos(angle) * off;
        const py = lerp(y0, y1, f) + Math.sin(angle) * off - Math.sin(f * Math.PI) * tr * 0.7;
        const active = p.active || p.id === s.turn;
        drawChip(x, px, py, tr, runnerColor(p.color), this.k, active);
        x.save(); x.translate(px, py); x.scale(tr * 0.65, tr * 0.65); drawHead(x, p.look); x.restore();
      });
    }

    // Panel derecho: dado y clasificación (1 columna hasta 8, 2 columnas compactas de 9 a 16)
    const rx = W * 0.77, rw = W * 0.21;
    if (s.lastRoll) {
      drawRollingDie(x, rx + rw / 2, 180 * u, 112 * u, s.lastRoll.die, this.rolledAt);
    }
    const sorted = [...s.people].sort((a, b) => b.pos - a.pos);
    const twoCol = sorted.length > 8;
    const colW = twoCol ? (rw - 10 * u) / 2 : rw, rowH = twoCol ? 78 * u : 74 * u, boxH = twoCol ? 68 * u : 62 * u;
    sorted.forEach((p, i) => {
      const c = twoCol ? i % 2 : 0, r = twoCol ? Math.floor(i / 2) : i;
      const px = rx + c * (colW + 10 * u), py = 266 * u + r * rowH, active = p.id === s.turn;
      x.fillStyle = active ? 'rgba(62,84,150,.92)' : 'rgba(8,14,36,.78)';
      x.strokeStyle = active ? '#ffd166' : 'rgba(255,255,255,.14)';
      x.lineWidth = (active ? 3.5 : 1.5) * u;
      x.beginPath(); x.roundRect(px, py, colW, boxH, 14 * u); x.fill(); x.stroke();
      dot(x, px + (twoCol ? 20 : 30) * u, py + boxH / 2, (twoCol ? 12 : 18) * u, runnerColor(p.color));
      x.fillStyle = '#fff'; x.font = `800 ${(twoCol ? 16 : 22) * u}px ${FONT}`; x.textAlign = 'left'; x.textBaseline = 'middle';
      x.fillText(shortName(p, twoCol ? 8 : 12), px + (twoCol ? 38 : 56) * u, py + (twoCol ? boxH * 0.34 : boxH / 2));
      x.fillStyle = '#ffd166'; x.textAlign = twoCol ? 'left' : 'right';
      x.fillText(`${p.pos}/63`, twoCol ? px + 38 * u : px + colW - 14 * u, py + (twoCol ? boxH * 0.72 : boxH / 2));
    });
    drawClock(x, u, s.endAt, s.phase);
    this.confetti.frame(x, dt, H);
  }
}

// ============================================================================
// 3. PARCHÍS (tablero español clásico de 68 casillas en cruz)
// ============================================================================
const PARCHIS_COLORS = ['#f4c430', '#2b7de9', '#e23a4a', '#24a862']; // Amarillo, Azul, Rojo, Verde
const PARCHIS_SEGUROS = new Set([5, 12, 17, 22, 29, 34, 39, 46, 51, 56, 63, 68]);
const PARCHIS_START = [5, 22, 39, 56];

// Genera las coordenadas normalizadas [0..1, 0..1] de las 68 casillas exteriores + 4 pasillos + 4 casas
function buildParchisCoords() {
  // Malla 19×19: cada brazo tiene 3 columnas (ancho) y 8 casillas de largo (0..7 y 11..18), centro 8..10
  const pt = (gx, gy) => [(gx + 0.5) / 19, (gy + 0.5) / 19];
  const outer = []; // outer[1..68]
  // Brazo inferior derecho subiendo (1..8): col 10, rows 18..11
  for (let i = 0; i < 8; i++) outer.push(pt(10, 18 - i));
  // Brazo derecho yendo a la derecha (9..16): row 10, cols 11..18
  for (let i = 0; i < 8; i++) outer.push(pt(11 + i, 10));
  // Borde derecho centro (17): col 18, row 9
  outer.push(pt(18, 9));
  // Brazo derecho volviendo a la izquierda (18..25): row 8, cols 18..11
  for (let i = 0; i < 8; i++) outer.push(pt(18 - i, 8));
  // Brazo superior subiendo (26..33): col 10, rows 7..0
  for (let i = 0; i < 8; i++) outer.push(pt(10, 7 - i));
  // Borde superior centro (34): col 9, row 0
  outer.push(pt(9, 0));
  // Brazo superior bajando (35..42): col 8, rows 0..7
  for (let i = 0; i < 8; i++) outer.push(pt(8, i));
  // Brazo izquierdo yendo a la izquierda (43..50): row 8, cols 7..0
  for (let i = 0; i < 8; i++) outer.push(pt(7 - i, 8));
  // Borde izquierdo centro (51): col 0, row 9
  outer.push(pt(0, 9));
  // Brazo izquierdo volviendo a la derecha (52..59): row 10, cols 0..7
  for (let i = 0; i < 8; i++) outer.push(pt(i, 10));
  // Brazo inferior bajando (60..67): col 8, rows 11..18
  for (let i = 0; i < 8; i++) outer.push(pt(8, 11 + i));
  // Borde inferior centro (68): col 9, row 18
  outer.push(pt(9, 18));

  // Pasillos (7 casillas cada uno, desde fuera hacia el centro)
  const lanes = [
    Array.from({ length: 7 }, (_, i) => pt(9, 17 - i)), // 0: Amarillo (abajo)
    Array.from({ length: 7 }, (_, i) => pt(17 - i, 9)), // 1: Azul (derecha)
    Array.from({ length: 7 }, (_, i) => pt(9, 1 + i)),  // 2: Rojo (arriba)
    Array.from({ length: 7 }, (_, i) => pt(1 + i, 9)),  // 3: Verde (izquierda)
  ];
  const homes = [
    [pt(13.5, 13.5), pt(16, 13.5), pt(13.5, 16), pt(16, 16)], // 0: Amarillo (abajo-der)
    [pt(13.5, 2.5), pt(16, 2.5), pt(13.5, 5), pt(16, 5)],     // 1: Azul (arriba-der)
    [pt(2.5, 2.5), pt(5, 2.5), pt(2.5, 5), pt(5, 5)],         // 2: Rojo (arriba-izq)
    [pt(2.5, 13.5), pt(5, 13.5), pt(2.5, 16), pt(5, 16)],     // 3: Verde (abajo-izq)
  ];
  const goals = [pt(9, 10.2), pt(10.2, 9), pt(9, 7.8), pt(7.8, 9)];
  return { outer, lanes, homes, goals };
}
const PARCHIS_COORDS = buildParchisCoords();

class ParchisView {
  constructor() { this.confetti = new Confetti(); this.at = new Map(); }
  start(s) { $('panel').innerHTML = ''; this.s = s; }
  state(s) { this.s = s; }
  event(e) {
    if (e.type === 'eat') Sound.crash();
    else if (e.type === 'goal') Sound.gold();
    else if (e.type === 'roll') { Sound.pop(); this.rolledAt = performance.now(); }
    else if (e.type === 'move') Sound.pop();
  }
  over(s) { this.s = { ...this.s, ...s }; this.confetti.rain(this.W, this.H); }
  resize(W, H, k) {
    Object.assign(this, { W, H, k, u: Math.min(W / 1920, H / 1080) });
    const size = Math.min(H * 0.84, W * 0.62);
    this.board = { size, bx: 70 * this.u + (W * 0.64 - size) / 2, by: 102 * this.u + (H * 0.86 - size) / 2 };
    this.back = layer(W, H, k, x => {
      drawTable(x, W, H, this.u, 'rgba(255,205,130,.13)', '#38261c', 23);
      const { bx, by, size: S } = this.board, cell = S / 19;
      drawFrame(x, bx, by, S, S, this.u); x.fillStyle = '#faf5e6'; x.fillRect(bx, by, S, S);

      // 4 Casas en las esquinas
      const yard = (cx, cy, col) => {
        const ox = bx + (cx + 4) * cell, oy = by + (cy + 4) * cell, g = x.createRadialGradient(ox - cell, oy - cell * 2, cell, ox, oy, cell * 6); g.addColorStop(0, tint(col, 0.22)); g.addColorStop(1, tint(col, -0.2));
        x.fillStyle = g; x.fillRect(bx + cx * cell, by + cy * cell, 8 * cell, 8 * cell);
        dot(x, ox, oy + cell * 0.09, 3.3 * cell, tint(col, -0.45)); dot(x, ox, oy, 3.2 * cell, '#fffaf0'); x.strokeStyle = tint(col, 0.35); x.lineWidth = cell * 0.1; x.beginPath(); x.arc(ox, oy, 2.85 * cell, 0, TAU); x.stroke();
        // Un copo en el centro de cada casa
        x.save(); x.translate(ox, oy); x.strokeStyle = tint(col, 0.55); x.lineWidth = cell * 0.11; x.lineCap = 'round'; for (let q = 0; q < 6; q++) { x.rotate(TAU / 6); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -cell * 0.95); x.moveTo(0, -cell * 0.55); x.lineTo(cell * 0.26, -cell * 0.8); x.moveTo(0, -cell * 0.55); x.lineTo(-cell * 0.26, -cell * 0.8); x.stroke(); } x.restore();
      };
      yard(11, 11, PARCHIS_COLORS[0]); // Amarillo
      yard(11, 0, PARCHIS_COLORS[1]);  // Azul
      yard(0, 0, PARCHIS_COLORS[2]);   // Rojo
      yard(0, 11, PARCHIS_COLORS[3]);  // Verde

      // 68 casillas exteriores
      PARCHIS_COORDS.outer.forEach(([nx, ny], idx) => {
        const sq = idx + 1, px = bx + nx * S - cell / 2, py = by + ny * S - cell / 2;
        const startSeat = PARCHIS_START.indexOf(sq);
        x.fillStyle = startSeat >= 0 ? PARCHIS_COLORS[startSeat] : PARCHIS_SEGUROS.has(sq) ? '#e8dec6' : '#fffdf6';
        x.strokeStyle = '#756a58'; x.lineWidth = 1.4 * this.u;
        x.fillRect(px, py, cell, cell); x.strokeRect(px, py, cell, cell);
        if (PARCHIS_SEGUROS.has(sq)) {
          x.strokeStyle = startSeat >= 0 ? '#fff' : '#b89b5e'; x.lineWidth = 2 * this.u;
          x.beginPath(); x.arc(bx + nx * S, by + ny * S, cell * 0.34, 0, TAU); x.stroke();
        }
        x.fillStyle = startSeat >= 0 ? '#fff' : '#554d40';
        x.font = `800 ${Math.max(10, cell * 0.34)}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.fillText(String(sq), bx + nx * S, by + ny * S);
      });

      // 4 pasillos de color
      PARCHIS_COORDS.lanes.forEach((lane, seat) => {
        lane.forEach(([nx, ny]) => {
          const px = bx + nx * S - cell / 2, py = by + ny * S - cell / 2;
          x.fillStyle = PARCHIS_COLORS[seat];
          x.strokeStyle = '#fff'; x.lineWidth = 1.5 * this.u;
          x.fillRect(px, py, cell, cell); x.strokeRect(px, py, cell, cell);
        });
      });

      // Centro (Meta con 4 triángulos)
      const cx = bx + S / 2, cy = by + S / 2, r = 1.5 * cell;
      const tris = [
        [PARCHIS_COLORS[0], [cx - r, cy + r], [cx + r, cy + r]],
        [PARCHIS_COLORS[1], [cx + r, cy - r], [cx + r, cy + r]],
        [PARCHIS_COLORS[2], [cx - r, cy - r], [cx + r, cy - r]],
        [PARCHIS_COLORS[3], [cx - r, cy - r], [cx - r, cy + r]],
      ];
      for (const [col, p1, p2] of tris) {
        x.fillStyle = col; x.strokeStyle = '#fff'; x.lineWidth = 2 * this.u;
        x.beginPath(); x.moveTo(cx, cy); x.lineTo(p1[0], p1[1]); x.lineTo(p2[0], p2[1]); x.closePath(); x.fill(); x.stroke();
      }
      outlined(x, 'META', cx, cy, 20 * this.u, '#fff');
    });
  }
  tokenXY(seat, prog, ti) {
    const { bx, by, size: S } = this.board;
    let pt;
    if (prog < 0) pt = PARCHIS_COORDS.homes[seat][ti % 4];
    else if (prog <= 63) pt = PARCHIS_COORDS.outer[((PARCHIS_START[seat] - 1 + prog) % 68)];
    else if (prog <= 70) pt = PARCHIS_COORDS.lanes[seat][prog - 64];
    else pt = PARCHIS_COORDS.goals[seat];
    return [bx + pt[0] * S, by + pt[1] * S];
  }
  frame(x, dt) {
    const { W, H, u, s } = this;
    x.drawImage(this.back, 0, 0, W, H);
    if (!s) return;
    const cur = s.people.find(p => p.active || p.id === s.turn);
    const prog = s.turnUntil ? clamp((s.turnUntil - viewNow()) / 16000, 0, 1) : null;
    drawBannerBar(x, W, u, s.banner || 'Parchís', cur ? `Turno de ${s.turnName || cur.name} (${cur.seatName})` : '', prog);

    // Agrupar fichas en la misma posición para separarlas visualmente
    const groups = new Map();
    for (const p of s.people) {
      p.tokens.forEach((v, ti) => {
        // Avanza casilla a casilla; si se la comen, vuelve a casa de golpe.
        const id = `${p.seat}|${ti}`, was = this.at.get(id) ?? v, gap = v - was, now = v < was || was < 0 ? v : Math.min(v, was + Math.max(dt / 75, gap * dt / 260)); this.at.set(id, now);
        const i0 = Math.floor(now), f = now - i0, [ax, ay] = this.tokenXY(p.seat, i0, ti), [zx, zy] = f ? this.tokenXY(p.seat, i0 + 1, ti) : [ax, ay];
        const tx = lerp(ax, zx, f), ty = lerp(ay, zy, f) - Math.sin(f * Math.PI) * this.board.size * 0.016;
        const key = `${Math.round(tx / 4)},${Math.round(ty / 4)}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push({ p, ti, tx, ty, v });
      });
    }
    const r = (this.board.size / 19) * 0.44;
    for (const list of groups.values()) {
      list.forEach(({ p, ti, tx, ty }, idx) => {
        const off = list.length > 1 ? (idx - (list.length - 1) / 2) * r * 0.95 : 0;
        const px = tx + off, py = ty - (list.length > 1 ? (idx % 2 ? 3 : -3) * u : 0);
        const active = p.active || p.id === s.turn;
        drawChip(x, px, py, r, PARCHIS_COLORS[p.seat], this.k, active);
        x.fillStyle = p.seat === 0 ? '#231c08' : '#fff';
        x.font = `900 ${Math.max(12, r * 1.15)}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.fillText(String(ti + 1), px, py + 1 * u);
      });
    }

    // Panel derecho: dado y jugadores
    const rx = W * 0.71, rw = W * 0.255;
    if (s.die) drawRollingDie(x, rx + rw / 2, 196 * u, 128 * u, s.die, this.rolledAt, cur ? PARCHIS_COLORS[cur.seat] : '#ffd166');
    s.people.forEach((p, i) => {
      const py = 296 * u + i * 116 * u, active = p.active || p.id === s.turn;
      x.fillStyle = active ? 'rgba(54,74,136,.92)' : 'rgba(8,14,36,.8)';
      x.strokeStyle = active ? PARCHIS_COLORS[p.seat] : 'rgba(255,255,255,.15)';
      x.lineWidth = (active ? 5 : 2) * u;
      x.beginPath(); x.roundRect(rx, py, rw, 98 * u, 20 * u); x.fill(); x.stroke();
      dot(x, rx + 42 * u, py + 49 * u, 26 * u, PARCHIS_COLORS[p.seat]);
      x.save(); x.translate(rx + 42 * u, py + 49 * u); x.scale(18 * u, 18 * u); drawHead(x, p.look); x.restore();
      x.fillStyle = '#fff'; x.font = `900 ${(p.name.length > 15 ? 20 : 25) * u}px ${FONT}`; x.textAlign = 'left'; x.textBaseline = 'middle';
      x.fillText(shortName(p, 24), rx + 84 * u, py + 33 * u);
      x.fillStyle = '#ffd166'; x.font = `800 ${20 * u}px ${FONT}`;
      x.fillText(`Meta: ${p.finished}/${s.perPlayer}  ·  Comidas: ${p.eats}`, rx + 84 * u, py + 68 * u);
    });
    drawClock(x, u, s.endAt, s.phase);
    this.confetti.frame(x, dt, H);
  }
}

// ============================================================================
// 4. EL AHORCADO
// ============================================================================
const HANG_ALPHA = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'.split('');

class HangmanView {
  constructor() { this.confetti = new Confetti(); }
  start(s) { $('panel').innerHTML = ''; this.s = s; }
  state(s) { this.s = s; }
  event(e) {
    if (e.type === 'hit') Sound.good();
    else if (e.type === 'solve') Sound.gold();
    else if (e.type === 'miss' || e.type === 'wrong') Sound.wrong();
  }
  over(s) { this.s = { ...this.s, ...s }; this.confetti.rain(this.W, this.H); }
  resize(W, H, k) {
    Object.assign(this, { W, H, k, u: Math.min(W / 1920, H / 1080) });
    this.back = layer(W, H, k, x => {
      drawTable(x, W, H, this.u, 'rgba(150,130,255,.16)', '#2b1f3a', 19);
      const u = this.u, m = 70 * u, by = 106 * u, bh = H * 0.735; drawFrame(x, m, by, W - m * 2, bh, u);
      const g = x.createRadialGradient(W * 0.45, H * 0.35, 60 * u, W * 0.5, H * 0.45, W * 0.55); g.addColorStop(0, '#35405f'); g.addColorStop(1, '#1b2238'); x.fillStyle = g; x.fillRect(m, by, W - m * 2, bh); // pizarra
      const r = seeded(31); x.lineCap = 'round'; for (let i = 0; i < 26; i++) { x.strokeStyle = `rgba(255,255,255,${0.012 + r() * 0.022})`; x.lineWidth = (30 + r() * 60) * u; const px = m + r() * (W - m * 2), py = by + r() * bh; x.save(); x.beginPath(); x.rect(m, by, W - m * 2, bh); x.clip(); x.beginPath(); x.moveTo(px, py); x.lineTo(px + (r() - 0.3) * 500 * u, py + (r() - 0.5) * 120 * u); x.stroke(); x.restore(); }
    });
  }
  // Horca de madera nevada; de ella cuelga una galleta de jengibre que se va completando.
  drawGallows(x, cx, cy, s, misses, solved) {
    x.save(); x.translate(cx, cy); x.scale(s, s); x.lineCap = x.lineJoin = 'round';
    const beams = [[[-170, 212], [150, 212]], [[-90, 212], [-90, -200], [74, -200]], [[-90, -120], [-16, -196]]];
    for (const [w, c, o] of [[24, '#4b2b14', 5], [20, '#a86f3e', 0], [6, 'rgba(255,220,170,.35)', -5]]) { x.strokeStyle = c; x.lineWidth = w; for (const b of beams) { x.beginPath(); b.forEach(([px, py], i) => (i ? x.lineTo(px, py + o) : x.moveTo(px, py + o))); x.stroke(); } }
    x.strokeStyle = '#fff'; x.lineWidth = 13; x.beginPath(); x.moveTo(-96, -212); x.lineTo(76, -212); x.moveTo(-168, 201); x.lineTo(-112, 201); x.moveTo(-66, 201); x.lineTo(148, 201); x.stroke();
    x.strokeStyle = '#e8d9b0'; x.lineWidth = 6; x.beginPath(); x.moveTo(70, -190); x.lineTo(70, misses ? -146 : -128); x.stroke();
    if (!misses) { x.beginPath(); x.arc(70, -108, 20, 0, TAU); x.stroke(); }
    const dough = misses >= 6 ? '#8d6a55' : '#c9803f', edge = misses >= 6 ? '#5f4537' : '#8a4f1f', ice = '#fff7ec';
    const limb = (x0, y0, x1, y1, w) => { for (const [c, q] of [[edge, w + 8], [dough, w]]) { x.strokeStyle = c; x.lineWidth = q; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); } };
    const cuff = (px, py, a) => { x.strokeStyle = ice; x.lineWidth = 5; x.beginPath(); for (let i = -2; i <= 2; i++) { const t = i * 7, o = i % 2 ? 4 : -4, qx = px + Math.cos(a) * t - Math.sin(a) * o, qy = py + Math.sin(a) * t + Math.cos(a) * o; i === -2 ? x.moveTo(qx, qy) : x.lineTo(qx, qy); } x.stroke(); };
    if (misses >= 5) { limb(58, 62, 34, 132, 34); cuff(38, 118, 0.3); }
    if (misses >= 6) { limb(82, 62, 106, 132, 34); cuff(102, 118, -0.3); }
    if (misses >= 3) { limb(52, -38, 0, 6, 30); cuff(10, -2, 0.85); }
    if (misses >= 4) { limb(88, -38, 140, 6, 30); cuff(130, -2, -0.85); }
    if (misses >= 2) { limb(70, -34, 70, 48, 66); dot(x, 70, -26, 7, '#e23a4a'); dot(x, 70, 4, 7, '#2aa862'); dot(x, 70, 34, 7, '#e23a4a'); }
    if (misses >= 1) {
      dot(x, 70, -100, 49, edge); dot(x, 70, -101, 45, dough); x.lineWidth = 5; x.strokeStyle = ice;
      if (misses >= 6) for (const ox of [53, 87]) { x.beginPath(); x.moveTo(ox - 7, -114); x.lineTo(ox + 7, -100); x.moveTo(ox + 7, -114); x.lineTo(ox - 7, -100); x.stroke(); }
      else for (const ox of [53, 87]) dot(x, ox, -107, 6.5, '#2a1710');
      x.beginPath(); if (solved || misses < 3) x.arc(70, -97, 20, 0.35, Math.PI - 0.35); else x.arc(70, -66, 16, Math.PI + 0.45, TAU - 0.45); x.stroke();
      for (const ox of [38, 102]) oval(x, ox, -92, 8, 6, 'rgba(240,90,90,.45)');
      x.fillStyle = '#d92c40'; path(x, [[26, -128], [40, -178, 84, -196, 122, -166], [108, -164, 110, -148, 114, -128]], true); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 15; x.beginPath(); x.moveTo(28, -128); x.lineTo(112, -128); x.stroke(); dot(x, 124, -164, 12, '#fff');
    }
    x.restore();
  }
  frame(x, dt) {
    const { W, H, u, s } = this;
    x.drawImage(this.back, 0, 0, W, H);
    if (!s) return;
    const cur = s.people.find(p => p.id === s.turn);
    const prog = s.turnUntil && s.roundState === 'playing' ? clamp((s.turnUntil - viewNow()) / 11000, 0, 1) : null;
    drawBannerBar(x, W, u, s.banner || 'El Ahorcado', cur ? `Turno de ${cur.name} · Ronda ${s.round}/${s.total}` : `Ronda ${s.round}/${s.total}`, prog);

    // Horca a la izquierda
    this.drawGallows(x, W * 0.17, H * 0.46, u * 1.3, s.misses, s.roundState === 'reveal' && s.misses < s.maxMisses);
    outlined(x, `Fallos: ${s.misses} / ${s.maxMisses}`, W * 0.17, H * 0.79, 38 * u, s.misses >= 5 ? '#ff8a8f' : '#cfe0ff');

    // Categoría + palabra gigante a la derecha
    const rx = W * 0.64;
    if (s.category) {
      x.fillStyle = '#ffd166';
      x.beginPath(); x.roundRect(rx - 140 * u, 130 * u, 280 * u, 48 * u, 99 * u); x.fill();
      x.fillStyle = '#2a1a00'; x.font = `900 ${24 * u}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(s.category, rx, 154 * u);
    }

    const chars = [...(s.masked || '')];
    const maxW = W * 0.6;
    const slotW = Math.min(124 * u, maxW / Math.max(1, chars.length) - 8 * u);
    const totalW = chars.length * (slotW + 8 * u) - 8 * u;
    let sx = rx - totalW / 2;
    const wy = H * 0.32;
    for (const ch of chars) {
      if (ch !== ' ') {
        x.fillStyle = 'rgba(255,255,255,.1)';
        x.beginPath(); x.roundRect(sx, wy - slotW * 0.65, slotW, slotW * 1.25, 12 * u); x.fill();
        x.strokeStyle = ch === '_' ? 'rgba(255,209,102,.65)' : '#57e38d'; x.lineWidth = 4 * u;
        x.beginPath(); x.moveTo(sx + 6 * u, wy + slotW * 0.52); x.lineTo(sx + slotW - 6 * u, wy + slotW * 0.52); x.stroke();
        if (ch !== '_') {
          x.fillStyle = '#fff'; x.font = `900 ${slotW * 0.84}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
          x.fillText(ch, sx + slotW / 2, wy - 4 * u);
        }
      }
      sx += slotW + 8 * u;
    }

    // Teclado visual de letras usadas
    const guessed = new Set(s.guessed || []), wrong = new Set(s.wrong || []);
    const cols = 9, kw = 92 * u, kh = 78 * u, kg = 12 * u;
    const gridW = cols * (kw + kg) - kg, gx0 = rx - gridW / 2, gy0 = H * 0.5;
    HANG_ALPHA.forEach((ch, idx) => {
      const col = idx % cols, row = Math.floor(idx / cols);
      const px = gx0 + col * (kw + kg), py = gy0 + row * (kh + kg);
      const isWrong = wrong.has(ch), isHit = guessed.has(ch) && !isWrong;
      x.fillStyle = isHit ? '#16804a' : isWrong ? 'rgba(180,38,54,.45)' : 'rgba(255,255,255,.12)';
      x.beginPath(); x.roundRect(px, py, kw, kh, 12 * u); x.fill();
      x.fillStyle = isWrong ? 'rgba(255,255,255,.4)' : '#fff';
      x.font = `900 ${44 * u}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(ch, px + kw / 2, py + kh / 2 + 1 * u);
    });

    // Marcador de jugadores abajo (1 fila hasta 8, 2 filas compactas de 9 a 16)
    const sorted = [...s.people].sort((a, b) => b.points - a.points).slice(0, 16);
    const rowsH = sorted.length > 8 ? 2 : 1, colsH = Math.ceil(sorted.length / rowsH);
    const gapH = 10 * u, pw = Math.min(230 * u, (W * 0.94 - (colsH - 1) * gapH) / Math.max(1, colsH));
    const ph = rowsH === 1 ? 72 * u : 52 * u;
    const baseY = H - rowsH * ph - (rowsH - 1) * 8 * u - 18 * u;
    sorted.forEach((p, i) => {
      const r = Math.floor(i / colsH), c = i % colsH;
      const inRow = Math.min(colsH, sorted.length - r * colsH);
      const rowW = inRow * pw + (inRow - 1) * gapH, px0 = (W - rowW) / 2;
      const px = px0 + c * (pw + gapH), py0 = baseY + r * (ph + 8 * u), active = p.id === s.turn;
      x.fillStyle = active ? 'rgba(62,84,150,.95)' : 'rgba(8,14,36,.82)';
      x.strokeStyle = active ? '#ffd166' : 'rgba(255,255,255,.16)';
      x.lineWidth = (active ? 3.5 : 1.5) * u;
      x.beginPath(); x.roundRect(px, py0, pw, ph, 14 * u); x.fill(); x.stroke();
      const hr = (rowsH === 1 ? 17 : 12) * u; x.save(); x.translate(px + (rowsH === 1 ? 30 : 22) * u, py0 + ph / 2); x.scale(hr, hr); dot(x, 0, 0, 1.35, runnerColor(p.color)); drawHead(x, p.look); x.restore();
      const tx = px + (rowsH === 1 ? 56 : 42) * u;
      x.fillStyle = '#fff'; x.font = `800 ${(rowsH === 1 ? 20 : 16) * u}px ${FONT}`; x.textAlign = 'left'; x.textBaseline = 'middle';
      x.fillText(shortName(p, 9), tx, py0 + ph * 0.34);
      x.fillStyle = '#ffd166'; x.font = `900 ${(rowsH === 1 ? 20 : 16) * u}px ${FONT}`;
      x.fillText(`${p.points} pts`, tx, py0 + ph * 0.72);
    });
    this.confetti.frame(x, dt, H);
  }
}
