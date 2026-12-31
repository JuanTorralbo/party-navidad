// DUENDES EN EL SALÓN en la tele: un radar del salón visto desde arriba. La tele está arriba del todo y
// cada persona, en el centro, mira hacia donde apunta su móvil.
const elfAngle = (e, t) => { const s = (t - e.at) / 1000; return e.y0 + e.a * Math.sin(e.w * s + e.f); };
function drawCoal(x) { x.fillStyle = '#17141f'; path(x, [[-0.5, 0], [-0.58, -0.36, -0.36, -0.6, -0.06, -0.62], [0.3, -0.66, 0.6, -0.42, 0.52, 0]], true); x.fill(); x.fillStyle = '#39344a'; path(x, [[-0.36, -0.3], [-0.2, -0.54], [0.04, -0.4], [-0.08, -0.2], [-0.36, -0.3]]); x.closePath(); x.fill(); x.fillStyle = '#2a2638'; path(x, [[0.1, -0.34], [0.3, -0.5], [0.44, -0.24], [0.22, -0.12], [0.1, -0.34]]); x.closePath(); x.fill(); dot(x, -0.14, -0.16, 0.04, '#ff7a3d'); dot(x, 0.3, -0.08, 0.03, '#ffb03d'); }

class ElfView {
  constructor() { this.fx = []; this.elves = new Map(); this.confetti = new Confetti(); }
  static demo() { return { phase: 'playing', endAt: 0, scores: [40, 60], elves: [{ n: 1, kind: 'duende', y0: -50, p0: 0, a: 0, w: 1, f: 0, d: 2.6, at: -9999, until: 1e12 }, { n: 2, kind: 'dorado', y0: 60, p0: 0, a: 0, w: 1, f: 0, d: 2.9, at: -9999, until: 1e12 }, { n: 3, kind: 'duende', y0: 115, p0: 0, a: 0, w: 1, f: 0, d: 2.4, at: -9999, until: 1e12 }], people: [{ id: 1, name: 'Lucía', look: 3, color: 0, team: 0, yaw: -40, pitch: 0, points: 40 }, { id: 2, name: 'Mateo', look: 1, color: 1, team: 1, yaw: 70, pitch: 0, points: 60 }] }; }
  start(s) { this.looks = new Map(); this.state(s); if (s.phase === 'setup') this.setup(); else if (!this.bare) $('panel').innerHTML = ''; }
  state(s) {
    this.s = s;
    if (Array.isArray(s.elves)) this.elves = new Map(s.elves.map(e => [e.n, e]));
    for (const p of s.people) { const o = this.looks.get(p.id); if (!o) this.looks.set(p.id, { yaw: p.yaw, to: p.yaw }); }
    if (s.phase === 'setup' && this.bare !== true) this.setup();
    if (this.W) this.sprites();
  }
  setup() {
    const s = this.s, box = $('panel'); box.className = 'elf-setup';
    const text = { camara: 'Cámara + giro', vision: 'Cámara AR', dedo: 'Sin cámara', bot: 'Bot', '': 'Preparando…' };
    const readyCount = s.people.filter(p => p.ready).length;
    box.innerHTML = `<div class="card"><h1>Preparad los móviles</h1><ol><li>Seguid los pasos que salen en el móvil para activar la cámara.</li><li>Poneos de pie, con sitio alrededor.</li><li>Apuntad a esta tele y tocad la pantalla. Así todos veis los duendes en el mismo sitio.</li><li>Si a alguien no le funciona la cámara, puede jugar deslizando el dedo.</li></ol>${s.secure ? '<p><b>¿Usas iPhone?</b> Al pulsar <i>Abrir con cámara</i>, Safari puede enseñar un aviso por ser red local: toca <b>Mostrar detalles → Visitar este sitio web</b> y entra solo.</p>' : '<p>En este ordenador no se ha podido preparar la conexión segura, así que se juega sin cámara.</p>'}<div class="list">${s.people.map(p => `<span class="face ${s.scores ? 't' + p.team : 'solo'} ${p.ready ? 'in' : ''}">${avatarImg(p)}<span>${esc(p.name)}</span><small>${text[p.ready]}</small></span>`).join('')}</div><button class="btn big" id="elfGo">Empezar ya (${readyCount}/${s.people.length} listos)</button></div>`;
    $('elfGo').onclick = () => socket.emit('host:input', { type: 'begin' });
  }
  resize(W, H, k) {
    Object.assign(this, { W, H, k, u: Math.min(W / 1920, H / 1080), cx: W / 2, cy: H * 0.555, R: H * 0.385 }); const { u, cx, cy, R } = this;
    if (this.bare) { this.cy = H * 0.5; this.R = H * 0.46; }
    this.back = layer(W, H, k, x => {
      const { cy, R } = this, g = x.createRadialGradient(cx, cy, R * 0.2, cx, cy, W * 0.6); g.addColorStop(0, '#3a2350'); g.addColorStop(1, '#120a26'); x.fillStyle = g; x.fillRect(0, 0, W, H);
      const r = seeded(3); for (let i = 0; i < 70; i++) dot(x, r() * W, r() * H, (1 + r() * 2.5) * u, `rgba(255,230,180,${0.1 + r() * 0.3})`);
      // Suelo de madera con alfombra
      x.save(); x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.clip(); x.fillStyle = '#a8703f'; x.fillRect(cx - R, cy - R, R * 2, R * 2); const bw = R / 7;
      for (let i = 0; i < 15; i++) { x.fillStyle = `rgba(${i % 2 ? '80,40,12' : '255,220,170'},${0.05 + r() * 0.1})`; x.fillRect(cx - R + i * bw, cy - R, bw, R * 2); x.fillStyle = 'rgba(60,28,8,.5)'; x.fillRect(cx - R + i * bw, cy - R, 2 * u, R * 2); const y = cy - R + r() * R * 2; x.fillRect(cx - R + i * bw, y, bw, 2 * u); }
      const shade = x.createRadialGradient(cx, cy, R * 0.5, cx, cy, R); shade.addColorStop(0, 'rgba(20,8,30,0)'); shade.addColorStop(1, 'rgba(20,8,30,.55)'); x.fillStyle = shade; x.fillRect(cx - R, cy - R, R * 2, R * 2); x.restore();
      dot(x, cx, cy, R * 0.5, '#8f1f33'); x.strokeStyle = '#f2d9a4'; x.lineWidth = R * 0.022; for (const q of [0.46, 0.4]) { x.beginPath(); x.arc(cx, cy, R * q, 0, TAU); x.stroke(); }
      for (const q of [0.66, 0.84]) { x.strokeStyle = 'rgba(255,240,210,.16)'; x.lineWidth = 2 * u; x.setLineDash([8 * u, 12 * u]); x.beginPath(); x.arc(cx, cy, R * q, 0, TAU); x.stroke(); } x.setLineDash([]);
      // Zona trasera (90°): sin duendes detrás del jugador (±135° respecto a la tele)
      x.save(); x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, R, Math.PI * 0.25, Math.PI * 0.75); x.closePath(); x.fillStyle = 'rgba(12,6,26,.42)'; x.fill();
      x.strokeStyle = 'rgba(255,240,210,.34)'; x.lineWidth = 2.5 * u; x.setLineDash([8 * u, 8 * u]);
      for (const a of [Math.PI * 0.25, Math.PI * 0.75]) { x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); x.stroke(); }
      x.restore();
      x.strokeStyle = '#f2d9a4'; x.lineWidth = R * 0.02; x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.stroke();
      // La tele, arriba: la referencia de todos
      const tw = R * 0.44, th = R * 0.1; x.fillStyle = '#0c0818'; x.beginPath(); x.roundRect(cx - tw / 2, cy - R - th * 0.7, tw, th, th * 0.3); x.fill(); x.fillStyle = '#7fd0ff'; x.beginPath(); x.roundRect(cx - tw * 0.46, cy - R + th * 0.02, tw * 0.92, th * 0.2, th * 0.1); x.fill();
    });
    if (this.s) this.sprites();
  }
  sprites() {
    const { k, u, R } = this, h = R * 0.17, n = this.s.people.length; this.hr = R * (n > 8 ? 0.062 : 0.078);
    if (this.spriteKey === `${this.W}x${this.H}|${k}|${n}`) return; this.spriteKey = `${this.W}x${this.H}|${k}|${n}`;
    const elf = color => layer(h * 1.6, h * 1.7, k, x => { x.translate(h * 0.8, h * 1.6); x.scale(h * 0.62, h * 0.62); drawBuddy(x, { look: 0, color, team: 1 }, { kind: 'cheer' }); });
    this.img = { duende: elf(5), dorado: elf(0), carbon: layer(h * 1.6, h * 1.7, k, x => { x.translate(h * 0.8, h * 1.54); x.scale(h * 0.8, h * 0.8); drawCoal(x); }) }; this.imgH = h;
    this.heads = new Map(this.s.people.map(p => [p.id, layer(this.hr * 2, this.hr * 2, k, x => { const r = this.hr; x.beginPath(); x.arc(r, r, r, 0, TAU); x.clip(); x.fillStyle = runnerColor(p.color); x.fillRect(0, 0, r * 2, r * 2); x.translate(r, r * 1.25); x.scale(r * 0.55, r * 0.55); drawHead(x, p.look); })]));
    this.tags = new Map(this.s.people.map(p => [p.id, nameTag(p.name, runnerColor(p.color), 25 * u, k)]));
    this.glow = glowSprite([[0, 'rgba(255,220,110,.9)'], [1, 'rgba(255,220,110,0)']]);
  }
  spot(yaw, d) { const a = yaw * Math.PI / 180, r = this.R * clamp(0.24 + d * 0.2, 0.4, 0.93); return [this.cx + Math.sin(a) * r, this.cy - Math.cos(a) * r]; }
  event(e) {
    const t = viewNow();
    if (e.type === 'look') { const o = this.looks.get(e.id); if (o) o.to = e.yaw; }
    if (e.type === 'looks' && Array.isArray(e.l)) { for (const [id, yaw] of e.l) { const o = this.looks.get(id); if (o) o.to = yaw; } }
    if (e.type === 'rush') {
      this.rushAt = t;
      Stage.flash('#ffd166', 0.24); Stage.shake(0.35); Sound.gold();
      Sound.say('¡Invasión final de duendes!', { rate: 1.12, priority: true });
    }
    if (e.type === 'elf') { this.elves.set(e.elf.n, e.elf); if (e.elf.kind === 'dorado') { this.gold = t; Stage.flash('#ffd166', 0.18); Sound.gold(); } }
    if (e.type === 'gone') {
      const elf = this.elves.get(e.n), p = this.s.people.find(q => q.id === e.by); this.elves.delete(e.n); if (!elf || !p) return;
      p.points = Math.max(0, p.points + e.points); const [x, y] = this.spot(elfAngle(elf, t), elf.d);
      this.fx.push({ x, y, text: `${e.points > 0 ? '+' : '−'}${Math.abs(e.points)}`, color: e.points > 0 ? runnerColor(p.color) : '#ff8a8f', at: t });
      if (e.points > 0) Stage.burst(x, y, e.kind === 'dorado' ? ['#ffd166', '#fff5cc', '#ffffff'] : [runnerColor(p.color), '#ffffff'], e.kind === 'dorado' ? 26 : 14, e.kind === 'dorado' ? 6 : 4.6);
      else Stage.shake(0.32);
      e.points > 0 ? (e.kind === 'dorado' ? Sound.gold() : Sound.clear(false)) : Sound.wrong();
    }
  }
  over(s) { this.s = { ...this.s, ...s, phase: 'finished' }; this.final = true; this.elves.clear(); if (!this.bare) $('panel').innerHTML = ''; if (s.free) this.confetti.rain(this.W, this.H); else if (s.winner !== null) this.confetti.rain(this.W * 0.5, this.H, s.winner * this.W * 0.5); }
  frame(x, dt) {
    const { W, H, u, s, cx, cy, R } = this, t = viewNow(), now = performance.now();
    x.drawImage(this.back, 0, 0, W, H); if (s.phase === 'setup') return;
    // Barrido suave del radar (sin gradientes por fotograma)
    const sweep = (now / 2600) % TAU;
    x.globalAlpha = 0.08; x.fillStyle = '#ffe9a8'; x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, R * 0.98, sweep - 0.34, sweep); x.closePath(); x.fill();
    x.globalAlpha = 0.24; x.strokeStyle = '#ffd166'; x.lineWidth = 3 * u; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(sweep) * R * 0.98, cy + Math.sin(sweep) * R * 0.98); x.stroke(); x.globalAlpha = 1;
    const n = s.people.length;
    // Conos de visión
    s.people.forEach((p, i) => {
      const o = this.looks.get(p.id), gap = (((o.to - o.yaw + 540) % 360) + 360) % 360 - 180; o.yaw = (((o.yaw + gap * (1 - Math.exp(-dt / 70)) + 180) % 360) + 360) % 360 - 180;
      const a = o.yaw * Math.PI / 180 - Math.PI / 2, ring = n > 1 ? R * (n > 8 ? 0.3 : 0.22) : 0, q = i / n * TAU - Math.PI / 2, px = cx + Math.cos(q) * ring, py = cy + Math.sin(q) * ring; o.x = px; o.y = py;
      x.globalAlpha = 0.3; x.fillStyle = runnerColor(p.color); x.beginPath(); x.moveTo(px, py); x.arc(px, py, R * 0.62, a - 0.22, a + 0.22); x.closePath(); x.fill(); x.globalAlpha = 1;
    });
    for (const e of this.elves.values()) {
      const age = t - e.at, left = e.until - t; if (age < 0 || left < 0) continue;
      const [px, py] = this.spot(elfAngle(e, t), e.d), z = Math.min(1, age / 250, left / 250), h = this.imgH, hop = e.kind === 'carbon' ? 0 : Math.abs(Math.sin(age / 170)) * h * 0.16;
      x.globalAlpha = 0.35; oval(x, px, py + h * 0.42, h * 0.36 * z, h * 0.12 * z, '#000'); x.globalAlpha = 1; if (e.kind === 'dorado') stamp(x, this.glow, px, py, h * (1.1 + 0.15 * Math.sin(now / 120)));
      x.drawImage(this.img[e.kind], px - h * 0.8 * z, py + h * 0.5 - h * 1.6 * z - hop, h * 1.6 * z, h * 1.7 * z);
    }
    for (const p of s.people) { const o = this.looks.get(p.id), r = this.hr; x.drawImage(this.heads.get(p.id), o.x - r, o.y - r, r * 2, r * 2); x.strokeStyle = s.scores ? TEAM[p.team].main : '#fff'; x.lineWidth = r * 0.16; x.beginPath(); x.arc(o.x, o.y, r, 0, TAU); x.stroke(); }
    advance(this.fx, f => t - f.at < 1100);
    for (const f of this.fx) { const q = clamp((t - f.at) / 1100); x.globalAlpha = 1 - q; x.strokeStyle = f.color; x.lineWidth = 8 * u * (1 - q); x.beginPath(); x.arc(f.x, f.y, (20 + q * 90) * u, 0, TAU); x.stroke(); outlined(x, f.text, f.x, f.y - q * 70 * u, 46 * u, f.color, Math.min(1, (1 - q) * 2)); }
    if (this.bare) return;
    // Clasificación de cada equipo, a los lados
    const order = [...s.people].sort((a, b) => b.points - a.points), half = Math.min(8, Math.max(4, Math.ceil(order.length / 2))); // cada cual para sí: una sola lista, repartida a los dos lados
    for (const team of [0, 1]) (s.scores ? order.filter(p => p.team === team) : order.slice(team * half, (team + 1) * half)).slice(0, 8).forEach((p, i) => { const g = this.tags.get(p.id), y = H * 0.24 + i * 74 * u, bx = team ? W - 40 * u : 40 * u; x.drawImage(g.c, team ? bx - g.w : bx, y, g.w, g.h); x.fillStyle = '#fff'; x.font = `900 ${34 * u}px ${FONT}`; x.textAlign = team ? 'right' : 'left'; x.textBaseline = 'middle'; x.fillText(p.points, team ? bx - g.w - 14 * u : bx + g.w + 14 * u, y + g.h * 0.54); });
    if (t - (this.rushAt || -9999) < 2800) outlined(x, '🎅 ¡INVASIÓN FINAL!', cx, cy - R * 0.82, 54 * u, '#ffe066', clamp((2800 - (t - this.rushAt)) / 500));
    if (t - (this.gold || -9999) < 2200) outlined(x, '¡Duende dorado!', cx, cy - R * 0.62, 56 * u, '#ffd166', clamp((2200 - (t - this.gold)) / 400));
    scoreBar(x, W, u, s.scores, this.final ? 0 : s.phase === 'playing' ? s.endAt - t : s.endAt - s.startAt); this.confetti.frame(x, dt, H);
  }
}
