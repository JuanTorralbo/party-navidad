// Mando de «Karts de Navidad»: el móvil ES el volante.
// Usa proyección de gravedad 3D (sin bloqueo de cardán ni saltos de 180° al sostener el móvil inclinado o casi plano).
// Funciona tumbado (izquierda o derecha), en vertical, con bloqueo de rotación activado, en iOS y en Android.
// Sin sensor, o si alguien lo prefiere, hay un volante en pantalla que se gira con el dedo (y se puede cambiar en cualquier momento).
const turn180 = a => ((a + 180) % 360 + 360) % 360 - 180;
const WHEEL_LOCK = 36, WHEEL_DEAD = 2.5; // grados para girar a tope y holgura en el centro

const Wheel = {
  gx: 0, gy: 1, gz: 0, seen: 0, kind: '', pose: 'land-L', zeroDeg: 0, rawDeg: 0,
  stopSensor: null, users: null, known: false, poseAt: 0, poseWant: '',

  on(fn) {
    this.off(); this.users = fn; this.seen = 0; this.known = false; this.kind = ''; this.poseAt = 0; this.poseWant = ''; this._t = 0;
    this.stopSensor = Sensors.watchMotion(d => {
      if (d.motionOnly) return;
      const nowT = performance.now();
      const dt = this._t ? Math.min(0.1, Math.max(0.002, (nowT - this._t) / 1000)) : 0.016;
      this._t = nowT;
      // Suavizado independiente de Hz (~18 ms) y sin doble filtrado sobre 'mot' (que ya viene filtrado en sensors.js).
      const k = this.seen ? (d.source === 'mot' ? 1 : 1 - Math.exp(-dt / 0.018)) : 1;
      this.gx += (d.gx - this.gx) * k;
      this.gy += (d.gy - this.gy) * k;
      this.gz += (d.gz - this.gz) * k;
      this.seen++;
      this.kind = d.source === 'mot' ? 'nivel' : 'giro';
      if (this.seen === 1) this.detectPose(true);
      this.rawDeg = this.computeDeg();
      this.users?.();
    });
  },
  off() { this.stopSensor?.(); this.stopSensor = null; this.users = null; },

  screenAngle() { return (((screen.orientation?.angle ?? window.orientation ?? 0) % 360) + 360) % 360; },

  detectPose(resetZero = false) {
    const prev = this.pose;
    const r = Math.hypot(this.gx, this.gy);
    if (this.seen && r > 0.35) {
      this.known = true;
      const ax = Math.abs(this.gx) / r, ay = Math.abs(this.gy) / r;
      if (ax > 0.85) this.pose = this.gx > 0 ? 'land-L' : 'land-R';
      else if (ay > 0.85) this.pose = this.gy >= 0 ? 'port' : 'port-U';
      else if (ax > ay * 1.15) this.pose = this.gx > 0 ? 'land-L' : 'land-R';
      else if (ay > ax * 1.15) this.pose = this.gy >= 0 ? 'port' : 'port-U';
    } else {
      // Casi plano la gravedad no dice cómo se sujeta: manda la pantalla si se ha girado y, si no, la postura de antes.
      const a = this.screenAngle();
      if (a === 90) this.pose = 'land-L';
      else if (a === 270) this.pose = 'land-R';
      else if (a === 180) this.pose = 'port-U';
      else if (!this.known) this.pose = 'port';
    }
    this.poseAt = 0; this.poseWant = '';
    this.rawDeg = this.computeDeg();
    if (resetZero || this.pose !== prev) this.zeroDeg = 0;
  },

  computeDeg() {
    const RAD = Math.PI / 180;
    const r = Math.max(0.35, Math.hypot(this.gx, this.gy));
    if (this.pose === 'land-L') return Math.asin(clamp(this.gy / r, -1, 1)) / RAD;
    if (this.pose === 'land-R') return -Math.asin(clamp(this.gy / r, -1, 1)) / RAD;
    if (this.pose === 'port-U') return Math.asin(clamp(this.gx / r, -1, 1)) / RAD;
    return Math.asin(clamp(-this.gx / r, -1, 1)) / RAD;
  },

  get upright() { return this.pose === 'port' || this.pose === 'port-U'; },
  get neutral() { return this.pose === 'land-L' ? -90 : this.pose === 'land-R' ? 90 : this.pose === 'port-U' ? 180 : 0; },
  get off0() { return this.rawDeg - this.zeroDeg; },

  center(free = false) {
    this.detectPose(false);
    const d = this.computeDeg();
    this.zeroDeg = free ? clamp(d, -18, 18) : 0;
  },

  // Si pasa de vertical a tumbado (o gira el móvil boca abajo) y lo mantiene estable, se adapta solo sin saltar en curvas.
  autoPose(playing) {
    const r = Math.hypot(this.gx, this.gy);
    let want = '';
    if (r > 0.35) {
      const ax = Math.abs(this.gx) / r, ay = Math.abs(this.gy) / r;
      if (ax > 0.86 && ay < 0.45) {
        const target = this.gx > 0 ? 'land-L' : 'land-R';
        if (this.pose !== target) want = target;
      } else if (!playing && ay > 0.86 && ax < 0.45) {
        const target = this.gy >= 0 ? 'port' : 'port-U';
        if (this.pose !== target) want = target;
      }
    } else {
      const a = this.screenAngle();
      if (a === 90 && this.pose !== 'land-L') want = 'land-L';
      else if (a === 270 && this.pose !== 'land-R') want = 'land-R';
    }
    if (!want) { this.poseWant = ''; this.poseAt = 0; return false; }
    const now = performance.now(), hold = r <= 0.35 ? 80 : playing ? 650 : 380;
    if (want !== this.poseWant) { this.poseWant = want; this.poseAt = now; return false; }
    if (now - this.poseAt < hold) return false;
    this.pose = want; this.zeroDeg = 0; this.poseWant = ''; this.poseAt = 0;
    this.rawDeg = this.computeDeg();
    return true;
  },

  get value() {
    const d = this.off0;
    const a = clamp((Math.abs(d) - WHEEL_DEAD) / (WHEEL_LOCK - WHEEL_DEAD));
    return Math.sign(d) * a ** 1.1;
  },
};

