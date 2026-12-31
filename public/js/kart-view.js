// Tele de «Karts de Navidad»: pantalla partida en 3D, una ventana detrás del kart de cada persona.
// Sin WebGL2 (teles o navegadores antiguos) se juega igual viendo el circuito desde arriba.
const KART_ITEM = { turbo: '🚀', nieve: '❄️', carbon: '🪨', estrella: '⭐' };
const KART_WHEELS = [[0.82, 0.86, 1], [-0.82, 0.86, 1], [0.86, -0.82, 0], [-0.86, -0.82, 0]];
const KART_GIFTS = [[0.95, 0.25, 0.3], [0.3, 0.75, 0.42], [0.98, 0.72, 0.2], [0.3, 0.55, 0.95], [0.75, 0.4, 0.9]];
const KART_SNOW_C = [0.93, 0.96, 1], KART_FLAME_A = [1, 0.55, 0.12], KART_FLAME_B = [1, 0.85, 0.35], KART_STAR_C = [1, 0.9, 0.45], KART_BALL_C = [0.95, 0.97, 1];
const _kR = new Float32Array(3), _kU = new Float32Array(3);
const kartGrid = n => (n <= 1 ? [1, 1] : n === 2 ? [2, 1] : n <= 4 ? [2, 2] : n <= 6 ? [3, 2] : n <= 9 ? [3, 3] : [4, 3]);
const kartTime = ms => `${ms / 60000 | 0}:${String((ms / 1000 % 60).toFixed(1)).padStart(4, '0')}`;
const WHEEL_SVG = '<svg viewBox="-50 -50 100 100"><circle r="40" fill="none" stroke="#1b2038" stroke-width="15"/><circle r="40" fill="none" stroke="var(--c,#ffd166)" stroke-width="10"/><path d="M-36 0H36M0 0V36" stroke="#1b2038" stroke-width="13"/><path d="M-36 0H36M0 0V36" stroke="var(--c,#ffd166)" stroke-width="8"/><circle r="12" fill="#1b2038"/><circle cy="-40" r="5" fill="#fff"/></svg>';

const KartEngine = {
  tried: false, gl: null, worlds: new Map(),
  // Un solo motor para toda la noche: los circuitos ya construidos se guardan.
  get() {
    if (this.tried) return this.gl && !this.gl.g.isContextLost() ? this : null;
    this.tried = true;
    const c = this.canvas = document.createElement('canvas'); c.id = 'kgl'; $('stage').after(c);
    c.addEventListener('webglcontextlost', e => { e.preventDefault(); c.style.display = 'none'; $('stage').style.display = ''; });
    c.addEventListener('webglcontextrestored', () => { this.tried = false; this.gl = null; this.worlds.clear(); c.remove(); });
    try { this.gl = KGL.create(c); } catch (e) { console.warn('Sin 3D:', e.message); }
    if (!this.gl) { c.remove(); return null; }
    const { Batch } = this.gl;
    this.b = { body: new Batch(buildKartBody(), 12), wheel: new Batch(buildKartWheel(), 48), gift: new Batch(kartGift(), 24), coal: new Batch(kartCoal(), 60), ball: new Batch(kartSnowball(), 24), dots: new Batch(null, 700), tags: new Batch(null, 12) };
    this.drivers = LOOKS.map((_, i) => new Batch(buildKartDriver(i), 12));
    this.tagTex = this.gl.g.createTexture();
    return this;
  },
  world(T) {
    if (!this.worlds.has(T.id)) {
      const w = buildKartWorld(T), world = new this.gl.World(w.chunks), lamps = new this.gl.Batch(null, w.lamps.length);
      for (const [x, y, z, s, r, g, b] of w.lamps) { const q = 0.35 + 0.65 * w.look.night; lamps.add(x, y, z, Math.abs(s), s < 0 ? 1 : 0, 0, 1, 0, r * q, g * q, b * q); }
      lamps.flush();
      const sl = Math.hypot(...w.look.sun) || 1;
      w.look.sunUnit = new Float32Array([w.look.sun[0] / sl, w.look.sun[1] / sl, w.look.sun[2] / sl]);
      this.worlds.set(T.id, { world, lamps, look: w.look });
    }
    return this.worlds.get(T.id);
  },
};

class KartView {
  constructor() { this.parts = []; this.cams = new Map(); this.r = []; this.t0 = performance.now(); }
  start(s) {
    this.s = s; this.T = KartTrack.buildTrack(s.track); this.E = KartEngine.get(); this.people = s.people; this.tail = s.people.some(p => p.time > 0); this.finalLapSaid = false; this.humansKey = ''; this.boxes = this.T.boxes.map((_, i) => (s.boxes[i] ? 0 : viewNow() + 5000));
    this.snap = s.snap; this.next = null; this.ctl = {}; this.sim = null; this.sim = s.snap.k.map((k, n) => this.model(k, n)); this.simT = s.snap.t; this.wheels = s.people.map(() => 0);
    this.own = MINI_ME ? s.people.findIndex(p => p.id === MINI_ME) : -1; this.wheel = null; try { if (MINI && this.own >= 0) this.wheel = parent.kartWheel || null; } catch {} if (!this.wheel) this.own = -1;
    this.r = s.snap.k.map(k => this.fresh(k));
    this.coalY = new Map(); this.ballHint = new Map(); this._mctx = null; this._nextMapAt = 0; this._wheelEls = null;
    if (this.E) {
      this.W3 = this.E.world(this.T); this.E.canvas.style.display = 'block';
      const st = $('stage'); st.style.display = 'none'; st.width = st.height = 1; // libera ~15 MB de VRAM del canvas 2D oculto
      this.tagTexture();
    }
    this.layout(); if (this.W) this.resize(this.W, this.H, this.k);
  }
  close() { if (this.E?.canvas) this.E.canvas.style.display = 'none'; $('stage').style.display = ''; $('panel').style.cssText = ''; }
  fresh(k) { return { x: k[0], z: k[1], h: k[2], d: k[3], v: k[4], st: k[6], f: k[7], i: this.T.find(k[0], k[1]), y: 0, lat: 0, roll: 0, pitch: 0, spin: -1e9, turn: Math.random() * 6, squash: 0, ex: 0, ez: 0, eh: 0, ed: 0 }; }

