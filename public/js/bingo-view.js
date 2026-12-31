// BINGO en la tele: bombo con bolas de verdad, panel de los 90 números y el cartón de cada persona en pequeño.
const BALL_COLORS = [['#ff9b9b', '#c8283a'], ['#ffc48a', '#d8691a'], ['#ffe88f', '#d29a0c'], ['#a7f0a0', '#2b9a45'], ['#8ff0d8', '#12917a'], ['#9ad8ff', '#1f78c8'], ['#b3bcff', '#4654cf'], ['#e6b0ff', '#8d38c4'], ['#ffb3da', '#c93687']];
const ballColor = n => BALL_COLORS[Math.min(8, n / 10 | 0)];
const BINGO_NAMES = {
  1: 'el primero de la fila', 3: 'los Reyes Magos', 5: 'el quinto pino', 6: 'el día de Reyes', 7: 'el de la suerte',
  10: 'la perfecta', 11: 'las dos banderillas', 12: 'las doce uvas', 13: 'la mala suerte', 14: 'San Valentín',
  15: 'la niña bonita', 18: 'mayoría de edad', 22: 'los dos patitos', 24: '¡Nochebuena!', 25: '¡Navidad!',
  28: 'los Santos Inocentes', 31: '¡Nochevieja!', 33: 'la edad de Cristo', 40: 'cuarenta ladrones',
  44: 'las dos sillitas', 50: 'medio siglo', 55: 'los dos cincos', 66: 'los dos seises',
  69: 'arriba y abajo', 77: 'los dos bastones', 88: 'las dos calabazas', 90: 'el abuelo',
};
const BINGO_DIGITS = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve'];

// Cara redonda de cada persona, dibujada una vez por tamaño.
const faceCache = new Map();
function faceDisc(p, r, k) {
  const key = `${p.look}|${p.color}|${Math.round(r * k)}`; if (faceCache.size > 300) faceCache.clear();
  if (!faceCache.has(key)) faceCache.set(key, layer(r * 2, r * 2, k, x => { x.beginPath(); x.arc(r, r, r, 0, TAU); x.clip(); x.fillStyle = runnerColor(p.color); x.fillRect(0, 0, r * 2, r * 2); x.fillStyle = 'rgba(255,255,255,.2)'; x.fillRect(0, 0, r * 2, r); x.translate(r, r * 1.24); x.scale(r * 0.62, r * 0.62); drawHead(x, p.look); }));
  return faceCache.get(key);
}
const putFace = (x, p, px, py, r, k) => x.drawImage(faceDisc(p, r, k), px - r, py - r, r * 2, r * 2);
// Texto que se encoge si no cabe (con caché de anchura para evitar measureText en cada fotograma).
const _fitCache = new Map();
function fitText(x, text, px, py, max, size, weight = 800, align = 'left') {
  const s = String(text), key = `${weight}|${size.toFixed(1)}|${s}`;
  let w = _fitCache.get(key);
  x.textAlign = align; x.textBaseline = 'middle'; x.font = `${weight} ${size}px ${FONT}`;
  if (w === undefined) {
    if (_fitCache.size > 600) _fitCache.clear();
    w = x.measureText(s).width;
    _fitCache.set(key, w);
  }
  if (w > max && w > 0) x.font = `${weight} ${Math.max(size * 0.6, size * max / w)}px ${FONT}`;
  x.fillText(s, px, py, max);
}

