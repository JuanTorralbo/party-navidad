// Mando de «Duendes en el salón»: la cámara de fondo y, encima, los duendes colocados según el giroscopio.
// Si el móvil no da giroscopio (por ejemplo Safari de iPhone con certificado local autofirmado), sigue
// el movimiento real de la cámara mediante seguimiento óptico ligero (48×36 px) + arrastre táctil opcional.
// Sin cámara se juega igual en un bosque nevado deslizando el dedo.
const RAD = Math.PI / 180, HALF_FOV = 33 * RAD; // medio campo de visión del lado largo de una cámara normal
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const n = Math.hypot(...a) || 1; return a.map(v => v / n); };
const turnTo = (a, b) => ((b - a + 540) % 360 + 360) % 360 - 180; // de a a b por el camino corto

// Paso a la página segura (HTTPS), que es la única donde los móviles dan cámara y sensores. Se vuelve a entrar solo.
const certHelp = secure => (/^https:\/\/(\d{1,3}\.){3}\d{1,3}(:\d+)?/.test(secure || '') ? '<p>Si te avisa de que la conexión no es privada, aquí es normal (certificado local).<br><b>Android:</b> Configuración avanzada → Acceder.<br><b>iPhone:</b> Mostrar detalles → visitar este sitio web.</p>' : '');
function jumpToSecure(secure, button) {
  button.disabled = true; button.textContent = 'Abriendo…';
  const roomCode = sessionStorage.getItem('room') || '', q = new URLSearchParams({ room: roomCode, token, name: me?.name || $('name').value, look: me?.look ?? 0 });
  let jumped = false;
  const go = ticket => {
    if (jumped) return; jumped = true;
    location.href = `${secure}/play?room=${encodeURIComponent(roomCode)}${ticket ? `&handoff=${encodeURIComponent(ticket)}` : ''}#${q}`;
  };
  if (!socket.connected) return go('');
  socket.emit('player:handoff', res => go(res?.ok ? res.ticket : ''));
  setTimeout(() => { if (!jumped) { socket.emit('player:moving'); go(''); } }, 1500);
}

// Prioridad de sensores: RelativeOrientationSensor (giroscopio+acelerómetro sin brújula loca en interiores)
// > deviceorientation (relativo) > deviceorientationabsolute (brújula).
const SENSOR_PRIO = { generic: 3, deviceorientation: 2, deviceorientationabsolute: 1 };

// Ejes de la pantalla desde un cuaternión [x,y,z,w] del Relative/AbsoluteOrientationSensor (Android Chrome).
function quatAxes([x, y, z, w]) {
  return {
    right: [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)],
    up: [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)],
    front: [-2 * (x * z + y * w), -2 * (y * z - x * w), -(1 - 2 * (x * x + y * y))],
  };
}
// Ejes de la pantalla (derecha, arriba, adelante) en el mundo: x este, y norte, z arriba.
function screenAxes(alpha, beta, gamma, angle) {
  const [ca, sa, cb, sb, cg, sg] = [alpha, beta, gamma].flatMap(d => [Math.cos(d * RAD), Math.sin(d * RAD)]);
  const X = [ca * cg - sa * sb * sg, sa * cg + ca * sb * sg, -cb * sg], Y = [-sa * cb, ca * cb, sb], Z = [ca * sg + sa * sb * cg, sa * sg - ca * sb * cg, cb * cg];
  const c = Math.cos(angle * RAD), s = Math.sin(angle * RAD);
  return { right: X.map((v, i) => c * v - s * Y[i]), up: X.map((v, i) => s * v + c * Y[i]), front: Z.map(v => -v) };
}
const axesFrom = (yaw, pitch) => { const y = yaw * RAD, p = pitch * RAD; return { right: [Math.cos(y), -Math.sin(y), 0], up: [-Math.sin(y) * Math.sin(p), -Math.cos(y) * Math.sin(p), Math.cos(p)], front: [Math.sin(y) * Math.cos(p), Math.cos(y) * Math.cos(p), Math.sin(p)] }; };
const toward = (yaw, pitch) => axesFrom(yaw, pitch).front;