  // ---------- Marcador ----------
  layout() {
    const s = this.s, box = $('panel'); box.className = 'kart'; this.cells = [];
    if (s.phase === 'setup') return this.setup();
    if (s.phase === 'finished') { box.innerHTML = ''; return; }
    const all = s.people.filter(p => !p.bot && !p.gone), own = all.filter(p => p.id === MINI_ME), humans = own.length ? own : all, show = humans.length ? humans : [null], [cols, rows] = kartGrid(show.length); this.grid = [cols, rows]; this.solo = !humans.length; this.humansKey = humans.map(p => p.id).join();
    this.cells = show.map((p, i) => ({ n: p ? p.n : -1, col: i % cols, row: Math.floor(i / cols) }));
    if (!this.E) { // desde arriba no hay ventanas: solo la clasificación
      this.cells = []; box.innerHTML = '<div class="kv-map flat"><ol></ol></div><div class="kart-clock" hidden></div>'; this.map = null; this.board = box.querySelector('ol'); this.clock = box.querySelector('.kart-clock'); return this.hud();
    }
    const spare = cols * rows - show.length, at = (c, r) => `left:${c / cols * 100}%;top:${r / rows * 100}%;width:${100 / cols}%;height:${100 / rows}%`;
    box.innerHTML = this.cells.map(c => { const p = s.people[c.n]; return `<div class="kv" data-n="${c.n}" style="${at(c.col, c.row)};--c:${p ? runnerColor(p.color) : '#ffd166'}"><div class="kv-who">${p ? `${avatarImg(p)}<span>${esc(p.name)}</span>` : '<span></span>'}</div><div class="kv-pos"></div><div class="kv-lap"></div><div class="kv-item"></div><div class="kv-msg"></div></div>`; }).join('')
      + (spare ? `<div class="kv kv-map" style="${at(cols - spare, rows - 1)};width:${100 / cols * spare}%"><canvas></canvas><ol></ol></div>` : `<div class="kart-map m${show.length}"><canvas></canvas></div>`) + '<div class="kart-clock" hidden></div>';
    for (const c of this.cells) { c.el = box.querySelector(`.kv[data-n="${c.n}"]`); for (const q of ['who', 'pos', 'lap', 'item', 'msg']) c[q] = c.el.querySelector('.kv-' + q); }
    this.map = box.querySelector('canvas'); this.board = box.querySelector('.kv-map ol'); this.clock = box.querySelector('.kart-clock'); this.sized = false;
    this.hud();
  }
  setup() {
    const s = this.s, box = $('panel'), text = { giro: 'Listo', dedo: 'Listo (con el dedo)', bot: 'Bot', '': 'Preparando…' }, ok = s.people.filter(p => p.ready && !p.bot && !p.gone).length, all = s.people.filter(p => !p.bot && !p.gone).length;
    const key = s.people.map(p => p.id + p.ready + p.gone).join(); if (key === this.setupKey) return; this.setupKey = key;
    box.innerHTML = `<div class="card kart-setup"><h1>Coged el volante</h1><p>${esc(this.T.name)} · ${s.laps} ${s.laps === 1 ? 'vuelta' : 'vueltas'}</p><ol><li>Seguid los pasos del móvil para activar el volante.</li><li>Cogedlo <b>tumbado, con las dos manos</b>, y probad a girarlo: aquí veis si responde.</li><li>Tocad <b>¡Listo!</b> con el móvil recto.</li></ol><div class="kart-crew">${s.people.filter(p => !p.gone).map(p => `<div class="${p.ready ? 'ok' : ''}" style="--c:${runnerColor(p.color)}"><i data-w="${p.n}">${p.bot ? avatarImg(p) : WHEEL_SVG}</i><b>${esc(p.name)}</b><small>${text[p.ready]}</small></div>`).join('')}</div><button class="btn big" id="kartGo">Empezar ya${all ? ` (${ok}/${all} listos)` : ''}</button><small class="kart-note">Quien no esté listo irá en piloto automático hasta que coja el volante.</small></div>`;
    this._wheelEls = [...box.querySelectorAll('[data-w] svg')].map(el => [el, +el.parentNode.dataset.w]);
    $('kartGo').onclick = () => socket.emit('host:input', { type: 'begin' });
  }
  hud() {
    const { people, s } = this, n = people.filter(p => !p.gone).length;
    const set = (el, html) => { if (el.dataset.v !== html) { el.dataset.v = html; el.innerHTML = html; } };
    for (const c of this.cells) {
      const p = people[this.solo ? this.star() : c.n]; if (!p) continue;
      if (this.solo) set(c.who, `${avatarImg(p)}<span>${esc(p.name)}</span>`);
      set(c.pos, `${p.place}<small>º</small>`); set(c.lap, p.time ? kartTime(p.time) : `Vuelta ${p.lap}/${s.laps}`); set(c.item, KART_ITEM[p.item] || ''); c.item.classList.toggle('on', !!p.item); c.el.classList.toggle('auto', p.away);
      if (p.away) this.say(c.n, 'Piloto automático', 900, 'soft');
    }
    if (this.board) set(this.board, [...people].filter(p => !p.gone).sort((a, b) => a.place - b.place).slice(0, n > 8 ? 12 : 8).map(p => `<li style="--c:${runnerColor(p.color)}">${avatarImg(p)}<span>${esc(p.name)}</span>${p.time ? `<b>${kartTime(p.time)}</b>` : ''}</li>`).join(''));
  }
  say(n, text, ms = 1300, cls = '') {
    const c = this.cells.find(q => q.n === n); if (!c) return;
    const now = viewNow();
    if (cls === 'soft' && c.until > now) return;
    if (c.msg.dataset.v !== text) { c.msg.dataset.v = text; c.msg.textContent = text; } c.msg.className = `kv-msg on ${cls}`; c.until = now + ms;
  }
  star() { let best = 0; this.people.forEach(p => { if (!p.gone && p.place < this.people[best].place || this.people[best].gone) best = p.n; }); return best; }

