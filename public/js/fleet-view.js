// HUNDIR LA FLOTA en la tele. Los disparos de todos caen uno detrás de otro; el resultado no se ve hasta que caen.
const COORD = 'ABCDEFGHIJKLMNOP';
// Barco visto desde arriba, en horizontal, de `len` casillas de lado 1. Origen: centro de la primera casilla.
function drawShip(x, len, color, sunk = false) {
  const a = -0.42, b = len - 1 + 0.45, h = 0.34;
  const hull = (e, c) => { x.fillStyle = c; path(x, [[a - e, -h * 0.7 - e], [a - e * 0.5, -h - e, a + 0.1, -h - e, a + 0.2, -h - e], [b - 0.55, -h - e], [b - 0.2, -h - e, b, -h * 0.45, b + e, 0], [b, h * 0.45, b - 0.2, h + e, b - 0.55, h + e], [a + 0.2, h + e], [a + 0.1, h + e, a - e * 0.5, h + e, a - e, h * 0.7 + e]], true); x.fill(); };
  x.save(); x.translate(0.05, 0.09); hull(0.03, 'rgba(0,10,30,.35)'); x.restore();
  hull(0, sunk ? '#39404f' : tint(color, -0.35)); x.save(); x.translate(-0.015, -0.02); hull(-0.065, sunk ? '#59606f' : color); hull(-0.12, sunk ? '#6b5a48' : '#efd3a0'); x.restore();
  x.strokeStyle = 'rgba(90,55,20,.35)'; x.lineWidth = 0.02; for (const y of [-0.1, 0.03, 0.16]) { x.beginPath(); x.moveTo(a + 0.12, y); x.lineTo(b - 0.4, y); x.stroke(); }
  const mid = (len - 1) / 2; x.fillStyle = sunk ? '#7c8290' : '#ffffff'; x.beginPath(); x.roundRect(mid - 0.34, -0.19, 0.6, 0.38, 0.08); x.fill(); x.fillStyle = sunk ? '#4c3038' : '#d8324a'; x.beginPath(); x.roundRect(mid - 0.28, -0.14, 0.34, 0.28, 0.06); x.fill();
  dot(x, mid + 0.42, 0, 0.13, sunk ? '#2c3038' : tint(color, -0.5)); dot(x, mid + 0.42, 0, 0.075, '#1b1d28');
  if (len > 2) { x.fillStyle = sunk ? '#5c4a4a' : '#e2495b'; x.beginPath(); x.roundRect(-0.2, -0.13, 0.27, 0.27, 0.04); x.fill(); x.fillStyle = '#ffe08a'; x.fillRect(-0.09, -0.13, 0.05, 0.27); x.fillRect(-0.2, -0.02, 0.27, 0.05); }
}
// Una llama con su punta, que se mueve; z es el alto.
function drawFlame(x, px, py, z, t, seed) {
  for (const [c, k, up] of [['#f2401c', 1, 0], ['#ff8a1f', 0.74, 0.03], ['#ffd84d', 0.48, 0.05], ['#fff7d6', 0.24, 0.06]]) {
    const w = z * 0.36 * k, h = z * k, s1 = Math.sin(t / 110 + seed) * w * 0.55, s2 = Math.sin(t / 83 + seed * 1.7) * w * 0.3, b = py + z * 0.3 - z * up;
    x.fillStyle = c; x.beginPath(); x.moveTo(px + s1, b - h); x.bezierCurveTo(px + w * 0.5 + s2, b - h * 0.66, px + w * 1.25, b - h * 0.42, px + w * 0.8, b - h * 0.1); x.quadraticCurveTo(px, b + h * 0.12, px - w * 0.8, b - h * 0.1); x.bezierCurveTo(px - w * 1.25, b - h * 0.4, px - w * 0.35 + s2, b - h * 0.55, px + s1, b - h); x.fill();
  }
}
// Lo dibuja en su sitio: cells son casillas de un mar de n x n; (ox, oy) es la esquina y g el lado.
function putShip(x, cells, n, ox, oy, g, color, sunk) {
  const c = cells[0], down = cells.length > 1 && cells[1] - c === n;
  x.save(); x.translate(ox + (c % n + 0.5) * g, oy + ((c / n | 0) + 0.5) * g); if (down) x.rotate(Math.PI / 2); x.scale(g, g); drawShip(x, cells.length, color, sunk); x.restore();
}