// Seguimiento óptico ultrarrápido de giro de cámara (correlación de perfiles 1D en 48×36 px).
function createOpticalTracker() {
  const W = 48, H = 36, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  let prevX = null, prevY = null, lastTime = -1;
  const corr1D = (a, b, maxShift) => {
    const n = a.length;
    let bestS = 0, bestErr = Infinity, sumErr = 0, count = 0;
    const errs = new Float32Array(maxShift * 2 + 1);
    for (let s = -maxShift; s <= maxShift; s++) {
      let err = 0, m = 0;
      const start = Math.max(0, -s), end = Math.min(n, n - s);
      for (let i = start; i < end; i++) { err += Math.abs(a[i] - b[i + s]); m++; }
      const avg = m ? err / m : Infinity;
      errs[s + maxShift] = avg;
      sumErr += avg; count++;
      if (avg < bestErr) { bestErr = avg; bestS = s; }
    }
    const meanErr = sumErr / Math.max(1, count);
    if (bestErr > meanErr * 0.88) return 0; // sin pico claro (escena sin textura o demasiado borrosa)
    // Refinado subpíxel parabólico
    let sub = bestS;
    if (bestS > -maxShift && bestS < maxShift) {
      const eL = errs[bestS - 1 + maxShift], eC = errs[bestS + maxShift], eR = errs[bestS + 1 + maxShift];
      const denom = eL - 2 * eC + eR;
      if (Math.abs(denom) > 1e-4) sub += clamp(0.5 * (eL - eR) / denom, -0.5, 0.5);
    }
    return sub;
  };
  return {
    reset() { prevX = prevY = null; lastTime = -1; },
    step(video, viewW, viewH) {
      if (!video || video.readyState < 2 || !video.videoWidth) return null;
      if (video.currentTime === lastTime) return null;
      lastTime = video.currentTime;
      // Recorte central (80% del área realmente visible con object-fit:cover) para evitar distorsión de bordes y empatar con el FOV en pantalla
      const vw = video.videoWidth, vh = video.videoHeight;
      const vAspect = vw / vh, sAspect = (viewW && viewH) ? viewW / viewH : vAspect;
      const visW = vAspect > sAspect ? vh * sAspect : vw;
      const visH = vAspect > sAspect ? vh : vw / sAspect;
      const sw = visW * 0.8, sh = visH * 0.8;
      cx.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, W, H);
      const data = cx.getImageData(0, 0, W, H).data;
      const cols = new Float32Array(W), rows = new Float32Array(H);
      let total = 0;
      for (let y = 0; y < H; y++) {
        let rSum = 0;
        const off = y * W * 4;
        for (let x = 0; x < W; x++) {
          const idx = off + x * 4;
          const lum = data[idx] * 0.299 + data[idx + 1] * 0.587 + data[idx + 2] * 0.114;
          cols[x] += lum; rSum += lum;
        }
        rows[y] = rSum / W; total += rows[y];
      }
      const mean = total / H;
      let varX = 0, varY = 0;
      for (let x = 0; x < W; x++) { cols[x] = cols[x] / H - mean; varX += cols[x] * cols[x]; }
      for (let y = 0; y < H; y++) { rows[y] -= mean; varY += rows[y] * rows[y]; }
      if (!prevX || varX / W < 12 && varY / H < 12) {
        prevX = cols; prevY = rows;
        return { dx: 0, dy: 0 };
      }
      const dx = varX / W >= 10 ? corr1D(prevX, cols, 9) : 0;
      const dy = varY / H >= 10 ? corr1D(prevY, rows, 6) : 0;
      prevX = cols; prevY = rows;
      return { dx, dy, W, H };
    },
  };
}