// Lo que ha hecho este volante en los últimos segundos. Lo lee la pantalla del juego metida en el móvil.
window.kartWheel = { trail: [], now: () => Clock.now() };

PADS.karts = {
  panel: true, free: true, item: '', stage: '',
  start(d) { this.gen = (this.gen || 0) + 1; this.take(d); kartWheel.trail.length = 0; this.stage = ''; this.mode = ''; this.brake = false; this.value = 0; this.lastFrame = 0; this.sent = { a: 9, b: 0, t: 0 }; },
  take(d) { Object.assign(this, { secure: d.secure, phase: d.phase, startAt: d.startAt, ready: d.ready, laps: d.laps, track: d.track }); this.hud = { place: d.place, of: d.of, lap: d.lap, item: d.item, time: d.time, auto: d.auto }; },
  mount(box) {
    this.box = box; box.className = 'p-kart'; keepAwake(true);
    box.innerHTML = '<div class="k-ui"></div><div class="k-flash"></div>'; this.ui = box.querySelector('.k-ui'); this.flashEl = box.querySelector('.k-flash');
    this.fit = () => { if (this.mode === 'giro') Wheel.detectPose(false); this.layout(); };
    this.release = () => { this.brake = false; this.grip = null; $('kBrake')?.classList.remove('on'); this.push(); };
    this.onVis = () => { if (document.hidden) this.release(); };
    addEventListener('resize', this.fit); addEventListener('orientationchange', this.fit); screen.orientation?.addEventListener?.('change', this.fit);
    addEventListener('blur', this.release); document.addEventListener('visibilitychange', this.onVis);
    this.beat = setInterval(() => this.push(true), 200); this.loop = requestAnimationFrame(() => this.frame());
    Wheel.on(() => this.sensed()); this.layout(); this.show('busca');
    // Si el sensor ya da datos sin pedir permiso (Android), se va directo a probar el volante.
    this.wait = setTimeout(() => { if (this.stage === 'busca') this.show('intro'); }, 750);
  },
  stop() {
    this.gen = (this.gen || 0) + 1;
    Wheel.off(); clearTimeout(this.last); this.last = 0; clearInterval(this.beat); clearTimeout(this.wait); clearTimeout(this.msgT); cancelAnimationFrame(this.loop);
    removeEventListener('resize', this.fit); removeEventListener('orientationchange', this.fit); screen.orientation?.removeEventListener?.('change', this.fit);
    removeEventListener('blur', this.release); document.removeEventListener('visibilitychange', this.onVis);
    if (this.full) { this.full = false; try { screen.orientation.unlock?.(); } catch {} document.exitFullscreen?.().catch(() => {}); }
  },
  onPause(on) {
    if (on) { this.brake = false; this.grip = null; $('kBrake')?.classList.remove('on'); }
    else this.push();
  },
  resume(d) {
    this.take(d);
    if (this.stage === 'prueba' && this.phase !== 'setup') this.go('giro');
    else if (this.stage === 'intro' && this.phase !== 'setup') this.show('intro', this.problem);
    if (this.stage === 'corre') {
      if (!d.ready) send({ type: 'ready', how: this.mode });
      if (this.phase !== 'setup') { this.count = 0; this.say('', 1); }
      this.paint();
    }
  },
  sensed() {
    if (['busca', 'intro'].includes(this.stage) && Wheel.seen > 2) {
      this.mode = 'giro'; Wheel.center(false);
      if (this.phase !== 'setup') this.go(this.ready === 'dedo' ? 'dedo' : 'giro');
      else this.show('prueba');
    }
    if (this.mode !== 'giro') return;
    if (Wheel.autoPose(this.stage === 'corre' && this.phase === 'playing')) {
      this.layout();
      if (this.stage === 'corre') this.say('Volante centrado', 900);
    }
    this.value = Wheel.value; this.push();
  },
  push(beat) {
    if (!['prueba', 'corre'].includes(this.stage)) return;
    if (window.gamePaused) return;
    const t = performance.now(), a = Math.round(this.value * 500) / 500, b = this.brake ? 1 : 0, s = this.sent;
    const gap = slowLink() ? 100 : 22;
    if (b === s.b) {
      if (beat ? t - s.t < 190 : Math.abs(a - s.a) < 0.004) return;
      if (!beat && t - s.t < gap) { this.last ||= setTimeout(() => { this.last = 0; if (this.box) this.push(); }, gap + 1 - (t - s.t)); return; }
    }
    const at = Clock.now(), w = kartWheel.trail; w.push({ t: at, a, b }); while (w.length > 2 && w[1].t < at - 2000) w.shift();
    if (socket.connected) {
      Clock.lastTx = t;
      const payload = { type: 'w', a, b, t: Clock.synced ? Math.round(at * 10) / 10 : undefined };
      // Giro continuo volátil (evita colas de 10+ paquetes en cortes WiFi); transiciones de freno fiables.
      if (b !== s.b) socket.emit('input', payload); else socket.volatile.emit('input', payload);
    }
    this.sent = { a, b, t };
  },

  // ---------- Colocación: la pantalla se queda siempre derecha para quien conduce ----------
  layout() {
    if (!this.ui || !this.box) return;
    const screenA = Wheel.screenAngle();
    const turn = this.mode === 'giro' ? Math.round(turn180(-Wheel.neutral - screenA) / 90) * 90 : 0, side = Math.abs(turn) % 180 === 90; this.turned = turn; Mini.layout();
    const W = this.box.clientWidth || innerWidth, H = this.box.clientHeight || (innerHeight - Mini.top), w = side ? H : W, h = side ? W : H;
    this.ui.style.cssText = `width:${w}px;height:${h}px;transform:translate(-50%,-50%) rotate(${turn}deg);--h:${h}px;--m:${Math.min(w, h)}px;--c:${runnerColor(me.color)}`;
    this.ui.classList.toggle('land', w > h * 1.05); if ($('kLay')) $('kLay').hidden = !Wheel.upright;
  },
  show(stage, problem = '') {
    if (stage !== 'busca') clearTimeout(this.wait);
    this.stage = stage; this.problem = problem; const { ui } = this, card = html => { ui.innerHTML = `<div class="k-card">${html}</div>`; }; this.dial = null;
    if (stage === 'busca') card('<h2>Buscando el volante…</h2><p class="soft">Inclina ligeramente el móvil</p>');
    else if (stage === 'intro') {
      const ask = Sensors.needsMotionPermission(), late = this.phase !== 'setup' ? '<p class="warn">La carrera ya ha empezado y tu kart va solo. Elige cómo conducir:</p>' : '', warn = late + (problem && `<p class="warn">${problem}</p>`);
      if (!isSecureContext && this.secure) card(`<h2>Convierte el móvil en volante</h2>${warn}<p>Los móviles solo dejan usar el sensor de giro en páginas seguras (HTTPS).</p>${certHelp(this.secure)}<button class="btn big" id="kJump">Abrir con volante</button><button class="btn ghost" id="kTouch">Jugar con el dedo</button>`);
      else if (ask) card(`<h2>Convierte el móvil en volante</h2>${warn}<p>Pulsa el botón y, si el móvil pregunta, permite el acceso al movimiento.</p><button class="btn big" id="kAsk">📱 Activar volante</button><button class="btn ghost" id="kTouch">👆 Jugar con el dedo</button>`);
      else card(`<h2>Conducirás con el dedo</h2>${warn || '<p>Este móvil no ha enviado datos de giro todavía. Puedes reintentar o usar el volante en pantalla.</p>'}${sensorHelp()}<button class="btn big" id="kTouch">👆 Volante en pantalla</button><button class="btn ghost" id="kRetry">🔄 Reintentar sensor</button>`);
      $('kTouch').onclick = () => this.go('dedo');
      if ($('kJump')) $('kJump').onclick = () => jumpToSecure(this.secure, $('kJump'));
      if ($('kRetry')) $('kRetry').onclick = () => {
        const gen = this.gen = (this.gen || 0) + 1;
        Wheel.on(() => this.sensed()); this.show('busca');
        clearTimeout(this.wait);
        this.wait = setTimeout(() => { if (gen === this.gen && this.stage === 'busca') this.show('intro', 'No llegan lecturas de inclinación. Usa el volante táctil o comprueba los permisos del navegador.'); }, 1600);
      };
      if ($('kAsk')) $('kAsk').onclick = async () => {
        const gen = this.gen = (this.gen || 0) + 1;
        $('kAsk').disabled = true; if ($('kTouch')) $('kTouch').disabled = true;
        const ok = await Sensors.requestMotion();
        if (gen !== this.gen || !this.box) return;
        if (ok === 'denied') return this.show('intro', 'No has dado permiso para el movimiento. Cierra la pestaña y vuelve a entrar para permitirlo, o conduce con el dedo.');
        if (ok === 'error') return this.show('intro', 'Safari bloqueó el sensor (en red local con certificado autofirmado a veces ocurre). Puedes conducir con el volante táctil.');
        Wheel.on(() => this.sensed()); this.show('busca');
        clearTimeout(this.wait);
        this.wait = setTimeout(() => { if (gen === this.gen && this.stage === 'busca') this.show('intro', 'El móvil ha dado permiso, pero no envía el giro. Conducirás con el dedo.'); }, 1800);
      };
    } else if (stage === 'prueba') {
      ui.innerHTML = `<div class="k-try"><div class="k-dial">${wheelSvg()}</div><div class="k-text"><h2>¡Volante activo!</h2><p>Cógelo tumbado con las dos manos e inclínalo para girar. En la tele verás girar el tuyo.</p><p class="soft" id="kDeg">Recto (0°)</p><p class="warn" id="kLay" hidden>↻ Túmbalo antes de empezar: así se conduce mejor.</p><button class="btn big" id="kReady">¡Listo!</button><button class="btn ghost" id="kTouch">Prefiero el dedo</button></div></div>`;
      this.dial = ui.querySelector('.k-dial svg'); this.degEl = $('kDeg'); this._lastDeg = 999; this._lastVal = 999; $('kReady').onclick = () => this.go('giro'); $('kTouch').onclick = () => this.go('dedo'); this.layout();
    } else this.race();
  },
  go(how) {
    this.gen = (this.gen || 0) + 1; clearTimeout(this.wait);
    this.mode = how; this.brake = false; this.grip = null; buzz(25); if (how === 'giro') Wheel.center(true); else this.value = 0;
    send({ type: 'ready', how }); this.ready = how; this.show('corre'); this.layout(); this.push(); if (how === 'giro') this.fullscreen();
  },
  async fullscreen() { // en Android evita que la pantalla se dé la vuelta en las curvas
    const root = document.documentElement; if (!root.requestFullscreen || document.fullscreenElement || !matchMedia('(pointer:coarse)').matches || !navigator.userActivation?.isActive) return;
    try { await root.requestFullscreen({ navigationUI: 'hide' }); this.full = true; if (!this.box) return this.stop(); await screen.orientation.lock(Wheel.pose === 'land-L' ? 'landscape-primary' : Wheel.pose === 'land-R' ? 'landscape-secondary' : 'portrait-primary'); } catch {}
    if (this.box) this.layout();
  },
  race() {
    const giro = this.mode === 'giro';
    this.ui.innerHTML = `<div class="k-race ${giro ? 'giro' : 'dedo'}"><button class="k-btn k-brake" id="kBrake"><b>FRENO</b></button><div class="k-mid"><div class="k-info"><b id="kPlace"></b><span id="kLap"></span></div><div class="k-bar"><i id="kBar"></i></div>${giro ? '<div class="soft" id="kDeg" style="font-size:calc(13px*var(--tx,1));font-weight:800;margin:-4px 0 2px">Recto (0°)</div><div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center"><button class="k-small" id="kZero">Centrar</button><button class="k-small" id="kSwap">👆 Dedo</button></div>' : `<div class="k-dial k-grab" id="kGrab">${wheelSvg()}</div>${Wheel.seen > 2 ? '<button class="k-small" id="kSwap">📱 Inclinación</button>' : ''}`}<div class="k-msg" id="kMsg"></div></div><button class="k-btn k-item" id="kItem"><i></i><b></b></button></div>`;
    this.bar = $('kBar'); this.dial = this.ui.querySelector('.k-grab svg'); this.degEl = $('kDeg'); this._lastDeg = 999; this._lastVal = 999;
    const press = (el, down, up) => { el.onpointerdown = e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch {} el.classList.add('on'); down(); }; el.onpointerup = el.onpointercancel = el.onlostpointercapture = () => { el.classList.remove('on'); up?.(); }; };
    press($('kBrake'), () => { if (window.gamePaused) return; this.brake = true; buzz(12); this.push(); }, () => { if (this.brake) { this.brake = false; this.push(); } });
    press($('kItem'), () => { if (!this.hud.item || !live || window.gamePaused) return; send({ type: 'item' }); buzz(20); });
    if (giro) $('kZero').onclick = () => { Wheel.center(true); this.layout(); buzz(15); this.say('Volante centrado', 900); };
    else this.grab($('kGrab'));
    if ($('kSwap')) $('kSwap').onclick = () => this.go(giro ? 'dedo' : 'giro');
    this.paint();
  },
  // Volante táctil: se arrastra en círculo y vuelve solo al centro al soltarlo.
  grab(el) {
    let rect = null;
    const at = (e, r) => {
      if (!r || !r.width || !r.height) return null;
      const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
      return { x, y, a: Math.atan2(y, x), r: Math.hypot(x, y) / r.width };
    };
    el.onpointerdown = e => { e.preventDefault(); if (window.gamePaused || this.grip) return; rect = el.getBoundingClientRect(); const p = at(e, rect); if (!p || !rect.width) return; try { el.setPointerCapture(e.pointerId); } catch {} this.grip = { id: e.pointerId, a: p.a, x: p.x, mid: p.r < 0.16, w: rect.width, v: (Number.isFinite(this.value) ? this.value : 0) * 75 }; };
    el.onpointermove = e => {
      if (window.gamePaused) return;
      const g = this.grip; if (!g || g.id !== e.pointerId) return; const p = at(e, rect); if (!p) return;
      if (g.mid && g.w > 0) g.v += (p.x - g.x) / g.w * 190; else if (p.r > 0.07) g.v += turn180((p.a - g.a) / (Math.PI / 180)); g.x = p.x; g.a = p.a; g.v = clamp(g.v, -95, 95);
      this.value = clamp(g.v / 75, -1, 1); this.push();
    };
    el.onpointerup = el.onpointercancel = el.onlostpointercapture = e => { if (this.grip?.id === e.pointerId) this.grip = null; };
  },
  paint() {
    if (this.stage !== 'corre' || !$('kPlace')) return; const h = this.hud;
    $('kPlace').innerHTML = this.phase === 'playing' || h.time ? `${h.place}º<small>/${h.of}</small>` : ''; $('kLap').textContent = h.time ? '¡Meta!' : this.phase === 'playing' ? `Vuelta ${h.lap} de ${this.laps}` : this.track || '';
    const b = $('kItem'), it = KART_ITEMS[h.item]; b.classList.toggle('full', !!it); b.querySelector('i').textContent = it ? it[0] : '🎁'; b.querySelector('b').textContent = it ? it[1] : 'Sin objeto';
    if (this.phase === 'setup') {
      const canBegin = typeof boss !== 'undefined' && boss && typeof room !== 'undefined' && room?.noTv;
      if (canBegin) {
        const el = $('kMsg');
        if (el && !$('kBegin')) {
          clearTimeout(this.msgT);
          el.innerHTML = 'Esperando a los demás…<br><button class="btn" id="kBegin" style="margin-top:8px;padding:10px 22px;font-size:calc(18px*var(--tx,1));pointer-events:auto">Empezar ya</button>';
          el.className = 'k-msg on'; el.style.pointerEvents = 'auto';
          $('kBegin').onclick = () => { $('kBegin').disabled = true; act({ do: 'begin' }); };
        }
      } else this.say('Esperando a los demás…', 0);
    }
    else if (h.auto && this.phase === 'playing') this.say('Piloto automático…', 1500, 'bad');
  },
  say(text, ms = 1300, cls = '') { const el = $('kMsg'); if (!el) return; clearTimeout(this.msgT); el.style.pointerEvents = ''; el.textContent = text; el.className = `k-msg ${text ? 'on' : ''} ${cls}`; if (ms) this.msgT = setTimeout(() => { el.className = 'k-msg'; if (this.phase === 'setup' && this.stage === 'corre') this.paint(); }, ms); },
  glow(color) { const f = this.flashEl; if (!f) return; f.style.background = color; f.getAnimations?.().forEach(a => a.cancel()); f.animate?.([{ opacity: 0.55 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' }); },
  event(e) {
    if (e.type === 'go') { this.phase = 'countdown'; this.startAt = e.startAt; this.count = 0;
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
    if (document.hidden || (this.stage !== 'prueba' && this.stage !== 'corre')) { this.lastFrame = performance.now(); return; }
    const now = performance.now(), dt = this.lastFrame ? Math.min(100, now - this.lastFrame) : 16; this.lastFrame = now;
    if (!Number.isFinite(this.value)) this.value = 0;
    if (!window.gamePaused && this.mode === 'dedo' && !this.grip && this.value) { this.value = Math.abs(this.value) < 0.03 ? 0 : this.value * Math.exp(-dt / 75); this.push(); }
    if (Math.abs(this.value - (this._lastVal ?? 999)) > 0.002) {
      this._lastVal = this.value;
      if (this.dial) this.dial.style.transform = `rotate(${(this.value * (this.mode === 'giro' ? 45 : 75)).toFixed(1)}deg)`;
      if (this.bar) this.bar.style.transform = `translateX(${(this.value * 50).toFixed(1)}%)`;
    }
    if (this.degEl && this.mode === 'giro') {
      const d = Math.round(Wheel.off0);
      if (d !== this._lastDeg) {
        this._lastDeg = d;
        this.degEl.textContent = Math.abs(d) < 3 ? 'Recto (0°)' : `${d < 0 ? '← Izquierda' : 'Derecha →'} (${d > 0 ? '+' : ''}${d}°)`;
      }
    }
    if (this.phase === 'countdown' && !window.gamePaused) {
      const left = this.startAt - Clock.now(), n = Math.ceil(left / 1000);
      if (n <= 0) { this.phase = 'playing'; this.paint(); this.say('¡GAS!', 900, 'good'); buzz(80); } else if (n !== this.count) { this.count = n; if (n <= 3) { this.say(String(n), 950, 'num'); buzz(30); } else this.say('Prepárate…', 0); }
    }
  },
};
const KART_ITEMS = { turbo: ['🚀', 'Turbo'], nieve: ['❄️', 'Bola'], carbon: ['🪨', 'Carbón'], estrella: ['⭐', 'Estrella'] };
const wheelSvg = () => '<svg viewBox="-50 -50 100 100"><circle r="40" fill="none" stroke="#0b1026" stroke-width="16"/><circle r="40" fill="none" stroke="var(--c)" stroke-width="11"/><path d="M-36 0H36M0 0V36" stroke="#0b1026" stroke-width="14"/><path d="M-36 0H36M0 0V36" stroke="var(--c)" stroke-width="9"/><circle r="13" fill="#0b1026"/><path d="M-6-46H6V-34H-6Z" fill="#fff"/></svg>';