class BingoView {
  constructor() { this.confetti = new Confetti(); this.timers = []; this.spin = 0; }
  resize(W, H, k) {
    Object.assign(this, { W, H, k }); const u = this.u = Math.min(W / 1920, H / 1080); this.sprites = new Map();
    this.R = 232 * u; this.cx = 335 * u; this.cy = 320 * u; this.bx = 335 * u; this.by = 800 * u; this.br = 122 * u;
    this.px = 690 * u; this.pw = W - this.px - 44 * u; this.py = 158 * u; this.ch = 62 * u; this.cw = this.pw / 10;
    this.back = layer(W, H, k, x => {
      drawTable(x, W, H, u, 'rgba(255,170,90,.16)', '#3a1420', 11);
      this.panel(x, this.px - 16 * u, this.py - 16 * u, this.pw + 32 * u, this.ch * 9 + 32 * u);
      const { cx, cy, R } = this;
      x.lineCap = 'round'; x.strokeStyle = '#7a4a1e'; x.lineWidth = 26 * u;
      x.beginPath(); x.moveTo(cx - R * 0.2, cy + R * 0.9); x.lineTo(cx - R * 0.72, cy + R * 1.32); x.moveTo(cx + R * 0.2, cy + R * 0.9); x.lineTo(cx + R * 0.72, cy + R * 1.32); x.stroke();
      x.fillStyle = '#5a3413'; x.beginPath(); x.roundRect(cx - R * 0.95, cy + R * 1.27, R * 1.9, 30 * u, 12 * u); x.fill();
      x.fillStyle = 'rgba(255,220,150,.25)'; x.fillRect(cx - R * 0.93, cy + R * 1.27 + 3 * u, R * 1.86, 4 * u);
      const g = x.createRadialGradient(cx - R * 0.3, cy - R * 0.4, R * 0.1, cx, cy, R);
      g.addColorStop(0, 'rgba(120,80,150,.45)'); g.addColorStop(1, 'rgba(24,12,44,.88)');
      dot(x, cx, cy, R, g);
    });
    this.balls ||= Array.from({ length: 34 }, (_, i) => ({ x: (Math.random() - 0.5) * 1.2, y: Math.random() * 0.7, vx: 0, vy: 0, n: 1 + (i * 37) % 90 }));
    this.paintBoard(); this.paintPeople();
  }
  panel(x, a, b, w, h) { const u = this.u; x.fillStyle = 'rgba(14,8,26,.72)'; x.beginPath(); x.roundRect(a, b, w, h, 26 * u); x.fill(); x.strokeStyle = 'rgba(255,214,140,.35)'; x.lineWidth = 3 * u; x.stroke(); }
  ball(n, r) {
    const key = `${n}|${Math.round(r)}`; let c = this.sprites.get(key);
    if (!c) {
      if (this.sprites.size > 240) this.sprites.clear();
      const [l, d] = n ? ballColor(n) : ['#ffffff', '#b9c4d8'];
      c = layer(r * 2.2, r * 2.2, this.k, x => { x.translate(r * 1.1, r * 1.1); ball3d(x, 0, 0, r, l, d); if (n) { dot(x, 0, 0, r * 0.6, '#fffdf6'); x.fillStyle = '#231528'; x.font = `900 ${r * (n > 9 ? 0.72 : 0.84)}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, 0, r * 0.05); } oval(x, -r * 0.36, -r * 0.62, r * 0.26, r * 0.13, 'rgba(255,255,255,.75)', -0.5); });
      this.sprites.set(key, c);
    }
    return c;
  }
  put(x, n, px, py, r, rot = 0, baseR = r) { const c = this.ball(n, baseR), s = r * 1.1; if (!rot) return x.drawImage(c, px - s, py - s, s * 2, s * 2); x.save(); x.translate(px, py); x.rotate(rot); x.drawImage(c, -s, -s, s * 2, s * 2); x.restore(); }

  start(s) {
    this.s = s; this.shown = new Set(s.balls); this.cur = s.balls.at(-1) || 0; this.curAt = 0; this.roll = null; this.party = null;
    this.lastBallAt = 0; this.paceMs = 3000; this.warnedOne = new Set(); this.warnStage = s.stage; this.lastWarnAt = 0;
    this.syncPast();
    if (s.winners) this.party = { ...s.winners, who: s.people.filter(p => s.winners.ids.includes(p.id)), at: performance.now() };
    if (this.u) { this.paintBoard(); this.paintPeople(); }
  }
  syncPast() {
    this.pastBalls = (this.s?.balls || []).filter(n => this.shown.has(n) && n !== this.cur).slice(-6).reverse();
  }
  callBall(n) {
    const fast = this.paceMs < 2350;
    const nick = BINGO_NAMES[n] ? BINGO_NAMES[n].replace(/[¡!]/g, '') : '';
    let phrase;
    if (nick) phrase = fast ? `${n}, ${nick}` : `¡${n}! ${nick}`;
    else if (!fast && n >= 60 && n <= 89) phrase = `¡${n}! ${BINGO_DIGITS[n / 10 | 0]}, ${BINGO_DIGITS[n % 10]}`;
    else if (n < 10) phrase = `¡El ${n}!`;
    else phrase = `¡${n}!`;
    Sound.say(phrase, { rate: fast ? 1.14 : 1.02, pitch: 1.04, priority: true });
  }
  state(s) {
    const balls = this.s.balls; this.s = s; if (s.balls.length < balls.length) s.balls = balls;
    if (s.stage !== this.warnStage) { this.warnStage = s.stage; this.warnedOne.clear(); }
    if (s.phase === 'playing' && !this.party) {
      const now = performance.now();
      const hot = s.people.find(p => p.need === 1 && !this.warnedOne.has(p.id));
      if (hot) {
        this.warnedOne.add(hot.id);
        if (now - this.lastWarnAt > 4500 && now - this.curAt > 900) {
          this.lastWarnAt = now;
          Sound.say(`¡Ojo! A ${hot.name} solo le falta uno`, { rate: 1.06 });
        }
      }
    }
    this.paintPeople();
  }
  laterAt(at, fn) { this.timers.push(atServerTime(at, fn, viewNow)); }
  close() { this.timers.forEach(t => (typeof t === 'function' ? t() : clearTimeout(t))); this.timers = []; Sound.hush(); }
  event(e) {
    if (e.type === 'ball') {
      const now = performance.now();
      if (this.lastBallAt) this.paceMs = this.paceMs * 0.6 + Math.max(1500, Math.min(7000, now - this.lastBallAt)) * 0.4;
      this.lastBallAt = now;
      this.roll = { n: e.n, to: e.showAt, from: e.showAt - 700 }; if (!this.s.balls.includes(e.n)) this.s.balls.push(e.n);
      Sound.flip();
      this.laterAt(e.showAt, () => {
        this.shown.add(e.n); this.cur = e.n; this.curAt = performance.now(); this.roll = null;
        this.syncPast(); this.paintBoard(); Sound.pop(); this.callBall(e.n);
        if (this.bx && this.by) Stage.burst(this.bx, this.by, [...ballColor(e.n), '#ffffff'], 18, 5.2);
      });
    } else if (e.type === 'prize') {
      this.party = { ...e, who: this.s.people.filter(p => e.ids.includes(p.id)), at: viewNow() }; this.s.stage = e.stage; this.warnStage = e.stage; this.warnedOne.clear(); if (e.scores) this.s.scores = e.scores;
      Stage.flash('#ffd166', 0.26); Stage.shake(e.prize === 'bingo' ? 0.65 : 0.42);
      Sound.gold(); if (e.prize === 'bingo') { Sound.win(); this.confetti.rain(this.W, this.H, 0, 260); } else this.confetti.rain(this.W, this.H, 0, 110);
      Sound.say(`¡${e.name} de ${e.names.join(' y ')}!`, { rate: 1.0, pitch: 1.08, priority: true });
    }
  }
  over(s) { this.close(); this.party = null; this.confetti.rain(this.W, this.H, 0, 200); if (s.people) { this.s = { ...this.s, people: s.people, scores: s.scores }; this.paintPeople(); } }

  paintBoard() {
    const { u, cw, ch } = this; if (!this.s) return;
    this.board = layer(this.pw, ch * 9, this.k, x => {
      for (let n = 1; n <= 90; n++) {
        const c = (n - 1) % 10, r = (n - 1) / 10 | 0, px = (c + 0.5) * cw, py = (r + 0.5) * ch, on = this.shown.has(n);
        if (on) { const [l, d] = ballColor(n), g = x.createLinearGradient(0, py - ch / 2, 0, py + ch / 2); g.addColorStop(0, l); g.addColorStop(1, d); x.fillStyle = g; } else x.fillStyle = 'rgba(255,255,255,.07)';
        x.beginPath(); x.roundRect(px - cw / 2 + 4 * u, py - ch / 2 + 4 * u, cw - 8 * u, ch - 8 * u, 14 * u); x.fill();
        x.fillStyle = on ? '#1f1020' : 'rgba(255,255,255,.34)'; x.font = `900 ${(on ? 38 : 31) * u}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, px, py + 2 * u);
      }
    });
  }
  paintPeople() {
    const { u, k } = this; if (!this.s || !u) return;
    const list = this.s.people, cols = list.length <= 6 ? Math.max(4, list.length) : Math.ceil(list.length / 2), rows = Math.ceil(list.length / cols), top = this.py + this.ch * 9 + 34 * u, H = this.H - top - 24 * u, gap = 12 * u, w = (this.pw + 32 * u - gap * (cols - 1)) / cols, h = Math.min(200 * u, (H - gap * (rows - 1)) / rows);
    this.peopleY = top;
    this.strip = layer(this.pw + 32 * u, H, k, x => list.forEach((p, i) => {
      const a = (i % cols) * (w + gap), b = (i / cols | 0) * (h + gap), hot = p.need === 1, c = runnerColor(p.color);
      x.fillStyle = hot ? 'rgba(120,70,8,.92)' : 'rgba(14,8,26,.8)'; x.strokeStyle = this.s.teams ? TEAM[p.team].main : hot ? '#ffd166' : 'rgba(255,255,255,.16)'; x.lineWidth = 4 * u; x.beginPath(); x.roundRect(a + 2 * u, b + 2 * u, w - 4 * u, h - 4 * u, 20 * u); x.fill(); x.stroke();
      const r = Math.min(25 * u, h * 0.19), hx = a + r + 14 * u, hy = b + r + 12 * u; putFace(x, p, hx, hy, r, k);
      x.fillStyle = '#fff'; fitText(x, p.name, hx + r + 10 * u, hy - (h > 130 * u ? 9 * u : 0), a + w - 16 * u - hx - r - 10 * u, 25 * u);
      const text = p.need ? (p.need === 1 ? '¡Le falta 1!' : `Le faltan ${p.need}`) : '¡A cantar!';
      const sub = p.points ? `${p.points} pts · ${!p.need ? '¡A cantar!' : p.need === 1 ? 'falta 1' : `faltan ${p.need}`}` : text;
      if (h > 130 * u) { x.fillStyle = hot || !p.need ? '#ffd166' : '#b9c4e4'; fitText(x, sub, hx + r + 10 * u, hy + 17 * u, a + w - 16 * u - hx - r - 10 * u, 19 * u, 700); }
      const gy = hy + r + 12 * u, gh = (b + h - 14 * u - gy) / 3, gw = (w - 28 * u) / 5;
      p.dots.forEach((row, ri) => { const full = row.every(Boolean); row.forEach((on, ci) => { x.fillStyle = on ? (full ? '#ffd166' : c) : 'rgba(255,255,255,.13)'; x.beginPath(); x.roundRect(a + 14 * u + ci * gw + 2 * u, gy + ri * gh + 2 * u, gw - 4 * u, gh - 4 * u, Math.min(7 * u, gh * 0.3)); x.fill(); }); });
    }));
  }

