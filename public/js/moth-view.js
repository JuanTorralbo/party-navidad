// LA POLILLA TRAMPOSA en la tele: la mesa vista desde arriba, con cada jugador y su abanico de cartas.
// Las trampas se ven aquí y en ningún otro sitio: la carta se escurre del abanico. Un amago hace lo
// mismo al principio y luego vuelve, así que la chinche tiene que esperar a estar segura.
class MothView {
  constructor() { this.fx = []; this.slips = new Map(); this.confetti = new Confetti(); this.banner = null; }
  static demo() {
    const people = ['Lucía', 'Mateo', 'Sara', 'Hugo', 'Vera'].map((name, i) => ({ id: i, name, look: i, color: i, team: i % 2, count: 4 + i, guard: i === 3 }));
    return { phase: 'playing', people, piles: [{ n: 1, k: 'num', v: 3 }], turns: [{ id: 1, until: 0 }], turnMs: 1, deck: 20, endAt: 0, special: null };
  }
  start(s) { this.state(s); }
  state(s) {
    const fresh = !this.s || this.s.people.map(p => p.id).join() !== s.people.map(p => p.id).join();
    this.s = s; if (fresh) { this.tags = new Map(); if (this.W) this.seat(); }
  }
  resize(W, H, k) {
    Object.assign(this, { W, H, k, u: Math.min(W / 1920, H / 1080) }); const u = this.u;
    this.back = layer(W, H, k, x => {
      const wall = x.createRadialGradient(W / 2, H * 0.45, H * 0.1, W / 2, H * 0.5, W * 0.65); wall.addColorStop(0, '#5a2436'); wall.addColorStop(1, '#1c0a16'); x.fillStyle = wall; x.fillRect(0, 0, W, H);
      const r = seeded(12); for (let i = 0; i < 90; i++) { x.strokeStyle = `rgba(255,220,180,${0.015 + r() * 0.03})`; x.lineWidth = 1 + r() * 3 * u; const y = r() * H; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(W * 0.3, y + r() * 30 * u, W * 0.6, y - r() * 30 * u, W, y); x.stroke(); }
      const cx = W / 2, cy = H * 0.53, a = W * 0.335, b = H * 0.315;
      x.save(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 60 * u; x.shadowOffsetY = 26 * u; oval(x, cx, cy, a + 34 * u, b + 34 * u, '#7a4520'); x.restore();
      const wood = x.createLinearGradient(0, cy - b, 0, cy + b); wood.addColorStop(0, '#b87238'); wood.addColorStop(1, '#6d3a17'); oval(x, cx, cy, a + 30 * u, b + 30 * u, wood);
      const felt = x.createRadialGradient(cx, cy - b * 0.3, 10, cx, cy, a); felt.addColorStop(0, '#2d8a5f'); felt.addColorStop(1, '#0f4a33'); oval(x, cx, cy, a, b, felt);
      x.strokeStyle = 'rgba(255,209,102,.35)'; x.lineWidth = 4 * u; x.beginPath(); x.ellipse(cx, cy, a * 0.93, b * 0.9, 0, 0, TAU); x.stroke();
    });
    this.tags = new Map();
    if (this.s) this.seat();
  }
  // Reparte los sitios alrededor de la mesa, empezando por abajo.
  seat() {
    const { W, H, u } = this, list = this.s.people, n = list.length; this.R = (n > 9 ? 46 : n > 6 ? 54 : 66) * u; this.cw = (n > 9 ? 46 : n > 6 ? 56 : 66) * u;
    this.spots = new Map(list.map((p, i) => {
      const a = Math.PI / 2 + (i + (n % 2 ? 0 : 0.5)) / n * TAU, c = Math.cos(a), s = Math.sin(a), x = W / 2 + c * W * 0.41, y = H * 0.53 + s * H * 0.385;
      if (!this.tags.has(p.id)) this.tags.set(p.id, nameTag(p.name, runnerColor(p.color), 24 * u, this.k));
      return [p.id, { x, y, a, ix: x - c * this.R * 2.15, iy: y - s * this.R * 2.0 }]; // ix, iy: donde va el abanico
    }));
    this.heads = new Map(list.map(p => [p.id, layer(this.R * 2, this.R * 2, this.k, x => { const r = this.R; x.beginPath(); x.arc(r, r, r, 0, TAU); x.clip(); x.fillStyle = runnerColor(p.color); x.fillRect(0, 0, r * 2, r * 2); x.fillStyle = 'rgba(255,255,255,.22)'; x.fillRect(0, 0, r * 2, r); x.translate(r, r * 1.26); x.scale(r * 0.56, r * 0.56); drawHead(x, p.look); })]));
    this.badge = layer(this.R * 1.5, this.R * 1.5, this.k, x => { x.translate(this.R * 0.72, this.R * 0.78); x.scale(this.R * 0.62, this.R * 0.62); BUGS.chinche(x); });
  }
  pile(i) { const n = this.s.piles.length, w = 150 * this.u; return { x: this.W / 2 + (n > 1 ? (i - 0.5) * 210 * this.u : 0), y: this.H * 0.53, w }; }
  deckSpot() { return { x: this.W / 2 - (this.s.piles.length > 1 ? 330 : 220) * this.u, y: this.H * 0.53 }; }
  say(text, color, ms = 1800) { this.banner = { text, color, at: viewNow(), ms }; }
  name(id) { return this.s.people.find(p => p.id === id)?.name || ''; }
  event(e) {
    const now = viewNow(), from = this.spots.get(e.id);
    if (e.type === 'play' && from) { const p = this.pile(e.pile); this.fx.push({ kind: 'fly', card: e.card, x0: from.ix, y0: from.iy, x1: p.x, y1: p.y, w0: this.cw, w1: p.w, at: now, dur: 260 }); Sound.card(); if (e.fast) this.say(`¡${this.name(e.id)} la suelta!`, '#ffd166'); }
    if (e.type === 'draw') { const d = this.deckSpot(); e.ids.forEach((id, j) => { const s = this.spots.get(id); if (s) for (let i = 0; i < e.n; i++) this.fx.push({ kind: 'fly', card: null, x0: d.x, y0: d.y, x1: s.ix, y1: s.iy, w0: 100 * this.u, w1: this.cw, at: now + j * 25 + i * 120, dur: 340 }); }); Sound.card(); }
    if (e.type === 'give') { const a = this.spots.get(e.from), b = this.spots.get(e.to); if (a && b) this.fx.push({ kind: 'fly', card: null, x0: a.ix, y0: a.iy, x1: b.ix, y1: b.iy, w0: this.cw, w1: this.cw, at: now, dur: 600 }); this.say(`${this.name(e.from)} le regala una carta a ${this.name(e.to)}`, '#d9c2ff'); Sound.toss(); }
    if (e.type === 'slip') this.slips.set(e.id, e); // sin sonido: hay que verlo
    if (e.type === 'caught') { this.slips.delete(e.id); const who = this.name(e.id); this.say(`¡Pillado! ${who} es la nueva chinche`, '#ff8a8f', 2600); Stage.shake(0.85); Stage.flash('#ff4d5e', 0.22); this.ring(e.id, '#ff4d5e'); Sound.alert(); if (who) Sound.say(`¡Pillado ${who}!`, { rate: 1.1, priority: true }); }
    if (e.type === 'false') { this.say(`Falsa alarma: ${this.name(e.id)} no hacía nada`, '#ffd166'); this.ring(e.by, '#ffd166'); Sound.wrong(); }
    if (e.type === 'hormiga') { this.say('¡Hormiga! Todos los demás roban una', '#f7b98a'); Sound.chant(0); }
    if (e.type === 'mosquito') { Sound.alert(); Sound.say('¡Mosquito!', { rate: 1.16, priority: true }); }
    if (e.type === 'slap') { const s = this.spots.get(e.id), p = this.pile(0), who = this.s.people.find(q => q.id === e.id); this.ring(e.id, '#5ef0c0'); Stage.burst(p.x, p.y, ['#5ef0c0', '#ffd166', '#ffffff'], 14, 4.8); if (s) this.fx.push({ kind: 'hand', x: this.W / 2 + (Math.random() - 0.5) * 260 * this.u, y: p.y + (Math.random() - 0.5) * 170 * this.u, rot: s.a + Math.PI / 2, color: runnerColor(who?.color ?? 0), at: now, dur: 1500 }); Sound.splat(); }
    if (e.type === 'late') { this.say(`${e.ids.map(id => this.name(id)).join(', ')}: ¡dos cartas por llegar tarde!`, '#8fd8cc', 2400); e.ids.forEach(id => this.ring(id, '#ff8a8f')); }
    if (e.type === 'cucaracha') { Sound.go(); Sound.say('¡Cucaracha!', { rate: 1.14, priority: true }); } if (e.type === 'arana') Sound.chant(1);
  }
  ring(id, color) { const s = this.spots.get(id); if (s) this.fx.push({ kind: 'ring', x: s.x, y: s.y, color, at: viewNow(), dur: 900 }); }
  over(s) { this.s = { ...this.s, ...s, special: null }; this.final = true; this.banner = null; this.confetti.rain(this.W, this.H); }
  card(x, c, px, py, w, rot = 0) { const sp = cardSprite(c, 150 * this.u, this.k); x.save(); x.translate(px, py); if (rot) x.rotate(rot); x.drawImage(sp, -w / 2, -w * CARD_H / 2, w, w * CARD_H); x.restore(); }

  frame(x, dt) {
    const { W, H, u, s } = this, now = viewNow(), t = now;
    x.save();
    x.drawImage(this.back, 0, 0, W, H);
    // Mazo y montones
    const d = this.deckSpot(); if (s.deck > 0) for (let i = Math.min(3, Math.ceil(s.deck / 8)); i > 0; i--) this.card(x, null, d.x - i * 3 * u, d.y - i * 3 * u, 104 * u);
    s.piles.forEach((c, i) => { const p = this.pile(i), landing = this.fx.some(f => f.kind === 'fly' && f.card?.n === c.n && now < f.at + f.dur); x.fillStyle = 'rgba(0,0,0,.28)'; x.beginPath(); x.roundRect(p.x - p.w / 2 - 12 * u, p.y - p.w * 0.71 - 12 * u, p.w + 24 * u, p.w * CARD_H + 24 * u, 22 * u); x.fill(); if (!landing || this.lastPile?.[i]) this.card(x, landing ? this.lastPile[i] : c, p.x, p.y, p.w); if (!landing) (this.lastPile ||= [])[i] = c; });

    for (const p of s.people) this.person(x, p, t, now);

    // Animaciones
    this.fx = this.fx.filter(f => now < f.at + f.dur);
    for (const f of this.fx) {
      const q = clamp((now - f.at) / f.dur); if (now < f.at) continue;
      if (f.kind === 'fly') { const e = 1 - (1 - q) ** 3; this.card(x, f.card, lerp(f.x0, f.x1, e), lerp(f.y0, f.y1, e) - Math.sin(e * Math.PI) * 60 * u, lerp(f.w0, f.w1, e), (1 - e) * 0.8); }
      if (f.kind === 'ring') { x.globalAlpha = 1 - q; x.strokeStyle = f.color; x.lineWidth = 12 * u * (1 - q) + 2; x.beginPath(); x.arc(f.x, f.y, this.R * (1.1 + q * 1.1), 0, TAU); x.stroke(); x.globalAlpha = 1; }
      if (f.kind === 'hand') { x.save(); x.globalAlpha = Math.min(1, (1 - q) * 3); x.translate(f.x, f.y); x.rotate(f.rot); const z = 40 * u * (1 + 0.5 * Math.max(0, 1 - q * 8)); x.scale(z, z); x.fillStyle = f.color; x.beginPath(); x.roundRect(-0.6, -0.4, 1.2, 1.2, 0.4); x.fill(); for (let i = 0; i < 4; i++) { x.beginPath(); x.roundRect(-0.6 + i * 0.31, -1.35 + Math.abs(i - 1.6) * 0.12, 0.26, 1.2, 0.13); x.fill(); } x.rotate(-0.7); x.beginPath(); x.roundRect(-0.75, -0.75, 0.28, 1, 0.14); x.fill(); x.restore(); }
    }
    x.restore();
    this.title(x, t, now); this.confetti.frame(x, dt, H);
  }

  person(x, p, t, now) {
    const { u, R, s } = this, q = this.spots.get(p.id); if (!q) return;
    const turn = s.turns?.find(o => o.id === p.id), slip = this.slips.get(p.id);
    if (turn && !this.final) { // aro con el tiempo que le queda
      const left = s.special ? 1 : clamp((turn.until - t) / s.turnMs), glow = 0.75 + 0.25 * Math.sin(now / 160);
      x.strokeStyle = `rgba(255,209,102,${0.28 * glow})`; x.lineWidth = 30 * u; x.beginPath(); x.arc(q.x, q.y, R * 1.2, 0, TAU); x.stroke();
      x.strokeStyle = left < 0.3 ? '#ff7a6b' : '#ffd166'; x.lineWidth = 11 * u; x.lineCap = 'round'; x.beginPath(); x.arc(q.x, q.y, R * 1.2, -Math.PI / 2, -Math.PI / 2 + TAU * left); x.stroke();
    }
    // Abanico: las cartas se mueven siempre un poco, para que no cante la que se escurre.
    const n = Math.min(p.count, 14), w = this.cw, face = q.a - Math.PI / 2, sway = Math.sin(now / 900 + q.x) * 0.05;
    const fan = s.hands?.[p.id];
    for (let i = 0; i < n; i++) { const k = n > 1 ? i / (n - 1) - 0.5 : 0, spread = Math.min(1.5, n * 0.19), a = k * spread + sway, r = w * 1.5, tic = Math.max(0, Math.sin(now / 700 + i * 2.1 + q.y) - 0.93) * 60 * u; x.save(); x.translate(q.ix, q.iy); x.rotate(face + a); x.drawImage(cardSprite(fan ? fan[i] || null : null, w, this.k), -w / 2, -r - tic + w * 0.55, w, w * CARD_H); x.restore(); }
    if (slip) {
      const k = (t - slip.at) / (slip.until - slip.at);
      if (k >= 1) this.slips.delete(p.id); else if (k > 0) {
        // Mitad común: asoma y cae hacia fuera. Después, el amago vuelve y la de verdad termina de caer.
        const go = slip.fake ? (k < 0.45 ? k : 0.45 * Math.max(0, 1 - (k - 0.45) / 0.55)) : k, side = Math.sin(q.x * 7) > 0 ? 1 : -1;
        const ox = Math.cos(q.a), oy = Math.sin(q.a), px = q.ix + side * -oy * w * (0.9 + go * 1.2) + ox * go * R * 3.1, py = q.iy + side * ox * w * (0.9 + go * 1.2) + oy * go * R * 3.1 + go * go * 60 * u;
        x.globalAlpha = slip.fake ? 1 : clamp((1 - k) * 4); this.card(x, null, px, py, w * (1 - go * 0.25), face + side * go * 4.2); x.globalAlpha = 1;
      }
    }
    x.drawImage(this.heads.get(p.id), q.x - R, q.y - R, R * 2, R * 2);
    if (p.guard) { x.strokeStyle = `rgba(111,183,255,${0.25 + 0.15 * Math.sin(now / 260)})`; x.lineWidth = 22 * u; x.beginPath(); x.arc(q.x, q.y, R * 1.08, 0, TAU); x.stroke(); }
    x.strokeStyle = p.guard ? '#6fb7ff' : 'rgba(255,255,255,.85)'; x.lineWidth = (p.guard ? 9 : 5) * u; x.beginPath(); x.arc(q.x, q.y, R, 0, TAU); x.stroke();
    if (p.guard) x.drawImage(this.badge, q.x + R * 0.25, q.y - R * 1.55, R * 1.5, R * 1.5);
    const g = this.tags.get(p.id); x.drawImage(g.c, q.x - g.w / 2, q.y + R * 0.78, g.w, g.h);
    const cnt = this.final && s.penalties ? (s.penalties[p.id] ? `−${s.penalties[p.id]}` : 0) : p.count, bx = q.x - R * 0.95, by = q.y - R * 0.75;
    dot(x, bx, by, 25 * u, p.count < 3 ? '#e23a4a' : '#151130'); x.fillStyle = '#fff'; x.font = `900 ${27 * u}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(cnt, bx, by + 1.5 * u);
  }

  title(x, t, now) {
    const { W, H, u, s } = this;
    if (s.endAt && s.phase === 'playing' && !this.final) { const left = Math.max(0, Math.ceil((s.endAt - t) / 1000)); x.fillStyle = 'rgba(12,6,20,.75)'; x.beginPath(); x.roundRect(22 * u, 20 * u, 150 * u, 62 * u, 20 * u); x.fill(); x.fillStyle = left < 20 ? '#ff9a8f' : '#fff'; x.font = `900 ${38 * u}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(`${left / 60 | 0}:${String(left % 60).padStart(2, '0')}`, 97 * u, 53 * u); }
    const sp = s.special, mid = H * 0.53 - 190 * u;
    if (sp?.kind === 'mosquito') outlined(x, '¡MOSQUITO! ¡Palmada en el móvil!', W / 2, mid, ((s.people.length > 9 ? 46 : 58) + Math.sin(now / 70) * 4) * u, '#8ff5e6');
    else if (sp?.kind === 'cucaracha') outlined(x, `¡CUCARACHA! ¿Quién tiene otro ${sp.v}?`, W / 2, mid, 52 * u, '#ffd166');
    else if (sp?.kind === 'arana') outlined(x, `Araña: ${this.name(sp.by)} elige a quién regalar una carta`, W / 2, mid, 42 * u, '#d9c2ff');
    else if (this.banner) { const q = (now - this.banner.at) / this.banner.ms; if (q >= 1) this.banner = null; else outlined(x, this.banner.text, W / 2, mid, 46 * u * Math.min(1, 0.6 + q * 6), this.banner.color, clamp((1 - q) * 5)); }
  }
}
