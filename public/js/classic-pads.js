// Mandos de los clásicos para todos a la vez: Bingo, Serpientes, Hundir la flota y Stop.

// ---------- BINGO ----------
PADS.bingo = {
  panel: true, free: true,
  start(d) {
    this.d = d; this.marks = new Set(d.marks); this.balls = [...d.balls]; this.stage = d.stage;
    this.won = false; this.sung = false; this.note = ''; this.pausedUntil = d.pausedUntil || 0;
    this.pending = null; this.revealTimer = 0; this.singTimer = 0; this.pauseTimer = 0; this.noteTimer = 0;
  },
  mount(box) {
    this.box = box; box.className = 'p-bingo'; this.auto = localStorage.getItem('bingoAuto') === '1';
    box.innerHTML = `<div class="b-top"><div class="b-ball" id="bBall"></div><div class="b-past" id="bPast"></div></div><div class="b-card">${this.d.card.map((r, i) => `<div class="b-row" data-r="${i}">${r.map(n => `<button data-n="${n}">${n}</button>`).join('')}</div>`).join('')}</div><button class="b-sing" id="bSing"></button><button class="b-auto" id="bAuto"></button>`;
    box.querySelectorAll('[data-n]').forEach(b => onPress(b, () => this.tap(+b.dataset.n, b)));
    onPress($('bSing'), () => this.sing()); onPress($('bAuto'), () => { this.auto = !this.auto; localStorage.setItem('bingoAuto', this.auto ? '1' : '0'); buzz(10); this.balls.forEach(n => this.autoMark(n)); this.paint(); });
    const rolling = this.balls.length && Clock.now() < this.d.showAt;
    const pending = rolling ? this.balls.at(-1) : null;
    this.out = new Set(rolling ? this.balls.slice(0, -1) : this.balls);
    this.ball(rolling ? this.balls.at(-2) : this.balls.at(-1));
    if (this.auto) this.balls.forEach(n => this.autoMark(n));
    if (pending !== null) this.reveal(pending, this.d.showAt);
    if (this.pausedUntil > Clock.now()) this.waitPause(this.pausedUntil);
    this.paint();
  },
  stop() {
    cancelPadTimer(this.revealTimer); cancelPadTimer(this.singTimer); cancelPadTimer(this.pauseTimer); cancelPadTimer(this.noteTimer);
    this.revealTimer = this.singTimer = this.pauseTimer = this.noteTimer = 0; this.pending = null;
    this.note = ''; this.pausedUntil = 0; this.box = null;
  },
  reveal(n, showAt) {
    if (this.pending === n && this.revealTimer) return;
    if (this.pending !== null && this.pending !== n && this.out) this.out.add(this.pending);
    cancelPadTimer(this.revealTimer); this.pending = n;
    this.revealTimer = padAt(showAt, () => {
      this.revealTimer = 0; this.pending = null;
      if (!this.box || this.out.has(n)) return;
      this.out.add(n); this.ball(n);
      if (this.has(n)) { buzz(20); if (this.auto) padAfter(1300, () => this.autoMark(n)); }
      this.paint();
    });
  },
  waitPause(until) {
    this.pausedUntil = until || 0; cancelPadTimer(this.pauseTimer); this.pauseTimer = 0;
    if (this.pausedUntil > Clock.now()) this.pauseTimer = padAt(this.pausedUntil + 20, () => { this.pauseTimer = 0; this.paint(); });
  },
  ball(n) {
    if (!this.box) return; const el = $('bBall'), c = n ? ['#e5484d', '#f08a24', '#e0b012', '#3fae55', '#17a589', '#2d8fe0', '#5a68e6', '#a24ad8', '#dd4a9b'][Math.min(8, n / 10 | 0)] : '#33466e';
    const shown = this.out ? this.balls.filter(q => this.out.has(q)) : this.balls;
    el.style.setProperty('--c', c); el.innerHTML = `<span>${n || '?'}</span>`; if (n) el.animate([{ transform: 'scale(.5) rotate(-40deg)' }, { transform: 'scale(1.12)' }, { transform: 'none' }], { duration: 320 });
    $('bPast').innerHTML = `<small>${n ? `Bola ${shown.length}` : 'Ahora sale la primera'}</small><div>${shown.slice(0, -1).slice(-4).reverse().map(q => `<i>${q}</i>`).join('')}</div>`;
  },
  tap(n, b) {
    if (this.marks.has(n)) return;
    if (!this.out.has(n)) { buzz(60); b.animate([{ transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], { duration: 160 }); return; }
    this.mark(n); buzz(14);
  },
  mark(n) { this.marks.add(n); send({ type: 'mark', n }); this.paint(); },
  has(n) { return this.d.card.some(r => r.includes(n)); },
  autoMark(n) { if (this.auto && this.has(n) && !this.marks.has(n) && this.out?.has(n)) this.mark(n); },
  rows() { return this.d.card.filter(r => r.every(n => this.marks.has(n))).length; },
  sing() {
    const p = this.d.prizes[this.stage]; if (!p || this.sung || Clock.now() < this.pausedUntil) return;
    if (this.rows() < p.rows) { buzz(60); $('bSing').animate([{ transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }], { duration: 180 }); return; }
    this.sung = true; send({ type: 'claim' }); buzz([40, 30, 80]); pulse('#ffd166', 300); this.paint();
    cancelPadTimer(this.singTimer); this.singTimer = padAfter(1600, () => { this.singTimer = 0; if (this.sung) { this.sung = false; this.paint(); } });
  },
  paint() {
    if (!this.box) return; const p = this.d.prizes[this.stage], ready = p && this.rows() >= p.rows, paused = Clock.now() < this.pausedUntil;
    const shown = this.out ? this.balls.filter(q => this.out.has(q)) : this.balls, old = new Set(shown.slice(0, -3));
    this.box.querySelectorAll('[data-n]').forEach(b => { const n = +b.dataset.n; b.classList.toggle('on', this.marks.has(n)); b.classList.toggle('miss', !this.marks.has(n) && old.has(n)); });
    this.box.querySelectorAll('.b-row').forEach((r, i) => r.classList.toggle('full', this.d.card[i].every(n => this.marks.has(n))));
    const s = $('bSing'), left = p ? this.d.card.map(r => r.filter(n => !this.marks.has(n)).length).sort((a, b) => a - b).slice(0, p.rows).reduce((a, b) => a + b, 0) : 0;
    s.className = `b-sing ${ready && !this.sung && !paused ? 'ready' : ''}`; s.disabled = paused;
    s.innerHTML = this.note ? this.note : !p ? '¡Se acabó!' : this.sung ? '¡Cantado!' : `<b>¡${p.name.toUpperCase()}!</b><small>${ready ? (paused ? 'Espera un momento…' : p.name === 'Bingo' ? 'Cántalo ya' : 'Cántala ya') : left === 1 ? 'Te falta 1 número' : `Te faltan ${left} números`}</small>`;
    $('bAuto').textContent = this.auto ? '🪄 Se tacha solo: sí' : '🪄 Se tacha solo: no'; $('bAuto').classList.toggle('on', this.auto);
  },
  event(e) {
    if (e.type === 'ball') {
      if (!this.balls.includes(e.n)) this.balls.push(e.n);
      this.d.showAt = e.showAt;
      this.reveal(e.n, e.showAt);
    } else if (e.type === 'prize') {
      cancelPadTimer(this.singTimer); this.singTimer = 0; cancelPadTimer(this.noteTimer);
      this.stage = e.stage; this.sung = false; this.waitPause(e.pausedUntil || 0);
      this.note = `<b>${e.mine ? `¡${e.name} tuya!` : `${e.name}`}</b><small>${e.mine ? `+${e.points} puntos` : `para ${esc(e.names.join(' y '))}`}</small>`.replace('Bingo tuya', 'Bingo tuyo');
      if (e.mine) { buzz([40, 40, 40, 40, 160]); pulse('#ffd166', 500); } else buzz(40);
      this.paint(); this.noteTimer = padAfter(3300, () => { this.noteTimer = 0; this.note = ''; this.paint(); });
    }
  },
};

// ---------- SERPIENTES ----------
// Se maneja de las dos formas a la vez: tocando las flechas o deslizando el dedo por cualquier parte.
//  - Un toque cuenta según hacia qué lado del centro cae. Si la serpiente va en horizontal, arriba y abajo mandan
//    más (son los únicos giros que valen), así que no hace falta afinar en las esquinas.
//  - Al deslizar cuenta hacia dónde va el dedo, no dónde está. Cada giro empieza a medir de nuevo.
//  - A quien se maneja deslizando se le nota en dos toques: desde ahí, apoyar el dedo ya no gira.
//  - Cada dedo va por su cuenta: con dos pulgares no se pierde ningún toque.
const SNAKE_SWIPE = 20, SNAKE_FLICK = 260; // píxeles para contar como deslizamiento y ms en que aún corrige al toque
PADS.serpientes = {
  panel: true, free: true, swipes: 0,
  start(d) { this.points = d.points; this.until = 0; this.d = d; this.alive = d.alive !== false; this.dir = d.dir ?? 0; this.want = null; this.fingers = new Map(); },
  heading() { return this.want && (this.d.dir === undefined || performance.now() - this.want.at < 400) ? this.want.d : this.dir; },
  // Hacia dónde apunta (dx, dy), dando ventaja a los giros de verdad.
  side(dx, dy) {
    const flat = this.heading() % 2 === 0, k = 0.62, upDown = flat ? Math.abs(dy) > Math.abs(dx) * k : Math.abs(dy) * k > Math.abs(dx);
    return upDown ? (dy > 0 ? 1 : 3) : dx > 0 ? 0 : 2;
  },
  turn(d, redo) {
    send({ type: 'turn', d, t: Clock.now(), ...(redo ? { redo: true } : {}) });
    if (d !== this.heading()) buzz(10);
    this.want = { d, at: performance.now() }; this.light(d);
  },
  light(on = -1) { this.box?.querySelectorAll('svg').forEach(a => { a.classList.toggle('on', +a.dataset.d === on); a.classList.toggle('now', +a.dataset.d === this.dir); }); },
  drop() { this.fingers?.clear(); this.light(); },
  mount(box) {
    this.box = box; box.className = 'p-snake'; box.style.setProperty('--c', runnerColor(me.color)); if (this.d.teams) box.classList.add('t' + me.team); if (!this.alive) box.classList.add('dead');
    const arrow = d => `<svg viewBox="0 0 100 100" class="a${d}" data-d="${d}"><path d="M50 16 84 60H62v22H38V60H16Z"/></svg>`;
    box.innerHTML = `<div class="s-top">${avatarImg(me)}<b id="sPts">${this.points}</b><small>puntos</small></div><div class="s-pad" id="sPad">${[0, 1, 2, 3].map(arrow).join('')}<i>${avatarImg(me)}</i></div><p id="sTxt">${!this.alive ? 'Reapareciendo…' : Mini.on ? 'Toca las flechas o desliza' : 'Mira la tele. Toca las flechas o desliza'}</p>`;
    this.fingers = new Map(); this.light();
    // El lado del toque respecto al centro de la cruceta; nada si cae en el centro o muy lejos (ahí solo se desliza).
    const spot = e => {
      const r = $('sPad').getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2, len = Math.hypot(dx, dy);
      return len < r.width * 0.09 || len > r.width * 1.05 ? null : this.side(dx, dy);
    };
    this._onBlur = () => this.drop(); this._onVis = () => { if (document.hidden) this.drop(); };
    addEventListener('blur', this._onBlur); document.addEventListener('visibilitychange', this._onVis);
    box.onpointerdown = e => {
      e.preventDefault(); if (window.gamePaused || !this.alive) return;
      try { box.setPointerCapture(e.pointerId); } catch {}
      const f = { x: e.clientX, y: e.clientY, at: performance.now(), moved: false, d: null, was: this.want }; this.fingers.set(e.pointerId, f);
      if (this.swipes < 2) { f.d = spot(e); if (f.d !== null) this.turn(f.d); }
    };
    box.onpointermove = e => {
      const f = this.fingers.get(e.pointerId); if (!f || window.gamePaused || !this.alive) return;
      const dx = e.clientX - f.x, dy = e.clientY - f.y; if (Math.hypot(dx, dy) < SNAKE_SWIPE) return;
      const first = !f.moved, quick = performance.now() - f.at < SNAKE_FLICK, fixing = first && quick && f.d !== null;
      if (fixing) this.want = f.was; // el toque de apoyo no contaba: se mide con el rumbo de antes
      const d = this.side(dx, dy);
      f.x = e.clientX; f.y = e.clientY; f.moved = true;
      if (first && quick) this.swipes = Math.min(3, this.swipes + 1);
      if (d !== f.d && (fixing || d !== this.heading())) this.turn(d, fixing);
      f.d = d;
    };
    const lift = (e, tap) => {
      const f = this.fingers.get(e.pointerId); if (!f) return; this.fingers.delete(e.pointerId);
      if (tap && !f.moved && this.alive && !window.gamePaused) {
        if (this.swipes >= 2) { const d = spot(e); if (d !== null) this.turn(d); }
        this.swipes = Math.max(0, this.swipes - 1);
      }
      if (!this.fingers.size) this.light();
    };
    box.onpointerup = e => lift(e, true); box.onpointercancel = box.onlostpointercapture = e => lift(e, false);
  },
  onPause(on) { if (on) this.drop(); },
  stop() { if (this._onBlur) removeEventListener('blur', this._onBlur); if (this._onVis) document.removeEventListener('visibilitychange', this._onVis); this._onBlur = this._onVis = null; this.fingers?.clear(); this.box?.style.removeProperty('--c'); },
  say(text, cls = '') { if ($('sTxt')) { $('sTxt').textContent = text; $('sTxt').className = cls; } },
  event(e) {
    if ('points' in e) { this.points = e.points; if ($('sPts')) $('sPts').textContent = e.points; }
    if (e.type === 'eat') { buzz(e.k === 2 ? [20, 20, 60] : 12); if (e.k === 2) { pulse('#ffd166', 260); this.say('⭐ ¡Estrella! +30', 'good'); } }
    if (e.type === 'kill') { buzz([20, 30, 50]); pulse('#57e38d', 260); this.say(`${e.name} ha chocado contra ti: +20`, 'good'); }
    if (e.type === 'dead') { this.alive = false; this.drop(); buzz([120, 40, 120]); pulse('#ff4d5e', 320); this.box?.classList.add('dead'); this.say(e.by ? `¡Has chocado contra ${e.by}!` : '¡Te has chocado!', 'bad'); }
    if (e.type === 'dir') { this.dir = e.d; this.light(this.fingers.size && this.want ? this.want.d : -1); }
    if (e.type === 'spawn') { this.alive = true; this.dir = e.d ?? 0; this.want = null; this.drop(); this.box?.classList.remove('dead'); buzz(30); this.say('¡Vuelves a jugar!'); }
  },
};

// ---------- HUNDIR LA FLOTA ----------
PADS.flota = {
  panel: true, free: true,
  start(d) { this.d = d; this.aim = [...(d.aim || [])]; this.mates = d.mates || []; this.note = null; this.bar = 0; this.resTimer = 0; this.dragId = null; },
  mount(box) {
    this.box = box; box.className = 'p-fleet'; box.innerHTML = '<div class="b-head" id="fHead"></div><div class="time"><i id="fTime"></i></div><div class="f-sea"><canvas id="fSea"></canvas><div class="f-note" id="fNote"></div></div><div class="f-low"><canvas id="fHome"></canvas><button id="fMove" class="btn ghost big">🔀 Moverlo</button><button id="fFire" class="btn big"></button></div>';
    const c = $('fSea'); this.dragId = null;
    let seaRect = null;
    const cell = (e, r) => { if (!r || !r.width || !r.height) return -1; const n = this.d.sea.n, x = clamp(Math.floor((e.clientX - r.left) / r.width * n), 0, n - 1), y = clamp(Math.floor((e.clientY - r.top) / r.height * n), 0, n - 1); return y * n + x; };
    const set = (q, first) => {
      if (q < 0 || !this.can(q)) { if (first && q >= 0) buzz(50); return; }
      if (first) { if (this.aim.includes(q)) return; this.aim.push(q); while (this.aim.length > this.d.quota) this.aim.shift(); } else { if (this.aim.includes(q)) return; this.aim[this.aim.length - 1] = q; }
      buzz(8); send({ type: 'aim', cells: this.aim }); this.draw(); this.buttons();
    };
    const drop = () => { this.dragId = null; };
    this._onBlur = drop; this._onVis = () => { if (document.hidden) drop(); };
    addEventListener('blur', this._onBlur); document.addEventListener('visibilitychange', this._onVis);
    c.onpointerdown = e => { if (window.gamePaused || this.d.step !== 'aim' || this.d.locked || e.isPrimary === false) return; seaRect = c.getBoundingClientRect(); if (!seaRect.width || !seaRect.height) return; e.preventDefault(); this.dragId = e.pointerId; try { c.setPointerCapture(this.dragId); } catch {} set(cell(e, seaRect), true); };
    c.onpointermove = e => { if (window.gamePaused) return; if (e.pointerId === this.dragId && this.d.step === 'aim' && !this.d.locked && this.aim.length && seaRect) { set(cell(e, seaRect), false); } };
    c.onpointerup = c.onpointercancel = c.onlostpointercapture = e => { if (e.pointerId === this.dragId) drop(); };
    onPress($('fFire'), () => { if (this.d.step === 'place' && !this.d.ready) { this.d.ready = true; send({ type: 'ready' }); buzz(20); } else if (this.d.step === 'aim' && this.aim.length && !this.d.locked) { this.d.locked = true; send({ type: 'fire' }); buzz([30, 20, 60]); pulse('#ff8a3d', 260); } this.render(); });
    onPress($('fMove'), () => { if (this.d.step === 'place' && !this.d.ready) { send({ type: 'move' }); buzz(12); } });
    this.fit = () => { this.size(); this.draw(); }; addEventListener('resize', this.fit);
    if (window.ResizeObserver) { this.ro = new ResizeObserver(() => this.fit()); this.ro.observe(box.querySelector('.f-sea')); }
    this.size(); this.render();
  },
  onPause(on) { if (on) this.dragId = null; },
  stop() { if (this._onBlur) removeEventListener('blur', this._onBlur); if (this._onVis) document.removeEventListener('visibilitychange', this._onVis); this._onBlur = this._onVis = null; this.dragId = null; cancelPadTimer(this.resTimer); this.resTimer = 0; if (this.fit) removeEventListener('resize', this.fit); this.fit = null; this.ro?.disconnect(); this.ro = null; },
  size() {
    if (!this.box) return;
    const b = this.box.querySelector('.f-sea'); if (!b) return;
    const r = b.getBoundingClientRect(), s = Math.floor(Math.min(r.width, r.height)), k = Math.min(window.LOW_POWER ? 1.25 : 2, devicePixelRatio || 1); if (s <= 0) return;
    for (const [id, z] of [['fSea', s], ['fHome', 104]]) { const c = $(id); if (!c) continue; const w = Math.round(z * k); if (c.width !== w) { c.style.width = c.style.height = z + 'px'; c.width = c.height = w; } }
  },
  own() { return this.d.sea.own.flatMap(s => s.cells); },
  can(q) { return !this.d.sea.shots.some(([c]) => c === q) && !this.own().includes(q); },
  name(c) { const n = this.d.sea.n; return 'ABCDEFGHIJKLMNOP'[c % n] + ((c / n | 0) + 1); },
  render() {
    if (!this.box) return; const d = this.d, solo = !d.teams;
    const [a, b] = d.step === 'place' ? [d.ready ? '¡Escondido!' : 'Aquí está tu barco', d.ready ? 'Espera a los demás' : 'Que nadie mire tu móvil'] : d.step === 'aim' ? [d.locked ? '¡Disparado!' : d.quota > 1 ? `Elige ${d.quota} casillas` : '¿Dónde disparas?', d.locked ? 'Mira la tele cuando estén todos' : solo ? 'Tu barco está en este mismo mar' : 'Mar del otro equipo'] : d.step === 'fire' ? ['¡Fuego!', 'Mira la tele'] : ['Hundir la flota', 'Mira la tele'];
    $('fHead').className = `b-head ${d.step === 'aim' && !d.locked ? 'mine' : ''}`; $('fHead').innerHTML = `<b>${a}</b><small>${d.round ? `Ronda ${d.round} · ` : ''}${b}${d.points ? ` · ${d.points} pts` : ''}</small>`;
    if (d.step === 'fire') { this.bar = 0; const t = $('fTime'); if (t) { t.getAnimations().forEach(q => q.cancel()); t.style.transform = 'scaleX(0)'; } }
    else if (d.until !== this.bar) { this.bar = d.until; runBar($('fTime'), d.until, Math.max(1, d.until - Clock.now())); }
    this.buttons(); this.draw();
  },
  buttons() {
    const d = this.d, f = $('fFire'); if (!f) return; $('fMove').style.display = d.step === 'place' ? '' : 'none'; $('fHome').style.display = d.home && d.step !== 'place' ? '' : 'none';
    f.disabled = d.step === 'place' ? d.ready : d.step !== 'aim' || d.locked || !this.aim.length; f.textContent = d.step === 'place' ? '✅ ¡Listo!' : this.aim.length ? `🔥 ¡FUEGO! ${this.aim.map(c => this.name(c)).join(' ')}` : '🎯 Toca una casilla';
  },
  paintSea(c, n, { shots = [], ships = [], aims = [], mates = [], big }) {
    const x = c.getContext('2d'), W = c.width, g = W / n; const w = x.createLinearGradient(0, 0, W * 0.3, W); w.addColorStop(0, '#2f93c9'); w.addColorStop(1, '#0f4a86'); x.fillStyle = w; x.fillRect(0, 0, W, W);
    x.strokeStyle = 'rgba(230,246,255,.34)'; x.lineWidth = Math.max(1, W / 500); x.beginPath(); for (let i = 1; i < n; i++) { x.moveTo(i * g, 0); x.lineTo(i * g, W); x.moveTo(0, i * g); x.lineTo(W, i * g); } x.stroke();
    for (const s of ships) { x.globalAlpha = s.dim ? 0.5 : 1; putPadShip(x, s.cells, n, g, s.sunk ? '#59606f' : s.color, s.sunk); } x.globalAlpha = 1;
    if (big) for (const q of aims) { x.fillStyle = 'rgba(255,209,102,.2)'; x.fillRect(q % n * g, 0, g, W); x.fillRect(0, (q / n | 0) * g, W, g); }
    for (const [q, hit] of shots) { const px = (q % n + 0.5) * g, py = ((q / n | 0) + 0.5) * g; if (hit) { dot(x, px, py, g * 0.36, '#ff5a2e'); dot(x, px, py - g * 0.02, g * 0.23, '#ffc23d'); dot(x, px, py, g * 0.1, '#fff6cf'); } else { dot(x, px, py, g * 0.17, 'rgba(255,255,255,.85)'); } }
    for (const q of mates) { x.strokeStyle = TEAM[me.team].light; x.lineWidth = g * 0.09; x.setLineDash([g * 0.16, g * 0.12]); x.strokeRect(q % n * g + g * 0.12, (q / n | 0) * g + g * 0.12, g * 0.76, g * 0.76); x.setLineDash([]); }
    for (const q of aims) { const px = (q % n + 0.5) * g, py = ((q / n | 0) + 0.5) * g; x.strokeStyle = '#ffd166'; x.lineWidth = g * 0.1; x.beginPath(); x.arc(px, py, g * 0.32, 0, TAU); x.stroke(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; x.beginPath(); x.moveTo(px + Math.cos(a) * g * 0.2, py + Math.sin(a) * g * 0.2); x.lineTo(px + Math.cos(a) * g * 0.48, py + Math.sin(a) * g * 0.48); x.stroke(); } }
  },
  draw() {
    const d = this.d, c = $('fSea'); if (!c || !this.box) return; const color = runnerColor(me.color);
    const mineSolo = d.sea.own.map(s => ({ ...s, color })), sunk = d.sea.ships.filter(s => s.cells && s.sunk).map(s => ({ cells: s.cells, sunk: true, color: '#59606f' }));
    if (d.step === 'place' && d.home) this.paintSea(c, d.home.n, { ships: d.home.ships.map(s => ({ ...s, color, dim: !s.mine })) });
    else this.paintSea(c, d.sea.n, { shots: d.sea.shots, ships: [...sunk, ...mineSolo.filter(s => !s.sunk)], aims: this.aim, mates: this.mates, big: d.step === 'aim' && !d.locked });
    if (d.home && d.step !== 'place') this.paintSea($('fHome'), d.home.n, { ships: d.home.ships.map(s => ({ ...s, color, dim: !s.mine && !s.sunk })), shots: d.home.shots.map(q => [q, d.home.ships.some(s => s.cells.includes(q))]) });
  },
  event(e) {
    if (e.type === 'sync') {
      cancelPadTimer(this.resTimer); this.resTimer = 0;
      const step = this.d.step; this.d = e; this.aim = [...e.aim]; this.mates = e.mates;
      if (this.box) { if (e.step !== step && $('fNote')) $('fNote').className = 'f-note'; this.render(); if (e.step === 'aim' && step !== 'aim') buzz(20); }
    }
    if (e.type === 'mates') { this.mates = e.aims; this.draw(); }
    if (e.type === 'result') {
      cancelPadTimer(this.resTimer);
      this.d.step = 'fire'; this.d.locked = true; this.render();
      this.resTimer = padAt(e.showAt, () => {
        this.resTimer = 0; if (this.d.step !== 'fire') return;
        const n = $('fNote'); if (!n) return; this.d.points = e.points; this.render();
        const a = e.sinks ? '💥 ¡Hundido!' : e.hits ? `💥 ¡Tocado!${e.hits > 1 ? ` x${e.hits}` : ''}` : e.fired ? '🌊 Agua' : '⏱️ No has disparado', won = e.hits * 10 + e.sinks * 20;
        const hitMe = e.afloat ? (e.hits ? 'A tu barco también le han dado' : 'A tu barco le han dado') : '¡Te han hundido! Sigues disparando';
        n.innerHTML = `<b>${a}</b>${won ? `<span>+${won} puntos</span>` : ''}${e.lost ? `<small>${hitMe}</small>` : ''}`; n.className = `f-note on ${e.hits ? 'good' : ''}`;
        if (e.hits) { buzz([30, 30, 90]); pulse('#ffd166', 300); } else if (e.lost) buzz([120, 40, 120]);
      });
    }
  },
};
// Barco sencillo para el móvil (la tele usa uno más detallado).
function putPadShip(x, cells, n, g, color, sunk) {
  const c = cells[0], down = cells.length > 1 && cells[1] - c === n, L = cells.length * g; x.save(); x.translate((c % n) * g + (down ? g : 0), (c / n | 0) * g); if (down) x.rotate(Math.PI / 2);
  const hull = (e, f) => { x.fillStyle = f; x.beginPath(); x.moveTo(e, g * 0.26 + e * 0.4); x.quadraticCurveTo(e, e + g * 0.12, g * 0.3, g * 0.12 + e); x.lineTo(L - g * 0.6, g * 0.12 + e); x.quadraticCurveTo(L - g * 0.2, g * 0.14 + e, L - e, g * 0.5); x.quadraticCurveTo(L - g * 0.2, g * 0.86 - e, L - g * 0.6, g * 0.88 - e); x.lineTo(g * 0.3, g * 0.88 - e); x.quadraticCurveTo(e, g * 0.88 - e, e, g * 0.74 - e * 0.4); x.closePath(); x.fill(); };
  hull(g * 0.05, 'rgba(0,10,30,.55)'); hull(g * 0.09, color); hull(g * 0.2, sunk ? '#7a6a5a' : '#f3dcb0'); x.fillStyle = sunk ? '#4a4a55' : '#d8324a'; x.beginPath(); x.roundRect(L / 2 - g * 0.3, g * 0.34, g * 0.6, g * 0.32, g * 0.08); x.fill(); x.restore();
}

// ---------- STOP ----------
// Un solo campo arriba del todo, que va pasando de categoría: así el teclado no tapa nada ni se cierra.
PADS.stop = {
  panel: true, free: true,
  start(d) { this.d = d; this.openTimer = 0; this.shutTimer = 0; },
  mount(box) { this.box = box; box.className = 'p-stop'; this.key = ''; this.render(); },
  stop() { cancelPadTimer(this.openTimer); cancelPadTimer(this.shutTimer); this.openTimer = this.shutTimer = 0; },
  render() {
    const d = this.d, key = d.step + d.round + '|' + d.cat; if (!this.box) return; if (key === this.key) return this.update(); this.key = key;
    ({ write: () => this.write(), review: () => this.review(), tally: () => this.tally(), table: () => this.table() }[d.step] || (() => this.msg('<h1>Stop</h1><p>Ahora sale la letra</p>')))();
  },
  msg(html, cls = '') { document.activeElement?.blur(); this.box.innerHTML = `<div class="msg ${cls}">${html}</div>`; },
  update() { if (this.d.step !== 'review') return; if (this.d.until !== this.until) this.time(); this.list(); },
  time() { this.until = this.d.until; runBar($('tBar'), this.d.until, this.d.until - this.d.from); },
  write() {
    const d = this.d; this.mine = d.cats.map((_, k) => d.answers?.[k] || ''); this.k = Math.max(0, d.cats.findIndex((_, k) => !this.good(k))); this.called = !!d.caller;
    this.box.innerHTML = `<div class="t-top"><div class="t-let" id="tLet">?</div><div class="t-mid"><p id="tMsg">Letra ${d.round} de ${d.total}</p><div class="time"><i id="tBar"></i></div></div></div><div class="t-cats">${d.cats.map(([e], k) => `<button data-k="${k}" aria-label="${esc(d.cats[k][1])}">${e}<u></u></button>`).join('')}</div><form id="tForm"><label id="tLab" for="tIn"></label><div><input id="tIn" maxlength="24" autocomplete="off" autocorrect="off" autocapitalize="sentences" spellcheck="false" enterkeyhint="next" disabled><button type="button" class="btn" aria-label="Siguiente">➜</button></div></form><button class="btn big t-stop" id="tStop" disabled>✋ ¡STOP!</button><div class="t-list" id="tAll"></div>`;
    $('tIn').value = this.mine[this.k] || '';
    const go = k => { this.k = k; const i = $('tIn'); i.value = this.mine[k]; this.show(); if (!i.disabled) i.focus(); };
    this.box.querySelectorAll('[data-k]').forEach(b => { b.onpointerdown = e => { e.preventDefault(); go(+b.dataset.k); }; });
    $('tIn').oninput = () => { if (window.gamePaused) return; this.mine[this.k] = $('tIn').value; send({ type: 'write', k: this.k, text: $('tIn').value }); this.show(); };
    const advance = () => { if (window.gamePaused) return; const n = d.cats.length; let k = (this.k + 1) % n; for (let i = 0; i < n && this.good(k); i++) k = (k + 1) % n; if (this.done()) k = this.k; go(k); buzz(8); };
    $('tForm').onsubmit = e => { e.preventDefault(); advance(); };
    this.box.querySelector('#tForm .btn').onpointerdown = e => { e.preventDefault(); advance(); };
    onPress($('tStop'), () => { if ($('tStop').disabled || this.called) return; this.called = true; send({ type: 'stop' }); buzz([60, 30, 120]); $('tStop').disabled = true; });
    const openAt = d.openAt ?? d.from;
    const open = () => { this.openTimer = 0; if (!$('tIn')) return; $('tLet').textContent = d.letter; $('tLet').classList.add('on'); $('tIn').disabled = false; buzz([20, 30, 60]); runBar($('tBar'), this.until, this.until - openAt); this.show(); try { $('tIn').focus(); } catch {} };
    this.until = d.until; cancelPadTimer(this.openTimer); this.openTimer = 0;
    if (!d.caller && openAt > Clock.now()) this.openTimer = padAt(openAt, open); else open();
    this.shut(); this.show(); if (d.caller) this.hurry(d.caller, d.stopFrom || d.from, d.until);
  },
  shut() { cancelPadTimer(this.shutTimer); this.shutTimer = padAt(this.until, () => { this.shutTimer = 0; if ($('tIn')) { $('tIn').blur(); $('tIn').disabled = true; $('tStop').disabled = true; $('tMsg').textContent = '¡Tiempo!'; } }); },
  good(k) { // la misma cuenta que hace el servidor: que empiece por la letra y no sea solo la letra
    const p = String(this.mine[k] || '').normalize('NFD').replace(/n\u0303/gi, 'Ñ').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-ZÑ0-9 ]/g, '').replace(/\s+/g, ' ').trim();
    const a = p.replace(/^(EL|LA|LOS|LAS|UN|UNA) (?=\S)/, '').replace(/\s+/g, ''), b = p.replace(/[^A-ZÑ]/g, '');
    return a.length > 1 && b.length > 1 && (a[0] === this.d.letter || b[0] === this.d.letter);
  },
  done() { return this.d.cats.every((_, k) => this.good(k)); },
  show() {
    const d = this.d, openAt = d.openAt ?? d.from, on = this.called || Clock.now() >= openAt, L = on ? d.letter : '…', v = this.mine[this.k] || '', bad = on && v.trim().length > 1 && !this.good(this.k);
    this.box.querySelectorAll('[data-k]').forEach(b => { const k = +b.dataset.k; b.className = `${k === this.k ? 'now' : ''} ${this.good(k) ? 'ok' : ''}`; });
    $('tLab').innerHTML = bad ? `<span>Tiene que empezar por ${L}</span>` : `${esc(d.cats[this.k][1])} con <b>${L}</b>`; $('tStop').disabled = this.called || !on || !this.done(); $('tAll').innerHTML = d.cats.map(([e, n], k) => `<span class="${this.good(k) ? 'ok' : ''}">${e} ${this.mine[k] ? esc(this.mine[k]) : n}</span>`).join('');
  },
  hurry(name, from, until) { this.called = true; this.until = until; const el = $('tMsg'); if (!el) return; el.innerHTML = `<b>✋ ¡STOP de ${esc(name)}!</b> Acaba ya`; $('tStop').disabled = true; runBar($('tBar'), until, until - from); buzz([80, 40, 80]); pulse('#ff8a3d', 400); this.shut(); },
  // Repaso y puntos: la misma categoría, las mismas respuestas en el mismo orden y las mismas marcas que en la tele.
  head() { const d = this.d, [e, n] = d.cats[d.cat]; return `<div class="b-head mine"><b>${e} ${esc(n)} con ${d.letter}</b><small id="tNote"></small></div>`; },
  buildItems() {
    const box = $('tItems'); if (!box) return;
    box.innerHTML = this.d.items.map(o => `<button type="button" data-id="${o.id}"><small>${o.mine ? 'Tú' : esc(o.name)}</small><b>${o.text ? esc(o.text) : '—'}</b><em></em></button>`).join('');
  },
  review() {
    document.activeElement?.blur(); this.want = new Map(); this.said = false;
    this.box.innerHTML = `${this.head()}<div class="time"><i id="tBar"></i></div><div class="t-items" id="tItems"></div><button class="btn big" id="tOk"></button>`;
    this.buildItems();
    $('tItems').onclick = e => {
      if (window.gamePaused) return;
      const b = e.target.closest('button[data-id]'); if (!b || b.disabled || this.d.step !== 'review') return;
      const o = this.d.items.find(q => q.id === b.dataset.id); if (!o || o.mine || !o.text || o.state === 'wrong') return;
      this.said = false;
      const on = !(this.want?.get(o.id) ?? o.bad); this.want.set(o.id, on); send({ type: 'bad', id: o.id, cat: this.d.cat, on }); buzz(12); this.list();
    };
    this.time(); onPress($('tOk'), () => { const next = !(this.said || this.d.ok); this.said = next; send({ type: 'ok', cat: this.d.cat, on: next }); buzz(12); this.list(); }); this.list();
  },
  list() {
    const d = this.d, box = $('tItems'); if (!box) return;
    const done = d.step === 'tally', ready = this.said || d.ok, marked = o => this.want?.get(o.id) ?? o.bad, ids = new Set(d.items.map(o => o.id));
    for (const o of d.items) if (this.want?.get(o.id) === o.bad) this.want.delete(o.id);
    box.querySelectorAll('button[data-id]').forEach(b => { if (!ids.has(b.dataset.id)) b.remove(); });
    for (const o of d.items) {
      const b = box.querySelector(`button[data-id="${o.id}"]`); if (!b) continue;
      const cls = `${!done && marked(o) ? 'bad' : ''} ${o.mine ? 'mine' : ''} s-${o.state} ${done ? 'done' : ''}`;
      if (b.className !== cls) b.className = cls;
      b.disabled = !!(done || o.mine || !o.text || o.state === 'wrong' || ready);
      const em = b.querySelector('em'), html = done ? (o.text ? `<i class="p${o.pts}">${o.pts ? '+' + o.pts : '0'}</i>` : '') : o.state === 'wrong' ? 'No es con esa letra' : o.votes ? `👎 ${o.votes} de ${o.need}` : '';
      if (em && em.innerHTML !== html) em.innerHTML = html;
    }
    if (done) return;
    const any = d.items.some(o => o.text), n = d.items.filter(marked).length, ok = $('tOk'); $('tNote').textContent = any ? 'Toca las que no valgan' : 'Nadie ha puesto nada';
    ok.hidden = !any; ok.disabled = !!ready; ok.textContent = ready ? `Listos ${Math.max(d.ready, 1)} de ${Math.max(d.humans, d.ready, 1)}` : n ? `✓ Tachar ${n} y seguir` : '✓ Todo bien, seguir';
  },
  tally() {
    document.activeElement?.blur(); const o = this.d.items.find(q => q.mine) || {}, t = { unique: 'Solo la tienes tú', repeat: 'Está repetida', only: '¡Nadie más ha puesto nada!', bad: 'Te la han tachado', wrong: 'No empieza por esa letra', empty: 'La dejaste en blanco' }[o.state] || '';
    this.box.innerHTML = `${this.head()}<div class="t-got ${o.pts ? 'good' : ''}"><b>${o.pts ? '+' + o.pts : '0'}</b><span>${t}</span></div><div class="t-items" id="tItems"></div>`; $('tNote').textContent = 'Puntos de esta categoría'; this.buildItems(); this.list(); buzz(o.pts ? [15, 25, 15] : 40);
  },
  table() {
    const d = this.d; document.activeElement?.blur();
    this.box.innerHTML = `<div class="b-head mine"><b>${d.round >= d.total ? 'Así acabáis' : 'Así vais'}</b><small>Letra ${d.round} de ${d.total}</small></div>${d.scores ? `<div class="sides">${[0, 1].map(t => `<span class="t${t} ${d.scores[t] >= d.scores[1 - t] ? 'top' : ''}"><i>${TEAM[t].name}</i><b>${d.scores[t]}</b></span>`).join('')}</div>` : ''}<div class="t-table">${d.table.map(p => `<div class="${p.mine ? 'mine' : ''} ${d.teams ? 't' + p.team : ''}"><u>${d.table.findIndex(q => q.points === p.points) + 1}</u>${avatarImg(p)}<span>${esc(p.name)}</span><small>+${p.gained}</small><b>${p.points}</b></div>`).join('')}</div>`; buzz(d.gained ? [15, 25, 15] : 20);
  },
  event(e) {
    if (e.type === 'sync') { this.d = e; this.render(); }
    if (e.type === 'stop') { const sf = e.stopFrom || e.from; this.d.caller = e.name; this.d.stopFrom = sf; this.d.until = e.until; if (this.d.step === 'write') this.hurry(e.name, sf, e.until); }
  },
};
