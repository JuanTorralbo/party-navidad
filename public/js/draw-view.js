// DIBUJA Y ADIVINA en la tele: cada trozo de trazo se pinta según llega sobre un papel guardado aparte.
class DrawView extends WinterPanel {
  start(s) { this.box.className = 'draw'; this.strokes = s.strokes.map(q => [...q]); this.round = s.round; this.tip = null; this.state(s); this.paperUp(); }
  resize(W, H, k) {
    super.resize(W, H, k);
    this.size = Math.min(H * 0.9, W * 0.56);
    this.px = Math.min(H * 0.05, W * 0.03);
    this.py = (H - this.size) / 2;
    this.box.style.setProperty('--draw-left', `${Math.round(this.px + this.size + Math.max(24, W * 0.025))}px`);
    this.paperUp();
  }
  paperUp() {
    if (!this.strokes) return;
    const px = this.size * this.k; this.paper = makeCanvas(px, px); this.ink = this.paper.getContext('2d');
    this.ink.setTransform(px / 1000, 0, 0, px / 1000, 0, 0); this.redraw();
  }
  redraw() { this.ink.fillStyle = '#fff'; this.ink.fillRect(0, 0, 1000, 1000); for (const [c, w, ...pts] of this.strokes) inkLine(this.ink, c, w, pts); }
  state(s) {
    this.s = s; this.close();
    if (s.round !== this.round) { this.round = s.round; this.strokes = []; this.tip = null; this.redraw(); Sound.bell(880, 0, 0.12); }
    const who = s.people.find(p => p.id === s.drawer), reveal = s.phase === 'reveal';
    const order = [...s.people].sort((a, b) => b.points - a.points);
    this.box.innerHTML = `<aside><header><span class="num">${s.round >= 0 ? `Dibujo ${s.round + 1} de ${s.total}` : 'Dibuja y adivina'}</span><span class="tps">${this.teams(s.scores)}</span></header>
      ${who ? `<div class="who">${avatarImg(who)}<span><b>${esc(who.name)}</b> ${reveal ? 'ha dibujado' : 'dibuja'}</span></div>` : ''}
      <div class="hint ${reveal ? 'ok' : ''}">${reveal ? esc(s.word) : esc(s.hint).replace(/ /g, '&nbsp;')}</div><div class="time"><i></i></div>
      <div class="list">${order.map(p => `<div class="face ${s.scores ? 't' + p.team : 'solo'} ${p.ok || (reveal && p.gained) ? 'in' : ''}" data-id="${p.id}">${avatarImg(p)}<span>${esc(p.name)}${p.id === s.drawer ? ' ✏️' : ''}</span><small>${p.points}${reveal && p.gained ? ` <b>+${p.gained}</b>` : ''}</small></div>`).join('')}</div>
      <div class="feed"></div></aside>`;
    s.feed.forEach(e => this.say(e, true));
    if (s.phase === 'draw') {
      const el = this.box.querySelector('.time i');
      viewNow() < s.startsAt ? this.later(s.startsAt, () => this.bar(el, s.startsAt, s.endsAt)) : this.bar(el, s.startsAt, s.endsAt);
      for (let n = 5; n > 0; n--) if (s.endsAt - n * 1000 > viewNow()) this.later(s.endsAt - n * 1000, () => Sound.tickHot());
    }
    if (reveal) this.box.querySelector('.time i').style.transform = 'scaleX(0)';
    if (reveal) s.people.some(p => p.ok) ? Sound.good() : Sound.wrong();
  }
  say(e, quiet) {
    const p = this.s.people.find(o => o.id === e.id), feed = this.box.querySelector('.feed'); if (!p || !feed) return;
    const text = e.verdict === 'yes' ? '¡lo ha acertado!' : e.verdict === 'close' ? 'casi lo tiene…' : e.text;
    feed.insertAdjacentHTML('afterbegin', `<div class="${e.verdict}">${avatarImg(p)}<span><b>${esc(p.name)}</b> ${esc(text)}</span></div>`);
    while (feed.children.length > 8) feed.lastChild.remove();
    if (e.verdict === 'yes') {
      this.box.querySelector(`.face[data-id="${e.id}"]`)?.classList.add('in');
      if (!quiet && this.size) { Stage.burst(this.px + this.size / 2, this.py + this.size / 2, ['#ffd166', '#57e38d', '#ffffff'], 22, 5.8); Stage.flash('#57e38d', 0.12); }
    }
    if (!quiet) e.verdict === 'yes' ? Sound.good() : Sound.pop();
  }
  event(e) {
    if (e.type === 'ink') {
      const last = this.strokes.at(-1), more = e.more && last;
      inkLine(this.ink, e.c, e.w, e.pts, more ? last.slice(-2) : null);
      if (more) last.push(...e.pts); else this.strokes.push([e.c, e.w, ...e.pts]);
      if (!more || !this.tip) this.tip = {}; this.tip.x = e.pts.at(-2); this.tip.y = e.pts.at(-1); this.tip.c = e.c; this.tip.at = performance.now();
    } else if (e.type === 'undo') { this.strokes.pop(); this.tip = null; this.redraw(); }
    else if (e.type === 'clear') { this.strokes = []; this.tip = null; this.redraw(); }
    else if (e.type === 'hint') { this.s.hint = e.hint; const h = this.box.querySelector('.hint'); if (h) h.innerHTML = esc(e.hint).replace(/ /g, '&nbsp;'); Sound.pop(); }
    else if (e.type === 'guess') this.say(e);
  }
  frame(x, dt) {
    this.drawBg(x, dt);
    const { px, py, size } = this, b = size * 0.018;
    x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(px + b, py + b, size, size); x.fillStyle = '#a5713e'; x.beginPath(); x.roundRect(px - b, py - b, size + b * 2, size + b * 2, b); x.fill();
    x.drawImage(this.paper, px, py, size, size);
    if (this.tip && performance.now() - this.tip.at < 700) { const tx = px + this.tip.x / 1000 * size, ty = py + this.tip.y / 1000 * size; drawPencil(x, tx, ty, size * 0.13, this.tip.c === 7 ? '#ff9fb5' : INK[this.tip.c], Math.sin(performance.now() / 55) * 0.08); }
    this.confetti.frame(x, dt, this.H);
  }
}
function drawPencil(x, px, py, s, color, wobble = 0) {
  x.save(); x.translate(px, py); x.rotate(0.7 + wobble); x.scale(s, s);
  x.fillStyle = '#f0cfa0'; x.beginPath(); x.moveTo(0, 0); x.lineTo(-0.11, -0.28); x.lineTo(0.11, -0.28); x.fill(); x.fillStyle = color; x.beginPath(); x.moveTo(0, 0); x.lineTo(-0.045, -0.115); x.lineTo(0.045, -0.115); x.fill();
  x.fillRect(-0.11, -1.2, 0.22, 0.93); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(-0.05, -1.2, 0.05, 0.93); x.fillStyle = '#c9ccd6'; x.fillRect(-0.11, -1.3, 0.22, 0.1); x.fillStyle = '#ff8fa3'; x.beginPath(); x.roundRect(-0.11, -1.44, 0.22, 0.15, 0.05); x.fill();
  x.restore();
}

