// Mando de «Karts de Navidad»: el móvil ES el volante. Se coge tumbado, se gira como un volante de verdad
// y el kart gira lo mismo. El ángulo sale de la gravedad (no hace falta brújula) y, si el móvil está casi
// plano, del giroscopio. Sirve hacia los dos lados, con el giro de pantalla bloqueado y también en vertical.
// Sin sensor, o si alguien lo prefiere, hay un volante en pantalla que se gira con el dedo.
const turn180 = a => ((a + 180) % 360 + 360) % 360 - 180;
const WHEEL_LOCK = 45, WHEEL_DEAD = 2; // grados para girar a tope y holgura en el centro

const Wheel = {
  angle: 0, neutral: 0, seen: 0, kind: '', far: 0, prev: null, users: null, slow: 0, slowAt: 0,
  on(fn) {
    this.off(); this.users = fn; this.seen = 0; this.prev = null; this.kind = '';
    this.turn = e => { if (e.beta === null || e.gamma === null || e.beta === undefined) return; this.kind = 'giro'; this.axes(screenAxes(e.alpha || 0, e.beta, e.gamma, 0)); };
    // Móviles sin giroscopio: basta el acelerómetro. iPhone lo da con el signo cambiado.
    this.move = e => {
      const a = e.accelerationIncludingGravity; if (this.kind === 'giro' || !a || a.x === null) return;
      const s = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent) ? -1 : 1, n = Math.hypot(a.x, a.y, a.z); if (n < 4) return;
      const u = [a.x, a.y, a.z].map(v => v * s / n), k = this.low ? 0.35 : 1; this.low = (this.low || u).map((v, i) => v + (u[i] - v) * k);
      this.kind = 'nivel'; this.gravity(this.low[0], this.low[1], 0);
    };
    addEventListener('deviceorientation', this.turn); addEventListener('devicemotion', this.move);
  },
  off() { if (this.users) { removeEventListener('deviceorientation', this.turn); removeEventListener('devicemotion', this.move); } this.users = null; this.low = null; },
  axes(a) { // cuánto ha girado el móvil sobre su propia pantalla desde la lectura anterior
    let twist = 0; const q = this.prev; if (q) twist = -Math.atan2(dot3(a.right, q.up) - dot3(a.up, q.right), dot3(a.right, q.right) + dot3(a.up, q.up)) / RAD;
    this.prev = a; this.gravity(a.right[2], a.up[2], twist);
  },
  gravity(x, y, twist) {
    const flat = Math.hypot(x, y), real = Math.atan2(-x, y) / RAD, guess = this.angle + twist;
    // De pie manda la gravedad; casi plano, el giroscopio, y la gravedad solo corrige poco a poco.
    const trust = this.seen ? clamp((flat - 0.12) / 0.3) ** 2 : 1; this.angle = turn180(guess + turn180(real - guess) * trust); this.seen++;
    const t = performance.now(); this.slow = this.seen < 2 ? this.angle : turn180(this.slow + turn180(this.angle - this.slow) * (1 - Math.exp(-Math.min(200, t - this.slowAt) / 350))); this.slowAt = t; // postura media
    this.users?.();
  },
  get upright() { return Math.round(this.neutral / 90) % 2 === 0; }, // el centro es el móvil en vertical
  get off0() { return turn180(this.angle - this.neutral); },
  center(free) { const near = Math.round(this.angle / 90) * 90; this.neutral = turn180(!free || Math.abs(this.angle - near) < 9 ? near : this.angle); this.far = 0; },
  // Si se le da la vuelta al móvil (o se pasa de vertical a tumbado antes de salir), el centro lo sigue solo.
  follow(deg, ms) {
    const d = Math.abs(this.off0), t = performance.now(); if (d < deg) { this.far = 0; return false; }
    if (!this.far) this.far = t; if (t - this.far < ms) return false; this.center(); return true;
  },
  // Empezó en vertical y ahora lo tiene tumbado: ese es el nuevo recto, también en plena carrera. (Hasta 0.10.1 se
  // quedaba girado a tope hasta la meta.) Se mira la postura media, así que da igual si ya está moviendo el volante.
  lay() {
    if (!this.upright || Math.abs(turn180(this.slow - this.neutral)) < 62) return false;
    this.neutral = turn180(Math.round(this.slow / 90) * 90); this.far = 0; return true;
  },
  // Tumbado y puesto de pie mucho rato: se ha cambiado de idea. Con más calma, para no confundirlo con una curva cerrada.
  stand() { return !this.upright && Math.abs(turn180(this.slow - this.neutral)) > 74 && this.follow(74, 1500); },
  get value() { let d = this.off0; if (this.upright && Math.abs(d) > 66) d *= clamp((84 - Math.abs(d)) / 18); const a = clamp((Math.abs(d) - WHEEL_DEAD) / (WHEEL_LOCK - WHEEL_DEAD)); return Math.sign(d) * a ** 1.15; },
};

