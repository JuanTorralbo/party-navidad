// SERPIENTES en la tele. El servidor manda un paso por casilla; aquí se anima ese paso entero, así que el
// movimiento es continuo a 60 fps aunque lleguen 7 mensajes por segundo.
class SnakeView {
  constructor() { this.confetti = new Confetti(); this.sparks = []; this.texts = []; this.lastPop = 0; }
  start(s) {
    this.s = s; this.phase = s.phase; this.teams = s.teams; this.scores = s.scores; this.C = s.cols; this.Rw = s.rows; this.at = s.at; this.ms = s.ms;
    this.snakes = new Map(s.people.map(p => [p.i, { ...p, tail: null, seen: performance.now() }])); this.food = new Map(s.food.map(([id, c, k]) => [id, { c, k, at: 0 }]));
    if (this.W) this.resize(this.W, this.H, this.k);
  }
  state(s) { if (s.phase) this.phase = s.phase; }
  resize(W, H, k) {
    Object.assign(this, { W, H, k }); if (!this.C) return; const u = this.u = Math.min(W / 1920, H / 1080), top = 96 * u, m = 20 * u;
    const g = this.g = Math.min((W - m * 2) / this.C, (H - top - m * 2) / this.Rw); this.bw = g * this.C; this.bh = g * this.Rw; this.ox = (W - this.bw) / 2; this.oy = top + (H - top - this.bh) / 2;
    this.back = layer(W, H, k, x => this.paintBack(x));
    const sp = (r, draw) => layer(r * 2, r * 2, k, x => { x.translate(r, r); x.scale(r, r); draw(x); });
    this.gifts = [['#ff5d6c', '#ffe08a'], ['#3fb8ff', '#ffffff'], ['#4fd873', '#ff6b7a'], ['#c07bff', '#ffe08a']].map(([a, b]) => sp(g * 0.62, x => {
      oval(x, 0, 0.74, 0.72, 0.16, 'rgba(0,0,0,.4)'); x.fillStyle = a; x.beginPath(); x.roundRect(-0.66, -0.36, 1.32, 1.08, 0.12); x.fill(); x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(0.16, -0.3, 0.5, 1); x.fillStyle = a; x.beginPath(); x.roundRect(-0.76, -0.5, 1.52, 0.36, 0.1); x.fill(); x.fillStyle = 'rgba(255,255,255,.28)'; x.fillRect(-0.72, -0.48, 1.44, 0.1);
      x.fillStyle = b; x.fillRect(-0.15, -0.5, 0.3, 1.22); x.strokeStyle = b; x.lineWidth = 0.17; for (const q of [-1, 1]) { x.beginPath(); x.ellipse(q * 0.28, -0.68, 0.24, 0.15, q * 0.5, 0, TAU); x.stroke(); }
    }));
    this.candy = sp(g * 0.5, x => { x.rotate(0.5); x.fillStyle = '#ff8fd0'; for (const q of [-1, 1]) { x.beginPath(); x.moveTo(q * 0.4, 0); x.lineTo(q * 0.92, -0.34); x.lineTo(q * 0.92, 0.34); x.fill(); } ball3d(x, 0, 0, 0.5, '#ffd0ec', '#e0459c'); });
    this.star = sp(g * 1.05, x => { x.shadowColor = '#ffd84d'; x.shadowBlur = g * k * 0.5; x.fillStyle = '#ffd84d'; x.strokeStyle = '#fff6cf'; x.lineWidth = 0.08; x.lineJoin = 'round'; x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? 0.32 : 0.7; x.lineTo(Math.cos(a) * q, Math.sin(a) * q); } x.closePath(); x.fill(); x.shadowBlur = 0; x.stroke(); });
    this.halo = glowSprite([[0, 'rgba(255,220,110,.8)'], [0.4, 'rgba(255,190,70,.28)'], [1, 'rgba(255,180,60,0)']]);
    for (const p of this.snakes.values()) { p.tag = nameTag(p.name, runnerColor(p.color), clamp(g * 0.5, 13, 30), k); p.head = layer(g * 2.6, g * 2.6, k, x => { x.translate(g * 1.3, g * 1.5); x.scale(g * 0.68, g * 0.68); drawHead(x, p.look); }); }
    this.bulbs = []; const n = 64, per = 2 * (this.bw + this.bh); for (let i = 0; i < n; i++) { let d = i / n * per, q = 12 * u; const p = d < this.bw ? [this.ox + d, this.oy - q] : (d -= this.bw) < this.bh ? [this.ox + this.bw + q, this.oy + d] : (d -= this.bh) < this.bw ? [this.ox + this.bw - d, this.oy + this.bh + q] : [this.ox - q, this.oy + this.bh - (d - this.bw)]; this.bulbs.push([...p, i]); }
    this.glows = ['255,90,100', '255,214,110', '90,220,130', '100,190,255'].map(c => glowSprite([[0, `rgba(${c},1)`], [0.22, `rgba(${c},.75)`], [1, `rgba(${c},0)`]]));
  }
  paintBack(x) {
    const { W, H, u, g, ox, oy, bw, bh, C, Rw } = this, r = seeded(8);
    const b = x.createLinearGradient(0, 0, 0, H); b.addColorStop(0, '#0c1540'); b.addColorStop(1, '#182c66'); x.fillStyle = b; x.fillRect(0, 0, W, H);
    x.save(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 40 * u; x.fillStyle = '#6d1830'; x.beginPath(); x.roundRect(ox - 19 * u, oy - 19 * u, bw + 38 * u, bh + 38 * u, 26 * u); x.fill(); x.restore();
    x.save(); x.beginPath(); x.roundRect(ox - 19 * u, oy - 19 * u, bw + 38 * u, bh + 38 * u, 26 * u); x.clip(); x.fillStyle = '#fff3f0'; for (let i = -bh; i < bw + bh; i += 52 * u) { x.beginPath(); x.moveTo(ox + i, oy - 24 * u); x.lineTo(ox + i + 26 * u, oy - 24 * u); x.lineTo(ox + i + 26 * u - bh - 48 * u, oy + bh + 24 * u); x.lineTo(ox + i - bh - 48 * u, oy + bh + 24 * u); x.fill(); } x.restore(); // marco de bastón de caramelo
    x.save(); x.beginPath(); x.roundRect(ox - 3 * u, oy - 3 * u, bw + 6 * u, bh + 6 * u, 10 * u); x.clip();
    const ice = x.createRadialGradient(W / 2, oy + bh * 0.45, bh * 0.1, W / 2, oy + bh / 2, bw * 0.62); ice.addColorStop(0, '#2b6391'); ice.addColorStop(1, '#133257'); x.fillStyle = ice; x.fillRect(ox - 5, oy - 5, bw + 10, bh + 10);
    x.fillStyle = 'rgba(255,255,255,.045)'; for (let i = 0; i < C; i++) for (let j = 0; j < Rw; j++) if ((i + j) % 2) x.fillRect(ox + i * g, oy + j * g, g, g);
    x.lineCap = 'round'; for (let i = 0; i < 16; i++) { let px = ox + r() * bw, py = oy + r() * bh, a = r() * TAU; x.strokeStyle = `rgba(220,240,255,${0.05 + r() * 0.08})`; x.lineWidth = (1 + r() * 2) * u; x.beginPath(); x.moveTo(px, py); for (let q = 0; q < 6; q++) { a += (r() - 0.5) * 0.9; px += Math.cos(a) * 40 * u; py += Math.sin(a) * 40 * u; x.lineTo(px, py); } x.stroke(); }
    for (let i = 0; i < 9; i++) { x.save(); x.translate(ox + r() * bw, oy + r() * bh); x.rotate(r()); x.strokeStyle = 'rgba(235,248,255,.1)'; x.lineWidth = 5 * u; const L = (50 + r() * 60) * u; for (let q = 0; q < 6; q++) { x.rotate(TAU / 6); x.beginPath(); x.moveTo(0, 0); x.lineTo(L, 0); x.moveTo(L * 0.6, 0); x.lineTo(L * 0.8, L * 0.18); x.moveTo(L * 0.6, 0); x.lineTo(L * 0.8, -L * 0.18); x.stroke(); } x.restore(); }
    x.restore();
  }
  xy(c) { return [this.ox + (c % this.C + 0.5) * this.g, this.oy + ((c / this.C | 0) + 0.5) * this.g]; }

  event(e) {
    if (e.type === 'tick') {
      this.at = e.at; this.ms = e.ms; const live = new Set(), hold = new Set(e.hold), now = performance.now(); if (e.scores) this.scores = e.scores;
      for (const [i, c, len] of e.s) { const p = this.snakes.get(i); if (!p) continue; live.add(i); if (!p.alive) continue; p.hold = hold.has(i); if (p.hold) { while (p.body.length > len) p.body.pop(); p.tail = null; continue; } p.body.unshift(c); p.tail = null; while (p.body.length > len) p.tail = p.body.pop(); }
      for (const [i, by] of e.dead) this.crash(i, by);
      for (const [i, body, dir, g] of e.up) { const p = this.snakes.get(i); if (p) { p.alive = true; p.body = [...body]; p.tail = null; p.ghostUntil = g; p.seen = now; } }
      for (const [id, c, k] of e.add) { this.food.set(id, { c, k, at: now }); if (k === 2) Sound.gold(); }
      for (const [id, i] of e.del) this.eaten(id, i);
      for (const [i, pts] of e.p) { const p = this.snakes.get(i); if (p) p.points = pts; }
    } else if (e.type === 'fix') { const p = this.snakes.get(e.i); if (p?.alive) { p.body[0] = e.c; e.del.forEach(([id, i]) => this.eaten(id, i)); } }
    else if (e.type === 'gone') this.snakes.delete(e.i);
  }
  eaten(id, i) {
    const f = this.food.get(id), p = this.snakes.get(i); if (!f) return; this.food.delete(id); const [px, py] = this.xy(f.c), c = f.k === 2 ? '#ffe08a' : runnerColor(p?.color || 0);
    this.burst(px, py, c, f.k === 2 ? 26 : 9); if (f.k !== 1) this.texts.push({ x: px, y: py, text: f.k === 2 ? '+30' : '+10', c, at: performance.now(), z: f.k === 2 ? 1.5 : 0.85 });
    const t = performance.now(); if (f.k === 2) { Stage.flash('#ffe08a', 0.16); Sound.streak(4); } else if (t - this.lastPop > 90) { this.lastPop = t; Sound.pop(); }
  }
  crash(i, by) {
    const p = this.snakes.get(i), k = this.snakes.get(by); if (!p) return; p.alive = false; const [hx, hy] = this.xy(p.body[0] ?? 0);
    p.body.forEach((c, n) => { const [px, py] = this.xy(c); this.burst(px, py, runnerColor(p.color), n ? 4 : 22); }); this.texts.push({ x: hx, y: hy, text: k ? `¡${k.name} +20!` : '¡Pum!', c: k ? runnerColor(k.color) : '#fff', at: performance.now(), z: 1.15 }); p.body = []; Stage.shake(0.45); Sound.crash();
  }
  burst(x, y, color, n) { if (this.sparks.length > 420) return; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = (60 + Math.random() * 260) * this.u; this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: (3 + Math.random() * 6) * this.u, color, life: 1 }); } }
  over(s) { if (s.scores) this.scores = s.scores; this.phase = 'finished'; this.confetti.rain(this.W, this.H, 0, 240); }

  // Cuerpo en coordenadas seguidas (sin saltos en los bordes); luego se repite al otro lado si asoma.
  points(p, f) {
    const { C, Rw } = this, wrap = (d, n) => (d > n / 2 ? d - n : d < -n / 2 ? d + n : d), pts = [], cells = p.tail === null ? p.body : [...p.body, p.tail];
    let x = cells[0] % C, y = cells[0] / C | 0; pts.push([x, y]);
    for (let i = 1; i < cells.length; i++) { x -= wrap(cells[i - 1] % C - cells[i] % C, C); y -= wrap((cells[i - 1] / C | 0) - (cells[i] / C | 0), Rw); pts.push([x, y]); }
    if (pts.length > 1) { const [a, b] = pts; pts[0] = [lerp(b[0], a[0], f), lerp(b[1], a[1], f)]; if (p.tail !== null) { const n = pts.length, q = pts[n - 1], r = pts[n - 2]; pts[n - 1] = [lerp(q[0], r[0], f), lerp(q[1], r[1], f)]; } }
    return pts;
  }
  snake(x, p, t) {
    const { g, ox, oy, C, Rw } = this, f = this.phase === 'playing' && !p.hold ? clamp((viewNow() - this.at) / this.ms) : 1, pts = this.points(p, f), c = runnerColor(p.color), ghost = Clock.now() < p.ghostUntil;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [a, b] of pts) { x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); }
    const sx = [0], sy = [0];
    for (let a = C; x0 + a < C; a += C) sx.push(a);
    for (let a = -C; x1 + a > -1; a -= C) sx.push(a);
    for (let b = Rw; y0 + b < Rw; b += Rw) sy.push(b);
    for (let b = -Rw; y1 + b > -1; b -= Rw) sy.push(b);
    x.globalAlpha = ghost ? 0.45 + 0.3 * Math.sin(t / 70) : 1; x.lineCap = x.lineJoin = 'round';
    for (const a of sx) for (const b of sy) {
      const p2 = new Path2D();
      for (let i = 0; i < pts.length; i++) {
        const qx = ox + (pts[i][0] + a + 0.5) * g, qy = oy + (pts[i][1] + b + 0.5) * g;
        i ? p2.lineTo(qx, qy) : p2.moveTo(qx, qy);
      }
      x.translate(0, g * 0.16); x.strokeStyle = 'rgba(2,8,28,.42)'; x.lineWidth = g * 0.84; x.stroke(p2);
      x.translate(0, -g * 0.16); x.strokeStyle = this.teams ? TEAM[p.team].main : tint(c, -0.55); x.lineWidth = g * 0.88; x.stroke(p2); x.strokeStyle = c; x.lineWidth = g * (this.teams ? 0.56 : 0.66); x.stroke(p2);
      x.setLineDash([g * 0.42, g * 0.58]); x.lineCap = 'butt'; x.strokeStyle = 'rgba(255,255,255,.5)'; x.stroke(p2); x.setLineDash([]); x.lineCap = 'round'; // rayas de bufanda
      x.translate(0, -g * 0.15); x.strokeStyle = 'rgba(255,255,255,.32)'; x.lineWidth = g * 0.12; x.stroke(p2);
      x.translate(0, g * 0.15);
    }
    x.globalAlpha = 1; return pts[0];
  }
  head(x, p, [hx, hy], t) {
    const { g, ox, oy, C, Rw } = this, ghost = Clock.now() < p.ghostUntil, dir = p.body.length > 1 ? p.body[0] % C - p.body[1] % C : 1; if (dir) p.face = Math.abs(dir) > 1 ? -Math.sign(dir) : dir;
    const px = ox + ((hx + C) % C + 0.5) * g, py = oy + ((hy + Rw) % Rw + 0.5) * g, s = g * 2.6;
    x.globalAlpha = ghost ? 0.7 : 1; if (this.teams) { x.strokeStyle = TEAM[p.team].main; x.lineWidth = g * 0.14; x.beginPath(); x.arc(px, py, g * 0.76, 0, TAU); x.stroke(); }
    if (p.face < 0) { x.save(); x.translate(px, py); x.scale(-1, 1); x.drawImage(p.head, -g * 1.3, -g * 1.5, s, s); x.restore(); } else x.drawImage(p.head, px - g * 1.3, py - g * 1.5, s, s);
    x.globalAlpha = 1; p.hx = px; p.hy = py;
  }
  frame(x, dt) {
    const { W, H, u, g, ox, oy } = this, t = performance.now(), h = dt / 1000; x.drawImage(this.back, 0, 0, W, H);
    for (const [bx, by, i] of this.bulbs) { const q = 0.55 + 0.45 * Math.sin(t / 420 + i * 1.9); x.globalAlpha = q; stamp(x, this.glows[i % 4], bx, by, 26 * u); } x.globalAlpha = 1;
    x.save(); x.beginPath(); x.roundRect(ox - 3 * u, oy - 3 * u, this.bw + 6 * u, this.bh + 6 * u, 10 * u); x.clip();
    for (const [id, f] of this.food) { const [px, py] = this.xy(f.c), q = clamp((t - f.at) / 240), z = q * (1 + 0.07 * Math.sin(t / 230 + id)); if (f.k === 2) { stamp(x, this.halo, px, py, g * (1.9 + 0.3 * Math.sin(t / 150))); x.save(); x.translate(px, py); x.rotate(Math.sin(t / 300) * 0.25); stamp(x, this.star, 0, 0, g * 1.05 * z); x.restore(); } else stamp(x, f.k ? this.candy : this.gifts[id % 4], px, py - (f.k ? 0 : g * 0.05 * Math.sin(t / 260 + id)), g * (f.k ? 0.5 : 0.62) * z); }
    const live = [...this.snakes.values()].filter(p => p.alive && p.body.length), tips = live.map(p => this.snake(x, p, t)); live.forEach((p, i) => this.head(x, p, tips[i], t));
    advance(this.sparks, p => { p.life -= h * 1.9; p.x += p.vx * h; p.y += p.vy * h; p.vx *= 1 - 2.6 * h; p.vy *= 1 - 2.6 * h; }); for (const p of this.sparks) { x.globalAlpha = Math.max(0, p.life); x.fillStyle = p.color; x.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r); } x.globalAlpha = 1;
    x.restore();
    for (const p of live) { const fresh = this.phase === 'countdown' || t - p.seen < 3200, a = fresh ? 1 : 0.82, w = p.tag.w, ty = p.hy - g * 1.35 - p.tag.h < oy - 10 * u ? p.hy + g * 0.95 : p.hy - g * 1.35 - p.tag.h; x.globalAlpha = a; x.drawImage(p.tag.c, clamp(p.hx - w / 2, ox, ox + this.bw - w), ty, w, p.tag.h); } x.globalAlpha = 1;
    let tw = 0;
    for (let i = 0; i < this.texts.length; i++) if (t - this.texts[i].at < 1000) this.texts[tw++] = this.texts[i];
    this.texts.length = tw;
    for (const e of this.texts) { const q = (t - e.at) / 1000; outlined(x, e.text, e.x, e.y - g * (0.8 + q * 1.6), g * 0.95 * e.z, e.c, 1 - q * q); }
    this.hud(x, t, dt); this.confetti.frame(x, dt, H);
  }
  hud(x, t, dt) {
    const { W, u, k } = this, left = this.phase === 'countdown' ? this.s.endAt - this.s.startAt : this.phase === 'finished' ? 0 : Math.max(0, this.s.endAt - Clock.now()), secs = Math.ceil(left / 1000), hot = secs <= 10, list = [...this.snakes.values()].sort((a, b) => b.points - a.points || a.i - b.i);
    x.fillStyle = hot && left ? '#c2263a' : 'rgba(8,12,38,.85)'; x.beginPath(); x.roundRect(20 * u, 14 * u, 138 * u, 64 * u, 20 * u); x.fill(); x.fillStyle = '#fff'; x.font = `900 ${42 * u}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(`${secs / 60 | 0}:${String(secs % 60).padStart(2, '0')}`, 89 * u, 48 * u);
    let x0 = 174 * u; if (this.teams) { [0, 1].forEach(q => { x.fillStyle = TEAM[q].main; x.beginPath(); x.roundRect(x0, 14 * u, 128 * u, 64 * u, 20 * u); x.fill(); x.fillStyle = '#fff'; fitText(x, String(this.scores[q]), x0 + 64 * u, 48 * u, 116 * u, 40 * u, 900, 'center'); x0 += 138 * u; }); }
    const n = Math.max(1, list.length), end = MINI ? W - 20 * u : W - Math.max(196, 200 * u), w = Math.min(220 * u, (end - x0) / n), gap = w < 104 * u ? 4 * u : 8 * u, cw = w - gap, wide = w > 118 * u, stack = cw < 100 * u;
    list.forEach((p, i) => {
      p.slot = p.slot === undefined ? i : ease(p.slot, i, dt, 130); const a = x0 + p.slot * w, c = runnerColor(p.color);
      x.globalAlpha = p.alive || this.phase !== 'playing' ? 1 : 0.5; x.fillStyle = 'rgba(8,12,38,.8)'; x.strokeStyle = this.teams ? TEAM[p.team].main : c; x.lineWidth = 3 * u;
      x.beginPath(); x.roundRect(a, 16 * u, cw, 60 * u, (stack ? 14 : 18) * u); x.fill(); x.stroke();
      if (stack) {
        putFace(x, p, a + cw / 2, 32 * u, 14 * u, k);
        x.fillStyle = i ? '#fff' : '#ffd166'; fitText(x, String(p.points), a + cw / 2, 61 * u, cw - 10 * u, 22 * u, 900, 'center');
      } else {
        const r = wide ? 22 * u : 18 * u, fx = a + r + (wide ? 8 : 6) * u, tx = fx + r + (wide ? 6 : 4) * u, tw = a + cw - tx - 6 * u;
        putFace(x, p, fx, 46 * u, r, k);
        if (wide) { x.fillStyle = '#cfdaf5'; fitText(x, p.name, tx, 32 * u, tw, 18 * u, 700); }
        x.fillStyle = i ? '#fff' : '#ffd166'; fitText(x, String(p.points), tx, (wide ? 56 : 47) * u, tw, (wide ? 27 : 26) * u, 900);
      }
    }); x.globalAlpha = 1;
  }
}
