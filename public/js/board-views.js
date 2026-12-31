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
const _dieCache = new Map();
function drawDie(x, cx, cy, size, val, accent = '#ffd166', spin = 0) {
  const k = Stage.k || 1, key = `${val}|${Math.round(size * k)}|${accent}`;
  let spr = _dieCache.get(key);
  if (!spr) {
    if (_dieCache.size > 72) _dieCache.clear();
    const pad = Math.ceil(size * 0.15), dim = size + pad * 2, r = size * 0.2;
    spr = {
      dim,
      c: layer(dim, dim, k, c => {
        c.translate(dim / 2, dim / 2);
        c.fillStyle = '#cfc4ad'; c.beginPath(); c.roundRect(-size / 2, -size / 2 + size * 0.07, size, size, r); c.fill();
        const g = c.createLinearGradient(-size / 2, -size / 2, size / 2, size / 2); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#eee4d0');
        c.fillStyle = g; c.strokeStyle = accent; c.lineWidth = Math.max(2, size * 0.035);
        c.beginPath(); c.roundRect(-size / 2, -size / 2, size, size, r); c.fill(); c.stroke();
        const spread = size * 0.27, pr = size * 0.09;
        for (const [px, py] of PIP_POS[val] || []) { dot(c, px * spread, py * spread, pr, '#1b2038'); dot(c, px * spread - pr * 0.25, py * spread + pr * 0.3, pr * 0.45, 'rgba(120,130,170,.45)'); }
      }),
    };
    _dieCache.set(key, spr);
  }
  x.save(); x.translate(cx, cy); oval(x, size * 0.04, size * 0.56, size * 0.56, size * 0.13, 'rgba(0,0,0,.35)');
  if (spin) x.rotate(spin);
  x.drawImage(spr.c, -spr.dim / 2, -spr.dim / 2, spr.dim, spr.dim);
  x.restore();
}
// El dado rueda un momento antes de enseñar el número, con rebote elástico al aterrizar.
const DIE_ROLL_MS = 480;
function drawRollingDie(x, cx, cy, size, val, rolledAt, accent) {
  const t = viewNow() - (rolledAt ?? -1e9);
  if (t > DIE_ROLL_MS + 260) return drawDie(x, cx, cy, size, val, accent);
  if (t > DIE_ROLL_MS) {
    const a = t - DIE_ROLL_MS;
    const pop = 1 + 0.22 * Math.exp(-a / 95) * Math.cos(a / 26);
    return drawDie(x, cx, cy, size * pop, val, accent);
  }
  const k = 1 - t / DIE_ROLL_MS;
  drawDie(x, cx, cy - Math.abs(Math.sin(k * 9)) * size * 0.35 * k, size * (1 + k * 0.08), 1 + (Math.floor(t / 55) * 5 + val) % 6, accent, k * 5);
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
  if (active) {
    const t = performance.now(), q = 1.12 + 0.08 * Math.sin(t / 150), wave = (t % 900) / 900;
    x.save();
    x.globalAlpha = (1 - wave) * 0.55; x.strokeStyle = '#ffd166'; x.lineWidth = r * 0.14;
    x.beginPath(); x.arc(px, py, r * (1.1 + wave * 0.75), 0, TAU); x.stroke();
    x.globalAlpha = 1; x.strokeStyle = '#fff3c4'; x.lineWidth = r * 0.17;
    x.beginPath(); x.arc(px, py, r * q, 0, TAU); x.stroke();
    x.restore();
  }
  x.drawImage(chipCache.get(key), px - r * 1.3, py - r * 1.3, r * 2.6, r * 2.8);
}
// Reloj de la partida, para los juegos con límite de tiempo.
function drawClock(x, u, endAt, phase) {
  if (!endAt || phase !== 'playing') return;
  const left = Math.max(0, Math.ceil((endAt - viewNow()) / 1000)), hot = left <= 30;
  x.fillStyle = 'rgba(8,14,36,.84)'; x.beginPath(); x.roundRect(22 * u, 22 * u, 142 * u, 60 * u, 18 * u); x.fill();
  x.fillStyle = hot ? '#ff9a8f' : '#fff'; x.font = `900 ${34 * u}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(`${left / 60 | 0}:${String(left % 60).padStart(2, '0')}`, 93 * u, 54 * u);
}
// Texto que cabe seguro: primero se encoge un poco y, si aun así no entra, acaba en puntos suspensivos.
const nameCache = new Map();
function fitName(text, max, size) {
  const key = `${text}|${max | 0}|${size.toFixed(1)}`, old = nameCache.get(key); if (old) return old;
  const wide = (t, f) => { probe.font = `900 ${f}px ${FONT}`; return probe.measureText(t).width; };
  let f = size, t = text; while (f > size * 0.76 && wide(t, f) > max) f -= size * 0.04;
  if (wide(t, f) > max) { const ch = [...text]; do { ch.pop(); t = ch.join('').trimEnd() + '…'; } while (ch.length > 1 && wide(t, f) > max); }
  if (nameCache.size > 400) nameCache.clear();
  const r = { t, f, w: wide(t, f) }; nameCache.set(key, r); return r;
}
// Tarjeta de jugador para leer desde el sofá: cara, nombre y su dato. En las altas, el dato va debajo.
function playerCard(x, px, py, w, h, p, u, { active, value, tile = false }) {
  x.fillStyle = active ? 'rgba(62,84,150,.95)' : 'rgba(8,14,36,.84)'; x.strokeStyle = active ? '#ffd166' : 'rgba(255,255,255,.18)'; x.lineWidth = (active ? 5 : 1.8) * u;
  x.beginPath(); x.roundRect(px, py, w, h, Math.min(18 * u, h * 0.3)); x.fill(); x.stroke();
  const two = h >= 90 * u, r = Math.min(h * 0.27, 25 * u), cx = px + r * 1.35 + 10 * u, fs = two ? 29 * u : Math.min(29 * u, h * 0.46);
  putFace(x, p, cx, py + h / 2, r * 1.35, Stage.k || 1);
  const tx = cx + r * 1.35 + 10 * u, right = px + w - 14 * u, tw = tile ? fs * 0.78 : 0;
  const vMax = two ? right - tx - tw : Math.max(36 * u, Math.min(w * 0.45, right - tx - 52 * u - tw));
  const v = fitName(value, vMax, fs), vw = v.w + tw;
  const name = fitName((p.away ? '💤 ' : '') + p.name, two ? right - tx : Math.max(40 * u, right - tx - vw - 12 * u), fs);
  x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.font = `900 ${name.f}px ${FONT}`; x.fillText(name.t, tx, py + h * (two ? 0.32 : 0.52));
  const vx = two ? tx : right - vw, vy = py + h * (two ? 0.71 : 0.52);
  if (tile) { const a = fs * 0.46, b = fs * 0.9, ty = vy - b / 2; x.fillStyle = '#fdf9ef'; x.beginPath(); x.roundRect(vx, ty, a, b, a * 0.2); x.fill(); x.fillStyle = '#2a1d10'; x.fillRect(vx + a * 0.14, vy - 0.8 * u, a * 0.72, 1.6 * u); dot(x, vx + a / 2, vy - b * 0.25, a * 0.14, '#2a1d10'); dot(x, vx + a / 2, vy + b * 0.25, a * 0.14, '#2a1d10'); }
  x.fillStyle = '#ffd166'; x.font = `900 ${v.f}px ${FONT}`; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(v.t, vx + tw, vy);
}
// Fila (o dos, a partir de 9) de tarjetas al pie de la pantalla.
function cardRow(x, W, H, u, people, one) {
  const n = people.length, rows = n > 8 ? 2 : 1, cols = Math.ceil(n / rows), gap = 12 * u, w = Math.min(340 * u, (W * 0.96 - (cols - 1) * gap) / cols), h = (rows === 1 ? 104 : 75) * u, y0 = H - rows * h - (rows - 1) * 9 * u - 13 * u;
  people.forEach((p, i) => { const r = i / cols | 0, inRow = Math.min(cols, n - r * cols), x0 = (W - inRow * w - (inRow - 1) * gap) / 2; playerCard(x, x0 + (i % cols) * (w + gap), y0 + r * (h + 9 * u), w, h, p, u, one(p)); });
}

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
  const bw = Math.min(W - (MINI ? 40 : 380), W * 0.78, 1220 * u), bh = 68 * u, bx = (W - bw) / 2, by = 18 * u;
  x.fillStyle = 'rgba(8,14,36,.84)';
  x.strokeStyle = 'rgba(255,209,102,.35)';
  x.lineWidth = 2 * u;
  x.beginPath(); x.roundRect(bx, by, bw, bh, 20 * u); x.fill(); x.stroke();
  if (progress !== null) {
    x.fillStyle = 'rgba(255,209,102,.25)';
    x.beginPath(); x.roundRect(bx + 4 * u, by + bh - 8 * u, (bw - 8 * u) * clamp(progress, 0, 1), 5 * u, 3 * u); x.fill();
  }
  x.fillStyle = '#fff';
  x.font = `900 ${(sub ? 29 : 32) * u}px ${FONT}`;
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, W / 2, by + (sub ? 20 * u : bh / 2), bw - 40 * u);
  if (sub) {
    x.fillStyle = '#ffd166';
    x.font = `900 ${26 * u}px ${FONT}`; // de quién es el turno tiene que leerse desde el sofá
    x.fillText(sub, W / 2, by + 47 * u, bw - 40 * u);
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
    if (e.type === 'play') {
      this.fresh = { id: e.tile.id, at: viewNow() };
      if (e.tile && e.tile.a === e.tile.b) {
        Sound.gold();
        Stage.burst(this.W * 0.5, this.H * 0.45, ['#ffd166', '#fff5cc', '#ffffff'], 18, 5.2);
      } else Sound.card();
    }
    else if (e.type === 'draw') Sound.pop();
    else if (e.type === 'pass') Sound.wrong();
  }
  over(s) { this.s = { ...this.s, ...s }; this.confetti.rain(this.W, this.H); }
  resize(W, H, k) {
    Object.assign(this, { W, H, k, u: Math.min(W / 1920, H / 1080) });
    this.back = layer(W, H, k, x => {
      drawTable(x, W, H, this.u, 'rgba(255,200,120,.12)', '#4a2c18', 11);
      const u = this.u, m = 74 * u, by = 100 * u, bh = H * 0.745 - 34 * u; drawFrame(x, m, by, W - m * 2, bh, u);
      const g = x.createRadialGradient(W / 2, H * 0.45, H * 0.05, W / 2, H * 0.45, W * 0.55); g.addColorStop(0, '#2a8a5c'); g.addColorStop(1, '#0c3d27'); x.fillStyle = g; x.fillRect(m, by, W - m * 2, bh);
      const r = seeded(4); x.fillStyle = 'rgba(255,255,255,.035)'; for (let i = 0; i < 1400; i++) x.fillRect(m + r() * (W - m * 2), by + r() * bh, 2 * u, 2 * u);
    });
  }
  frame(x, dt) {
    const { W, H, u, s } = this;
    x.drawImage(this.back, 0, 0, W, H);
    if (!s) return;
    const cur = s.people.find(p => p.id === s.turn);
    const prog = s.turnUntil ? clamp((s.turnUntil - viewNow()) / (s.turnMs || 22000), 0, 1) : null;
    drawBannerBar(x, W, u, cur ? `Turno de ${cur.name}` : 'Dominó', s.lastMsg || `Pozo: ${s.boneyard} ${s.boneyard === 1 ? 'ficha' : 'fichas'}`, prog);

    // Tablero de fichas en serpiente horizontal (hasta 4 filas de 7 fichas)
    const board = s.board || [];
    if (!board.length) {
      outlined(x, 'Coloca la primera ficha desde tu móvil', W / 2, H * 0.48, 40 * u, '#ffe7a8');
    } else {
      // Cacheamos el tablero de fichas asentadas: evita resolver el layout y dibujar ~700 primitivas cada 16 ms.
      const freshAnim = this.fresh && (viewNow() - this.fresh.at) < 250 ? this.fresh.id : null;
      const bKey = `${W}x${H}|${this.k}|${board.map(t => t.id).join(',')}|${freshAnim ?? ''}`;
      if (this._domKey !== bKey) {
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
        this._domLayout = { tw, th, rowH, y0, shift, spots };
        this._domKey = bKey;
        this._domLayer = layer(W, H, this.k, c => {
          board.forEach((tile, i) => {
            if (tile.id === freshAnim) return;
            const q = spots[i], isEnd = i === 0 || i === board.length - 1;
            drawDominoTile(c, q.rev ? tile.b : tile.a, q.rev ? tile.a : tile.b, q.cx + shift, y0 + q.row * rowH, tw, th, q.dbl, isEnd);
          });
        });
      }
      x.drawImage(this._domLayer, 0, 0, W, H);
      if (freshAnim !== null) {
        const fi = board.findIndex(t => t.id === freshAnim);
        if (fi >= 0) {
          const tile = board[fi], { tw, th, rowH, y0, shift, spots } = this._domLayout, q = spots[fi], isEnd = fi === 0 || fi === board.length - 1;
          const t = clamp((viewNow() - this.fresh.at) / 240), z = 1 + (1 - t) * (1 - t) * 0.5;
          drawDominoTile(x, q.rev ? tile.b : tile.a, q.rev ? tile.a : tile.b, q.cx + shift, y0 + q.row * rowH - (z - 1) * 60 * u, tw * z, th * z, q.dbl, isEnd);
        }
      }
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

    cardRow(x, W, H, u, s.people, p => ({ active: p.id === s.turn, tile: p.pips === null, value: p.pips !== null ? `${p.pips} pts` : String(p.count) }));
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
    if (e.type === 'roll') {
      this.rolledAt = viewNow();
      const [px, py] = this.grid ? this.cellXY(e.to) : [this.W * 0.4, this.H * 0.5];
      if (e.to === 63) {
        Sound.gold(); Stage.flash('#ffd166', 0.28); Stage.burst(px, py, ['#ffd166', '#57e38d', '#ffffff'], 34, 6.8);
      } else if (e.mid === 58) {
        Sound.crash(); Stage.shake(0.7); Stage.flash('#ff4d5e', 0.26); Stage.burst(px, py, ['#ff6b6b', '#ffffff'], 20, 5.4);
        Sound.say('¡Calavera! ¡A empezar de nuevo!', { rate: 1.08, priority: true });
      } else if (e.mid === 31 || e.mid === 42 || e.mid === 56) {
        Sound.wrong(); Stage.shake(0.42); Stage.flash('#ff4d5e', 0.16);
      } else if (e.mid === 6 || e.mid === 12) {
        Sound.gold(); Stage.flash('#4ea8de', 0.18); Stage.burst(px, py, ['#8ce0ff', '#ffd166', '#ffffff'], 20, 5.2);
        Sound.say('¡De puente a puente!', { rate: 1.12, priority: true });
      } else if (e.mid === 26 || e.mid === 53) {
        Sound.gold(); Stage.flash('#c77dff', 0.18); Stage.burst(px, py, ['#c77dff', '#ffd166', '#ffffff'], 20, 5.2);
        Sound.say('¡De dado a dado!', { rate: 1.12, priority: true });
      } else if (e.to > e.mid) {
        Sound.gold(); Stage.flash('#ffd166', 0.2); Stage.burst(px, py, ['#ffd166', '#fff5cc', '#ffffff'], 24, 5.6);
        Sound.say('¡De oca a oca!', { rate: 1.12, priority: true });
      } else if (e.to < e.mid) {
        Sound.wrong(); Stage.shake(0.3);
      } else Sound.pop();
    }
    if (e.type === 'skip') Sound.wrong();
  }
  over(s) { this.s = { ...this.s, ...s }; this.confetti.rain(this.W, this.H); }
  cellXY(pos) {
    const { bx, by, cw, ch } = this.grid;
    if (pos <= 0) { const r = cw * 0.24; return [Math.max(r * 1.4, bx - cw * 0.35), by + (OCA_SPIRAL.rows - 0.5) * ch]; }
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
    const prog = s.turnUntil ? clamp((s.turnUntil - viewNow()) / (s.turnMs || 14000), 0, 1) : null;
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
        putFace(x, p, px, py, tr * 0.85, this.k);
      });
    }

    // Panel derecho: dado y clasificación, a lo alto que haya
    const rx = W * 0.765, rw = W * 0.222, sorted = [...s.people].sort((a, b) => b.pos - a.pos), rowH = Math.min(78 * u, (H - 272 * u) / sorted.length);
    if (s.lastRoll) drawRollingDie(x, rx + rw / 2, 180 * u, 112 * u, s.lastRoll.die, this.rolledAt);
    sorted.forEach((p, i) => playerCard(x, rx, 260 * u + i * rowH, rw, rowH - 8 * u, p, u, { active: p.id === s.turn, value: String(p.pos) }));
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
    const cx = this.board ? this.board.bx + this.board.size / 2 : this.W * 0.4;
    const cy = this.board ? this.board.by + this.board.size / 2 : this.H * 0.5;
    if (e.type === 'eat') {
      Sound.crash(); Stage.shake(0.65); Stage.flash('#ff5a5a', 0.22);
      Stage.burst(cx, cy, ['#ff6b6b', '#ffd166', '#ffffff'], 24, 6);
      Sound.say('¡Comida! ¡Cuenta veinte!', { rate: 1.12, priority: true });
    } else if (e.type === 'goal') {
      Sound.gold(); Stage.flash('#ffd166', 0.22);
      Stage.burst(cx, cy, ['#ffd166', '#57e38d', '#ffffff'], 26, 6);
      Sound.say('¡En meta! ¡Diez más!', { rate: 1.12, priority: true });
    } else if (e.type === 'roll') { Sound.pop(); this.rolledAt = viewNow(); }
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
    const prog = s.turnUntil ? clamp((s.turnUntil - viewNow()) / (s.turnMs || 16000), 0, 1) : null;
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
    const nSides = Math.max(1, s.people.length), gap = 14 * u, y0 = 288 * u, maxPh = (H - y0 - 22 * u - (nSides - 1) * gap) / nSides;
    const many = s.people.some(p => (p.names?.length || 1) > 1);
    const ph = Math.min(maxPh, (many ? (nSides <= 2 ? 340 : nSides === 3 ? 240 : 182) : 120) * u);
    s.people.forEach((p, i) => {
      const names = p.names?.length ? p.names : [{ name: p.name }], py = y0 + i * (ph + gap), active = p.active || p.id === s.turn, col = PARCHIS_COLORS[p.seat], cx = rx + 50 * u;
      x.fillStyle = active ? 'rgba(54,74,136,.94)' : 'rgba(8,14,36,.84)'; x.strokeStyle = active ? col : 'rgba(255,255,255,.15)'; x.lineWidth = (active ? 6 : 2) * u;
      x.beginPath(); x.roundRect(rx, py, rw, ph, 22 * u); x.fill(); x.stroke();
      dot(x, cx, py + ph / 2, 34 * u, col); putFace(x, p, cx, py + ph / 2, 30 * u, this.k);
      const tx = rx + 98 * u, w = rw - 112 * u, areaH = Math.max(28 * u, ph - 52 * u);
      const cols = names.length * 34 * u <= areaH ? 1 : names.length <= 6 ? 2 : 3, cw = w / cols;
      const maxRows = Math.max(1, Math.floor(areaH / (24 * u))), cap = maxRows * cols;
      let shown = names;
      if (names.length > cap) {
        shown = names.slice(0, cap - 1);
        const curIdx = active ? names.findIndex(o => o.id === s.turn) : -1;
        if (curIdx >= cap - 1 && cap >= 2) shown[cap - 2] = names[curIdx];
        shown.push({ name: `+${names.length - (cap - 1)}`, more: true });
      }
      const rows = Math.max(1, Math.ceil(shown.length / cols));
      const stride = Math.min(48 * u, areaH / rows), fs = Math.min(34 * u, stride * 0.78);
      const ny0 = py + 10 * u + (areaH - rows * stride) / 2 + stride / 2;
      x.textAlign = 'left'; x.textBaseline = 'middle';
      shown.forEach((o, q) => {
        const isNow = active && !o.more && names.length > 1 && o.id === s.turn;
        const label = o.more ? o.name : `${p.away ? '💤 ' : ''}${o.name}`;
        const t = fitName(label, cw - 8 * u, fs);
        x.fillStyle = o.more ? '#9fb2d4' : isNow ? '#ffd166' : '#fff';
        x.font = `900 ${t.f}px ${FONT}`;
        x.fillText(t.t, tx + (q % cols) * cw, ny0 + (q / cols | 0) * stride);
      });
      const t = fitName(`Meta ${p.finished}/${s.perPlayer} · Comidas ${p.eats}`, w, 24 * u); x.fillStyle = names.length > 1 ? '#cfe0ff' : '#ffd166'; x.font = `900 ${t.f}px ${FONT}`; x.fillText(t.t, tx, py + ph - 24 * u);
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
    if (e.type === 'hit') {
      Sound.good();
      Stage.burst(this.W * 0.64, this.H * 0.32, ['#57e38d', '#ffd166', '#ffffff'], 16, 4.8);
    } else if (e.type === 'solve') {
      Sound.gold(); Stage.flash('#ffd166', 0.24);
      Stage.burst(this.W * 0.64, this.H * 0.32, ['#ffd166', '#57e38d', '#ffffff'], 30, 6.2);
      Sound.say('¡Palabra resuelta!', { rate: 1.1, priority: true });
    } else if (e.type === 'miss' || e.type === 'wrong') {
      Sound.wrong(); Stage.shake(0.45); Stage.flash('#ff4d5e', 0.14);
    }
  }
  over(s) { this.s = { ...this.s, ...s }; this.confetti.rain(this.W, this.H); }
  resize(W, H, k) {
    Object.assign(this, { W, H, k, u: Math.min(W / 1920, H / 1080) });
    this.back = layer(W, H, k, x => {
      drawTable(x, W, H, this.u, 'rgba(150,130,255,.16)', '#2b1f3a', 19);
      const u = this.u, m = 70 * u, by = 106 * u, bh = H * 0.708; drawFrame(x, m, by, W - m * 2, bh, u);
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
    const prog = s.turnUntil && s.roundState === 'playing' ? clamp((s.turnUntil - viewNow()) / (s.turnMs || 11000), 0, 1) : null;
    const sub = s.round === 0 ? 'Preparados…' : cur ? `Turno de ${cur.name}` : `Ronda ${s.round}/${s.total}`;
    drawBannerBar(x, W, u, s.banner || 'El Ahorcado', sub, prog);

    // Horca, palabra y teclado cacheados en capa offscreen mientras no cambie el estado del turno.
    const hKey = `${W}x${H}|${this.k}|${s.misses}|${s.maxMisses}|${s.roundState}|${s.category || ''}|${s.masked || ''}|${(s.guessed || []).join('')}|${(s.wrong || []).join('')}`;
    if (this._hangKey !== hKey) {
      this._hangKey = hKey;
      this._hangLayer = layer(W, H, this.k, c => {
        this.drawGallows(c, W * 0.17, H * 0.46, u * 1.3, s.misses, s.roundState === 'reveal' && s.misses < s.maxMisses);
        outlined(c, `Fallos: ${s.misses} / ${s.maxMisses}`, W * 0.17, H * 0.772, 38 * u, s.misses >= 5 ? '#ff8a8f' : '#cfe0ff');
        const rx = W * 0.64;
        if (s.category) {
          c.fillStyle = '#ffd166';
          c.beginPath(); c.roundRect(rx - 140 * u, 130 * u, 280 * u, 48 * u, 99 * u); c.fill();
          c.fillStyle = '#2a1a00'; c.font = `900 ${24 * u}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText(s.category, rx, 154 * u, 252 * u);
        }
        const chars = [...(s.masked || '')], maxW = W * 0.6;
        const slotW = Math.min(124 * u, maxW / Math.max(1, chars.length) - 8 * u);
        const totalW = chars.length * (slotW + 8 * u) - 8 * u;
        let sx = rx - totalW / 2;
        const wy = H * 0.32;
        for (const ch of chars) {
          if (ch !== ' ') {
            c.fillStyle = 'rgba(255,255,255,.1)';
            c.beginPath(); c.roundRect(sx, wy - slotW * 0.65, slotW, slotW * 1.25, 12 * u); c.fill();
            c.strokeStyle = ch === '_' ? 'rgba(255,209,102,.65)' : '#57e38d'; c.lineWidth = 4 * u;
            c.beginPath(); c.moveTo(sx + 6 * u, wy + slotW * 0.52); c.lineTo(sx + slotW - 6 * u, wy + slotW * 0.52); c.stroke();
            if (ch !== '_') {
              c.fillStyle = '#fff'; c.font = `900 ${slotW * 0.84}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
              c.fillText(ch, sx + slotW / 2, wy - 4 * u);
            }
          }
          sx += slotW + 8 * u;
        }
        const guessed = new Set(s.guessed || []), wrong = new Set(s.wrong || []);
        const cols = 9, kw = 92 * u, kh = 78 * u, kg = 12 * u;
        const gridW = cols * (kw + kg) - kg, gx0 = rx - gridW / 2, gy0 = H * 0.5;
        HANG_ALPHA.forEach((ch, idx) => {
          const col = idx % cols, row = Math.floor(idx / cols);
          const px = gx0 + col * (kw + kg), py = gy0 + row * (kh + kg);
          const isWrong = wrong.has(ch), isHit = guessed.has(ch) && !isWrong;
          c.fillStyle = isHit ? '#16804a' : isWrong ? 'rgba(180,38,54,.45)' : 'rgba(255,255,255,.12)';
          c.beginPath(); c.roundRect(px, py, kw, kh, 12 * u); c.fill();
          c.fillStyle = isWrong ? 'rgba(255,255,255,.4)' : '#fff';
          c.font = `900 ${44 * u}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText(ch, px + kw / 2, py + kh / 2 + 1 * u);
        });
      });
    }
    x.drawImage(this._hangLayer, 0, 0, W, H);

    cardRow(x, W, H, u, [...s.people].sort((a, b) => b.points - a.points).slice(0, 16), p => ({ active: p.id === s.turn, value: String(p.points) }));
    this.confetti.frame(x, dt, H);
  }
}
