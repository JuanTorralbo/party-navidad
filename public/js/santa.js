// GALLINITA CIEGA en la tele. El servidor manda con antelación a qué hora se gira, así
// que la pantalla lo enseña en el instante exacto.
class SantaView {
  constructor() { this.notes = []; this.confetti = new Confetti(); this.flakes = new Flakes(60); this.word = -1; }
  resize(W, H, k) { this.W = W; this.H = H; this.k = k; if (this.s) this.build(); }
  start(s) {
    this.s = s; this.phase = s.phase;
    this.people = new Map(s.roster.map(p => [p.id, { ...p, pos: 0, shown: 0, on: false, done: false, run: Math.random(), caughtAt: -1e9 }]));
    this.state(s); for (const p of this.people.values()) p.shown = p.pos;
    this.build();
  }
  state(s) {
    this.phase = s.phase; this.at = s.t; if (s.endAt) this.s.endAt = s.endAt;
    if (s.cycle.from !== this.cycle?.from) this.cycle = s.cycle;
    for (const [id, pos, on, done] of s.people) { const p = this.people.get(id); if (p) { p.pos = pos; p.on = !!on; p.done = !!done; } }
  }
  build() {
    const { W, H, k } = this, rows = [...this.people.values()].sort((a, b) => a.team - b.team), n = rows.length;
    this.crowd = n > 4; this.x0 = W * (this.crowd ? 0.13 : 0.06); this.x1 = W * 0.655; this.rows = rows;
    const top = H * 0.605, bot = H * 0.96, base = clamp((bot - top) / Math.max(1, n - 1) * 0.74, H * 0.062, H * 0.1);
    rows.forEach((p, i) => { const q = n > 1 ? i / (n - 1) : 0.6; p.y = lerp(top, bot, q); p.m = base * lerp(0.86, 1.08, q); p.tag = nameTag(p.name, runnerColor(p.color), Math.min(clamp(H * 0.021, 12, 24), n > 8 ? (bot - top) / (n - 1) / 1.6 / sceneText() : 99), k); });
    const split = rows.findIndex(p => p.team === 1), mid = split > 0 ? (rows[split - 1].y + rows[split].y) / 2 : H * 0.78;
    this.back = layer(W, H, k, x => {
      const hor = H * 0.48;
      drawSky(x, W, hor, { top: '#12083a', mid: '#3d1c5e', low: '#b25a86', aurora: ['#ff8ac0', '#9a7bff', '#5ee0ff'], seed: 33 });
      drawRidge(x, W, hor + 4, H * 0.26, '#51306e', '#d7a9d0', 5); drawRidge(x, W, hor + 6, H * 0.13, '#39235a', '#8a639d', 19);
      const r = seeded(14); for (let i = 0; i < 36; i++) drawPine(x, r() * W * 0.8, hor + H * (0.005 + r() * 0.03), H * (0.1 + r() * 0.14), '#241b4a', 'rgba(240,220,245,.6)');
      drawCabin(x, W * 0.2, hor + H * 0.03, H * 0.13);
      const g = x.createLinearGradient(0, hor, 0, H); g.addColorStop(0, '#f6e9f4'); g.addColorStop(1, '#a999cf'); x.fillStyle = g; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 8) x.lineTo(i, hor + H * 0.03 + Math.sin(i / W * 9) * H * 0.006); x.lineTo(W, H); x.fill();
      if (this.s.teams !== false) for (const [t, a, b] of [[0, H * 0.555, mid], [1, mid, H]]) { const f = x.createLinearGradient(this.x0, 0, this.x1, 0); f.addColorStop(0, TEAM[t].main); f.addColorStop(1, 'rgba(0,0,0,0)'); x.globalAlpha = 0.22; x.fillStyle = f; x.fillRect(0, a, W * 0.7, b - a); x.globalAlpha = 1; }
      x.fillStyle = 'rgba(90,60,130,.13)'; for (const p of rows) { x.beginPath(); x.ellipse((this.x0 + this.x1) / 2, p.y, (this.x1 - this.x0) / 2, Math.max(2, p.m * 0.05), 0, 0, TAU); x.fill(); }
      const bw = W * 0.012; for (let i = 0; i < 14; i++) { x.fillStyle = i % 2 ? '#fff' : '#e23a4a'; x.fillRect(this.x1 + W * 0.02, H * 0.545 + i * H * 0.455 / 14, bw, H * 0.455 / 14); }
      stamp(x, GOLD_GLOW, W * 0.885, H * 0.4, H * 0.42); drawXmasTree(x, W * 0.885, H * 0.87, H * 0.74, 5);
      const box = (cx, by, w, h, c, q) => { x.fillStyle = c; x.beginPath(); x.roundRect(cx - w / 2, by - h, w, h, 5); x.fill(); x.fillStyle = 'rgba(0,0,0,.16)'; x.fillRect(cx, by - h, w / 2, h); x.fillStyle = q; x.fillRect(cx - w * 0.08, by - h, w * 0.16, h); x.fillRect(cx - w / 2, by - h * 0.6, w, h * 0.16); };
      box(W * 0.955, H * 0.92, H * 0.12, H * 0.1, '#2f86d6', '#fff'); box(W * 0.905, H * 0.95, H * 0.1, H * 0.08, '#f0b429', '#c3263a'); box(W * 0.975, H * 0.97, H * 0.09, H * 0.07, '#b04a90', '#ffe9a8');
    });
    const m = this.sm = H * 0.118;
    this.santas = [{ back: true }, {}, { angry: true }].map(o => layer(4 * m, 4.4 * m, k, x => { x.scale(m, m); x.translate(2, 4.1); drawSanta(x, o); }));
    // Haz de luz roja en caché (evita crear un gradiente en cada fotograma)
    const sx = W * 0.8, sy = H * 0.86;
    this.beam = layer(W, H, k, x => {
      const g = x.createLinearGradient(sx, 0, 0, 0); g.addColorStop(0, 'rgba(255,40,60,.52)'); g.addColorStop(1, 'rgba(255,40,60,.1)');
      x.fillStyle = g; x.beginPath(); x.moveTo(sx - 0.2 * m, sy - 2.75 * m); x.lineTo(0, H * 0.5); x.lineTo(0, H); x.fill();
    });
  }
  event(e) {
    const p = this.people.get(e.id); if (!p) return;
    if (e.type === 'caught') { p.caughtAt = performance.now(); p.on = false; this.note(p, '¡Pillado!', '#ff9aa0'); Stage.shake(0.55); Stage.flash('#ff4d5e', 0.22); Stage.burst(this.xOf(p), p.y - p.m * 1.4, ['#ff7a84', '#ffffff'], 16, 5); Sound.crash(); }
    if (e.type === 'arrive') { p.done = true; p.on = false; this.note(p, '¡Ha llegado!', '#ffd166'); Stage.burst(this.xOf(p), p.y - p.m * 2, ['#ffd166', '#57e38d', '#ffffff'], 22, 5.6); Sound.good(); }
    if (e.type === 'leave') { this.people.delete(e.id); this.rows = this.rows.filter(o => o !== p); }
  }
  note(p, text, color) { this.notes.push({ text, color, x: this.xOf(p), y: p.y - p.m * 3.05, size: p.m * 0.46, life: 1 }); }
  over(s) { this.state(s); this.phase = 'finished'; this.winner = s.winner; if (s.winner !== null || s.free) this.confetti.rain(this.W, this.H, 0, 200); }
  xOf(p) { return lerp(this.x0, this.x1, p.shown) + (p.done ? this.W * 0.012 : 0); }

  frame(x, dt) {
    const { W, H } = this, t = viewNow(), c = this.cycle, playing = this.phase === 'playing', sec = dt / 1000;
    x.drawImage(this.back, 0, 0, W, H); this.flakes.frame(x, dt, W, H);
    const fq = playing && c.fakeAt && t >= c.fakeAt && t < c.fakeAt + c.fakeMs ? (t - c.fakeAt) / c.fakeMs : 0, turning = playing && t >= c.turnAt && t < c.lookAt, looking = playing && t >= c.lookAt && t < c.end, back = playing && !turning && !looking;
    // Suena y cambia exactamente a la hora prevista.
    const word = !playing || t >= c.end ? -1 : turning || looking ? 3 : clamp(Math.floor((t - c.from) / (c.turnAt - c.from) * 3), -1, 2);
    if (word !== this.word) {
      this.word = word;
      if (!this.bare) {
        if (word === 3) { Sound.alert(); Sound.say('¡Papá Noel!', { rate: 1.18, priority: true }); }
        else if (word >= 0) Sound.chant(word);
      }
    }

    if (fq && this.faked !== c.fakeAt) { this.faked = c.fakeAt; if (!this.bare) Sound.pop(); }
    if (playing && c.fakeAt && t >= c.fakeAt && t < c.fakeAt + 1100) outlined(x, '¡Ja, ja!', W * 0.8, H * 0.93, H * 0.045, '#ffd166', clamp((c.fakeAt + 1100 - t) / 400));
    const sx = W * 0.8, sy = H * 0.86, m = this.sm, q = turning ? (t - c.turnAt) / (c.lookAt - c.turnAt) : 1;
    if (looking && this.beam) { x.globalAlpha = 0.85 + 0.15 * Math.sin(t / 70); x.drawImage(this.beam, 0, 0, W, H); x.globalAlpha = 1; }
    for (const p of this.rows) {
      const live = p.on && playing ? p.pos + clamp(t - this.at, 0, 200 + displayLag) / this.s.walkMs : p.pos;
      p.shown = ease(p.shown, clamp(live), dt, Math.abs(live - p.shown) > 0.06 ? 170 : 28);
      if (p.on) p.run += sec * 2.1;
      const px = this.xOf(p), since = performance.now() - p.caughtAt, caught = since < 900, shake = caught ? Math.sin(since * 0.05) * p.m * 0.06 * (1 - since / 900) : 0;
      x.fillStyle = 'rgba(60,30,90,.28)'; x.beginPath(); x.ellipse(px, p.y, 0.5 * p.m, 0.12 * p.m, 0, 0, TAU); x.fill();
      const cheer = p.done || (this.phase === 'finished' && this.winner !== null && p.team === this.winner);
      putBuddy(x, p.m, this.k, p, px + shake, p.y, caught ? 'frozen' : cheer ? 'cheer' : 'run', p.run);
    }
    for (const p of this.rows) { const px = this.xOf(p), side = this.crowd; x.drawImage(p.tag.c, Math.max(H * 0.022, side ? px - p.m * 0.62 - p.tag.w : px - p.tag.w / 2), side ? p.y - p.tag.h : p.y - p.m * 2.28 - p.tag.h, p.tag.w, p.tag.h); } // desde 5 personas el nombre va detrás: encima taparía la cara de la fila anterior

    x.fillStyle = 'rgba(60,30,90,.3)'; x.beginPath(); x.ellipse(sx, sy, 1.1 * m, 0.2 * m, 0, 0, TAU); x.fill();
    const img = this.santas[playing && (q < 0.5 || back) ? 0 : looking ? 2 : 1], w = turning ? Math.max(0.08, Math.abs(Math.cos(q * Math.PI))) : fq ? 1 - 0.78 * Math.sin(fq * Math.PI) : 1, hop = fq ? Math.sin(fq * Math.PI) * 0.16 * m : turning ? Math.sin(q * Math.PI) * 0.16 * m : back ? Math.abs(Math.sin(t / 260)) * 0.04 * m : 0;
    x.drawImage(img, sx - 2 * m * w, sy - 4.1 * m - hop, 4 * m * w, 4.4 * m);
    if (playing && word >= 0) this.bubble(x, sx - m * 0.4, sy - 4.25 * m, ['Un…', 'dos…', 'tres…', '¡PAPÁ NOEL!'][word], word === 3);

    advance(this.notes, n => { n.life -= sec / 1.1; n.y -= sec * H * 0.05; });
    for (const n of this.notes) outlined(x, n.text, n.x, n.y, n.size, n.color, clamp(n.life * 2));
    this.confetti.frame(x, dt, H);
    if (playing && !this.bare) { // marco de color: se entiende hasta de reojo
      const b = H * 0.016;
      x.strokeStyle = looking ? '#ff2d43' : turning ? '#ffd166' : '#2fd07c';
      x.globalAlpha = looking ? 0.8 + 0.2 * Math.sin(t / 80) : 1;
      x.lineWidth = b * 2; x.strokeRect(0, 0, W, H); x.globalAlpha = 1;
    }
    const pct = [0, 1].map(i => { const l = this.rows.filter(p => p.team === i); return Math.round(l.reduce((a, p) => a + p.shown, 0) / Math.max(1, l.length) * 100) + ' %'; });
    if (!this.bare) scoreBar(x, W, H / 1080, this.s.teams === false ? null : pct, this.phase === 'countdown' ? this.s.endAt - this.s.startAt : this.phase === 'finished' ? 0 : this.s.endAt - t);
  }
  bubble(x, px, py, text, alarm) {
    const fs = this.H * (alarm ? 0.062 : 0.054); x.font = `900 ${fs}px ${FONT}`; const w = x.measureText(text).width + fs * 1.1, h = fs * 1.5, bx = clamp(px - w / 2, 10, this.W - w - 30);
    x.fillStyle = alarm ? '#ff2d43' : '#fff'; x.beginPath(); x.roundRect(bx, py - h, w, h, h * 0.42); x.fill(); x.beginPath(); x.moveTo(px, py - 2); x.lineTo(px + fs * 0.34, py + fs * 0.42); x.lineTo(px + fs * 0.6, py - 2); x.fill();
    x.fillStyle = alarm ? '#fff' : '#2a1a3c'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, bx + w / 2, py - h * 0.47);
  }
  static demo() {
    const t = Clock.now(), P = [[0, 0, 0, 0.72], [0, 3, 1, 0.34], [1, 2, 0, 0.55], [1, 4, 2, 0.9]];
    return { startAt: t, endAt: t + 60000, walkMs: 12500, phase: 'playing', t, cycle: { from: t - 3000, turnAt: t - 900, lookAt: t - 500, end: t + 9e5 },
      roster: P.map(([team, look, color], i) => ({ id: 'd' + i, name: ['Lucía', 'Mateo', 'Sara', 'Hugo'][i], team, look, color })), people: P.map((p, i) => ['d' + i, p[3], 0, 0]) };
  }
}