  state(s) {
    const old = this.s.phase; Object.assign(this.s, s); this.people = s.people; if (s.people.some(p => p.time > 0)) this.tail = true;
    if (s.snap && s.snap.t >= (this.next || this.snap).t) this.next = s.snap;
    if (old !== 'playing' && s.phase === 'playing') this.cold = true; // la salida: la foto que había es de antes de la cuenta atrás
    if (s.phase === 'setup') return this.setup();
    if (s.phase === 'countdown' || s.phase === 'playing') {
      const all = s.people.filter(p => !p.bot && !p.gone), own = all.filter(p => p.id === MINI_ME), humans = own.length ? own : all, hKey = humans.map(p => p.id).join();
      if (old === 'setup' || hKey !== this.humansKey) { this.layout(); if (this.W) this.resize(this.W, this.H, this.k); return; }
    }
    if (old !== s.phase && s.phase === 'playing') { this.hud(); } else if (this.board || this.cells.length) this.hud();
  }
  event(e) {
    if (e.type === 'snap') { this.next = e; return; }
    if (e.type === 'wheels') { this.wheels = e.w; if (this._wheelEls) for (let i = 0; i < this._wheelEls.length; i++) { const [el, idx] = this._wheelEls[i]; el.style.transform = `rotate(${(e.w[idx] || 0) * 62}deg)`; } return; }
    const r = this.r[e.n], p = this.people[e.n], mine = p && !p.bot;
    if (e.type === 'box') { const b = this.T.boxes[e.b]; this.boxes[e.b] = viewNow() + 5000; this.burst(b.x, b.y + 1, b.z, 14, [1, 0.85, 0.4], 5, 0.3); if (mine) Sound.pop(); }
    else if (e.type === 'boost') { if (mine) Sound.noise({ dur: 0.5, vol: 0.16, freq: 500, to: 3200, q: 0.7 }); if (r) r.kick = 1; }
    else if (e.type === 'use') { if (e.item === 'nieve' && mine) Sound.toss(); else if (e.item === 'estrella') Sound.streak(4); else if (e.item === 'carbon' && mine) Sound.splat(); }
    else if (e.type === 'hit' && r) { r.spin = viewNow(); this.burst(r.x, r.y + 0.9, r.z, 26, e.how === 'carbon' ? [0.55, 0.5, 0.55] : [0.95, 0.97, 1], 7, 0.45, 0.8); Sound.freeze(); this.shake(e.n, 1); this.say(e.n, { nieve: '¡Bolazo!', carbon: '¡Carbón!', estrella: '¡Arrollado!' }[e.how], 1100, 'bad'); if (e.by >= 0 && e.by !== e.n) this.say(e.by, '¡En el blanco!', 1000, 'good'); }
    else if (e.type === 'splat') this.burst(e.x, (this.T.point(this.T.where(e.x, e.z).s).y) + 0.8, e.z, 18, [0.95, 0.97, 1], 6, 0.4, 0.8);
    else if (e.type === 'wall' && r) { this.burst(r.x, r.y + 0.6, r.z, 12, [0.95, 0.97, 1], 5, 0.45, 0.8); this.shake(e.n, e.k); if (mine) Sound.splat(); }
    else if (e.type === 'touch') { this.shake(e.n, 0.35); this.shake(e.o, 0.35); if (mine || !this.people[e.o]?.bot) Sound.tone(150, { dur: 0.1, vol: 0.16, type: 'square', to: 70 }); }
    else if (e.type === 'lap') { const last = !!(e.final || e.lap === this.s.laps); if (mine) { this.say(e.n, last ? '¡Última vuelta!' : `Vuelta ${e.lap}`, 1700, 'good'); Sound.bell(last ? 1175 : 880, 0, 0.16); if (last) Sound.bell(1568, 0.12, 0.16); } if (last && !this.finalLapSaid && !this.bare) { this.finalLapSaid = true; Sound.say('¡Última vuelta!', { rate: 1.14, priority: true }); } }
    else if (e.type === 'goal') { if (r) this.confetti(r); if (mine) { this.say(e.n, `¡Meta! ${e.place}º`, 1e7, 'goal'); Sound.gold(); } if (e.place === 1) { this.tail = true; if (!this.bare && p) Sound.say(`¡${p.name} cruza la meta primero!`, { rate: 1.1, priority: true }); } }
    else if (e.type === 'reset') { const q = this.snap.k[e.n]; if (r && q) r.jump = true; }
  }
  over(s) { this.state({ ...s, phase: 'finished' }); this.s.phase = 'finished'; this.cells = []; this.map = this.board = this.clock = null; $('panel').innerHTML = ''; this.champ = this.star(); }
  shake(n, k) { const c = this.cams.get(this.solo ? -1 : n); if (c) c.shake = Math.max(c.shake || 0, k); }