class FleetView {
  constructor() { this.confetti = new Confetti(); this.fx = []; this.timers = []; }
  start(s) { this.close(); this.s = s; this.salvo = null; this.adopt(); if (this.W) this.resize(this.W, this.H, this.k); }
  adopt() { this.board = this.s.seas.map(q => new Map(q.shots)); this.sunk = this.s.seas.map(q => q.ships.filter(b => b.cells)); this.pts = new Map(this.s.people.map(p => [p.i, p.points])); }
  state(s) {
    const step = this.s.step, r = this.s.round;
    if (this.salvo && s.step === 'fire') {
      const prev = new Map(this.s.people.map(p => [p.id, p]));
      s = { ...s, people: s.people.map(p => { const q = prev.get(p.id); return q ? { ...p, points: q.points, afloat: q.afloat, ships: q.ships } : p; }) };
    } else { this.close(); this.salvo = null; }
    this.s = s; if (!this.salvo) this.adopt();
    if (s.step !== step || s.round !== r) { this.stepAt = performance.now(); if (s.step === 'aim') Sound.bell(740, 0, 0.12); } else Sound.pop();
    this.paintPeople();
  }
  close() { this.timers.forEach(t => (typeof t === 'function' ? t() : clearTimeout(t))); this.timers = []; }
  later(at, fn) { this.timers.push(atServerTime(at, fn, viewNow)); }
  resize(W, H, k) {
    Object.assign(this, { W, H, k }); if (!this.s) return; const u = this.u = Math.min(W / 1920, H / 1080), s = this.s;
    if (s.teams) { const S = Math.min(W / 2 - 150 * u, H - 412 * u); this.rects = [0, 1].map(t => ({ x: W * (0.25 + t * 0.5) - S / 2 + 12 * u, y: 196 * u, S, g: S / s.seas[t].n })); }
    else { const S = H - 196 * u; this.rects = [{ x: 76 * u, y: 158 * u, S, g: S / s.seas[0].n }]; }
    this.back = layer(W, H, k, x => this.paintBack(x)); const w = this.rects[0].S;
    this.waves = layer(w * 1.25, w * 1.25, k, x => { const r = seeded(4); x.lineCap = 'round'; for (let i = 0; i < 120; i++) { const px = r() * w * 1.25, py = r() * w * 1.25, l = (16 + r() * 44) * u; x.strokeStyle = `rgba(210,240,255,${0.05 + r() * 0.13})`; x.lineWidth = (1.5 + r() * 3) * u; x.beginPath(); x.moveTo(px - l, py); x.quadraticCurveTo(px - l / 2, py - l * 0.22, px, py); x.quadraticCurveTo(px + l / 2, py + l * 0.22, px + l, py); x.stroke(); } });
    this.fire = glowSprite([[0, 'rgba(255,246,190,1)'], [0.25, 'rgba(255,170,50,.9)'], [0.6, 'rgba(255,80,20,.35)'], [1, 'rgba(255,60,10,0)']]); this.smoke = glowSprite([[0, 'rgba(60,62,80,.55)'], [1, 'rgba(60,62,80,0)']]); this.foam = glowSprite([[0, 'rgba(255,255,255,.95)'], [0.45, 'rgba(225,244,255,.6)'], [1, 'rgba(200,232,255,0)']]);
    this.tags = new Map(s.people.map(p => [p.i, nameTag(p.name, runnerColor(p.color), 24 * u, k)])); this.paintPeople();
  }
  paintBack(x) {
    const { W, H, u, s } = this; drawSky(x, W, H, { top: '#0a1238', mid: '#1c2f6e', low: '#3b5fa8', aurora: ['#5ef0c0', '#7aa8ff', '#c98cff'], seed: 21, moon: false }); drawRidge(x, W, H, H * 0.34, '#1c3468', '#8fb2e2', 31); x.fillStyle = 'rgba(6,10,36,.45)'; x.fillRect(0, 0, W, H);
    this.rects.forEach((r, t) => {
      const n = s.seas[t].n, m = 14 * u, c = s.teams ? TEAM[t].main : '#e9bd62';
      x.save(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 40 * u; x.shadowOffsetY = 12 * u; x.fillStyle = c; x.beginPath(); x.roundRect(r.x - m, r.y - m, r.S + m * 2, r.S + m * 2, 22 * u); x.fill(); x.restore(); x.strokeStyle = 'rgba(255,255,255,.45)'; x.lineWidth = 3 * u; x.stroke();
      const g = x.createLinearGradient(r.x, r.y, r.x + r.S * 0.4, r.y + r.S); g.addColorStop(0, '#2f93c9'); g.addColorStop(0.55, '#1a6aa6'); g.addColorStop(1, '#0d4279'); x.fillStyle = g; x.fillRect(r.x, r.y, r.S, r.S);
      x.fillStyle = '#dcebff'; x.font = `800 ${25 * u}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      for (let i = 0; i < n; i++) { x.fillText(COORD[i], r.x + (i + 0.5) * r.g, r.y - 31 * u); x.fillText(i + 1, r.x - 36 * u, r.y + (i + 0.5) * r.g); }
    });
  }
  paintPeople() {
    const { W, H, u, k, s } = this; if (!u) return;
    this.crew = layer(W, H, k, x => {
      const card = (p, a, b, w, h) => {
        const padX = Math.min(12 * u, w * 0.05), r = Math.min(30 * u, h * 0.32, w * 0.12), out = !p.afloat;
        const ptsW = Math.min(80 * u, Math.max(36 * u, w * 0.24)), tx = a + padX + r * 2 + Math.min(12 * u, w * 0.05), tw = Math.max(24 * u, w - (tx - a) - ptsW - padX - 6 * u);
        x.globalAlpha = out && !s.teams ? 0.62 : 1; x.fillStyle = p.ok && (s.step === 'aim' || s.step === 'place') ? 'rgba(20,92,60,.92)' : 'rgba(8,14,44,.84)'; x.strokeStyle = s.teams ? TEAM[p.team].main : runnerColor(p.color); x.lineWidth = 3 * u; x.beginPath(); x.roundRect(a, b, w, h, Math.min(18 * u, h * 0.28)); x.fill(); x.stroke();
        putFace(x, p, a + padX + r, b + h / 2, r, k); x.fillStyle = '#fff'; fitText(x, p.name, tx, b + h * 0.33, tw, Math.min(26 * u, h * 0.36));
        const total = p.ships.reduce((n, [l]) => n + l, 0);
        if (total > 0) {
          const sgap = p.ships.length > 1 ? Math.min(9 * u, tw * 0.25 / (p.ships.length - 1)) : 0;
          const z = Math.max(2 * u, Math.min(22 * u, (tw - (p.ships.length - 1) * sgap) / total)), cgap = Math.min(3 * u, z * 0.25), bh = Math.min(15 * u, h * 0.24);
          let px = tx; for (const [l, hit] of p.ships) { for (let i = 0; i < l; i++) { x.fillStyle = i < hit || hit === l ? '#ff6a4d' : '#8fe3ff'; x.beginPath(); x.roundRect(px, b + h * 0.6, Math.max(1.5 * u, z - cgap), bh, Math.min(4 * u, bh * 0.3)); x.fill(); px += z; } px += sgap; }
        }
        x.fillStyle = '#ffd166'; fitText(x, String(this.pts.get(p.i) ?? p.points), a + w - padX, b + h / 2, ptsW, Math.min(34 * u, h * 0.45, ptsW * 0.65), 900, 'right'); x.globalAlpha = 1;
      };
      if (s.teams) [0, 1].forEach(t => {
        const list = s.people.filter(p => p.team === t); if (!list.length) return;
        const r = this.rects[t], rows = list.length <= 3 ? 1 : list.length <= 8 ? 2 : 3, cols = Math.ceil(list.length / rows), gap = rows > 2 ? 6 * u : 10 * u;
        const full = W / 2 - 60 * u, x0 = W * t / 2 + 30 * u, y0 = r.y + r.S + 32 * u, w = Math.min(430 * u, (full - (cols - 1) * gap) / cols), h = Math.min(84 * u, (H - y0 - 16 * u - (rows - 1) * gap) / rows), pad = (full - cols * w - (cols - 1) * gap) / 2;
        list.forEach((p, i) => card(p, x0 + pad + (i % cols) * (w + gap), y0 + (i / cols | 0) * (h + gap), w, h));
      });
      else { const r = this.rects[0], x0 = r.x + r.S + 46 * u, full = W - x0 - 34 * u, n = s.people.length, cols = n > 7 ? 2 : 1, rows = Math.ceil(n / cols), h = Math.min(140 * u, (r.S + 28 * u - (rows - 1) * 12 * u) / rows), w = (full - (cols - 1) * 14 * u) / cols; [...s.people].sort((a, b) => (this.pts.get(b.i) ?? b.points) - (this.pts.get(a.i) ?? a.points) || a.i - b.i).forEach((p, i) => card(p, x0 + (i % cols) * (w + 14 * u), r.y - 14 * u + (i / cols | 0) * (h + 12 * u), w, h)); }
    });
  }
  at(sea, c) { const r = this.rects[sea], n = this.s.seas[sea].n; return [r.x + (c % n + 0.5) * r.g, r.y + ((c / n | 0) + 0.5) * r.g, r.g]; }

  event(e) {
    if (e.type !== 'salvo') return;
    this.close(); this.s.step = 'fire'; this.stepAt = performance.now(); this.paintPeople();
    this.salvo = { ...e, shells: e.shots.map((q, k) => ({ ...q, t0: e.at + k * e.gap, down: false })) }; if (e.shots.length) Sound.toss();
    this.salvo.shells.forEach(q => this.later(q.t0 + e.fly, () => this.land(q)));
    e.sunk.forEach((b, j) => this.later(e.showAt + j * 350, () => {
      this.sunk[b.sea].push(b); const [px, py] = this.at(b.sea, b.cells[b.cells.length >> 1]); Stage.shake(0.9); Stage.flash('#ff7a3d', 0.24); Stage.burst(px, py, ['#ffd84d', '#ff5230', '#ffffff'], 24, 6.2); Sound.crash(); Sound.alert(); b.cells.forEach(c => { const [a, d] = this.at(b.sea, c); this.boom(a, d, 1.3); });
      const label = b.revenge ? `💥 ¡VENGANZA! Hundido el barco de ${b.name}` : `¡Hundido el barco de ${b.name}!`;
      this.fx.push({ kind: 'sunk', j, text: label, color: b.revenge ? '#ffd166' : runnerColor(b.color), at: viewNow(), ms: 2600 - j * 200 });
      Sound.say(b.revenge ? `¡Venganza! ¡Barco de ${b.name} hundido!` : `¡Hundido el barco de ${b.name}!`, { rate: 1.1, priority: true });
      for (const p of this.s.people) if (b.by.includes(p.name)) this.pts.set(p.i, (this.pts.get(p.i) || 0) + 20 + (b.revenge && !p.afloat ? 10 : 0)); this.paintPeople();
    }));
  }
  land(q) {
    q.down = true; this.board[q.sea].set(q.c, q.hit ? 1 : 0); const [px, py, g] = this.at(q.sea, q.c), who = this.s.people.find(p => p.i === q.i), now = viewNow();
    if (q.hit) { this.boom(px, py, 1); Stage.shake(0.45); Sound.crash(); this.pts.set(q.i, (this.pts.get(q.i) || 0) + 10); this.paintPeople(); this.fx.push({ kind: 'text', x: px, y: py - g * 0.5, text: '+10', at: now, ms: 1200, size: 40 * this.u, color: '#ffd166' }); }
    else { Sound.splat(); for (let i = 0; i < 14; i++) { const a = Math.random() * TAU, v = (40 + Math.random() * 120) * this.u; this.fx.push({ kind: 'drop', x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 150 * this.u, at: now, ms: 620, r: (4 + Math.random() * 6) * this.u }); } this.fx.push({ kind: 'ring', x: px, y: py, at: now, ms: 900, r: g }); }
    if (who) { const same = this.fx.filter(e => e.kind === 'tag' && Math.abs(e.x - px) < g * 1.1 && Math.abs(e.y0 - py) < g * 0.5).length; this.fx.push({ kind: 'tag', x: px, y0: py, y: py + g * 0.6 + same * 34 * this.u, i: q.i, at: now, ms: 1500 }); }
  }
  boom(x, y, z) { const t = viewNow(); this.fx.push({ kind: 'flash', x, y, at: t, ms: 420, r: 105 * this.u * z }); for (let i = 0; i < 16; i++) { const a = Math.random() * TAU, v = (80 + Math.random() * 240) * this.u * z; this.fx.push({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80 * this.u, at: t, ms: 500 + Math.random() * 400, r: (5 + Math.random() * 8) * this.u, color: ['#ffd84d', '#ff8a2a', '#ff5230', '#ffffff'][i % 4] }); } }
  over(s) { this.close(); this.salvo = null; this.s = s; this.adopt(); this.pts = new Map(s.people.map(p => [p.i, p.points])); this.paintPeople(); this.confetti.rain(this.W, this.H, 0, 240); }

  frame(x, dt) {
    const { W, H, u, s } = this, t = performance.now(), n = viewNow(); x.save();
    x.drawImage(this.back, 0, 0, W, H);
    this.rects.forEach((r, i) => {
      const N = s.seas[i].n, { g } = r; x.save(); x.beginPath(); x.rect(r.x, r.y, r.S, r.S); x.clip();
      const w = this.waves.width / this.k, q = w - r.S; x.drawImage(this.waves, r.x - q / 2 + Math.sin(t / 2600) * q / 2, r.y - q / 2 + Math.cos(t / 3100) * q / 2, w, w); x.globalAlpha = 0.7; x.drawImage(this.waves, r.x - q / 2 - Math.sin(t / 3500 + 1) * q / 2, r.y - q / 2 + Math.sin(t / 2900) * q / 2, w, w); x.globalAlpha = 1;
      x.strokeStyle = 'rgba(230,246,255,.3)'; x.lineWidth = 2 * u; x.beginPath(); for (let j = 1; j < N; j++) { x.moveTo(r.x + j * g, r.y); x.lineTo(r.x + j * g, r.y + r.S); x.moveTo(r.x, r.y + j * g); x.lineTo(r.x + r.S, r.y + j * g); } x.stroke();
      this._sunkLayers ||= []; this._goneSets ||= [];
      const skKey = `${W}x${H}|${this.k}|${this.sunk[i].length}`;
      if (!this._sunkLayers[i] || this._sunkLayers[i].key !== skKey) {
        const goneSet = new Set();
        for (const b of this.sunk[i]) if (b.sunk !== false) for (const cc of b.cells) goneSet.add(cc);
        this._goneSets[i] = goneSet;
        this._sunkLayers[i] = {
          key: skKey,
          c: layer(r.S, r.S, this.k, ctx => {
            ctx.globalAlpha = 0.95;
            for (const b of this.sunk[i]) putShip(ctx, b.cells, N, 0, 0, g, runnerColor(b.color), b.sunk !== false);
          }),
        };
      }
      x.drawImage(this._sunkLayers[i].c, r.x, r.y, r.S, r.S);
      const gone = this._goneSets[i];
      for (const [c, hit] of this.board[i]) { const [px, py] = this.at(i, c); if (!hit) { stamp(x, this.foam, px, py, g * 0.3); dot(x, px, py, g * 0.11, '#fff'); } else { const out = gone.has(c), f = (t / 1700 + c * 0.37) % 1; x.globalAlpha = (1 - f) * 0.8; stamp(x, this.smoke, px + Math.sin(f * 4 + c) * g * 0.12, py - g * (0.15 + f * 0.6), g * (0.2 + f * 0.3)); x.globalAlpha = 1; if (!out) { dot(x, px, py + g * 0.06, g * 0.36, 'rgba(20,8,14,.75)'); stamp(x, this.fire, px, py, g * 0.52); } drawFlame(x, px, py, g * (out ? 0.42 : 0.72), t, c * 2.1); } }
      x.restore();
    });
    x.drawImage(this.crew, 0, 0, W, H);
    if (this.salvo) for (const q of this.salvo.shells) { if (q.down || n < q.t0) continue; const f = clamp((n - q.t0) / this.salvo.fly), [tx, ty, g] = this.at(q.sea, q.c), fx = s.teams ? W * (q.sea ? 0.25 : 0.75) : W * (0.2 + (q.i * 0.137) % 0.7), fy = H + 40 * u, px = lerp(fx, tx, f), py = lerp(fy, ty, f), up = Math.sin(f * Math.PI) * 330 * u, z = 13 * u + Math.sin(f * Math.PI) * 26 * u, p = s.people.find(o => o.i === q.i); oval(x, px, py, z * 0.9, z * 0.42, 'rgba(0,10,30,.35)'); const c = runnerColor(p?.color || 0); for (let j = 1; j < 6; j++) { const f2 = Math.max(0, f - j * 0.035); x.globalAlpha = 0.35 - j * 0.055; dot(x, lerp(fx, tx, f2), lerp(fy, ty, f2) - Math.sin(f2 * Math.PI) * 330 * u, z * (1 - j * 0.12), c); } x.globalAlpha = 1; ball3d(x, px, py - up, z, '#ffffff', c); }
    let fw = 0;
    for (let i = 0; i < this.fx.length; i++) if (n - this.fx[i].at < this.fx[i].ms) this.fx[fw++] = this.fx[i];
    this.fx.length = fw;
    const late = [];
    for (const e of this.fx) {
      const a = Math.max(0, n - e.at), q = a / e.ms, h = a / 1000;
      if (e.kind === 'drop' || e.kind === 'spark') { x.globalAlpha = 1 - q; dot(x, e.x + e.vx * h, e.y + e.vy * h + 420 * u * h * h, e.r * (1 - q * 0.5), e.color || '#e8f7ff'); }
      else if (e.kind === 'ring') { x.globalAlpha = (1 - q) * 0.8; x.strokeStyle = '#fff'; x.lineWidth = 4 * u; for (const z of [0.35, 0.7]) { x.beginPath(); x.ellipse(e.x, e.y, e.r * z * (0.3 + q), e.r * z * (0.3 + q) * 0.7, 0, 0, TAU); x.stroke(); } }
      else if (e.kind === 'flash') { x.globalAlpha = 1 - q; stamp(x, this.fire, e.x, e.y, e.r * (0.5 + q)); } else late.push([e, q]);
    }
    x.globalAlpha = 1;
    for (const [e, q] of late) if (e.kind === 'tag') { const g = this.tags.get(e.i); if (g) { x.globalAlpha = q > 0.75 ? (1 - q) * 4 : 1; x.drawImage(g.c, e.x - g.w / 2, e.y - g.h / 2, g.w, g.h); x.globalAlpha = 1; } }
    for (const [e, q] of late) if (e.kind === 'text') { x.font = `900 ${e.size}px ${FONT}`; const w = x.measureText(e.text).width / 2 + 20 * u; outlined(x, e.text, clamp(e.x, w, W - w), e.y - 46 * u * q, e.size, e.color, q > 0.75 ? (1 - q) * 4 : 1); }
    for (const [e, q] of late) if (e.kind === 'sunk') {
      const r = this.rects[0], cx = s.teams ? W / 2 : r.x + r.S / 2, cy = (s.teams ? H * 0.42 : r.y + r.S * 0.4) + e.j * 92 * u, z = Math.min(1, q * 12); x.globalAlpha = q > 0.85 ? (1 - q) / 0.15 : 1; x.font = `900 ${44 * u}px ${FONT}`; const w = Math.min(x.measureText(e.text).width, 800 * u) + 80 * u;
      x.save(); x.translate(cx, cy); x.scale(0.7 + 0.3 * z, 0.7 + 0.3 * z); x.fillStyle = 'rgba(10,14,46,.95)'; x.strokeStyle = e.color; x.lineWidth = 6 * u; x.beginPath(); x.roundRect(-w / 2, -40 * u, w, 80 * u, 40 * u); x.fill(); x.stroke(); x.fillStyle = '#ffd166'; fitText(x, e.text, 0, 2 * u, 800 * u, 44 * u, 900, 'center'); x.restore(); x.globalAlpha = 1;
    }
    x.restore(); this.head(x, t); this.confetti.frame(x, dt, H);
  }
  head(x, t) {
    const { W, u, s } = this, ready = s.people.filter(p => p.ok).length, left = Math.max(0, Math.ceil((s.until - viewNow()) / 1000)), text = { countdown: 'Hundir la flota', place: 'Esconded vuestro barco', aim: '¡Apuntad en el móvil!', fire: '¡Fuego!', end: 'Fin de la batalla' }[s.step] || '';
    const w = 1120 * u, a = (W - w) / 2, wait = s.step === 'aim' || s.step === 'place'; x.fillStyle = 'rgba(8,12,42,.86)'; x.beginPath(); x.roundRect(a, 16 * u, w, 78 * u, 26 * u); x.fill(); x.strokeStyle = 'rgba(255,222,150,.35)'; x.lineWidth = 3 * u; x.stroke();
    x.fillStyle = '#ffd166'; fitText(x, s.round ? `Ronda ${s.round}` : 'Prepárate', a + 28 * u, 56 * u, 190 * u, 32 * u, 900); x.fillStyle = '#fff'; fitText(x, text, wait ? a + 500 * u : W / 2, 56 * u, 500 * u, 44 * u, 900, 'center');
    if (wait) { x.fillStyle = '#cfe0ff'; fitText(x, `${ready}/${s.people.length} listos`, a + w - 112 * u, 56 * u, 200 * u, 28 * u, 800, 'right'); x.fillStyle = left <= 5 ? '#ff8a8f' : '#fff'; fitText(x, `${left}`, a + w - 50 * u, 56 * u, 80 * u, 46 * u, 900, 'center'); }
    if (s.teams) this.rects.forEach((r, i) => { const total = s.seas[i].ships.reduce((n, b) => n + b.len, 0), hits = [...this.board[i].values()].filter(Boolean).length; x.fillStyle = '#fff'; fitText(x, `Mar ${TEAM[i].name.toLowerCase()}`, r.x, 124 * u, 260 * u, 38 * u, 900); const bw = r.S - 280 * u, bx = r.x + 280 * u; x.fillStyle = 'rgba(8,12,42,.7)'; x.beginPath(); x.roundRect(bx, 109 * u, bw, 30 * u, 15 * u); x.fill(); x.fillStyle = TEAM[i].main; if (total > hits) { x.beginPath(); x.roundRect(bx, 109 * u, Math.max(30 * u, bw * (1 - hits / total)), 30 * u, 15 * u); x.fill(); } x.fillStyle = '#fff'; fitText(x, `A flote: ${Math.max(0, total - hits)} de ${total}`, bx + bw / 2, 125 * u, bw - 20 * u, 21 * u, 800, 'center'); });
  }
}
