// GUERRA DE BOLAS DE NIEVE en la tele. Cada bola es una parábola: basta la hora de salida para
// dibujarla en su sitio exacto, aunque el aviso llegue un poco tarde.
const ICE = ['#e8f7ff', '#a9dcff', '#ffffff'];
const BIG = 1.55; // tamaño de los personajes respecto a people.js

class SnowballView {
  constructor() { this.bits = []; this.notes = []; this.confetti = new Confetti(); this.flakes = new Flakes(50); }
  resize(W, H, k) { this.W = W; this.H = H; this.k = k; if (this.s) this.build(); }
  start(s) {
    this.s = s; this.phase = s.phase; this.scores = s.scores; this.endAt = s.endAt; this.sudden = s.sudden; this.blizzard = !!s.blizzard;
    this.balls = new Map(); this.sleighs = s.sleighs.map(p => ({ ...p }));
    this.people = new Map(s.people.map((p, n) => [p.id, { ...p, n: s.people.filter((o, i) => i < n && o.team === p.team).length, lift: 0, up: false, a: p.team ? Math.PI - 0.7 : 0.7, pw: 0, kick: 0 }]));
    if (s.points) for (const [id, pts] of s.points) { const p = this.people.get(id); if (p) p.points = pts; }
    this.aims(s.aims); this.build();
  }
  px(x) { return this.ox + x * this.m; }
  py(y) { return this.gy - y * this.m; }
  build() {
    const { W, H, k } = this;
    this.gy = H * 0.86; this.m = this.bare ? W / this.s.width : Math.min(W / this.s.width, this.gy / 12.6); this.ox = (W - this.s.width * this.m) / 2;
    const { m, gy } = this;
    this.back = layer(W, H, k, x => {
      drawSky(x, W, gy, { top: '#0a1440', mid: '#2a3f86', low: '#8f86c9', aurora: ['#6af0c8', '#7aa8ff', '#d98cff'], seed: 21 });
      drawRidge(x, W, gy - H * 0.04, H * 0.42, '#4a5a9c', '#cdd6f4', 11); drawRidge(x, W, gy, H * 0.18, '#33427e', '#95a3d8', 27);
      const r = seeded(8); for (let i = 0; i < 34; i++) { const h = H * (0.1 + r() * 0.17); drawPine(x, r() * W, gy - H * 0.01 + r() * H * 0.02, h, '#1d2c5c', 'rgba(220,230,255,.6)'); }
      drawCabin(x, W / 2, gy - H * 0.005, H * 0.12);
      const g = x.createLinearGradient(0, gy - H * 0.02, 0, H); g.addColorStop(0, '#f3f6ff'); g.addColorStop(1, '#9fb0dd');
      x.fillStyle = g; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 8) x.lineTo(i, gy - H * 0.004 + Math.sin(i / W * 16) * H * 0.005); x.lineTo(W, H); x.fill();
      if (this.s.scores) [0, 1].forEach(t => { const f = x.createLinearGradient(t ? W : 0, 0, W / 2, 0); f.addColorStop(0, TEAM[t].main); f.addColorStop(1, 'rgba(0,0,0,0)'); x.globalAlpha = 0.2; x.fillStyle = f; x.fillRect(t ? W / 2 : 0, gy, W / 2, H - gy); x.globalAlpha = 1; });
    });
    const f = this.s.fort, fw = f.back + f.front, pad = 0.35;
    this.forts = [0, 1].map(t => layer((fw + pad * 2) * m, (f.h + 0.7) * m, k, x => {
      x.scale(m, m); if (t) { x.translate(fw + pad * 2, 0); x.scale(-1, 1); } x.translate(pad, f.h + 0.3);
      x.lineJoin = 'round'; let row = 0;
      for (let y = 0; y < f.h - 0.05; y += f.h / 3, row++) for (let i = -1; i < 4; i++) {
        const bw = fw / 2.6, bx = i * bw + (row % 2 ? -bw / 2 : 0), a = Math.max(-0.02, bx), b = Math.min(fw + 0.02, bx + bw);
        if (b - a < 0.06) continue;
        const g = x.createLinearGradient(0, -y - f.h / 3, 0, -y); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#b9c9ec'); x.fillStyle = g; x.strokeStyle = '#8fa3d2'; x.lineWidth = 0.03;
        x.beginPath(); x.roundRect(a, -y - f.h / 3, b - a, f.h / 3, 0.07); x.fill(); x.stroke();
      }
      x.fillStyle = '#fff'; x.beginPath(); x.ellipse(fw / 2, -f.h, fw / 2 + 0.06, 0.1, 0, 0, TAU); x.fill(); x.beginPath(); x.ellipse(fw / 2, 0.02, fw / 2 + 0.25, 0.14, 0, 0, TAU); x.fill();
      x.fillStyle = this.s.scores ? TEAM[t].main : '#ffc52e'; x.beginPath(); x.moveTo(0.12, -f.h - 0.04); x.lineTo(0.12, -f.h + 0.34); x.lineTo(0.27, -f.h + 0.24); x.lineTo(0.42, -f.h + 0.34); x.lineTo(0.42, -f.h - 0.04); x.fill();
    }));
    const gold = { main: '#ffc52e', dark: '#a86a08', light: '#fff3bf' };
    this.goldSprite = layer(9 * m, 4.4 * m, k, x => { x.scale(m, m); x.translate(2.6, 3.8); drawSleigh(x, gold); x.strokeStyle = '#8f1f2e'; x.lineWidth = 0.05; x.beginPath(); x.moveTo(1.2, -1.5); x.quadraticCurveTo(2.6, -0.8, 4.2, -1.4); x.stroke(); x.translate(4.2, 0); drawReindeer(x, { color: '#ffd166', red: true, air: 0.4 }); });
    const fs = clamp(m * 0.36, 12, 24); for (const p of this.people.values()) p.tag = nameTag(p.name, runnerColor(p.color), fs, k);
    // Cada nombre baja a la primera línea donde no pise a otro.
    const rows = [];
    for (const p of [...this.people.values()].sort((a, b) => a.x - b.x)) {
      const w = p.tag.w, left = clamp(this.px(p.x) - w / 2, 6, W - w - 6);
      let r = rows.findIndex(end => left >= end + 4); if (r < 0) r = rows.length < 3 ? rows.length : rows.indexOf(Math.min(...rows));
      rows[r] = left + w; p.tagX = left; p.tagRow = r;
    }
  }
  aims(a) { for (const [id, [up, ang, pw]] of Object.entries(a)) { const p = this.people.get(id); if (p) { p.up = !!up; p.a = ang; p.pw = pw; } } }
  state(s) { this.phase = s.phase; this.scores = s.scores; this.endAt = s.endAt; this.sudden = s.sudden; this.blizzard = !!s.blizzard; this.aims(s.aims); for (const [id, n] of s.points || []) { const p = this.people.get(id); if (p) p.points = n; } }
  event(e) {
    const p = this.people.get(e.id);
    if (e.type === 'throw') { this.balls.set(e.ball.n, e.ball); const o = this.people.get(e.ball.owner); if (o) { o.kick = 1; o.giant = false; } Sound.toss(); }
    else if (e.type === 'land') this.land(e);
    else if (e.type === 'frozen' && p) { p.frozenUntil = e.until; }
    else if (e.type === 'score' && p) { const gold = e.how === 'sleigh'; this.notes.push({ text: `+${e.points}`, x: p.x, y: 3.7, life: 1, color: gold ? '#ffd166' : '#fff', size: gold ? 1.1 : 0.75 }); if (gold) Sound.gold(); }
    else if (e.type === 'leave') this.people.delete(e.id);
    else if (e.type === 'giant' && p) { p.giant = true; this.notes.push({ text: '¡Bola gigante!', x: p.x, y: 4.6, life: 1.5, color: '#a9dcff', size: 0.62 }); Sound.streak(3); }
    else if (e.type === 'blizzard') { this.blizzard = true; Stage.flash('#a9dcff', 0.24); Stage.shake(0.35); Sound.gold(); Sound.say('¡Ventisca final! ¡Puntos dobles!', { rate: 1.12, priority: true }); }
    else if (e.type === 'sudden') { Sound.go(); Sound.say('¡Muerte súbita!', { rate: 1.12, priority: true }); }
  }
  land(e) {
    const b = this.balls.get(e.n); this.balls.delete(e.n);
    const hit = e.how === 'hit', n = e.big ? 60 : hit ? 26 : e.how === 'sleigh' ? 40 : 11;
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = Math.random() * (hit ? 6 : 3.4); this.bits.push({ x: e.x, y: Math.max(0.08, e.y), vx: Math.cos(a) * v + (b ? b.vx * 0.06 : 0), vy: Math.abs(Math.sin(a)) * v, r: 0.06 + Math.random() * (hit ? 0.16 : 0.11), life: 1, gold: e.how === 'sleigh' }); }
    if (e.big) { Stage.shake(0.75); Stage.flash('#a9dcff', 0.2); Sound.crash(); }
    if (hit) { Sound.freeze(); const v = this.people.get(e.victim); if (v) { this.notes.push({ text: '¡Zas!', x: v.x, y: 4, life: 1, color: '#a9dcff', size: 0.8 }); Stage.burst(this.px(v.x), this.py(2), ['#c8f2ff', '#ffffff'], 14, 4.8); } } else Sound.splat();
    if (e.how === 'sleigh') { this.sleighs[e.pass].gone = true; Stage.shake(0.95); Stage.flash('#ffd166', 0.2); Stage.burst(this.px(e.x), this.py(e.y), ['#ffd166', '#fff5cc', '#ffffff'], 28, 6.2); Sound.say('¡Trineo dorado!', { rate: 1.12, priority: true }); }
  }
  over(s) { this.state(s); this.phase = 'finished'; if (s.free) this.confetti.rain(this.W, this.H); else if (s.winner !== null) this.confetti.rain(this.W / 2, this.H, s.winner * this.W / 2, 170); }

  frame(x, dt) {
    const { m, W, H } = this, sec = dt / 1000, t = viewNow();
    x.save();
    x.drawImage(this.back, 0, 0, W, H);
    this.flakes.frame(x, dt, W, H);
    for (const s of this.sleighs) {
      const q = (t - s.t0) / this.s.sleigh.dur; if (s.gone || q < 0 || q > 1 || this.phase !== 'playing') continue;
      if (!s.chimed && !this.bare) { s.chimed = true; Sound.sleigh(); }
      const sx = s.dir > 0 ? -3 + q * (this.s.width + 6) : this.s.width + 3 - q * (this.s.width + 6), cy = this.py(this.s.sleigh.y + Math.sin(t / 300) * 0.12);
      x.globalAlpha = 0.5; stamp(x, GOLD_GLOW, this.px(sx), cy, 4 * m); x.globalAlpha = 1;
      x.save(); x.translate(this.px(sx), cy + 1.25 * m); if (s.dir < 0) x.scale(-1, 1); x.drawImage(this.goldSprite, -2.6 * m, -3.8 * m, 9 * m, 4.4 * m); x.restore();
    }
    const f = this.s.fort, fw = f.back + f.front + 0.7, cheer = this.phase === 'finished';
    x.save(); x.beginPath(); x.rect(0, 0, W, this.gy + 2); x.clip(); // agachados no asoman por debajo del muro
    for (const p of this.people.values()) this.person(x, p, t, dt, cheer);
    x.restore();
    for (const p of this.people.values()) { x.drawImage(this.forts[p.team], this.px(p.x) - (p.team ? f.front + 0.35 : f.back + 0.35) * m, this.py(f.h + 0.3), fw * m, (f.h + 0.7) * m); }
    for (const p of this.people.values()) { const ty = this.py(-0.35) + p.tagRow * p.tag.h * 1.12; x.drawImage(p.tag.c, p.tagX, ty, p.tag.w, p.tag.h); }

    for (const b of this.balls.values()) {
      const q = (t - b.t0) / 1000; if (q > 6) { this.balls.delete(b.n); continue; }
      for (let i = 3; i >= 0; i--) { const u = Math.max(0, q - i * 0.028), bx = this.px(b.x0 + b.vx * u), by = this.py(b.y0 + b.vy * u - this.s.g * u * u / 2); x.globalAlpha = i ? 0.28 - i * 0.07 : 1; stamp(x, BALL, bx, by, (0.3 - i * 0.03) * m * (b.big ? 2.5 : 1)); }
      x.globalAlpha = 1;
    }
    advance(this.bits, p => { p.vy -= 13 * sec; p.x += p.vx * sec; p.y += p.vy * sec; p.life = p.y < 0 ? 0 : p.life - 1.3 * sec; });
    for (const p of this.bits) { x.globalAlpha = clamp(p.life * 1.5); stamp(x, p.gold ? GOLD_GLOW : SNOW_SPRITE, this.px(p.x), this.py(p.y), p.r * m * (p.gold ? 2 : 1.3)); }
    x.globalAlpha = 1;
    advance(this.notes, n => { n.life -= sec / 0.9; n.y += sec * 1.1; });
    for (const n of this.notes) outlined(x, n.text, this.px(n.x), this.py(n.y), n.size * m, n.color, clamp(n.life * 2));
    x.restore();
    this.confetti.frame(x, dt, H);
    const left = this.phase === 'countdown' ? this.s.endAt - this.s.startAt : this.phase === 'finished' ? 0 : this.endAt - Clock.now();
    if (!this.bare) scoreBar(x, W, H / 1080, this.scores, left, this.sudden && this.phase === 'playing' ? '¡Punto de oro!' : this.blizzard && this.phase === 'playing' ? '❄️ ¡VENTISCA ×2!' : '');
    if (!this.bare && !this.scores && this.phase === 'playing') rankRow(x, W, H / 1080, [...this.people.values()].map(p => ({ name: p.name, color: p.color, points: p.points || 0 })));
  }
  person(x, p, t, dt, cheer) {
    const { m } = this, frozen = t < p.frozenUntil, up = p.up || frozen || cheer;
    p.lift = ease(p.lift, up ? 1 : 0, dt, up ? 22 : 45); p.kick = Math.max(0, p.kick - dt / 180);
    const gx = this.px(p.x), gy = this.py(0) + (1 - p.lift) * 1.5 * m, s = BIG * m;
    if (frozen || cheer || !p.up) return putBuddy(x, s, this.k, p, gx, gy, frozen ? 'frozen' : cheer ? 'cheer' : 'stand', 0, p.team === 1);
    const a = p.team ? Math.PI - p.a : p.a; // ángulo visto por quien mira a la derecha
    x.save(); x.translate(gx, gy); x.scale(p.team ? -s : s, s); drawBuddy(x, p, { arm: a }); x.restore();
    if (p.pw < 0.08) return;
    const v = 8 + 14 * p.pw, x0 = p.x + (p.team ? -1 : 1) * this.s.reach, y0 = this.s.hand; // guía corta: ayuda sin resolverlo todo
    x.fillStyle = runnerColor(p.color);
    for (let i = 1; i <= 8; i++) { const q = i * 0.05; x.globalAlpha = 1 - i * 0.1; x.beginPath(); x.arc(this.px(x0 + v * Math.cos(p.a) * q), this.py(y0 + v * Math.sin(p.a) * q - this.s.g * q * q / 2), (0.15 - i * 0.011) * m, 0, TAU); x.fill(); }
    x.globalAlpha = 1; stamp(x, BALL, this.px(x0), this.py(y0), 0.27 * m * (p.giant ? 2.3 : 1));
  }
  static demo() {
    const t = Clock.now(), P = [[0, 1.6, 0, 0, 1], [1, 10.2, 1, 5, 0], [1, 12.4, 4, 1, 1]];
    return { startAt: t, endAt: t + 42000, phase: 'playing', scores: [40, 30], sudden: false, width: 14, g: 14, hand: 1.9, reach: 0.85, fort: { back: 0.7, front: 0.8, h: 1.3 }, sleigh: { dur: 6500, y: 10 }, sleighs: [],
      people: P.map(([team, x, look, color], i) => ({ id: 'd' + i, name: ['Lucía', 'Mateo', 'Sara'][i], team, x, look, color, frozenUntil: i === 1 ? t + 9e5 : 0 })),
      aims: Object.fromEntries(P.map(([team, , , , up], i) => ['d' + i, [up, team ? 2.4 : 0.7, 0.8]])), balls: [{ n: 1, owner: 'd0', team: 0, t0: t - 420, x0: 2, y0: 1.75, vx: 9, vy: 8 }, { n: 2, owner: 'd2', team: 1, t0: t - 500, x0: 12, y0: 1.75, vx: -11, vy: 8.5 }] };
  }
}
const BALL = glowSprite([[0, '#ffffff'], [0.62, '#f4f9ff'], [0.8, '#b9cdf2'], [0.86, 'rgba(120,140,200,.5)'], [1, 'rgba(120,140,200,0)']], 64);
const GOLD_GLOW = glowSprite([[0, 'rgba(255,236,160,.95)'], [0.4, 'rgba(255,200,70,.5)'], [1, 'rgba(255,190,50,0)']], 128);