// AJUSTAR LA TELE: un anillo se cierra sobre la estrella en cada golpe. Se dibuja sin compensar.
class CalibrateView extends WinterPanel {
  start(s) { this.s = s; this.hits = s.taps; this.phase = s.phase; }
  state(s) { this.phase = s.phase; }
  event(e) { if (e.type === 'tap') this.hits++; }
  over(s) { this.close(); this.phase = 'finished'; if (s.lag !== null) setDisplayLag(s.lag); overlay(`<div class="result pop" style="--c:var(--gold)"><h1>${s.lag === null ? 'Faltan toques' : 'Tele ajustada'}</h1><small>${s.lag === null ? 'Repetidlo tocando en cada golpe' : `Enseña la imagen ${s.lag} ms tarde. Los juegos ya lo tienen en cuenta.`}</small></div>`); }
  frame(x, dt) {
    super.frame(x, dt);
    const { W, H } = this, t = Clock.now(), r = H * 0.13, next = this.s.beats.find(b => b > t);
    let prev = null;
    for (let i = this.s.beats.length - 1; i >= 0; i--) if (this.s.beats[i] <= t) { prev = this.s.beats[i]; break; }
    const since = prev ? t - prev : 1e9, hit = since < 140 ? 1 - since / 140 : 0;
    x.save(); x.translate(W / 2, H * 0.47);
    if (next && this.phase !== 'finished' && next - t < 750) { const q = (next - t) / 750; x.strokeStyle = '#ffd166'; x.lineWidth = H * 0.014; x.globalAlpha = 1 - q * 0.7; x.beginPath(); x.arc(0, 0, r * (1.05 + q * 2.1), 0, TAU); x.stroke(); x.globalAlpha = 1; }
    if (hit) { x.globalAlpha = hit; stamp(x, GOLD_GLOW, 0, 0, r * 3); x.globalAlpha = 1; }
    x.scale(1 + hit * 0.15, 1 + hit * 0.15); x.fillStyle = hit > 0.4 ? '#fff' : '#ffd166'; x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; x.lineTo(Math.cos(a) * q, Math.sin(a) * q); } x.closePath(); x.fill(); x.restore();
    outlined(x, 'Toca en el móvil justo cuando el anillo toque la estrella', W / 2, H * 0.85, H * 0.045, '#fff');
    outlined(x, `Toques: ${this.hits}`, W / 2, H * 0.92, H * 0.036, '#ffd166');
  }
}