PADS.duendes = {
  panel: true,
  start(d) {
    this.gen = (this.gen || 0) + 1;
    this.load(d);
    this.mode = ''; this.ready = false; this.fx = []; this.balls = []; this.note = null;
    this.drag = { yaw: 0, pitch: 0 }; this.axes = axesFrom(0, 0); this.zero = 0;
    this.throwAt = 0; this.sensor = 0; this.goal = null; this.last = 0;
    this.sent = { yaw: 999, pitch: 0, at: 0 };
    this.optical = createOpticalTracker();
    this.modeConfirm = false; this.reacquiring = false;
  },
  load(d) { Object.assign(this, { phase: d.phase === 'setup' ? 'setup' : 'go', startAt: d.startAt, endAt: d.endAt, secure: d.secure, points: d.points }); this.elves = new Map(d.elves.map(e => [e.n, e])); },
  // Un corte de conexión no debe apagar la cámara ni obligar a empezar otra vez.
  keep() {
    this.endAt = 0;
    cancelAnimationFrame(this.loop); this.loop = 0;
    this.cancelDrag?.();
    this.optical?.reset();
    this.balls = []; this.fx = []; this.note = null;
  }, // partida acabada, pero viene otra: mantiene la cámara sin quemar CPU
  resume(d) {
    this.load(d);
    if (this.ready) {
      send({ type: 'ready', how: this.mode });
      if (this.phase === 'go') this.card('');
      else this.card('<h1>¡Listo!</h1><p>Esperando al resto…</p>');
    } else if (this.phase === 'go' && !this.mode) {
      this.layer?.querySelector('.card')?.classList.add('late');
    }
    if (this.box && !this.loop) { this.last = 0; this.loop = requestAnimationFrame(() => this.frame()); }
  },

  mount(box) {
    this.box = box; box.className = 'p-elf';
    box.innerHTML = '<video playsinline muted autoplay></video><canvas></canvas><div class="over"></div><button id="eZero" aria-label="Centrar en la tele">🎯 Centrar</button><button id="eMode"></button>';
    this.video = box.querySelector('video'); this.c = box.querySelector('canvas'); this.x = this.c.getContext('2d'); this.layer = box.querySelector('.over');
    this.video.muted = true; this.video.playsInline = true;
    this.fit = () => {
      const r = box.getBoundingClientRect(), k = this.k = Math.min(window.LOW_POWER ? 1.25 : 2, devicePixelRatio || 1);
      if (!r.width || !r.height) return;
      this.W = r.width; this.H = r.height;
      this.c.width = Math.round(r.width * k); this.c.height = Math.round(r.height * k);
      this.F = Math.max(r.width, r.height) / 2 / Math.tan(HALF_FOV);
      this.top = Math.max(16, parseFloat(getComputedStyle($('play')).paddingTop) || 16);
    };
    this.fit();
    addEventListener('resize', this.fit);
    addEventListener('orientationchange', this.fit);
    visualViewport?.addEventListener('resize', this.fit);

    this.sensorSrc = ''; this.genSensor = null; this.diag = { req: 'none', ev: 0, nulls: 0, gen: '' };
    this.gotAxes = (src, axes) => {
      const pNew = SENSOR_PRIO[src] || 0, pCur = SENSOR_PRIO[this.sensorSrc] || 0;
      if (this.sensorSrc && pNew < pCur) return;
      const upgraded = this.sensorSrc && pNew > pCur;
      if (upgraded) {
        // Conserva la dirección actual hacia la tele al mejorar de fuente de sensor
        const oldYaw = this.heading().yaw - this.zero;
        this.axes = axes;
        this.zero = this.heading().yaw - oldYaw;
      }
      this.sensorSrc = src; this.sensor++;
      this.goal = axes;
      if (this.sensor === 1) {
        this.axes = this.goal;
        clearTimeout(this.sensorTimer); this.sensorTimer = 0;
        this.sensorWait?.(); this.sensorWait = null;
        // Si el giroscopio despierta tarde estando en modo visión, actualiza suavemente a giroscopio real
        if (this.mode === 'vision') {
          this.mode = 'camara';
          this.zero = this.heading().yaw - this.drag.yaw;
          this.updateButtons();
          if (this.ready) send({ type: 'ready', how: 'camara' });
          this.say('Giroscopio activo', '#8df27f');
        }
      }
    };
    this.onTurn = e => {
      this.diag.ev++;
      if (e.alpha === null || e.beta === null || e.gamma === null) { this.diag.nulls++; return; }
      if (e.alpha === 0 && e.beta === 0 && e.gamma === 0 && this.sensor === 0) return; // evento vacío inicial en algunos Android
      const angle = screen.orientation?.angle ?? window.orientation ?? 0;
      this.gotAxes(e.type, screenAxes(e.alpha, e.beta, e.gamma, angle));
    };
    this.offSensor = () => {
      removeEventListener('deviceorientation', this.onTurn);
      removeEventListener('deviceorientationabsolute', this.onTurn);
      try { this.genSensor?.stop(); } catch {} this.genSensor = null;
    };

    const pics = [
      ['duende', x => drawBuddy(x, { look: 0, color: 5, team: 1 }, { kind: 'cheer' })],
      ['dorado', x => drawBuddy(x, { look: 0, color: 0, team: 1 }, { kind: 'cheer' })],
      ['carbon', x => { x.scale(1.5, 1.5); drawCoalPad(x); }],
    ];
    this.pics = Object.fromEntries(pics.map(([n, draw]) => [n, layer(300, 340, 1, x => { x.translate(150, 320); x.scale(108, 108); draw(x); })]));
    this.shine = glowSprite([[0, 'rgba(255,220,110,.85)'], [1, 'rgba(255,220,110,0)']]);
    this.skyGrad = layer(2, 256, 1, g => { const s = g.createLinearGradient(0, 0, 0, 256); s.addColorStop(0, '#0b1230'); s.addColorStop(0.6, '#27396f'); s.addColorStop(1, '#7c6fa8'); g.fillStyle = s; g.fillRect(0, 0, 2, 256); });
    this.snowGrad = layer(2, 256, 1, g => { const s = g.createLinearGradient(0, 0, 0, 256); s.addColorStop(0, '#cfdcf5'); s.addColorStop(1, '#8ea6d6'); g.fillStyle = s; g.fillRect(0, 0, 2, 256); });

    this.onVisible = async () => {
      if (document.hidden || !this.box || !this.stream || (this.mode !== 'camara' && this.mode !== 'vision')) return;
      const tracks = this.stream.getVideoTracks();
      if (tracks.some(t => t.readyState === 'live')) { this.video?.play().catch(() => {}); return; }
      if (this.reacquiring) return;
      const gen = this.gen;
      this.reacquiring = true;
      try {
        const vw = window.LOW_POWER ? 640 : 1280, vh = window.LOW_POWER ? 360 : 720;
        const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: vw }, height: { ideal: vh } } });
        if (gen !== this.gen || !this.box || (this.mode !== 'camara' && this.mode !== 'vision')) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }
        this.stream?.getTracks().forEach(t => t.stop());
        this.stream = stream;
        this.video.muted = true; this.video.playsInline = true;
        this.video.srcObject = stream;
        this.optical?.reset();
        await this.video.play().catch(() => {});
      } catch {} finally {
        this.reacquiring = false;
      }
    };
    document.addEventListener('visibilitychange', this.onVisible);

    onPress($('eZero'), () => { if (this.center()) { this.say('Centrado', '#fff'); buzz(15); } });
    onPress($('eMode'), () => {
      if (this.mode !== 'camara' && this.mode !== 'vision') return;
      const btn = $('eMode');
      if (!this.modeConfirm) {
        this.modeConfirm = true;
        if (btn) btn.textContent = '¿Sin cámara?';
        clearTimeout(this.modeConfirmT);
        this.modeConfirmT = setTimeout(() => {
          this.modeConfirm = false; this.modeConfirmT = 0;
          if (this.box) this.updateButtons();
        }, 3000);
        buzz(10);
        return;
      }
      clearTimeout(this.modeConfirmT); this.modeConfirmT = 0; this.modeConfirm = false;
      this.gen = (this.gen || 0) + 1;
      this.stopCamera();
      this.mode = 'dedo'; this.drag = { yaw: 0, pitch: 0 };
      this.updateButtons();
      if (this.ready) send({ type: 'ready', how: 'dedo' });
      this.say('Modo bosque', '#cfe0ff');
    });
    this.gestures(); this.intro(); this.loop = requestAnimationFrame(() => this.frame());
  },
  stopCamera() {
    clearTimeout(this.sensorTimer); this.sensorTimer = 0;
    this.sensorWait?.(); this.sensorWait = null;
    this.offSensor?.();
    this.stream?.getTracks().forEach(t => t.stop());
    this.stream = null;
    if (this.video) this.video.srcObject = null;
    this.optical?.reset();
  },
  onPause(on) {
    this.cancelDrag?.();
    this.optical?.reset();
    this.last = performance.now();
    if (on) {
      clearTimeout(this.modeConfirmT); this.modeConfirmT = 0; this.modeConfirm = false;
      if (this.box) this.updateButtons();
    }
  },
  stop() {
    this.gen = (this.gen || 0) + 1;
    cancelAnimationFrame(this.loop);
    clearTimeout(this.modeConfirmT); this.modeConfirmT = 0; this.modeConfirm = false;
    removeEventListener('resize', this.fit);
    removeEventListener('orientationchange', this.fit);
    visualViewport?.removeEventListener('resize', this.fit);
    document.removeEventListener('visibilitychange', this.onVisible);
    this.stopCamera();
  },

  // ---------- Preparación ----------
  updateButtons() {
    const showHudBtns = !this.layer?.innerHTML && (this.mode === 'camara' || this.mode === 'vision');
    const zeroBtn = $('eZero');
    if (zeroBtn) zeroBtn.style.display = showHudBtns ? 'block' : 'none';
    const modeBtn = $('eMode');
    if (!modeBtn) return;
    modeBtn.style.display = showHudBtns ? 'block' : 'none';
    clearTimeout(this.modeConfirmT); this.modeConfirmT = 0; this.modeConfirm = false;
    modeBtn.textContent = this.mode === 'camara' ? '🧭 Giro · 🌲 Bosque' : '📷 Cámara · 🌲 Bosque';
  },
  card(html) { this.layer.innerHTML = html ? `<div class="card">${html}</div>` : ''; this.updateButtons(); },
  intro(problem = '') {
    const jump = !isSecureContext && this.secure, can = isSecureContext && navigator.mediaDevices?.getUserMedia, warn = problem && `<p class="warn">${problem}</p>`;
    if (jump) this.card(`<h2>Abre la versión con cámara</h2><p>Los móviles solo dejan usar la cámara y el giroscopio en páginas seguras (HTTPS). La imagen no se graba ni sale de tu móvil.</p>${certHelp(this.secure)}<button class="btn big" id="eJump">Abrir con cámara</button><button class="btn ghost" id="eHand">Jugar sin cámara</button>`);
    else if (can) this.card(`<h2>Activa la cámara</h2>${warn}<p>Verás los duendes escondidos por la habitación. La imagen no se graba ni sale de tu móvil.</p><button class="btn big" id="eCam">Activar cámara</button><button class="btn ghost" id="eHand">Jugar sin cámara</button>`);
    else this.card(`<h2>Jugarás sin cámara</h2>${warn}<p>Desliza el dedo para mirar a tu alrededor y toca a los duendes.</p><button class="btn big" id="eHand">Vale</button>`);
    $('eHand').onclick = () => this.byHand();
    if ($('eCam')) $('eCam').onclick = () => this.camera();
    if ($('eJump')) $('eJump').onclick = () => jumpToSecure(this.secure, $('eJump'));
  },
  byHand(problem) { this.gen = (this.gen || 0) + 1; this.stopCamera(); this.mode = 'dedo'; this.finish(problem); },
  async camera() {
    const gen = this.gen = (this.gen || 0) + 1;
    if ($('eCam')) { $('eCam').disabled = true; $('eCam').textContent = 'Activando…'; }
    if ($('eHand')) $('eHand').disabled = true;
    // En iPhone el permiso de movimiento debe pedirse directamente en el clic del usuario.
    this.diag = { req: 'none', ev: 0, nulls: 0, gen: '' };
    try {
      if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) {
        const res = await DeviceOrientationEvent.requestPermission();
        this.diag.req = String(res);
      }
    } catch (err) { this.diag.req = `err:${err?.name || err}`; }
    if (gen !== this.gen || !this.box) return;
    this.sensor = 0; this.sensorSrc = ''; this.goal = null;
    this.offSensor();
    addEventListener('deviceorientation', this.onTurn);
    addEventListener('deviceorientationabsolute', this.onTurn);
    const SensorCtor = window.RelativeOrientationSensor || window.AbsoluteOrientationSensor;
    if (SensorCtor) {
      try {
        const s = new SensorCtor({ frequency: 60, referenceFrame: 'screen' });
        s.onreading = () => { if (s.quaternion) this.gotAxes('generic', quatAxes(s.quaternion)); };
        s.onerror = ev => { this.diag.gen = `err:${ev.error?.name || ev.error}`; };
        s.start(); this.genSensor = s; this.diag.gen = 'started';
      } catch (err) { this.diag.gen = `ctor:${err?.name || err}`; }
    }
    try {
      const vw = window.LOW_POWER ? 640 : 1280, vh = window.LOW_POWER ? 360 : 720;
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: vw }, height: { ideal: vh } } });
      } catch (err) {
        if (err?.name === 'NotAllowedError' || err?.name === 'NotFoundError') throw err;
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: true });
      }
      if (gen !== this.gen || !this.box) { this.offSensor(); stream.getTracks().forEach(t => t.stop()); return; }
      this.stream = stream;
      this.video.muted = true; this.video.playsInline = true;
      this.video.srcObject = stream;
      await this.video.play().catch(() => {});
      if (gen !== this.gen || !this.box) { this.stopCamera(); return; }
    } catch (e) {
      this.offSensor();
      if (gen !== this.gen || !this.box) return;
      this.intro(e.name === 'NotAllowedError' ? 'No has dado permiso para la cámara. Puedes cambiarlo en los ajustes del navegador o jugar sin ella.' : 'No se ha podido abrir la cámara: quizá la esté usando otra aplicación.');
      return;
    }
    if (!this.sensor) await new Promise(r => {
      this.sensorWait = r;
      clearTimeout(this.sensorTimer);
      this.sensorTimer = setTimeout(() => { this.sensorTimer = 0; this.sensorWait = null; r(); }, 1600);
    });
    if (gen !== this.gen || !this.box) { this.stopCamera(); return; }
    keepAwake(true);
    if (!this.sensor) {
      // Sin giroscopio (p.ej. iPhone Safari con certificado local): usamos seguimiento óptico de la cámara
      // para que los duendes se muevan con el salón al girar el móvil (y además se puede deslizar el dedo).
      this.mode = 'vision';
      this.drag = { yaw: 0, pitch: 0 };
      this.optical.reset();
    } else {
      this.mode = 'camara';
    }
    this.layer.innerHTML = `<div class="aim"><h2>Apunta a la tele</h2><i></i><p>Ponte de pie, céntrala en el círculo y toca la pantalla${this.mode === 'vision' ? '<br><small>(Seguimiento por cámara activo: gira suavemente o desliza el dedo)</small>' : ''}</p></div>`;
    this.updateButtons();
    this.layer.firstChild.onclick = () => {
      if (this.center()) this.finish();
      else this.layer.querySelector('p').textContent = 'Levanta el móvil: tiene que apuntar a la tele';
    };
  },
  heading() { const f = this.axes.front; return { yaw: Math.atan2(f[0], f[1]) / RAD, pitch: Math.asin(clamp(f[2], -1, 1)) / RAD }; },
  center() {
    if (this.mode === 'vision' || this.mode === 'dedo') {
      this.drag = { yaw: 0, pitch: 0 };
      this.zero = 0;
      this.optical?.reset();
      return true;
    }
    const h = this.heading();
    if (this.mode === 'camara' && Math.abs(h.pitch) > 65) return false;
    this.zero = h.yaw;
    return true;
  },
  finish(problem) {
    this.ready = true; buzz([20, 30, 20]); send({ type: 'ready', how: this.mode });
    if (this.phase === 'setup') {
      const canBegin = typeof boss !== 'undefined' && boss && typeof room !== 'undefined' && room?.noTv;
      this.card(`<h2>¡Listo!</h2>${problem ? `<p>${problem}</p>` : (this.mode === 'dedo' ? '<p>Desliza el dedo para mirar a tu alrededor.</p>' : '')}<p>Esperando a los demás…</p>${canBegin ? '<button class="btn big" id="eBegin">Empezar ya</button>' : ''}`);
      this.layer.firstChild.classList.add('small');
      if (canBegin && $('eBegin')) {
        this.layer.firstChild.style.setProperty('pointer-events', 'auto', 'important');
        $('eBegin').onclick = () => { $('eBegin').disabled = true; act({ do: 'begin' }); };
      }
    } else {
      this.card('');
      if (problem) this.say('Desliza para mirar', '#fff');
    }
  },

  // ---------- Partida ----------
  event(e) {
    if (e.type === 'go') { this.phase = 'go'; this.startAt = e.startAt; this.endAt = e.endAt; if (this.ready) this.card(''); else if (!this.mode) this.layer.querySelector('.card')?.classList.add('late'); }
    if (e.type === 'elf') { this.elves.set(e.elf.n, e.elf); if (e.elf.kind === 'dorado') { this.say('¡Duende dorado!', '#ffd166'); buzz([20, 30, 20]); pulse('#ffd166', 240); } }
    if (e.type === 'gone') { const f = this.elves.get(e.n); this.elves.delete(e.n); if (f && e.by !== me.id) this.fx.push({ elf: f, at: performance.now(), t: Clock.now(), text: '¡Volando!', color: '#fff' }); }
    if (e.type === 'mine') { this.points = e.total; this.say(`${e.points > 0 ? '+' : '−'}${Math.abs(e.points)}${e.run >= 3 ? ` · racha de ${e.run}` : ''}`, e.points > 0 ? '#ffd166' : '#ff8a8f'); buzz(e.points > 0 ? [15, 25, 40] : 200); pulse(e.points > 0 ? '#ffd166' : '#ff4d5e', 220); }
    if (e.type === 'late') { this.elves.delete(e.n); this.say('¡Se te ha escapado!', '#cfe0ff'); }
    if (e.type === 'rush') { this.say('🎅 ¡INVASIÓN FINAL!', '#ffd166'); buzz([30, 30, 70]); pulse('#ffd166', 280); }
    if (e.type === 'restore' && e.elf) this.elves.set(e.elf.n, e.elf);
  },
  say(text, color) { this.note = { text, color, at: performance.now() }; },
  playing() { const t = Clock.now(); return this.ready && this.phase === 'go' && t >= this.startAt && t < this.endAt; },
  // Posición en pantalla de algo que está a `yaw` grados de la tele y a `pitch` del horizonte.
  project(yaw, pitch) {
    const d = toward(yaw + this.zero, pitch), z = dot3(d, this.axes.front), a = dot3(d, this.axes.right), b = dot3(d, this.axes.up);
    return { x: this.W / 2 + a / Math.max(0.05, z) * this.F, y: this.H / 2 - b / Math.max(0.05, z) * this.F, front: z > 0.12, side: Math.sign(a) || 1, off: Math.acos(clamp(z, -1, 1)) };
  },
  spot(e, t) {
    const s = (t - e.at) / 1000, yaw = e.y0 + e.a * Math.sin(e.w * s + e.f), pitch = e.p0 + e.b * Math.abs(Math.sin(2 * e.w * s)), p = this.project(yaw, pitch);
    p.yaw = yaw; p.h = this.F * (e.kind === 'carbon' ? 0.44 : 0.64) / e.d; return p;
  },
  hitAt(x, y, t, scale = 1) {
    let best = null;
    for (const e of this.elves.values()) {
      if (t < e.at || t > e.until) continue;
      const p = this.spot(e, t);
      if (!p.front) continue;
      const dx = Math.abs(x - p.x) / (Math.max(44, p.h * 0.52) * scale);
      const dy = Math.abs(y - p.y) / (Math.max(52, p.h * 0.68) * scale);
      if (dx < 1 && dy < 1 && (!best || dx + dy < best.q)) best = { e, p, q: dx + dy };
    }
    return best;
  },
  gestures() {
    const c = this.c; let drag = null;
    this.cancelDrag = () => { drag = null; };
    c.onpointerdown = e => {
      if (window.gamePaused) return;
      const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; e.preventDefault();
      // En modo cámara/giroscopio, disparar al instante al tocar; en dedo/visión, disparar si toca un duende
      // o permitir arrastrar para girar (y si fue un toque corto sin mover, disparar a la mirilla central).
      if (this.mode === 'camara') { this.tap(x, y, true); return; }
      if (this.tap(x, y, false)) return;
      if (drag) return;
      try { c.setPointerCapture(e.pointerId); } catch {}
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: x, sy: y, moved: 0 };
    };
    c.onpointermove = e => {
      if (drag?.id !== e.pointerId || !this.F) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.moved += Math.hypot(dx, dy);
      const q = 1.25 / this.F / RAD;
      this.drag.yaw -= dx * q;
      if (this.mode === 'dedo') this.drag.yaw = clamp(this.drag.yaw, -145, 145);
      this.drag.pitch = clamp(this.drag.pitch + dy * q, -48, 48);
      drag.x = e.clientX; drag.y = e.clientY;
    };
    c.onpointerup = e => {
      if (drag?.id !== e.pointerId) return;
      const shortTap = drag.moved < 10 && (this.mode === 'vision' || this.mode === 'dedo');
      const sx = drag.sx, sy = drag.sy;
      drag = null;
      if (shortTap) this.tap(sx, sy, true);
    };
    c.onpointercancel = c.onlostpointercapture = e => {
      if (drag?.id === e.pointerId) drag = null;
    };
  },
  tap(x, y, allowReticle = true) {
    if (window.gamePaused || !this.playing() || performance.now() < this.throwAt) return false;
    const t = Clock.now();
    // 1) Tocar directamente sobre un duende.
    let best = this.hitAt(x, y, t, 1), aimX = x, aimY = y;
    // 2) Si se apuntó con la mirilla central (cámara/visión), tocar cualquier zona de la pantalla dispara al centro.
    if (!best && allowReticle) {
      const centerHit = this.hitAt(this.W / 2, this.H / 2, t, 1.05);
      if (centerHit) { best = centerHit; aimX = centerHit.p.x; aimY = centerHit.p.y; }
    }
    if (!best && !allowReticle) return false;
    this.throwAt = performance.now() + 280;
    this.balls.push({ x: aimX, y: aimY, at: performance.now(), hit: !!best });
    buzz(8);
    if (best) {
      send({ type: 'grab', n: best.e.n, t });
      this.elves.delete(best.e.n);
      this.fx.push({ elf: best.e, at: performance.now() + 110, t });
    }
    return true;
  },

  frame() {
    if (!this.box) return;
    this.loop = requestAnimationFrame(() => this.frame());
    if (window.gamePaused || document.hidden) { this.last = performance.now(); return; }
    if (!this.W || !this.H) { this.fit(); if (!this.W || !this.H) return; }
    const { x, W, H, k } = this, now = performance.now(), t = Clock.now(), q = 1 - Math.exp(-(now - (this.last || now)) / 20);
    this.last = now;

    if (this.mode === 'vision' && this.stream && this.playing()) {
      if (now - (this.lastOpt || 0) >= (window.LOW_POWER ? 48 : 36)) {
        this.lastOpt = now;
        const mv = this.optical.step(this.video, W, H);
        if (mv && (mv.dx || mv.dy)) {
          // Convierte desplazamiento en el 80% del área visible a grados que empatan 1:1 con la proyección (this.F).
          const fovX = (0.8 * W / this.F) / RAD;
          const fovY = (0.8 * H / this.F) / RAD;
          this.drag.yaw = (((this.drag.yaw - mv.dx / mv.W * fovX + 540) % 360) + 360) % 360 - 180;
          this.drag.pitch = clamp(this.drag.pitch + mv.dy / mv.H * fovY, -48, 48);
        }
      }
      this.zero = 0; this.axes = axesFrom(this.drag.yaw, this.drag.pitch);
    } else if (!this.sensor || this.mode === 'dedo') {
      this.zero = 0; this.axes = axesFrom(this.drag.yaw, this.drag.pitch);
    } else if (this.goal) {
      // Suavizar 20 ms quita el temblor del sensor y re-ortogonaliza los ejes (Gram-Schmidt) para giros bruscos.
      const f = unit(this.goal.front.map((v, i) => lerp(this.axes.front[i], v, q)));
      const u0 = unit(this.goal.up.map((v, i) => lerp(this.axes.up[i], v, q)));
      const rRaw = cross3(f, u0);
      const r = Math.hypot(...rRaw) > 1e-4 ? unit(rRaw) : unit(this.goal.right);
      const u = unit(cross3(r, f));
      this.axes = { right: r, up: u, front: f };
    }

    x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, W, H);
    if (!this.stream) this.forest(x); else if (this.ready) this.tv(x);
    const h = this.heading(), yaw = turnTo(this.zero, h.yaw);
    if (this.playing()) {
      if (now - this.sent.at > 110 && Math.abs(turnTo(this.sent.yaw, yaw)) > 0.8) {
        this.sent = { yaw, at: now };
        sendFast({ type: 'look', yaw: Math.round(yaw * 10) / 10, pitch: Math.round(h.pitch) });
      }
      let near = null, seen = 0; const list = [];
      for (const e of this.elves.values()) {
        if (t < e.at || t > e.until) continue;
        const p = this.spot(e, t); list.push([e, p]);
        if (p.front && p.x > -p.h * 0.3 && p.x < W + p.h * 0.3 && p.y > 0 && p.y < H) seen++;
        else if (e.kind !== 'carbon' && (!near || p.off < near.off)) near = p;
      }
      list.sort((a, b) => b[0].d - a[0].d).forEach(([e, p]) => { if (p.front) this.elf(x, e, p, t); });
      const locked = this.hitAt(W / 2, H / 2, t, 1.05);
      this.reticle(x, locked?.e || null, now);
      if (!seen && near) this.arrow(x, near.side, now);
      this.radar(x, list, yaw); this.hud(x, t);
    } else if (this.ready && this.phase === 'go' && t < this.startAt) {
      this.text(x, String(Math.max(1, Math.ceil((this.startAt - t) / 1000))), H * 0.26, 130, '#fff');
    }
    this.effects(x, now);
    if (this.note) {
      const z = (now - this.note.at) / 1300;
      if (z >= 1) this.note = null;
      else { x.globalAlpha = Math.min(1, (1 - z) * 3); this.text(x, this.note.text, H * 0.3 - z * 30, this.note.text.length < 5 ? 84 : 36, this.note.color); x.globalAlpha = 1; }
    }
  },
  text(x, s, y, size, c, px = this.W / 2) { x.font = `900 ${size}px ui-rounded,system-ui,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = size * 0.16; x.strokeStyle = 'rgba(10,8,24,.8)'; x.strokeText(s, px, y); x.fillStyle = c; x.fillText(s, px, y); },
  elf(x, e, p, t) {
    const age = t - e.at, left = e.until - t, z = Math.min(1, age / 220, left / 220) * p.h, tilt = Math.sin(t / 260 + e.n) * (e.kind === 'carbon' ? 0 : 0.09), a = Math.atan2(this.axes.right[2], this.axes.up[2]);
    x.save(); x.translate(p.x, p.y); x.rotate(a); oval(x, 0, p.h * 0.5, z * 0.34, z * 0.07, 'rgba(0,0,0,.3)'); if (e.kind === 'dorado') stamp(x, this.shine, 0, 0, z * (0.85 + 0.1 * Math.sin(t / 90)));
    x.rotate(tilt); x.drawImage(this.pics[e.kind], -z * 0.5, z * 0.5 - z * 1.07, z, z * 1.133); x.restore();
  },
  effects(x, now) {
    if (!this._ballSpr) this._ballSpr = layer(104, 104, 1, c => ball3d(c, 52, 52, 48, '#fff', '#b9cdf2'));
    let bw = 0;
    for (let i = 0; i < this.balls.length; i++) if (now - this.balls[i].at < 420) this.balls[bw++] = this.balls[i];
    this.balls.length = bw;
    for (const b of this.balls) { const q = clamp((now - b.at) / 110); if (q < 1) { const rad = lerp(46, 16, q); x.drawImage(this._ballSpr, lerp(this.W / 2, b.x, q) - rad, lerp(this.H * 1.05, b.y, q) - rad, rad * 2, rad * 2); } else { const r = (now - b.at - 110) / 310; x.globalAlpha = 1 - r; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + b.x; dot(x, b.x + Math.cos(a) * r * 62, b.y + Math.sin(a) * r * 62 + r * r * 30, 9 * (1 - r) + 2, '#fff'); } x.globalAlpha = 1; } }
    let fw = 0;
    for (let i = 0; i < this.fx.length; i++) if (now - this.fx[i].at < 520) this.fx[fw++] = this.fx[i];
    this.fx.length = fw;
    for (const f of this.fx) { const p = this.spot(f.elf, f.t), q = Math.max(0, (now - f.at) / 520); if (!p.front) continue; x.save(); x.globalAlpha = 1 - q; x.translate(p.x, p.y - q * 40); x.rotate(q * 5); const z = p.h * (1 - q * 0.7); x.drawImage(this.pics[f.elf.kind], -z * 0.5, -z * 0.57, z, z * 1.133); x.restore(); if (f.text) { x.globalAlpha = 1 - q; this.text(x, f.text, p.y - p.h * 0.6 - q * 30, 24, f.color, p.x); x.globalAlpha = 1; } }
  },
  arrow(x, side, now) { const px = side > 0 ? this.W - 44 - Math.sin(now / 130) * 8 : 44 + Math.sin(now / 130) * 8, y = this.H / 2; dot(x, px, y, 34, 'rgba(10,8,24,.6)'); x.strokeStyle = '#ffd166'; x.lineWidth = 9; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(px - side * 8, y - 16); x.lineTo(px + side * 9, y); x.lineTo(px - side * 8, y + 16); x.stroke(); },
  reticle(x, locked, now) {
    const cx = this.W / 2, cy = this.H / 2;
    const isCoal = locked?.kind === 'carbon';
    const r = locked ? 22 + Math.sin(now / 90) * 2.5 : 18;
    x.strokeStyle = locked ? (isCoal ? '#ff6b7a' : '#ffd166') : 'rgba(255,255,255,.4)';
    x.lineWidth = locked ? 3.5 : 2;
    x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.stroke();
    dot(x, cx, cy, locked ? 4 : 2.5, locked ? (isCoal ? '#ff6b7a' : '#ffd166') : 'rgba(255,209,102,.7)');
  },
  // Radar: arriba, hacia donde miro.
  radar(x, list, yaw) {
    const r = 44, px = this.W - r - 14, py = r + (this.top || 16); dot(x, px, py, r, 'rgba(10,8,24,.65)'); x.fillStyle = 'rgba(255,255,255,.22)'; x.beginPath(); x.moveTo(px, py); x.arc(px, py, r, -Math.PI / 2 - 0.42, -Math.PI / 2 + 0.42); x.closePath(); x.fill();
    const at = (a, d) => [px + Math.sin(a * RAD) * r * d, py - Math.cos(a * RAD) * r * d], [tx, ty] = at(-yaw, 0.93); x.fillStyle = '#7fd0ff'; x.fillRect(tx - 6, ty - 4, 12, 8);
    for (const [e, p] of list) { const [a, b] = at(p.yaw - yaw, 0.35 + (e.d - 1.6) * 0.2); dot(x, a, b, e.kind === 'dorado' ? 6 : 4.5, { duende: '#8df27f', dorado: '#ffd166', carbon: '#8b84a3' }[e.kind]); } dot(x, px, py, 4, '#fff');
  },
  hud(x, t) {
    const s = Math.max(0, Math.ceil((this.endAt - t) / 1000)), top = this.top || 16;
    x.fillStyle = 'rgba(10,8,24,.65)'; x.beginPath(); x.roundRect(12, top, 176, 52, 18); x.fill();
    x.textBaseline = 'middle'; x.textAlign = 'left'; x.font = '900 28px ui-rounded,system-ui,sans-serif';
    x.fillStyle = '#ffd166'; x.fillText(this.points, 28, top + 27);
    x.textAlign = 'right'; x.fillStyle = s < 11 ? '#ff9a8f' : '#fff';
    x.fillText(`${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`, 174, top + 27);
  },
  tv(x) { const p = this.project(0, 0); if (!p.front) return; const w = this.F * 0.36, h = w * 0.56; x.save(); x.translate(p.x, p.y); x.rotate(Math.atan2(this.axes.right[2], this.axes.up[2])); x.globalAlpha = 0.4; x.strokeStyle = '#7fd0ff'; x.lineWidth = 3; x.setLineDash([10, 10]); x.beginPath(); x.roundRect(-w / 2, -h / 2, w, h, 12); x.stroke(); x.restore(); },
  // Bosque nevado para jugar sin cámara (usa degradados en caché).
  forest(x) {
    const { W, H } = this, hy = this.project(this.heading().yaw - this.zero, 0).y;
    if (hy > H) { x.fillStyle = '#0b1230'; x.fillRect(0, 0, W, hy - H); }
    if (hy > 0) x.drawImage(this.skyGrad, 0, hy - H, W, H);
    if (hy < H) { x.drawImage(this.snowGrad, 0, hy, W, H * 0.8); if (hy + H * 0.8 < H) { x.fillStyle = '#8ea6d6'; x.fillRect(0, hy + H * 0.8, W, H - (hy + H * 0.8)); } }
    if (!this.trees) { const r = seeded(8); this.pine = layer(200, 260, 1, q => drawPine(q, 100, 255, 240, '#1d4a44', '#e8f1ff')); this.cabin = layer(260, 220, 1, q => drawCabin(q, 130, 210, 180)); this.trees = Array.from({ length: 30 }, (_, i) => ({ yaw: i * 12 + r() * 8 - 180, d: 3 + r() * 5, cabin: i % 11 === 4 })).filter(q => Math.abs(q.yaw) > 14).sort((a, b) => b.d - a.d); this.stars = Array.from({ length: 70 }, () => [r() * 360, 8 + r() * 50, 0.8 + r() * 1.6]); }
    for (const [a, b, q] of this.stars) { const p = this.project(a, b); if (p.front) dot(x, p.x, p.y, q, 'rgba(255,255,255,.85)'); }
    for (const q of this.trees) { const p = this.project(q.yaw, -7 / q.d - 1); if (!p.front || p.x < -300 || p.x > W + 300) continue; const h = this.F * 1.9 / q.d, pic = q.cabin ? this.cabin : this.pine, w = h * pic.width / pic.height; x.drawImage(pic, p.x - w / 2, p.y - h, w, h); }
    const p = this.project(0, 0); if (p.front) { const w = this.F * 0.42, h = w * 0.56; x.fillStyle = '#0c0818'; x.beginPath(); x.roundRect(p.x - w / 2, p.y - h / 2, w, h, 12); x.fill(); x.fillStyle = '#3c78c8'; x.beginPath(); x.roundRect(p.x - w / 2 + 7, p.y - h / 2 + 7, w - 14, h - 14, 7); x.fill(); this.text(x, 'TELE', p.y, w * 0.16, '#fff', p.x); }
  },
};
function drawCoalPad(x) { x.fillStyle = '#17141f'; path(x, [[-0.5, 0], [-0.58, -0.36, -0.36, -0.6, -0.06, -0.62], [0.3, -0.66, 0.6, -0.42, 0.52, 0]], true); x.fill(); x.fillStyle = '#39344a'; path(x, [[-0.36, -0.3], [-0.2, -0.54], [0.04, -0.4], [-0.08, -0.2]], true); x.fill(); x.fillStyle = '#2a2638'; path(x, [[0.1, -0.34], [0.3, -0.5], [0.44, -0.24], [0.22, -0.12]], true); x.fill(); dot(x, -0.14, -0.16, 0.04, '#ff7a3d'); dot(x, 0.3, -0.08, 0.03, '#ffb03d'); }