// Lo que ha hecho este volante en los últimos segundos. Lo lee la pantalla del juego metida en el móvil.
window.kartWheel = { trail: [], now: () => Clock.now() };

PADS.karts = {
  panel: true, free: true, item: '', stage: '',
  start(d) { this.take(d); kartWheel.trail.length = 0; this.stage = ''; this.mode = ''; this.brake = false; this.value = 0; this.sent = { a: 9, b: 0, t: 0 }; },
  take(d) { Object.assign(this, { secure: d.secure, phase: d.phase, startAt: d.startAt, ready: d.ready, laps: d.laps, track: d.track }); this.hud = { place: d.place, of: d.of, lap: d.lap, item: d.item, time: d.time, auto: d.auto }; },
  mount(box) {
    this.box = box; box.className = 'p-kart'; keepAwake(true);
    box.innerHTML = '<div class="k-ui"></div><div class="k-flash"></div>'; this.ui = box.querySelector('.k-ui'); this.flashEl = box.querySelector('.k-flash');
    this.fit = () => this.layout(); addEventListener('resize', this.fit); addEventListener('orientationchange', this.fit); screen.orientation?.addEventListener?.('change', this.fit);
    this.beat = setInterval(() => this.push(true), 200); this.loop = requestAnimationFrame(() => this.frame());
    Wheel.on(() => this.sensed()); this.layout(); this.show('busca');
    // Si el sensor ya da datos sin pedir permiso (Android), se va directo a probar el volante.
    this.wait = setTimeout(() => { if (this.stage === 'busca') this.show('intro'); }, 650);
  },
  stop() {
    Wheel.off(); clearTimeout(this.last); this.last = 0; clearInterval(this.beat); clearTimeout(this.wait); clearTimeout(this.msgT); cancelAnimationFrame(this.loop); removeEventListener('resize', this.fit); removeEventListener('orientationchange', this.fit); screen.orientation?.removeEventListener?.('change', this.fit);
    if (this.full) { this.full = false; try { screen.orientation.unlock?.(); } catch {} document.exitFullscreen?.().catch(() => {}); }
  },
  resume(d) { this.take(d); if (this.stage === 'prueba' && this.phase !== 'setup') this.go('giro'); if (this.stage === 'corre') { if (!d.ready) send({ type: 'ready', how: this.mode }); this.paint(); } },
  sensed() {
    if (['busca', 'intro'].includes(this.stage) && Wheel.seen > 2) { this.mode = 'giro'; Wheel.center(); if (this.phase !== 'setup') this.go(this.ready === 'dedo' ? 'dedo' : 'giro'); else this.show('prueba'); }
    if (this.mode !== 'giro') return;
    if (this.stage !== 'corre' ? Wheel.follow(60, 350) : this.phase !== 'playing' ? Wheel.lay() || Wheel.follow(72, 700) : Wheel.lay() || Wheel.follow(130, 600) || Wheel.stand()) { this.layout(); if (this.stage === 'corre') this.say('Volante centrado', 900); }
    this.value = Wheel.value; this.push();
  },
  push(beat) {
    if (!['prueba', 'corre'].includes(this.stage)) return;
    const t = performance.now(), a = Math.round(this.value * 500) / 500, b = this.brake ? 1 : 0, s = this.sent;
    const gap = slowLink() ? 100 : 22;
    if (b === s.b) {
      if (beat ? t - s.t < 190 : Math.abs(a - s.a) < 0.004) return;
      // Demasiado seguido: se manda en cuanto toque. Así el último ángulo llega siempre, aunque el móvil se quede quieto.
      if (!beat && t - s.t < gap) { this.last ||= setTimeout(() => { this.last = 0; if (this.box) this.push(); }, gap + 1 - (t - s.t)); return; }
    }
    // Va con la hora a la que se ha girado: si llega tarde, el servidor lo coloca donde tocaba. Y se apunta aquí para
    // que la pantalla de este móvil mueva el kart ya, sin esperar la vuelta.
    const at = Clock.now(), w = kartWheel.trail; w.push({ t: at, a, b }); while (w.length > 2 && w[1].t < at - 2000) w.shift();
    if (socket.connected) socket.emit('input', { type: 'w', a, b, t: Math.round(at * 10) / 10 }); this.sent = { a, b, t };
  },

  // ---------- Colocación: la pantalla se queda siempre derecha para quien conduce ----------
  layout() {
    if (!this.ui) return;
    const W = innerWidth, full = innerHeight, screenA = screen.orientation?.angle ?? window.orientation ?? 0;
    const turn = this.mode === 'giro' ? Math.round(turn180(-Wheel.neutral - screenA) / 90) * 90 : 0, side = Math.abs(turn) % 180 === 90; this.turned = turn; Mini.layout(); const H = full - Mini.top, w = side ? H : W, h = side ? W : H;
    this.ui.style.cssText = `width:${w}px;height:${h}px;transform:translate(-50%,-50%) rotate(${turn}deg);--h:${h}px;--m:${Math.min(w, h)}px;--c:${runnerColor(me.color)}`;
    this.ui.classList.toggle('land', w > h * 1.05); if ($('kLay')) $('kLay').hidden = !Wheel.upright;
  },
  show(stage, problem = '') {
    this.stage = stage; this.problem = problem; const { ui } = this, card = html => { ui.innerHTML = `<div class="k-card">${html}</div>`; }; this.dial = null;
    if (stage === 'busca') card('<h2>Buscando el volante…</h2>');
    else if (stage === 'intro') {
      const ask = typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission, late = this.phase !== 'setup' ? '<p class="warn">La carrera ya ha empezado y tu kart va solo. Elige cómo conducir:</p>' : '', warn = late + (problem && `<p class="warn">${problem}</p>`);
      if (!isSecureContext && this.secure) card(`<h2>Convierte el móvil en volante</h2>${warn}<p>Los móviles solo dejan usar el sensor de giro en páginas seguras (HTTPS).</p>${certHelp(this.secure)}<button class="btn big" id="kJump">Abrir con volante</button><button class="btn ghost" id="kTouch">Jugar con el dedo</button>`);
      else if (ask && !problem) card('<h2>Convierte el móvil en volante</h2><p>Pulsa el botón y, si el móvil pregunta, permite el acceso al movimiento.</p><button class="btn big" id="kAsk">Activar volante</button><button class="btn ghost" id="kTouch">Jugar con el dedo</button>');
      else card(`<h2>Conducirás con el dedo</h2>${warn || '<p>Este móvil no da los datos de giro. Tendrás un volante en la pantalla: gíralo con el dedo.</p>'}<button class="btn big" id="kTouch">Vale</button>`);
      $('kTouch').onclick = () => this.go('dedo');
      if ($('kJump')) $('kJump').onclick = () => jumpToSecure(this.secure, $('kJump'));
      if ($('kAsk')) $('kAsk').onclick = async () => {
        $('kAsk').disabled = true; let ok = '';
        try { ok = await DeviceOrientationEvent.requestPermission(); if (ok !== 'granted' && typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) ok = await DeviceMotionEvent.requestPermission(); } catch (e) { ok = e.name; }
        if (!this.box) return; if (ok === 'denied') return this.show('intro', 'No has dado permiso para el movimiento. Puedes conducir con el dedo; para cambiarlo, cierra la pestaña y vuelve a entrar.');
        Wheel.on(() => this.sensed()); this.show('busca'); this.wait = setTimeout(() => { if (this.stage === 'busca') this.show('intro', 'El móvil ha dado permiso, pero no envía el giro. Conducirás con el dedo.'); }, 1500);
      };
    } else if (stage === 'prueba') {
      ui.innerHTML = `<div class="k-try"><div class="k-dial">${wheelSvg()}</div><div class="k-text"><h2>Este móvil es tu volante</h2><p>Cógelo tumbado, con las dos manos, y gíralo. En la tele verás girar también el tuyo.</p><p class="warn" id="kLay" hidden>↻ Túmbalo antes de empezar: así se conduce mejor.</p><button class="btn big" id="kReady">¡Listo!</button><button class="btn ghost" id="kTouch">Prefiero el dedo</button></div></div>`;
      this.dial = ui.querySelector('.k-dial svg'); $('kReady').onclick = () => this.go('giro'); $('kTouch').onclick = () => this.go('dedo'); this.layout();
    } else this.race();
  },
  go(how) {
    this.mode = how; buzz(25); if (how === 'giro') Wheel.center(true); else { this.value = 0; this.grip = null; }
    send({ type: 'ready', how }); this.ready = how; this.show('corre'); this.layout(); if (how === 'giro') this.fullscreen();
  },
  async fullscreen() { // en Android evita que la pantalla se dé la vuelta en las curvas
    const root = document.documentElement; if (!root.requestFullscreen || document.fullscreenElement || !matchMedia('(pointer:coarse)').matches || !navigator.userActivation?.isActive) return;
    try { await root.requestFullscreen({ navigationUI: 'hide' }); this.full = true; if (!this.box) return this.stop(); const n = Math.round(Wheel.neutral / 90) * 90; await screen.orientation.lock(n === -90 ? 'landscape-primary' : n === 90 ? 'landscape-secondary' : 'portrait-primary'); } catch {}
    if (this.box) this.layout();
  },
  race() {
    const giro = this.mode === 'giro';
    this.ui.innerHTML = `<div class="k-race ${giro ? 'giro' : 'dedo'}"><button class="k-btn k-brake" id="kBrake"><b>FRENO</b></button><div class="k-mid"><div class="k-info"><b id="kPlace"></b><span id="kLap"></span></div><div class="k-bar"><i id="kBar"></i></div>${giro ? '<button class="k-small" id="kZero">Centrar volante</button>' : `<div class="k-dial k-grab" id="kGrab">${wheelSvg()}</div>`}<div class="k-msg" id="kMsg"></div></div><button class="k-btn k-item" id="kItem"><i></i><b></b></button></div>`;
    this.bar = $('kBar'); this.dial = this.ui.querySelector('.k-grab svg');
    const press = (el, down, up) => { el.onpointerdown = e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch {} el.classList.add('on'); down(); }; el.onpointerup = el.onpointercancel = el.onlostpointercapture = () => { el.classList.remove('on'); up?.(); }; };
    press($('kBrake'), () => { this.brake = true; buzz(12); this.push(); }, () => { if (this.brake) { this.brake = false; this.push(); } });
    press($('kItem'), () => { if (!this.hud.item || !live) return; send({ type: 'item' }); buzz(20); });
    if (giro) $('kZero').onclick = () => { Wheel.center(true); this.layout(); buzz(15); this.say('Volante centrado', 900); };
    else this.grab($('kGrab'));
    this.paint();
  },
  // Volante táctil: se arrastra en círculo y vuelve solo al centro al soltarlo.
  grab(el) {
    const at = e => { const r = el.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; return { x, y, a: Math.atan2(y, x), r: Math.hypot(x, y) / r.width }; };
    el.onpointerdown = e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch {} const p = at(e); this.grip = { id: e.pointerId, a: p.a, x: p.x, mid: p.r < 0.16, w: el.clientWidth, v: this.value * 75 }; };
    el.onpointermove = e => {
      const g = this.grip; if (!g || g.id !== e.pointerId) return; const p = at(e);
      if (g.mid) g.v += (p.x - g.x) / g.w * 190; else if (p.r > 0.07) g.v += turn180((p.a - g.a) / RAD); g.x = p.x; g.a = p.a; g.v = clamp(g.v, -95, 95);
      this.value = clamp(g.v / 75, -1, 1); this.push();
    };
    el.onpointerup = el.onpointercancel = el.onlostpointercapture = () => { this.grip = null; };
  },
  paint() {
    if (this.stage !== 'corre' || !$('kPlace')) return; const h = this.hud;
    $('kPlace').innerHTML = this.phase === 'playing' || h.time ? `${h.place}º<small>/${h.of}</small>` : ''; $('kLap').textContent = h.time ? '¡Meta!' : this.phase === 'playing' ? `Vuelta ${h.lap} de ${this.laps}` : this.track || '';
    const b = $('kItem'), it = KART_ITEMS[h.item]; b.classList.toggle('full', !!it); b.querySelector('i').textContent = it ? it[0] : '🎁'; b.querySelector('b').textContent = it ? it[1] : 'Sin objeto';
    if (this.phase === 'setup') this.say('Esperando a los demás…', 0);
    else if (h.auto && this.phase === 'playing') this.say('Piloto automático…', 1500, 'bad');
  },
  say(text, ms = 1300, cls = '') { const el = $('kMsg'); if (!el) return; clearTimeout(this.msgT); el.textContent = text; el.className = `k-msg ${text ? 'on' : ''} ${cls}`; if (ms) this.msgT = setTimeout(() => { el.className = 'k-msg'; }, ms); },
  glow(color) { const f = this.flashEl; if (!f) return; f.style.background = color; f.getAnimations?.().forEach(a => a.cancel()); f.animate?.([{ opacity: 0.55 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' }); },
  event(e) {
    if (e.type === 'go') { this.phase = 'countdown'; this.startAt = e.startAt; this.count = 0;
      // Empieza la carrera y no ha tocado «¡Listo!»: si el volante ya funciona, conduce igual. (Antes iba solo y parecía que no respondía.)
      if (this.stage === 'prueba') this.go('giro'); else if (this.stage === 'intro') this.show('intro', this.problem);
      if (this.stage === 'corre') { this.paint(); this.say('', 1); } }
    else if (e.type === 'hud') { Object.assign(this.hud, { place: e.place, of: e.of, lap: e.lap, item: e.item, time: e.time, auto: e.auto }); this.paint(); if (e.wrong) this.say('¡Vas al revés!', 900, 'bad'); }
    else if (e.type === 'lap') { const last = e.lap === this.laps; this.say(last ? '¡Última vuelta!' : `Vuelta ${e.lap}`, 1500, 'good'); buzz(last ? [40, 50, 40] : 40); }
    else if (e.type === 'item') { buzz(18); this.glow('#ffd166'); }
    else if (e.type === 'boost') { buzz([25, 20, 35]); this.glow('#ff9a3d'); }
    else if (e.type === 'bump') buzz(35);
    else if (e.type === 'hit') { buzz([70, 40, 120]); this.glow('#ff4d5e'); this.say(e.by ? `¡Te ha dado ${e.by}!` : '¡Ay!', 1300, 'bad'); }
    else if (e.type === 'struck') { buzz([20, 30, 20]); this.say(`¡Le has dado a ${e.name}!`, 1300, 'good'); }
    else if (e.type === 'goal') { buzz([40, 40, 40, 40, 160]); this.glow('#57e38d'); this.say(e.place === 1 ? '¡Has ganado!' : `¡Has llegado ${e.place}º!`, 0, 'good'); }
  },
  frame() {
    if (!this.box) return; this.loop = requestAnimationFrame(() => this.frame());
    if (this.mode === 'dedo' && !this.grip && this.value) { this.value = Math.abs(this.value) < 0.03 ? 0 : this.value * 0.8; this.push(); }
    if (this.dial) this.dial.style.transform = `rotate(${this.value * (this.mode === 'giro' ? 45 : 75)}deg)`;
    if (this.bar) this.bar.style.transform = `translateX(${this.value * 50}%)`;
    if (this.phase === 'countdown') {
      const left = this.startAt - Clock.now(), n = Math.ceil(left / 1000);
      if (n <= 0) { this.phase = 'playing'; this.paint(); this.say('¡GAS!', 900, 'good'); buzz(80); } else if (n !== this.count) { this.count = n; if (n <= 3) { this.say(String(n), 950, 'num'); buzz(30); } else this.say('Prepárate…', 0); }
    }
  },
};
const KART_ITEMS = { turbo: ['🚀', 'Turbo'], nieve: ['❄️', 'Bola'], carbon: ['🪨', 'Carbón'], estrella: ['⭐', 'Estrella'] };
const wheelSvg = () => '<svg viewBox="-50 -50 100 100"><circle r="40" fill="none" stroke="#0b1026" stroke-width="16"/><circle r="40" fill="none" stroke="var(--c)" stroke-width="11"/><path d="M-36 0H36M0 0V36" stroke="#0b1026" stroke-width="14"/><path d="M-36 0H36M0 0V36" stroke="var(--c)" stroke-width="9"/><circle r="13" fill="#0b1026"/><path d="M-6-46H6V-34H-6Z" fill="#fff"/></svg>';