  // Bolas revueltas por el giro del bombo. Se calculan en un círculo de radio 1.
  shake(dt) {
    const q = 0.115, spin = this.roll ? 1.7 : 1, h = Math.min(dt, 34) / 1000;
    this.spin += h * 1.6 * spin;
    for (const b of this.balls) {
      b.vy += 4.4 * h; const d = Math.hypot(b.x, b.y);
      if (d > 0.62) { b.vx += -b.y / d * 3 * spin * h; b.vy += b.x / d * 3 * spin * h; } // las paletas las suben por un lado
      b.vx *= 1 - 0.5 * h; b.vy *= 1 - 0.5 * h; b.x += b.vx * h; b.y += b.vy * h;
      const e = Math.hypot(b.x, b.y), lim = 0.97 - q; if (e > lim) { const nx = b.x / e, ny = b.y / e, v = b.vx * nx + b.vy * ny; b.x = nx * lim; b.y = ny * lim; if (v > 0) { b.vx -= nx * v * 1.55; b.vy -= ny * v * 1.55; } }
    }
    for (let i = 0; i < this.balls.length; i++) for (let j = i + 1; j < this.balls.length; j++) {
      const a = this.balls[i], b = this.balls[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-3;
      if (d < q * 2) { const p = (q * 2 - d) / 2, nx = dx / d, ny = dy / d, v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; a.x -= nx * p; a.y -= ny * p; b.x += nx * p; b.y += ny * p; if (v < 0) { const w = v * 0.85; a.vx += nx * w; a.vy += ny * w; b.vx -= nx * w; b.vy -= ny * w; } }
    }
  }
  drum(x) {
    const { cx, cy, R, u } = this;
    for (const b of this.balls) this.put(x, b.n, cx + b.x * R, cy + b.y * R, R * 0.115, b.x * 5 + this.spin * 0.4);
    x.strokeStyle = 'rgba(255,226,160,.42)'; x.lineWidth = 3 * u; // rejilla dorada que gira
    for (let i = 0; i < 6; i++) { const w = Math.cos(this.spin * 0.7 + i * Math.PI / 6); x.beginPath(); x.ellipse(cx, cy, Math.abs(w) * R, R, 0, 0, TAU); x.stroke(); }
    for (const q of [-0.6, 0, 0.6]) { const w = Math.sqrt(1 - q * q) * R; x.beginPath(); x.ellipse(cx, cy + q * R, w, w * 0.12, 0, 0, TAU); x.stroke(); }
    x.strokeStyle = this.roll ? '#ffe48a' : '#e9bd62'; x.lineWidth = (this.roll ? 15 + 2 * Math.sin(performance.now() / 65) : 13) * u; x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.stroke(); x.strokeStyle = '#fff1c4'; x.lineWidth = 3 * u; x.beginPath(); x.arc(cx, cy, R + 2 * u, Math.PI * 1.05, Math.PI * 1.7); x.stroke();
  }
  prizes(x) {
    const { u, px, pw } = this, s = this.s, safe = MINI ? 70 * u : Math.max(155 * u, 210), right = s.teams ? safe + 236 * u : safe, w = (pw - right - 24 * u) / 3;
    s.prizes.forEach((p, i) => {
      const a = px - 16 * u + i * (w + 12 * u), on = i === s.stage, done = i < s.stage; x.globalAlpha = done ? 0.55 : 1;
      x.fillStyle = on ? '#ffd166' : 'rgba(14,8,26,.8)'; x.beginPath(); x.roundRect(a, 46 * u, w, 80 * u, 24 * u); x.fill(); x.strokeStyle = on ? '#fff3c9' : 'rgba(255,214,140,.35)'; x.lineWidth = 3 * u; x.stroke();
      x.fillStyle = on ? '#2a1700' : '#fff'; fitText(x, `${done ? '✓ ' : ''}${p.name}`, a + w / 2, 74 * u, w - 20 * u, 33 * u, 900, 'center'); fitText(x, `${p.points} puntos`, a + w / 2, 106 * u, w - 20 * u, 20 * u, 700, 'center'); x.globalAlpha = 1;
    });
    if (s.teams) [0, 1].forEach(t => { const a = px + pw - right + 14 * u + t * 114 * u; x.fillStyle = TEAM[t].main; x.beginPath(); x.roundRect(a, 46 * u, 104 * u, 80 * u, 22 * u); x.fill(); x.fillStyle = '#fff'; fitText(x, String(s.scores[t]), a + 52 * u, 79 * u, 92 * u, 42 * u, 900, 'center'); fitText(x, TEAM[t].name, a + 52 * u, 109 * u, 92 * u, 17 * u, 700, 'center'); });
  }
  frame(x, dt) {
    const { u, W, H, bx, by, br } = this, t = performance.now(), s = this.s;
    x.drawImage(this.back, 0, 0, W, H); this.shake(dt); this.drum(x); this.prizes(x);
    x.drawImage(this.board, this.px, this.py, this.pw, this.ch * 9); x.drawImage(this.strip, this.px - 16 * u, this.peopleY, this.strip.width / this.k, this.strip.height / this.k);
    if (this.cur && t - this.curAt < 2600) { const n = this.cur - 1, q = 0.5 + 0.5 * Math.sin(t / 130); x.strokeStyle = `rgba(255,255,255,${0.35 + q * 0.6})`; x.lineWidth = 6 * u; x.beginPath(); x.roundRect(this.px + (n % 10) * this.cw + 3 * u, this.py + (n / 10 | 0) * this.ch + 3 * u, this.cw - 6 * u, this.ch - 6 * u, 15 * u); x.stroke(); }
    // Bandeja de la bola y las cinco anteriores
    oval(x, bx, by + br * 0.98, br * 1.15, br * 0.2, 'rgba(0,0,0,.4)'); x.strokeStyle = '#e9bd62'; x.lineWidth = 10 * u; x.beginPath(); x.ellipse(bx, by + br * 0.93, br * 1.12, br * 0.17, 0, 0, Math.PI); x.stroke();
    if (this.cur) {
      const a = t - this.curAt, pop = a < 620 ? 1 + 0.34 * Math.exp(-a / 170) * Math.cos(a / 42) : 1, out = this.roll ? clamp((viewNow() - this.roll.from) / 260) : 0;
      if (a < 520 && !out) {
        const rq = a / 520;
        x.save(); x.globalAlpha = (1 - rq) * 0.75; x.strokeStyle = ballColor(this.cur)[0]; x.lineWidth = (9 - rq * 7) * u;
        x.beginPath(); x.arc(bx, by, br * (0.95 + rq * 0.85), 0, TAU); x.stroke(); x.restore();
      }
      if (out < 1) { x.globalAlpha = 1 - out; this.put(x, this.cur, bx + out * br, by, br * pop * (1 - out * 0.5), 0, br); x.globalAlpha = 1; }
      if (!out && BINGO_NAMES[this.cur]) outlined(x, BINGO_NAMES[this.cur], bx, by + br * 1.3, 38 * u, '#ffd166');
    } else outlined(x, s.phase === 'countdown' ? 'Mirad vuestro cartón' : '¡Suerte!', bx, by, 44 * u, '#ffd166');
    if (this.roll) { const q = clamp((viewNow() - this.roll.from) / 700), y0 = this.cy + this.R * 0.95, fall = q < 0.7 ? (q / 0.7) ** 2 : 1 - 0.12 * Math.sin((q - 0.7) / 0.3 * Math.PI); this.put(x, 0, bx, lerp(y0, by, fall), br * lerp(0.35, 1, q), q * 11, br); }
    const past = this.pastBalls || []; past.forEach((n, i) => { x.globalAlpha = 1 - i * 0.13; this.put(x, n, bx + (i - 2.5) * 82 * u, 1012 * u, 34 * u); }); x.globalAlpha = 1;
    x.fillStyle = 'rgba(255,255,255,.6)'; x.font = `700 ${20 * u}px ${FONT}`; x.textAlign = 'center'; x.fillText(`Bola ${this.shown.size} de 90`, bx, 640 * u);
    if (this.party && viewNow() - this.party.at < 3500) this.cheer(x, viewNow() - this.party.at);
    this.confetti.frame(x, dt, H);
  }
  cheer(x, a) {
    const { u, W, H } = this, e = this.party, in_ = clamp(a / 220), out = clamp((3500 - a) / 260), q = Math.min(in_, out);
    const live = this.s.people.filter(p => e.ids.includes(p.id)), who = live.length === e.ids.length ? live : (e.who?.length ? e.who : live);
    x.globalAlpha = q; x.fillStyle = 'rgba(10,4,20,.62)'; x.fillRect(0, 0, W, H); x.save(); x.translate(W / 2, H / 2); const z = 0.86 + 0.14 * q + 0.02 * Math.sin(a / 120); x.scale(z, z);
    const w = Math.min(W * 0.92, Math.max(900, (who.length || 1) * 260 + 160) * u); x.fillStyle = '#b01f33'; x.strokeStyle = '#ffd166'; x.lineWidth = 12 * u; x.beginPath(); x.roundRect(-w / 2, -250 * u, w, 500 * u, 48 * u); x.fill(); x.stroke();
    outlined(x, `¡${e.name.toUpperCase()}!`, 0, -140 * u, (e.prize === 'doble' ? 118 : 160) * u, '#ffd166', q);
    if (who.length) {
      const step = Math.min(250 * u, (w - 80 * u) / who.length), r = Math.min(82 * u, step * 0.36);
      who.forEach((p, i) => { const px = (i - (who.length - 1) / 2) * step; putFace(x, p, px, 50 * u, r, this.k); x.fillStyle = '#fff'; fitText(x, p.name, px, 162 * u, step - 10 * u, Math.min(42 * u, step * 0.22), 900, 'center'); });
    } else if (e.names?.length) {
      x.fillStyle = '#fff'; fitText(x, e.names.join(' y '), 0, 65 * u, w * 0.86, 68 * u, 900, 'center');
    }
    x.fillStyle = '#ffe9a8'; fitText(x, `+${e.points} puntos`, 0, 215 * u, w * 0.8, 32 * u, 800, 'center'); x.restore(); x.globalAlpha = 1;
  }
}