  // ---------- Partículas ----------
  dot(x, y, z, vx, vy, vz, life, size, color, alpha = 0, grow = 0) { if (this.parts.length < 420) this.parts.push({ x, y, z, vx, vy, vz, life, max: life, size, color, alpha, grow }); }
  burst(x, y, z, n, color, v, size, alpha = 0) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, q = Math.random() * v; this.dot(x, y, z, Math.cos(a) * q, 1.5 + Math.random() * v * 0.8, Math.sin(a) * q, 0.45 + Math.random() * 0.5, size * (0.6 + Math.random() * 0.8), color, alpha, 0.4); } }
  confetti(r) { const c = [[1, 0.3, 0.3], [1, 0.82, 0.35], [0.35, 0.95, 0.5], [0.4, 0.65, 1], [1, 0.5, 0.85]]; for (let i = 0; i < 46; i++) this.dot(r.x + (Math.random() - 0.5) * 5, r.y + 1 + Math.random() * 3, r.z + (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5, 3 + Math.random() * 6, (Math.random() - 0.5) * 5, 1.4 + Math.random(), 0.17, c[i % 5], 2); }

  resize(W, H, k) {
    Object.assign(this, { W, H, k, u: Math.min(W / 1920, H / 1080) }); this.sized = false;
    if (this.E) { const c = this.E.canvas, w = Math.round(W * k), h = Math.round(H * k); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } }
    const [cols, rows] = this.grid || [1, 1]; $('panel').style.setProperty('--u', `${Math.min(W / cols / 960, H / rows / 540)}px`); $('panel').style.setProperty('--g', `${this.u}px`);
  }
  tagTexture() {
    const g = this.E.gl.g, n = this.people.length, c = makeCanvas(512, 64 * n), x = c.getContext('2d'); this.tagW = [];
    this.people.forEach((p, i) => { x.font = `900 40px ${FONT}`; const w = Math.min(500, x.measureText(p.name).width + 36); this.tagW.push(w / 512); x.fillStyle = runnerColor(p.color); x.beginPath(); x.roundRect(1, i * 64 + 5, w - 2, 54, 27); x.fill(); x.fillStyle = '#20131c'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(p.name, w / 2, i * 64 + 34, w - 24); });
    g.bindTexture(g.TEXTURE_2D, this.E.tagTex); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, c); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
  }

  // ---------- Dónde está cada kart AHORA ----------
  // Se parte de la última foto y se sigue con la física de verdad hasta el instante que se dibuja. Al llegar otra
  // foto se vuelve a empezar desde ella, y la diferencia (si la hay) se reparte en unas décimas, sin saltos.
  model(k, n) { const o = this.sim?.[n], near = o && Math.hypot(o.x - k[0], o.z - k[1]) < 9, i = this.T.find(k[0], k[1], near ? o.i : undefined), q = this.T.where(k[0], k[1], i); return { x: k[0], z: k[1], h: k[2], d: k[3], v: k[4], yaw: k[5], st: k[6], f: k[7], i: q.i, s: q.s, lat: q.lat, prog: k[8], off: !!(k[7] & 8) }; }
  control(n, p, t) {
    const f = p.f, who = this.people[n], age = t - this.snap.t, c = this.ctl; c.boost = !!(f & 2) && age < 700; c.star = !!(f & 4); c.spin = !!(f & 1) && age < 900; c.done = who.time > 0; c.gas = who.bot ? 0.93 : 1; c.help = 1; c.ai = false;
    // En el móvil de cada uno, su kart usa el volante que tiene en la mano: responde sin esperar al servidor.
    if (n === this.own && !(f & 128)) { const w = this.wheel.trail; let i = w.length - 1; while (i > 0 && w[i].t > t) i--; if (w[i] && w[i].t <= t) { c.want = w[i].a; c.brake = !!w[i].b; return c; } }
    // De los demás no se sabe qué harán: siguen girando igual un momento y luego acompañan la pista.
    c.want = this.snap.k[n][6] * clamp(1 - (age - 150) / 350); c.brake = !!(f & 32) && age < 250; c.ai = !!(f & 128) && age < 150; return c;
  }
  run(to) { while (this.simT + 1000 / 60 <= to) { this.simT += 1000 / 60; this.sim.forEach((p, n) => { if (!(p.f & 64)) KartTrack.step(this.T, p, this.control(n, p, this.simT)); }); } }
  pose(n, to) { const p = this.sim[n], q = clamp((to - this.simT) / 1000, 0, 0.02); return [p.x + Math.sin(p.d) * p.v * q, p.z + Math.cos(p.d) * p.v * q, p.h - p.yaw * q, p.d - p.yaw * q]; }
  advance(dt) {
    const sec = dt / 1000, { T, s } = this, moving = s.phase === 'playing', now = this.wheel ? this.wheel.now() : viewNow(), wrap = KartTrack.wrap;
    const until = q => (moving ? clamp(now, q.t, q.t + 1500) : q.t); // más de segundo y medio sin noticias: se espera
    if (this.cold && this.next) { this.cold = false; this.snap = this.next; this.next = null; this.sim = this.snap.k.map((k, n) => this.model(k, n)); this.simT = this.snap.t; }
    this.run(until(this.snap));
    if (this.next) {
      const was = this.sim.map((p, n) => this.pose(n, until(this.snap))), q = this.next; this.next = null; this.snap = q;
      this.sim = q.k.map((k, n) => this.model(k, n)); this.simT = q.t; this.run(until(q));
      this.r.forEach((r, n) => { const [x, z, h, d] = this.pose(n, until(q)), o = was[n]; r.ex += o[0] - x; r.ez += o[1] - z; r.eh = wrap(r.eh + o[2] - h); r.ed = wrap(r.ed + o[3] - d); if (r.jump || Math.hypot(r.ex, r.ez) > 12) { r.ex = r.ez = r.eh = r.ed = 0; r.jump = false; } });
    }
    const fade = Math.exp(-dt / 110), at = until(this.snap);
    this.r.forEach((r, n) => {
      const m = this.sim[n], [x, z, h, d] = this.pose(n, at);
      r.ex *= fade; r.ez *= fade; r.eh *= fade; r.ed *= fade; r.x = x + r.ex; r.z = z + r.ez; r.h = h + r.eh; r.d = d + r.ed;
      r.v += (m.v - r.v) * (1 - Math.exp(-dt / 60)); r.f = m.f & ~8 | (m.off ? 8 : 0); const boost = !!(r.f & 2);
      const q = T.where(r.x, r.z, r.i), P = T.point(q.s); r.i = q.i; r.lat = q.lat; const y = P.y + kartBank(q.lat, P.w);
      r.y = r.y ? lerp(r.y, y, 1 - Math.exp(-dt / 45)) : y; r.st = lerp(r.st, m.st, 1 - Math.exp(-dt / 40));
      r.pitch = lerp(r.pitch, -Math.atan(P.g * Math.cos(r.h - P.h)) - (boost ? 0.09 : 0) + (r.f & 32 ? 0.06 : 0), 1 - Math.exp(-dt / 90)); r.roll = lerp(r.roll, -r.st * 0.09 * Math.min(1, r.v / 12), 1 - Math.exp(-dt / 80));
      r.turn += r.v * sec / 0.36; r.bob = Math.sin(r.turn * 0.7 + n) * 0.018 * Math.min(1, r.v / 8) + (r.f & 8 ? Math.sin(r.turn * 1.9) * 0.05 * Math.min(1, r.v / 8) : 0);
      // Nieve que levantan las ruedas y llama del turbo
      if (moving && dt < 60) {
        const s = Math.sin(r.h), c = Math.cos(r.h), slide = Math.abs(KartTrack.wrap(r.h - r.d)), dirt = (r.f & 8 ? 0.8 : 0) + slide * 2.2 + (r.f & 32 && r.v > 5 ? 0.6 : 0);
        if (r.v > 6 && Math.random() < dirt * dt / 22) { const sd = Math.random() < 0.5 ? -1 : 1; this.dot(r.x - s * 1.1 - c * sd * 0.8, r.y + 0.2, r.z - c * 1.1 + s * sd * 0.8, -s * 2 + (Math.random() - 0.5) * 3, 1.2 + Math.random() * 2.2, -c * 2 + (Math.random() - 0.5) * 3, 0.45, 0.42, KART_SNOW_C, 0.55, 1.3); }
        if (boost) for (const sd of [-1, 1]) this.dot(r.x - s * 1.6 - c * sd * 0.36, r.y + 0.65, r.z - c * 1.6 + s * sd * 0.36, -s * 5 + (Math.random() - 0.5) * 2, 0.4 + Math.random(), -c * 5 + (Math.random() - 0.5) * 2, 0.24, 0.42, Math.random() < 0.5 ? KART_FLAME_A : KART_FLAME_B, 0, -0.6);
        if (r.f & 4 && Math.random() < dt / 30) this.dot(r.x + (Math.random() - 0.5) * 2, r.y + Math.random() * 2, r.z + (Math.random() - 0.5) * 2, 0, 1.4, 0, 0.6, 0.24, KART_STAR_C, 0, 0);
      }
    });
    let pw = 0;
    for (let i = 0; i < this.parts.length; i++) {
      const p = this.parts[i];
      p.life -= sec;
      if (p.life <= 0) continue;
      p.x += p.vx * sec; p.y += p.vy * sec; p.z += p.vz * sec; p.vy -= (p.alpha === 2 ? 4 : p.alpha ? 9 : 2) * sec;
      this.parts[pw++] = p;
    }
    this.parts.length = pw;
  }

  frame(x, dt) {
    if (!this.r.length) return;
    this.advance(dt); this.panel(dt);
    if (!this.E || !this.E.gl || this.E.gl.g.isContextLost()) {
      if (this.E) { this.E = null; if (this.cells.length) this.layout(); Stage.resize(); }
      return this.flat(x);
    }
    this.fill(); this.render(dt);
  }
  // Rellena los lotes de dibujo: se hace una vez y sirve para todas las ventanas.
  fill() {
    const { b, drivers } = this.E, t = performance.now(), now = viewNow(), look = this.W3.look, tint = [], people = this.people; for (const q of Object.values(b)) q.reset(); drivers.forEach(q => q.reset());
    this.r.forEach((r, n) => {
      const p = people[n]; if (!p || p.gone || r.f & 64) return;
      const [R, G, B] = this.rgb(p.color), sp = (now - r.spin) / 1100, spin = sp < 1 ? (1 - (1 - sp) ** 2) * TAU * 2 : 0, yaw = r.h + spin, glow = r.f & 4 ? 1 : 0, y = r.y + (r.bob || 0) + (sp < 1 ? Math.sin(sp * Math.PI) * 0.7 : 0), s = Math.sin(yaw), c = Math.cos(yaw), tilt = r.pitch;
      b.body.add(r.x, y, r.z, 1, yaw, tilt, r.roll, 0, R, G, B, glow);
      drivers[p.look % drivers.length].add(r.x, y, r.z, 1, yaw, tilt, r.roll * 0.4 + r.st * 0.1, 0, R, G, B, glow);
      for (let wi = 0; wi < 4; wi++) { const [lx, lz, front] = KART_WHEELS[wi]; b.wheel.add(r.x + c * lx + s * lz, y + 0.36 - Math.sin(tilt) * lz, r.z - s * lx + c * lz, front ? 0.94 : 1.08, yaw - (front ? r.st * 0.42 : 0), r.turn, 0, 0, 1, 1, 1, glow); }
      b.dots.add(r.x, r.y + 0.07, r.z, 1.15, 1, yaw, 1.5, 0.62, 0, 0, 0);
      const f = look.night * 0.5; if (f > 0.15) b.dots.add(r.x + s * 5.2, r.y + 0.1, r.z + c * 5.2, 2.6, 1, yaw, 1.7, 0, f, f * 0.85, f * 0.55);
      if (glow) b.dots.add(r.x, y + 1, r.z, 3, 0, 0, 1, 0, 0.55, 0.45, 0.2);
      b.tags.add(r.x, y + 2.55, r.z, n, this.tagW[n] * 4, this.tagW[n], 0, 0);
    });
    this.T.boxes.forEach((q, i) => { const back = now - this.boxes[i]; if (back < 0) return; const z = Math.min(1, back / 300), y = q.y + 1.05 + Math.sin(t / 420 + i) * 0.14, col = KART_GIFTS[i % 5]; b.gift.add(q.x, y, q.z, z, t / 900 + i, 0, 0.12, 0, col[0], col[1], col[2]); b.dots.add(q.x, q.y + 0.08, q.z, 0.9, 1, 0, 1, 0.45, 0, 0, 0); b.dots.add(q.x, y, q.z, 1.9, 0, 0, 1, 0, 0.3, 0.24, 0.1); });
    // Altura de carbones (estáticos) cacheada por ID + hint de segmento para bolas: evita 35.000 escaneos/frame.
    if (this.coalY.size > this.snap.c.length + 16) this.coalY.clear();
    for (const [n, px, pz] of this.snap.c) {
      let y = this.coalY.get(n);
      if (y === undefined) { const q = this.T.where(px, pz), P = this.T.point(q.s); y = P.y + kartBank(q.lat, P.w); this.coalY.set(n, y); }
      b.coal.add(px, y, pz, 1.15, n, 0, 0, 0); b.dots.add(px, y + 0.06, pz, 1, 1, 0, 1, 0.55, 0, 0, 0); b.dots.add(px, y + 0.6, pz, 1.5, 0, 0, 1, 0, 0.35, 0.12, 0.03);
    }
    if (this.ballHint.size > this.snap.b.length + 16) this.ballHint.clear();
    const age = clamp(now - this.snap.t, 0, 500) / 1000 * 46;
    for (const [n, px, pz, a] of this.snap.b) {
      const X = px + Math.sin(a) * age, Z = pz + Math.cos(a) * age;
      const q = this.T.where(X, Z, this.ballHint.get(n)), P = this.T.point(q.s); this.ballHint.set(n, q.i);
      const y = P.y + kartBank(q.lat, P.w);
      b.ball.add(X, y + 0.75, Z, 1, a, t / 60, 0, 0); b.dots.add(X, y + 0.07, Z, 0.9, 1, 0, 1, 0.5, 0, 0, 0);
      if (Math.random() < 0.7) this.dot(X, y + 0.7, Z, 0, 0.5, 0, 0.35, 0.4, KART_BALL_C, 0.5, 0.6);
    }
    for (const p of this.parts) { const k = p.life / p.max, a = p.alpha === 2 ? 2 : p.alpha * k, f = p.alpha === 2 ? 1 : p.alpha ? a : k; b.dots.add(p.x, p.y, p.z, p.size * (1 + p.grow * (1 - k)), 0, 0, 1, a, p.color[0] * f, p.color[1] * f, p.color[2] * f); }
    for (const q of Object.values(b)) q.flush(); drivers.forEach(q => q.flush());
  }
  rgb(c) { const h = runnerColor(c); this.pal ||= new Map(); if (!this.pal.has(h)) { const n = parseInt(h.slice(1), 16); this.pal.set(h, [n >> 16, (n >> 8) & 255, n & 255].map(v => (v / 255) ** 1.25)); } return this.pal.get(h); }

  look(c, dt, aspect) {
    const { T, s } = this, t = performance.now(), fov = f => 2 * Math.atan(Math.tan(f / 2) * Math.max(1, 1.42 / aspect));
    if (s.phase === 'setup') { const q = T.point((t - this.t0) / 1000 * 13 + 20), a = T.point((t - this.t0) / 1000 * 13 + 62); return KGL.camera([q.x - Math.cos(q.h) * 5, q.y + 8.5, q.z + Math.sin(q.h) * 5], [a.x, a.y + 2, a.z], fov(1), aspect); }
    if (s.phase === 'finished') { const r = this.r[this.champ ?? 0], a = (t - this.t0) / 4200; return KGL.camera([r.x + Math.sin(a) * 10, r.y + 2.7, r.z + Math.cos(a) * 10], [r.x, r.y - 2.6, r.z], fov(0.85), aspect); } // queda por encima del cartel del podio
    const r = this.r[c.n < 0 ? this.star() : c.n], m = this.cams.get(c.n) || { h: r.h, fov: 1.05, shake: 0, y: r.y, n: c.n }; this.cams.set(c.n, m);
    m.h += KartTrack.wrap(r.h + KartTrack.wrap(r.d - r.h) * 0.4 - m.h) * (1 - Math.exp(-dt / 130)); m.fov = lerp(m.fov, 1.02 + r.v / 27 * 0.09 + (r.f & 2 ? 0.17 : 0), 1 - Math.exp(-dt / 160)); m.y = lerp(m.y, r.y, 1 - Math.exp(-dt / 90)); m.shake = Math.max(0, (m.shake || 0) - dt / 420);
    const u = s.phase === 'countdown' ? clamp((s.startAt - viewNow() - 700) / 3600) : 0, a = m.h + u * u * 2.5, back = 6 + u * 5, up = 2.75 + u * 3.2, j = m.shake * m.shake * 0.45, X = r.x - Math.sin(a) * back + (Math.random() - 0.5) * j, Z = r.z - Math.cos(a) * back + (Math.random() - 0.5) * j, q = T.where(X, Z, r.i), floor = T.point(q.s).y + kartBank(q.lat, q.c.w) + 1.2;
    return KGL.camera([X, Math.max(m.y + up + (Math.random() - 0.5) * j, floor), Z], [r.x + Math.sin(m.h) * 6.5 * (1 - u), m.y + 1.05, r.z + Math.cos(m.h) * 6.5 * (1 - u)], fov(m.fov), aspect, -r.st * 0.025);
  }
  render(dt) {
    const { gl: { g, prog, empty }, b, drivers, canvas, tagTex } = this.E, { world, lamps, look } = this.W3, time = (performance.now() - this.t0) / 1000, [cols, rows] = this.cells.length ? this.grid : [1, 1], cells = this.cells.length ? this.cells : [{ n: -2, col: 0, row: 0 }];
    const cw = canvas.width / cols, ch = canvas.height / rows, line = cells.length > 1 ? Math.max(1, Math.round(2 * this.k * this.u)) : 0, far = (cells.length > 6 ? 270 : cells.length > 2 ? 340 : 430) * (Stage.quality < 0.7 ? 0.75 : 1), sun = look.sunUnit;
    g.disable(g.SCISSOR_TEST); g.clearColor(0.02, 0.03, 0.09, 1); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); g.enable(g.SCISSOR_TEST);
    // Uniforms constantes de la escena: subidos UNA sola vez por fotograma en vez de repetirse en cada ventana partida.
    g.useProgram(prog.solid.P); { const u = prog.solid.u; g.uniform1f(u.fogD, look.fog); g.uniform3fv(u.skyH, look.skyH); g.uniform3fv(u.sun, sun); g.uniform3fv(u.sunC, look.sunC); g.uniform3fv(u.amb, look.amb); g.uniform3fv(u.gnd, look.gnd); }
    g.useProgram(prog.sky.P); { const u = prog.sky.u; g.uniform1f(u.time, time); g.uniform3fv(u.skyH, look.skyH); g.uniform3fv(u.sun, sun); g.uniform3fv(u.skyZ, look.skyZ); g.uniform3fv(u.glow, look.glow); g.uniform3fv(u.hillA, look.hillA); g.uniform3fv(u.hillB, look.hillB); g.uniform1f(u.stars, look.stars); g.uniform1f(u.aurora, look.aurora); }
    g.useProgram(prog.dot.P); { const u = prog.dot.u; g.uniform1f(u.fogD, look.fog); }
    g.useProgram(prog.tag.P); { const u = prog.tag.u; g.uniform1f(u.rows, this.people.length); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, tagTex); }
    g.useProgram(prog.fall.P); { const u = prog.fall.u; g.uniform1f(u.time, time); }
    const solidList = [b.body, b.wheel, b.gift, b.coal, b.ball, ...drivers];
    const use = (p, cam) => {
      g.useProgram(p.P); const { u } = p;
      if (u.VP) g.uniformMatrix4fv(u.VP, false, cam.VP);
      if (u.eye) g.uniform3fv(u.eye, cam.eye);
      if (u.R) {
        _kR[0] = cam.r[0] * cam.tx; _kR[1] = cam.r[1] * cam.tx; _kR[2] = cam.r[2] * cam.tx;
        _kU[0] = cam.u[0] * cam.ty; _kU[1] = cam.u[1] * cam.ty; _kU[2] = cam.u[2] * cam.ty;
        g.uniform3fv(u.R, _kR); g.uniform3fv(u.U, _kU);
      }
      return u;
    };
    const snowPts = cells.length > 6 ? 220 : 420;
    for (const c of cells) {
      const x = Math.round(c.col * cw) + line, w = Math.round((c.col + 1) * cw) - line - x, y = Math.round((rows - 1 - c.row) * ch) + line, h = Math.round((rows - c.row) * ch) - line - y;
      g.viewport(x, y, w, h); g.scissor(x, y, w, h); const cam = this.look(c, dt, w / h);
      g.disable(g.BLEND); g.depthMask(true);
      let u = use(prog.solid, cam);
      g.uniform1f(u.near, this.cells.length ? 5.4 : 0.01); for (let i = 0; i < solidList.length; i++) solidList[i].draw();
      g.uniform1f(u.near, 0); world.draw(cam, far);
      u = use(prog.sky, cam); g.uniform3fv(u.F, cam.f); g.bindVertexArray(empty); g.drawArrays(g.TRIANGLES, 0, 3);
      g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.depthMask(false);
      use(prog.dot, cam); lamps.draw(); b.dots.draw();
      if (this.s.phase !== 'setup') { u = use(prog.tag, cam); g.uniform1f(u.me, c.n < 0 ? (this.s.phase === 'playing' || this.s.phase === 'countdown' ? this.star() : -1) : c.n); g.uniform1f(u.px, 0.0125 * Math.max(1, cam.ty / 0.6)); b.tags.draw(); }
      u = use(prog.fall, cam); g.uniform3fv(u.ahead, cam.f); g.uniform1f(u.size, h * 0.11); g.bindVertexArray(empty); g.drawArrays(g.POINTS, 0, snowPts);
    }
    g.bindVertexArray(null); g.depthMask(true);
  }

  // ---------- Mapa, reloj y avisos ----------
  panel(dt) {
    const now = performance.now(), vNow = viewNow(), { s } = this;
    for (const c of this.cells) {
      if (c.until && vNow > c.until) { c.until = 0; c.msg.className = 'kv-msg'; }
      const k = this.snap.k[c.n]; if (k && k[7] & 16) this.say(c.n, '¡Al revés!', 400, 'bad');
    }
    if (this.solo && now > (this.nextHud || 0)) { this.nextHud = now + 300; this.hud(); }
    if (this.clock && now > (this.nextClock || 0)) {
      this.nextClock = now + 100; const left = Math.ceil((s.endAt - vNow) / 1000), show = s.phase === 'playing' && s.endAt && left > 0 && (this.tail || left <= 25);
      this.clock.hidden = !show; if (show) this.clock.textContent = `¡Quedan ${left} s!`;
    }
    if (this.map && now >= this._nextMapAt) { this._nextMapAt = now + 33; this.drawMap(); }
  }
  drawMap() {
    const c = this.map;
    if (this.sized === 'hidden') return;
    if (!this.sized) {
      const r = c.getBoundingClientRect();
      if (!r.width || !r.height) { this.sized = 'hidden'; return; }
      this.sized = true; this.mk = Math.min(2, devicePixelRatio || 1); c.width = r.width * this.mk; c.height = r.height * this.mk;
      this._mctx = c.getContext('2d');
      this.mapBack = layer(r.width, r.height, this.mk, x => { this.mapAt = this.fit(r.width, r.height, 16); this.path(x, this.mapAt, r.width, 1); });
      this.mw = r.width; this.mh = r.height;
    }
    const x = this._mctx, f = this.mapAt; x.setTransform(this.mk, 0, 0, this.mk, 0, 0); x.clearRect(0, 0, this.mw, this.mh); x.drawImage(this.mapBack, 0, 0, this.mw, this.mh);
    this.dots(x, f, clamp(Math.min(this.mw, this.mh) * 0.032, 4, 11));
  }
  fit(W, H, pad) { const xs = this.T.S.map(q => q.x), zs = this.T.S.map(q => q.z), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...zs), d = Math.max(...zs), k = Math.min((W - pad * 2) / (b - a), (H - pad * 2) / (d - c)); return { k, ox: W / 2 - (a + b) / 2 * k, oy: H / 2 - (c + d) / 2 * k }; }
  path(x, f, W) {
    const S = this.T.S, go = () => { x.beginPath(); S.forEach((q, i) => (i ? x.lineTo(f.ox + q.x * f.k, f.oy + q.z * f.k) : x.moveTo(f.ox + q.x * f.k, f.oy + q.z * f.k))); x.closePath(); }; x.lineJoin = 'round';
    for (const [w, c] of [[Math.max(9, 17 * f.k), 'rgba(6,10,30,.75)'], [Math.max(5.5, 13 * f.k), '#f2f6ff']]) { go(); x.lineWidth = w; x.strokeStyle = c; x.stroke(); }
    const s = S[0], n = Math.max(5, 9 * f.k); x.strokeStyle = '#d3283a'; x.lineWidth = Math.max(2.5, 3 * f.k); x.beginPath(); x.moveTo(f.ox + s.x * f.k + s.tz * n, f.oy + s.z * f.k - s.tx * n); x.lineTo(f.ox + s.x * f.k - s.tz * n, f.oy + s.z * f.k + s.tx * n); x.stroke();
  }
  dots(x, f, R) { [...this.people].sort((a, b) => b.place - a.place).forEach(p => { const r = this.r[p.n]; if (p.gone || !r) return; const px = f.ox + r.x * f.k, py = f.oy + r.z * f.k; dot(x, px, py, R * 1.25, p.bot ? 'rgba(20,24,50,.7)' : '#fff'); dot(x, px, py, R, runnerColor(p.color)); }); }
  // Sin 3D: el circuito entero desde arriba.
  flat(x) {
    const { W, H, u } = this, key = `${W}x${H}|${this.k}`; if (!this.back2 || this.back2.key !== key) { this.at2 = this.fit(W - 380 * u, H, 90 * u); this.back2 = { key, c: layer(W, H, this.k, q => { q.fillStyle = '#dfe8fb'; q.fillRect(0, 0, W, H); const r = seeded(9); for (let i = 0; i < 120; i++) { const px = r() * W, py = r() * H, wx = (px - this.at2.ox) / this.at2.k, wz = (py - this.at2.oy) / this.at2.k, n = this.T.where(wx, wz); if (Math.hypot(n.c.x - wx, n.c.z - wz) > n.c.w + 10) drawPine(q, px, py, (40 + r() * 40) * u, '#2b6b4a', 'rgba(255,255,255,.7)'); } this.path(q, this.at2, W); }) }; }
    x.drawImage(this.back2.c, 0, 0, W, H); const f = this.at2, now = viewNow();
    this.T.boxes.forEach((b, i) => { if (now > this.boxes[i]) { x.font = `${20 * u}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('🎁', f.ox + b.x * f.k, f.oy + b.z * f.k); } });
    for (const [, a, b] of this.snap.c) dot(x, f.ox + a * f.k, f.oy + b * f.k, 7 * u, '#23222b'); for (const [, a, b] of this.snap.b) dot(x, f.ox + a * f.k, f.oy + b * f.k, 7 * u, '#fff');
    this.people.forEach(p => { const r = this.r[p.n]; if (p.gone || !r) return; const px = f.ox + r.x * f.k, py = f.oy + r.z * f.k, q = 20 * u; x.save(); x.translate(px, py); x.rotate(-r.h); x.fillStyle = runnerColor(p.color); x.strokeStyle = '#20131c'; x.lineWidth = 3 * u; x.beginPath(); x.moveTo(0, q * 1.5); x.lineTo(q * 0.9, -q); x.lineTo(-q * 0.9, -q); x.closePath(); x.fill(); x.stroke(); x.restore(); x.save(); x.translate(px, py); x.scale(q * 0.75, q * 0.75); drawHead(x, p.look); x.restore(); outlined(x, p.name, px, py - q * 1.9, 18 * u, '#fff'); });
  }
}
