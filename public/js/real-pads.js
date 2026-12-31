// Mandos móviles de los 6 minijuegos interactivos con el mundo real (sensores + cámara + micrófono + respaldo táctil).

function sensorGateHtml(title, body, secure, needsPerm, askLabel, fallbackLabel) {
  if (!isSecureContext && secure) {
    return `<div class="r-card"><h2>${title}</h2><p>${body}</p>${certHelp(secure)}<button class="btn big" id="rJump">🔒 Abrir con sensor</button><button class="btn ghost" id="rTouch">${fallbackLabel}</button></div>`;
  }
  if (needsPerm) {
    return `<div class="r-card"><h2>${title}</h2><p>${body}</p><button class="btn big" id="rAsk">${askLabel}</button><button class="btn ghost" id="rTouch">${fallbackLabel}</button></div>`;
  }
  return '';
}
const prepBanner = d => (d?.phase === 'prep'
  ? '<div id="rPrep" style="width:calc(100% - 56px);align-self:flex-start;padding:8px 14px;border-radius:14px;background:rgba(31,168,95,.25);border:2px solid #57e38d;color:#b8ffd0;font-size:calc(15px*var(--tx,1));font-weight:800;text-align:left">✅ ¡Listo! Esperando al resto…</div>'
  : '');

// 1) BANDEJA DE NIEVE (portador = móvil plano boca arriba / saboteador = retos + ráfagas + sustos)
PADS['bandeja-de-nieve'] = {
  panel: true, free: false,
  start(d) {
    this.d = d; this.mode = ''; this.deg = 0; this.gx = 0; this.gy = 0;
    this.wx = d.wx || 0; this.wy = d.wy || 0; this.windBy = ''; this.targetId = '';
    this.windUntil = d.windUntil || 0; this.scareUntil = d.scareUntil || 0; this.scareText = d.scareText || '';
    this.cdWind = d.cdWind || 0; this.cdScare = d.cdScare || 0;
    this.gotSensor = false; this.lastSend = 0; this.lastFrame = 0; this.gen = (this.gen || 0) + 1;
    this.rest = restDetector(); this.fx = 0; this.fy = 0; this.seed = Math.random() * 99;
  },
  resume(d) {
    this.d = d;
    this.wx = d.wx || 0; this.wy = d.wy || 0; this.windBy = '';
    if (this.targetId && !(d.targets || []).some(t => t.id === this.targetId)) this.targetId = '';
    this.windUntil = d.windUntil || 0; this.scareUntil = d.scareUntil || 0; this.scareText = d.scareText || '';
    this.cdWind = d.cdWind || 0; this.cdScare = d.cdScare || 0;
    this.lastFrame = 0;
    if (this.mode) {
      if (!d.ready) send({ type: 'ready' });
      this.render();
    }
  },
  onPause(on) {
    if (on) { this.lastFrame = 0; this.touchDown = false; }
    else {
      this.rest?.reset();
      if (this.d?.phase === 'prep' && this.mode) send({ type: 'ready' });
    }
  },
  mount(box) {
    this.box = box; box.className = 'p-real'; keepAwake(true);
    this.stopSensor = null; this.raf = 0;
    const gate = sensorGateHtml('❄️ Bandeja de nieve', 'Necesitamos el sensor de inclinación para saber si mantienes el móvil plano boca arriba.', this.d.secure, Sensors.needsMotionPermission(), '📱 Activar sensor', '👆 Jugar con el dedo');
    if (gate) {
      box.innerHTML = gate;
      if ($('rJump')) $('rJump').onclick = () => jumpToSecure(this.d.secure, $('rJump'));
      if ($('rTouch')) $('rTouch').onclick = () => this.begin('touch');
      if ($('rAsk')) $('rAsk').onclick = async () => {
        const gen = this.gen = (this.gen || 0) + 1; $('rAsk').disabled = true;
        const ok = await Sensors.requestMotion();
        if (gen !== this.gen || !this.box) return;
        this.begin(ok === 'granted' || ok === 'none' ? 'sensor' : 'touch');
      };
    } else {
      this.begin('sensor');
    }
  },
  begin(mode) {
    const g = this.gen = (this.gen || 0) + 1;
    this.stopSensor?.(); this.stopSensor = null;
    this.mode = mode;
    this.gotSensor = false;
    send({ type: 'ready' });
    if (mode === 'sensor') {
      let got = false;
      this.stopSensor = Sensors.watchMotion(s => {
        got = true; this.gotSensor = true;
        if (!live || window.gamePaused) return;
        if (this.d.role === 'carrier' || this.d.phase === 'prep') {
          if (!s.motionOnly) {
            this.deg = s.flatDeg; this.gx = s.gx; this.gy = s.gy; this.rest.push(s.gx, s.gy, s.gz);
            if (this.d.phase === 'playing') this.pushTilt();
          }
        } else if (this.d.role === 'saboteur' && s.shake != null && s.shake > 11 && Clock.now() >= this.cdWind && this.d.phase === 'playing') {
          this.cdWind = Clock.now() + 3200; send({ type: 'wind', to: this.targetId }); buzz(30);
        }
      });
      // Si en 1.4s no llega ninguna lectura de acelerómetro, pasamos suavemente al modo táctil
      padAfter(1400, () => { if (g === this.gen && !got && this.box && this.mode === 'sensor') { this.stopSensor?.(); this.stopSensor = null; this.gotSensor = false; this.mode = 'touch'; this.render(); } });
    }
    this.render();
    cancelAnimationFrame(this.raf); this.lastFrame = 0;
    this.loop();
  },
  pushTilt(force = false) {
    if (!live || window.gamePaused) return;
    const t = performance.now();
    if (!force && t - this.lastSend < 75) return;
    const deg = Math.round(this.deg * 10) / 10, gx = Math.round(this.gx * 100) / 100, gy = Math.round(this.gy * 100) / 100, rest = this.resting ? 1 : 0;
    const key = `${deg}|${gx}|${gy}|${rest}`;
    if (!force && key === this._lastTiltKey && t - this.lastSend < 400) return;
    this.lastSend = t; this._lastTiltKey = key;
    sendFast({ type: 'tilt', deg, gx, gy, ...(rest ? { rest: 1 } : {}) });
  },
  get resting() { return this.mode === 'sensor' && this.rest.resting; },
  // Con el dedo el copo se escapa solo y hay que devolverlo al centro: si no, bastaría con no tocar nada.
  drift() {
    const t = Clock.now() / 1000 + this.seed;
    const dx = 0.3 * Math.sin(t * 1.15) + 0.17 * Math.sin(t * 2.3 + 1), dy = 0.27 * Math.cos(t * 0.95) + 0.17 * Math.sin(t * 2.05 + 2);
    this.gx = clamp(dx + this.fx, -1, 1); this.gy = clamp(dy + this.fy, -1, 1);
    this.deg = Math.asin(clamp(Math.hypot(this.gx, this.gy), 0, 1)) * 180 / Math.PI;
  },
  render() {
    if (!this.box) return;
    const d = this.d;
    if (d.phase === 'switch') {
      this.els = {};
      this.box.innerHTML = `<div class="msg"><h1>🔄 ¡Cambio de papeles!</h1><p>Prepárate para el siguiente turno</p></div>`;
      return;
    }
    if (d.role === 'carrier' || d.phase === 'prep') {
      this.box.innerHTML = `<div class="r-tray">${prepBanner(d)}<div class="r-top"><b>❄️ ¡MANTENLO PLANO!</b><small id="snStat">Pantalla hacia arriba${d.round ? ` · Turno ${d.round}/${d.total}` : ''}</small></div>
        <div class="r-bubble" id="snZone"><div class="r-ring"></div><div class="r-dot" id="snDot">❄️</div></div>
        <div class="r-scare" id="snScare" hidden></div>
        ${this.mode === 'touch' ? '<p class="soft">El copo se escapa: arrastra hacia el lado contrario para centrarlo</p>' : '<button class="k-small" id="snFallback">Prefiero el dedo</button>'}</div>`;
      if ($('snFallback')) $('snFallback').onclick = () => { this.stopSensor?.(); this.stopSensor = null; this.gotSensor = false; this.mode = 'touch'; this.render(); };
      this.els = { dot: $('snDot'), z: $('snZone'), stat: $('snStat'), sc: $('snScare') };
      this._lStat = ''; this._lBg = ''; this._lBd = ''; this._lSc = ''; this._lTr = '';
      const z = $('snZone'), dotEl = $('snDot');
      this.maxR = z && dotEl && z.clientWidth ? Math.max(18, (z.clientWidth - dotEl.offsetWidth) / 2 - 6) : 84;
      if (this.mode === 'touch') {
        this.touchDown = false; this.touchId = null; let zRect = null;
        const move = e => {
          if (!live || window.gamePaused) return;
          const r = zRect || (zRect = z.getBoundingClientRect());
          if (!r.width || !r.height) return;
          const nx = clamp((e.clientX - r.left - r.width / 2) / (r.width * 0.42), -1, 1);
          const ny = clamp((e.clientY - r.top - r.height / 2) / (r.height * 0.42), -1, 1);
          this.fx = nx * 0.75; this.fy = -ny * 0.75;
        };
        z.onpointerdown = e => { if (this.touchDown) return; e.preventDefault(); zRect = z.getBoundingClientRect(); this.touchDown = true; this.touchId = e.pointerId; try { z.setPointerCapture(e.pointerId); } catch {} move(e); };
        z.onpointermove = e => { if (!this.touchDown || e.pointerId !== this.touchId) return; move(e); };
        z.onpointerup = z.onpointercancel = z.onlostpointercapture = e => {
          if (!this.touchDown || (e?.pointerId != null && e.pointerId !== this.touchId)) return;
          this.touchDown = false; this.touchId = null; this.fx = 0; this.fy = 0;
        };
      }
    } else {
      const tgts = d.targets || [];
      if (this.targetId && !tgts.some(t => t.id === this.targetId)) this.targetId = '';
      const picker = tgts.length > 1
        ? `<div class="r-targets" id="snTgts"><button type="button" data-to="" class="${!this.targetId ? 'on' : ''}">🎯 Al líder</button>${tgts.map(t => `<button type="button" data-to="${esc(t.id)}" class="${this.targetId === t.id ? 'on' : ''}">${esc(t.name)}</button>`).join('')}</div>`
        : '';
      this.box.innerHTML = `<div class="r-sab">${prepBanner(d)}<div class="r-top"><b>😈 ¡SABOTEA AL RIVAL!</b><small>Sin tocarles el móvil</small></div>
        <div class="r-chal" id="snChal">${esc(d.challenge || '¡Hazles reír en el salón!')}</div>
        ${picker}
        <div class="r-acts"><button class="btn big" id="snWind">💨 Ráfaga helada</button><button class="btn big ghost" id="snScareBtn">👻 Falsa alarma</button></div>
        ${this.mode === 'sensor' ? '<p class="soft">También puedes agitar tu móvil para lanzar ráfagas</p>' : '<p class="soft">Pulsa para lanzar ráfagas y falsas alarmas</p>'}</div>`;
      if ($('snTgts')) $('snTgts').querySelectorAll('button').forEach(b => {
        onPress(b, () => {
          this.targetId = b.dataset.to || '';
          $('snTgts').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
          buzz(12);
        });
      });
      onPress($('snWind'), () => { if (!live || Clock.now() < this.cdWind || window.gamePaused || this.d.phase !== 'playing') return; this.cdWind = Clock.now() + 900; send({ type: 'wind', to: this.targetId }); buzz(35); });
      onPress($('snScareBtn'), () => { if (!live || Clock.now() < this.cdScare || window.gamePaused || this.d.phase !== 'playing') return; this.cdScare = Clock.now() + 900; send({ type: 'scare', to: this.targetId }); buzz(35); });
      this.els = { wind: $('snWind'), scare: $('snScareBtn') };
      this._lWind = ''; this._lScare = '';
    }
  },
  loop() {
    if (!this.box) return;
    this.raf = requestAnimationFrame(() => this.loop());
    if (!live || window.gamePaused || document.hidden) return;
    const nowPerf = performance.now();
    this.lastFrame = nowPerf;
    const t = Clock.now(), els = this.els || {};
    if (this.d.role === 'carrier' || this.d.phase === 'prep') {
      const wOn = this.d.phase === 'playing' && t < this.windUntil;
      if (this.d.phase === 'playing' && this.d.role === 'carrier') {
        if (this.mode === 'touch') { this.drift(); this.pushTilt(); }
        else if (this.gotSensor && nowPerf - this.lastSend >= 500) this.pushTilt(true);
      }
      const effX = this.gx + (wOn ? this.wx : 0), effY = this.gy + (wOn ? this.wy : 0);
      const effDeg = this.deg > 90 ? this.deg : Math.asin(clamp(Math.hypot(effX, effY), 0, 1)) * 180 / Math.PI;
      const { dot, z, stat, sc } = els;
      if (dot) {
        const maxR = this.maxR || 84;
        const rx = effX * maxR * 1.45, ry = -effY * maxR * 1.45;
        const rLen = Math.hypot(rx, ry);
        const k = rLen > maxR ? maxR / rLen : 1;
        const tr = `translate3d(${(rx * k).toFixed(1)}px,${(ry * k).toFixed(1)}px,0)`;
        if (tr !== this._lTr) { this._lTr = tr; dot.style.transform = tr; }
        const ok = effDeg <= 13, warn = effDeg <= 24;
        const bg = ok ? '#1fa85f' : warn ? '#e8a100' : '#dc2b3c';
        if (bg !== this._lBg) { this._lBg = bg; dot.style.background = bg; }
      }
      if (stat) {
        const gTxt = this.d.snow ? `❄️ ${this.d.snow} g · ` : '';
        const goldTxt = this.d.gold ? '🌟 ×2 · ' : '';
        const txt = this.resting && this.d.phase === 'playing' ? '✋ ¡Cógelo en la mano! Apoyado no vale'
          : wOn && this.windBy
          ? `💨 ¡${this.windBy} te lanzó viento! (${Math.round(effDeg)}°)`
          : `${goldTxt}${gTxt}${effDeg <= 13 ? '✨ ¡Perfecto!' : effDeg <= 24 ? '👍 Aguanta…' : '⚠️ ¡SE CAE!'} (${Math.round(effDeg)}°)`;
        if (txt !== this._lStat) { this._lStat = txt; stat.textContent = txt; }
      }
      if (z) {
        const bd = this.d.gold ? '#ffe47a' : effDeg > 24 ? '#ff5a6a' : 'var(--gold)';
        if (bd !== this._lBd) { this._lBd = bd; z.style.borderColor = bd; }
      }
      if (sc) {
        const hide = t >= this.scareUntil;
        if (sc.hidden !== hide) sc.hidden = hide;
        if (!hide) {
          const st = `🚨 ${this.scareText}`;
          if (st !== this._lSc) { this._lSc = st; sc.textContent = st; }
        }
      }
    } else {
      if (els.wind) {
        const l = Math.ceil((this.cdWind - t) / 1000), txt = l > 0 ? `💨 Recargando (${l}s)` : '💨 Ráfaga helada';
        if (txt !== this._lWind) { this._lWind = txt; els.wind.disabled = l > 0; els.wind.textContent = txt; }
      }
      if (els.scare) {
        const l = Math.ceil((this.cdScare - t) / 1000), txt = l > 0 ? `👻 Recargando (${l}s)` : '👻 Falsa alarma';
        if (txt !== this._lScare) { this._lScare = txt; els.scare.disabled = l > 0; els.scare.textContent = txt; }
      }
    }
  },
  event(e) {
    if (e.type === 'role') {
      this.d = { ...this.d, ...e };
      this.deg = 0; this.gx = 0; this.gy = 0; this.fx = 0; this.fy = 0; this.rest.reset(); this.wx = 0; this.wy = 0; this.windBy = ''; this.targetId = '';
      this.windUntil = 0; this.scareUntil = 0; this.scareText = ''; this.cdWind = 0; this.cdScare = 0;
      if (this.mode) this.render();
    }
    else if (e.type === 'snow') { this.d.snow = e.snow; this.d.gold = !!e.gold; }
    else if (e.type === 'gold') { this.d.gold = true; buzz([20, 20, 40]); pulse('#ffd166', 260); }
    else if (e.type === 'wind') { this.windUntil = e.until; this.wx = e.wx; this.wy = e.wy; this.windBy = e.by || ''; buzz([40, 30, 60]); pulse('#7fd0ff', 280); }
    else if (e.type === 'scare') { this.scareUntil = e.until; this.scareText = e.by ? `${e.by}: ${e.text}` : e.text; buzz([90, 40, 90, 40, 120]); pulse('#ff4d5e', 400); }
    else if (e.type === 'cd') { if (e.kind === 'wind') this.cdWind = e.until; else this.cdScare = e.until; }
    else if (e.type === 'challenge' && $('snChal')) $('snChal').textContent = e.text;
  },
  stop() { this.gen = (this.gen || 0) + 1; this.stopSensor?.(); this.stopSensor = null; cancelAnimationFrame(this.raf); },
};

// 2) BUSCA EL COLOR (cámara real en vivo analizando el centro + respaldo de paleta táctil)
const COLOR_META = {
  rojo: { name: 'ROJO', hex: '#e63946', emoji: '🔴' }, verde: { name: 'VERDE', hex: '#1fa85f', emoji: '🟢' },
  azul: { name: 'AZUL', hex: '#2b7de9', emoji: '🔵' }, amarillo: { name: 'AMARILLO', hex: '#f4c430', emoji: '🟡' },
  naranja: { name: 'NARANJA', hex: '#f27a1a', emoji: '🟠' }, morado: { name: 'MORADO', hex: '#8b46d6', emoji: '🟣' },
  blanco: { name: 'BLANCO', hex: '#f5f7fc', emoji: '⚪' }, negro: { name: 'NEGRO', hex: '#232836', emoji: '⚫' },
};
PADS['caza-el-color'] = {
  panel: true, free: true,
  start(d) { this.d = d; this.mode = ''; this.facing = 'environment'; this.holdMs = 0; this.lastT = 0; this.lockUntil = 0; this.hurryUntil = 0; this.touchHold = null; this.touchRaf = 0; this.gen = (this.gen || 0) + 1; },
  resume(d) {
    this.d = d; this.holdMs = 0; this.cancelTouchHold();
    if (this.mode === 'touch' || this.stopCam) {
      if (!d.ready) send({ type: 'ready' });
      this.paint();
    }
  },
  onPause(on) {
    if (on) { this.holdMs = 0; this.cancelTouchHold(); }
    else if (this.d?.phase === 'prep' && (this.mode === 'touch' || this.stopCam)) send({ type: 'ready' });
  },
  cancelTouchHold() {
    cancelAnimationFrame(this.touchRaf); this.touchRaf = 0;
    if (this.touchHold?.fill) this.touchHold.fill.style.width = '0%';
    this.touchHold = null;
  },
  mount(box) {
    this.box = box; box.className = 'p-real'; keepAwake(true);
    this.stopCam = null;
    if (!isSecureContext && this.d.secure) {
      box.innerHTML = sensorGateHtml('🎨 Busca el color', 'La cámara solo funciona en página segura (HTTPS).', this.d.secure, false, '', '👆 Jugar con paleta');
      $('rJump').onclick = () => jumpToSecure(this.d.secure, $('rJump'));
      $('rTouch').onclick = () => this.startTouch();
      return;
    }
    box.innerHTML = `<div class="r-card"><h2>🎨 Busca el color</h2><p>Activa la cámara para enfocar objetos reales del salón. La imagen nunca sale de tu móvil.</p><button class="btn big" id="rCam">📸 Activar cámara</button><button class="btn ghost" id="rTouch">👆 Jugar sin cámara</button></div>`;
    $('rCam').onclick = () => this.startCam();
    $('rTouch').onclick = () => this.startTouch();
  },
  async startCam() {
    const gen = this.gen = (this.gen || 0) + 1;
    this.cancelTouchHold(); this.stopCam?.(); this.stopCam = null;
    if ($('rCam')) $('rCam').disabled = true;
    this.box.innerHTML = `<div class="r-cam"><video id="cVid" playsinline muted autoplay></video><div class="r-cHead" id="cHead"></div><div class="r-scope"><div class="r-scopeIn" id="cRing"></div></div><div style="position:absolute;left:14px;right:14px;bottom:calc(max(20px,env(safe-area-inset-bottom)) + 90px);z-index:5;display:flex;justify-content:space-between;gap:8px;pointer-events:none"><button type="button" class="k-small" id="cPal" style="pointer-events:auto;background:rgba(8,14,38,.86);border:1.5px solid var(--line);color:#fff">🎨 Paleta</button><button type="button" class="k-small" id="cFlip" disabled style="pointer-events:auto;background:rgba(8,14,38,.86);border:1.5px solid var(--line);color:#fff">🔄 Cámara</button></div><div class="r-cFoot" id="cFoot">Enfoca el color pedido…</div></div>`;
    if ($('cPal')) $('cPal').onclick = () => this.startTouch();
    if ($('cFlip')) $('cFlip').onclick = () => { if ($('cFlip').disabled) return; $('cFlip').disabled = true; this.facing = this.facing === 'environment' ? 'user' : 'environment'; this.startCam(); };
    try {
      const stop = await Sensors.watchColor($('cVid'), col => this.onColor(col), this.facing);
      if (gen !== this.gen || !this.box) { stop(); return; }
      this.stopCam = stop;
      this.mode = 'cam';
      if ($('cFlip')) $('cFlip').disabled = false;
      send({ type: 'ready' });
      this.paint();
    } catch {
      if (gen !== this.gen || !this.box) return;
      this.startTouch('No se pudo abrir la cámara. Juega con la paleta táctil.');
    }
  },
  startTouch(note = '') {
    this.gen = (this.gen || 0) + 1; this.cancelTouchHold(); this.stopCam?.(); this.stopCam = null;
    this.mode = 'touch';
    send({ type: 'ready' });
    this.paint(note);
  },
  onColor(col) {
    if (!live || !this.box || this.mode !== 'cam' || window.gamePaused) return;
    const t = performance.now(), dt = this.lastT ? Math.min(200, t - this.lastT) : 80; this.lastT = t;
    const ring = $('cRing'), foot = $('cFoot'), tgt = this.d.target;
    if (ring) ring.style.borderColor = `rgb(${col.r},${col.g},${col.b})`;
    if (this.d.phase !== 'hunt' || this.d.found || !tgt) { this.holdMs = 0; return; }
    if (col.name === tgt.id) {
      this.holdMs += dt;
      const pct = Math.min(100, Math.round(this.holdMs / 550 * 100));
      if (ring) { ring.style.borderColor = '#57e38d'; ring.style.boxShadow = `0 0 ${12 + pct * 0.25}px #57e38d, 0 0 0 4px rgba(0,0,0,.5)`; }
      if (foot) foot.textContent = `🎯 ¡Mantén ahí! ${pct}%`;
      if (this.holdMs >= 550) {
        this.d.found = true; this.holdMs = 0;
        const hex = '#' + [col.r, col.g, col.b].map(v => v.toString(16).padStart(2, '0')).join('');
        send({ type: 'found', color: tgt.id, rgb: hex });
        buzz([25, 30, 50]); pulse('#57e38d', 300);
        this.paint();
      }
    } else {
      this.holdMs = Math.max(0, this.holdMs - dt * 1.4);
      if (ring) ring.style.boxShadow = '0 0 0 4px rgba(0,0,0,.5)';
      if (foot && Clock.now() >= (this.hurryUntil || 0)) foot.textContent = col.name ? `Viendo: ${col.name.toUpperCase()} · Busca ${tgt.name}` : `Busca algo ${tgt.name}`;
    }
  },
  paint(note = '') {
    if (!this.box || !this.mode) return;
    this.cancelTouchHold();
    const d = this.d, tgt = d.target;
    if (this.mode === 'cam') {
      const h = $('cHead'), f = $('cFoot');
      if (h) h.innerHTML = d.phase === 'prep'
        ? '<span style="background:rgba(31,168,95,.9);color:#fff">✅ ¡Listo! Esperando al resto…</span>'
        : tgt ? `<span style="background:${tgt.hex};color:${tgt.id === 'blanco' || tgt.id === 'amarillo' ? '#20131c' : '#fff'}">${tgt.emoji} Busca: ${esc(tgt.name)}</span>` : 'Prepárate…';
      if (f) f.textContent = d.phase === 'prep'
        ? 'Cámara lista · Mira la tele'
        : d.found ? (d.gained > 0 ? `✅ ¡Encontrado! (+${d.gained} pts)` : '✅ ¡Encontrado!')
        : d.phase === 'reveal' ? 'Mira la tele…'
        : tgt ? `Apunta a algo ${tgt.name}` : 'Esperando color…';
      return;
    }
    if (d.phase === 'prep') {
      this.box.innerHTML = `<div class="r-pal">${prepBanner(d)}<div class="msg"><h1>🎨 Busca el color</h1><p>Paleta lista · Mira la tele</p></div></div>`;
      return;
    }
    if (d.phase !== 'hunt' || !tgt) {
      this.box.innerHTML = `<div class="msg"><h1>${d.found ? '✅ ¡Lo encontraste!' : '🎨 Busca el color'}</h1><p>${d.points} puntos</p></div>`;
      return;
    }
    if (d.found) {
      this.box.innerHTML = `<div class="msg good"><h1>✅ ¡Encontrado!</h1>${d.gained > 0 ? `<p class="plus">+${d.gained}</p>` : ''}<p>${d.points} puntos</p></div>`;
      return;
    }
    const keys = Object.keys(COLOR_META).sort(() => Math.random() - 0.5);
    const canCam = isSecureContext && navigator.mediaDevices?.getUserMedia;
    this.box.innerHTML = `<div class="r-pal"><div class="r-top"><b>${tgt.emoji} Mantén pulsado el ${esc(tgt.name)}</b><small id="palNote">${note ? esc(note) : 'Sin cámara vale la mitad de puntos'}</small></div>
      <div class="r-swatches">${keys.map(k => { const lt = k === 'blanco' || k === 'amarillo'; return `<button data-k="${k}" style="position:relative;overflow:hidden;background:${COLOR_META[k].hex};color:${lt ? '#1c1424' : '#fff'};text-shadow:${lt ? 'none' : '0 2px 8px rgba(0,0,0,.65)'};touch-action:none" aria-label="${COLOR_META[k].name}"><i style="position:absolute;inset:0;width:0%;background:rgba(255,255,255,.45);pointer-events:none;border-radius:16px"></i><span style="position:relative">${COLOR_META[k].name}</span></button>`; }).join('')}</div>${canCam ? '<button type="button" class="k-small" id="cRetry">📸 Activar cámara</button>' : ''}</div>`;
    if ($('cRetry')) $('cRetry').onclick = () => this.startCam();
    this.box.querySelectorAll('[data-k]').forEach(b => {
      const fill = b.querySelector('i');
      const stopHold = () => { if (this.touchHold?.btn === b) this.cancelTouchHold(); };
      b.onpointerdown = e => {
        e.preventDefault();
        if (!live || window.gamePaused || d.found) return;
        const now = Clock.now();
        if (now < this.lockUntil) return;
        if (b.dataset.k !== tgt.id) {
          this.cancelTouchHold();
          this.lockUntil = now + 1000;
          buzz(90); pulse('#ff6b7a', 240);
          if ($('palNote')) $('palNote').textContent = '❌ ¡Color equivocado! Espera 1 s…';
          padAfter(1020, () => { if ($('palNote') && !d.found && Clock.now() >= this.lockUntil) $('palNote').textContent = 'Sin cámara vale la mitad de puntos'; });
          return;
        }
        try { b.setPointerCapture(e.pointerId); } catch {}
        this.cancelTouchHold();
        this.touchHold = { btn: b, fill, start: performance.now() };
        const tick = () => {
          if (!this.touchHold || this.touchHold.btn !== b || !live || window.gamePaused || document.hidden || d.found) { this.cancelTouchHold(); return; }
          const pct = clamp((performance.now() - this.touchHold.start) / 1200, 0, 1);
          fill.style.width = `${Math.round(pct * 100)}%`;
          if (pct >= 1) {
            this.cancelTouchHold();
            d.found = true;
            send({ type: 'found', color: tgt.id, rgb: tgt.hex, touch: 1 });
            buzz([20, 30, 40]); pulse('#57e38d', 260);
            this.paint();
            return;
          }
          this.touchRaf = requestAnimationFrame(tick);
        };
        this.touchRaf = requestAnimationFrame(tick);
      };
      b.onpointerup = b.onpointercancel = b.onlostpointercapture = stopHold;
    });
  },
  event(e) {
    if (e.type === 'state') { this.d = { ...this.d, ...e }; this.holdMs = 0; this.paint(); }
    else if (e.type === 'found') { this.d.found = true; this.d.gained = e.gained; this.d.points = e.points; this.paint(); }
    else if (e.type === 'hurry' && !this.d.found) {
      this.hurryUntil = Clock.now() + 2000;
      buzz([40, 25, 40]); pulse('#ffd166', 240);
      if ($('cFoot')) $('cFoot').textContent = `⚡ ¡${e.by} ya lo encontró! ¡Date prisa!`;
      if ($('palNote')) $('palNote').textContent = `⚡ ¡${e.by} ya lo encontró! ¡Date prisa!`;
    }
  },
  stop() { this.gen = (this.gen || 0) + 1; this.cancelTouchHold(); this.stopCam?.(); this.stopCam = null; },
};

// 3) ¡SOPLA EL REGALO! (micrófono real midiendo el soplido + fuelle táctil de respaldo)
PADS['sopla-el-regalo'] = {
  panel: true, free: false,
  start(d) { this.d = d; this.mode = ''; this.level = 0; this.holding = false; this.holdId = null; this.lastSend = 0; this.lastSentV = -1; this.lastFrame = 0; this._noteGen = 0; this.gen = (this.gen || 0) + 1; },
  keep() { this.d.endAt = 0; this.holding = false; this.holdId = null; this.level = 0; cancelAnimationFrame(this.raf); this.raf = 0; },
  resume(d) {
    this.d = d; this.holding = false; this.holdId = null; this.level = 0; this.lastSentV = -1; this.lastFrame = 0;
    if (this.mode) {
      if (!d.ready) send({ type: 'ready' });
      this.render();
    }
  },
  onPause(on) {
    if (on) { this.holding = false; this.holdId = null; this.level = 0; this.lastFrame = 0; $('blBtn')?.classList.remove('on'); }
    else if (this.d?.phase === 'prep' && this.mode) send({ type: 'ready' });
  },
  mount(box) {
    this.box = box; box.className = 'p-real'; keepAwake(true);
    this.stopMic = null; this.raf = 0;
    this._onBlur = () => {
      if (!this.box) return;
      this.holding = false; this.holdId = null; this.level = 0;
      $('blBtn')?.classList.remove('on');
      if (this.d?.phase === 'playing' && live && !window.gamePaused) { this.lastSentV = 0; send({ type: 'blow', v: 0 }); }
    };
    this._onVis = () => { if (document.hidden) this._onBlur(); };
    addEventListener('blur', this._onBlur);
    document.addEventListener('visibilitychange', this._onVis);
    if (!isSecureContext && this.d.secure) {
      box.innerHTML = sensorGateHtml('💨 ¡Sopla el regalo!', 'El micrófono solo se puede usar en página segura (HTTPS).', this.d.secure, false, '', '👆 Jugar con botón');
      $('rJump').onclick = () => jumpToSecure(this.d.secure, $('rJump'));
      $('rTouch').onclick = () => this.startTouch();
      return;
    }
    box.innerHTML = `<div class="r-card"><h2>💨 ¡Sopla el regalo!</h2><p>Permite el micrófono y sopla suavemente o fuerte al móvil para hacer subir tu globo. Nunca se graba audio.</p><button class="btn big" id="rMic">🎤 Activar micrófono</button><button class="btn ghost" id="rTouch">👆 Usar botón de fuelle</button></div>`;
    $('rMic').onclick = () => this.startMic();
    $('rTouch').onclick = () => this.startTouch();
  },
  async startMic() {
    const gen = this.gen = (this.gen || 0) + 1;
    if ($('rMic')) $('rMic').disabled = true;
    try {
      const stop = await Sensors.watchMic(lvl => {
        if (gen !== this.gen || !this.box || this.mode !== 'mic' || !live || window.gamePaused) return;
        this.level = lvl;
        this.push();
      });
      if (gen !== this.gen || !this.box) { stop(); return; }
      this.stopMic = stop; this.mode = 'mic';
      send({ type: 'ready' });
      this.render();
    } catch {
      if (gen !== this.gen || !this.box) return;
      this.startTouch();
    }
  },
  startTouch() {
    this.gen = (this.gen || 0) + 1; this.stopMic?.(); this.stopMic = null;
    this.mode = 'touch'; this.holding = false;
    send({ type: 'ready' });
    this.render();
  },
  render() {
    if (!this.box) return;
    const mic = this.mode === 'mic';
    this.box.innerHTML = `<div class="r-blow">${prepBanner(this.d)}<div class="r-top"><b>💨 ${mic ? '¡SOPLA AL MÓVIL!' : '¡MANTÉN PARA SOPLAR!'}</b><small id="blPts">${this.d.points || 0} puntos</small></div>
      <div class="r-meter"><div class="r-fill" id="blBar"></div><span id="blIco">🎈</span></div>
      ${mic ? '<button class="k-small" id="blSwap">Prefiero botón táctil</button>' : '<button class="btn big r-bellow" id="blBtn">💨 SOPLAR</button>'}</div>`;
    if ($('blSwap')) $('blSwap').onclick = () => this.startTouch();
    if ($('blBtn')) {
      const b = $('blBtn');
      const release = e => {
        if (e?.pointerId != null && this.holdId !== null && e.pointerId !== this.holdId) return;
        this.holding = false; this.holdId = null; b.classList.remove('on');
      };
      b.onpointerdown = e => { if (this.holding) return; e.preventDefault(); this.holdId = e.pointerId; try { b.setPointerCapture(e.pointerId); } catch {} this.holding = true; b.classList.add('on'); buzz(10); };
      b.onpointerup = b.onpointercancel = b.onlostpointercapture = release;
    }
    this.barEl = $('blBar'); this._lastPct = -1;
    cancelAnimationFrame(this.raf); this.lastFrame = 0;
    this.loop();
  },
  push(force = false) {
    if (!live || window.gamePaused || this.d?.phase !== 'playing') return;
    const t = performance.now(), v = Math.round(this.level * 100) / 100;
    if (!force && t - this.lastSend < 65) return;
    if (!force && v === this.lastSentV && t - this.lastSend < 380) return;
    this.lastSend = t; this.lastSentV = v;
    if (v === 0) send({ type: 'blow', v }); else sendFast({ type: 'blow', v });
  },
  loop() {
    if (!this.box) return;
    this.raf = requestAnimationFrame(() => this.loop());
    const nowPerf = performance.now();
    const dt = this.lastFrame ? Math.min(0.05, Math.max(0, (nowPerf - this.lastFrame) / 1000)) : 0.016;
    this.lastFrame = nowPerf;
    if (!live || window.gamePaused || document.hidden) return;
    if (this.mode === 'touch') {
      this.level = this.holding ? Math.min(1, this.level + 4.8 * dt) : Math.max(0, this.level - 4.2 * dt);
      this.push();
    }
    const pct = Math.round(this.level * 100);
    if (this.barEl && pct !== this._lastPct) { this._lastPct = pct; this.barEl.style.transform = `scaleY(${(pct / 100).toFixed(2)})`; }
  },
  event(e) {
    if (e.type === 'phase') { this.d.phase = e.phase; this.d.endAt = e.endAt; $('rPrep')?.remove(); }
    else if (e.type === 'hit') { this.d.points = e.points; if ($('blPts')) $('blPts').textContent = `${e.points} puntos`; buzz(e.pts > 0 ? 18 : 90); pulse(e.pts > 0 ? '#ffd166' : '#ff4d5e', 200); }
    else if (e.type === 'gust') {
      const ng = ++this._noteGen;
      buzz([45, 25, 65]); pulse('#7fd0ff', 280);
      if ($('blPts')) $('blPts').textContent = `💨 ¡${e.by} soltó una ráfaga!`;
      padAfter(1700, () => { if (ng === this._noteGen && $('blPts')) $('blPts').textContent = `${this.d.points || 0} puntos`; });
    }
  },
  stop() {
    this.gen = (this.gen || 0) + 1;
    if (this._onBlur) removeEventListener('blur', this._onBlur);
    if (this._onVis) document.removeEventListener('visibilitychange', this._onVis);
    this._onBlur = this._onVis = null;
    this.stopMic?.(); this.stopMic = null; cancelAnimationFrame(this.raf); this.raf = 0;
  },
};

// 4) RITMO Y ZAMBOMBA (acelerómetro agitando al ritmo + botón táctil)
PADS['agita-la-zambomba'] = {
  panel: true, free: false,
  start(d) { this.d = d; this.mode = ''; this.energy = 0; this.peakEnergy = 0; this.gy = 0; this.lastSend = 0; this.lastTouchSent = 0; this.lastFrame = 0; this._noteGen = 0; this.gen = (this.gen || 0) + 1; },
  keep() { this.d.endAt = 0; this.energy = 0; this.peakEnergy = 0; cancelAnimationFrame(this.raf); this.raf = 0; },
  resume(d) {
    this.d = d; this.energy = 0; this.peakEnergy = 0; this.lastFrame = 0;
    if (this.mode) {
      if (!d.ready) send({ type: 'ready' });
      this.render();
      cancelAnimationFrame(this.raf); this.lastFrame = 0;
      this.loop();
    }
  },
  onPause(on) {
    if (on) { this.energy = 0; this.peakEnergy = 0; this.lastFrame = 0; }
    else if (this.d?.phase === 'prep' && this.mode) send({ type: 'ready' });
  },
  mount(box) {
    this.box = box; box.className = 'p-real'; keepAwake(true);
    this.stopSensor = null; this.raf = 0;
    const gate = sensorGateHtml('🥁 Ritmo y zambomba', 'Activa el sensor de movimiento para agitar el móvil al ritmo de la fiesta.', this.d.secure, Sensors.needsMotionPermission(), '📱 Activar movimiento', '👆 Jugar tocando');
    if (gate) {
      box.innerHTML = gate;
      if ($('rJump')) $('rJump').onclick = () => jumpToSecure(this.d.secure, $('rJump'));
      if ($('rTouch')) $('rTouch').onclick = () => this.begin('touch');
      if ($('rAsk')) $('rAsk').onclick = async () => {
        const gen = this.gen = (this.gen || 0) + 1; $('rAsk').disabled = true;
        const ok = await Sensors.requestMotion();
        if (gen !== this.gen || !this.box) return;
        this.begin(ok === 'granted' || ok === 'none' ? 'sensor' : 'touch');
      };
    } else this.begin('sensor');
  },
  begin(mode) {
    const g = this.gen = (this.gen || 0) + 1;
    this.stopSensor?.(); this.stopSensor = null;
    this.mode = mode;
    this.peakEnergy = 0;
    send({ type: 'ready' });
    if (mode === 'sensor') {
      let got = false;
      this.stopSensor = Sensors.watchMotion(s => {
        if (s.shake != null) got = true;
        if (!live || window.gamePaused) return;
        if (!s.motionOnly) this.gy = s.gy;
        if (s.shake != null) {
          const e = clamp((s.shake - 1.2) / 14, 0, 1);
          this.peakEnergy = Math.max(this.peakEnergy, e);
          this.energy = Math.max(this.energy, e);
          this.push();
        } else if (performance.now() - this.lastSend >= 140) {
          this.push();
        }
      });
      padAfter(1400, () => { if (g === this.gen && !got && this.box && this.mode === 'sensor') { this.stopSensor?.(); this.stopSensor = null; this.mode = 'touch'; this.render(); } });
    }
    this.render();
    cancelAnimationFrame(this.raf); this.lastFrame = 0;
    this.loop();
  },
  render() {
    if (!this.box) return;
    const cue = this.d.cue || { id: 'shake', label: '🥁 ¡AGITA!', color: '#ffd166' };
    this.box.innerHTML = `<div class="r-shake">${prepBanner(this.d)}<div class="r-top"><b id="shCue" style="color:${cue.color}">${esc(cue.label)}</b><small id="shPts">${this.d.points || 0} puntos</small></div>
      <div class="r-meter"><div class="r-fill" id="shBar"></div><span id="shIco">🥁</span></div>
      ${this.mode === 'touch' ? '<div class="r-acts"><button class="btn big" id="shTap">🥁 ¡AGITAR!</button><button class="btn big ghost" id="shUp">🙌 ¡ARRIBA!</button></div>' : '<p class="soft">¡Sujeta bien el móvil al agitarlo!</p><button class="k-small" id="shSwap">Prefiero botón táctil</button>'}</div>`;
    this.barEl = $('shBar'); this._lastPct = -1;
    if ($('shSwap')) $('shSwap').onclick = () => { this.stopSensor?.(); this.stopSensor = null; this.mode = 'touch'; this.energy = 0; this.peakEnergy = 0; this.gy = 0; this.render(); };
    if ($('shTap')) onPress($('shTap'), () => { if (!live || window.gamePaused || this.d?.phase !== 'playing') return; this.energy = Math.min(1, Math.max(0.55, this.energy * 0.45 + 0.55)); this.gy = 0; this.upHoldUntil = 0; buzz(12); this.push(true); });
    if ($('shUp')) onPress($('shUp'), () => { if (!live || window.gamePaused || this.d?.phase !== 'playing') return; this.gy = 0.95; this.energy = 0.3; this.upHoldUntil = performance.now() + 260; buzz(20); this.push(true); });
  },
  push(force = false) {
    if (!live || window.gamePaused || this.d?.phase !== 'playing') return;
    const t = performance.now();
    if (!force && t - this.lastSend < 70) return;
    if (this.mode === 'touch' && this.upHoldUntil && t >= this.upHoldUntil) { this.upHoldUntil = 0; this.gy = 0; }
    const val = this.mode === 'sensor' ? this.peakEnergy : this.energy;
    const rounded = Math.round(clamp(val, 0, 1) * 100) / 100, gy = Math.round(this.gy * 100) / 100;
    const key = `${rounded}|${gy}`;
    if (!force && key === this._lastShKey && t - this.lastSend < 400) return;
    this.lastSend = t; this.peakEnergy = 0; this.lastTouchSent = rounded; this._lastShKey = key;
    sendFast({ type: 'shake', e: rounded, gy });
  },
  loop() {
    if (!this.box) return;
    this.raf = requestAnimationFrame(() => this.loop());
    const nowPerf = performance.now();
    const dt = this.lastFrame ? Math.min(0.05, Math.max(0, (nowPerf - this.lastFrame) / 1000)) : 0.016;
    this.lastFrame = nowPerf;
    if (!live || window.gamePaused || document.hidden) return;
    this.energy *= Math.exp(-dt * (this.mode === 'touch' ? 11 : 7));
    if (this.energy < 0.01) this.energy = 0;
    if (this.mode === 'touch' && this.d?.phase === 'playing') {
      if (this.energy > 0) this.push();
      else if (this.lastTouchSent > 0) this.push(true);
    }
    const pct = Math.round(this.energy * 100);
    if (this.barEl && pct !== this._lastPct) { this._lastPct = pct; this.barEl.style.transform = `scaleY(${(pct / 100).toFixed(2)})`; }
  },
  event(e) {
    if (e.type === 'phase') { this.d.phase = e.phase; this.d.endAt = e.endAt; $('rPrep')?.remove(); }
    else if (e.type === 'cue') { this.d.cue = e.cue; if (this.mode === 'touch') this.gy = 0; if ($('shCue')) { $('shCue').textContent = e.cue.label; $('shCue').style.color = e.cue.color; } buzz(e.cue.id === 'freeze' ? [60, 40, 60] : 25); }
    else if (e.type === 'score') { this.d.points = e.points; if ($('shPts')) $('shPts').textContent = `${e.points} puntos`; }
    else if (e.type === 'fever') {
      const ng = ++this._noteGen;
      buzz([25, 25, 45]); pulse('#ffd166', 280);
      if ($('shPts')) $('shPts').textContent = '🔥 ¡SUBIDÓN GRUPAL ×1.5!';
      padAfter(1800, () => { if (ng === this._noteGen && $('shPts')) $('shPts').textContent = `${this.d.points || 0} puntos`; });
    }
    else if (e.type === 'foul') { this.d.points = e.points; if ($('shPts')) $('shPts').textContent = `${e.points} puntos`; buzz(90); pulse('#ff4d5e', 200); }
    else if (e.type === 'up') { this.d.points = e.points; if ($('shPts')) $('shPts').textContent = `${e.points} puntos`; buzz([20, 30, 40]); pulse('#57e38d', 240); }
  },
  stop() {
    this.gen = (this.gen || 0) + 1;
    if (this._onBlur) removeEventListener('blur', this._onBlur);
    if (this._onVis) document.removeEventListener('visibilitychange', this._onVis);
    this._onBlur = this._onVis = null;
    this.stopSensor?.(); this.stopSensor = null; cancelAnimationFrame(this.raf); this.raf = 0;
  },
};

// 5) ESTATUAS DE HIELO (detector de quietud/temblor + respaldo táctil de pulso)
PADS['estatua-de-hielo'] = {
  panel: true, free: true,
  start(d) { this.d = d; this.mode = ''; this.tremor = 0; this.peakTremor = 0; this.touchDown = false; this.touchId = null; this.holdStartedAt = 0; this.muteShakeUntil = 0; this.booCd = d.booCd || 0; this.booNoteUntil = 0; this.lastSend = 0; this.hb = 0; this.rest = restDetector(0.0022, 3000); this.seed = Math.random() * 99; this.gen = (this.gen || 0) + 1; },
  resume(d) {
    this.d = d; this.tremor = 0; this.peakTremor = 0; this.touchDown = false;
    this.booCd = d.booCd || 0; this.booNoteUntil = 0;
    if (d.phase === 'hold') this.holdStartedAt = Clock.now();
    if (this.mode) {
      if (!d.ready) send({ type: 'ready' });
      this.render();
    }
  },
  onPause(on) {
    if (on) { this.touchDown = false; this.peakTremor = 0; this.tremor = 0; }
    else {
      this.rest?.reset();
      this.muteShakeUntil = performance.now() + 750;
      if (this.d?.phase === 'hold') this.holdStartedAt = Clock.now();
      if (this.d?.phase === 'prep' && this.mode) send({ type: 'ready' });
    }
  },
  mount(box) {
    this.box = box; box.className = 'p-real'; keepAwake(true);
    this.stopSensor = null;
    const gate = sensorGateHtml('🧊 Estatuas de hielo', 'Usamos el sensor de movimiento para detectar hasta el más mínimo temblor.', this.d.secure, Sensors.needsMotionPermission(), '📱 Activar sensor', '👆 Jugar con el dedo');
    if (gate) {
      box.innerHTML = gate;
      if ($('rJump')) $('rJump').onclick = () => jumpToSecure(this.d.secure, $('rJump'));
      if ($('rTouch')) $('rTouch').onclick = () => this.begin('touch');
      if ($('rAsk')) $('rAsk').onclick = async () => {
        const gen = this.gen = (this.gen || 0) + 1; $('rAsk').disabled = true;
        const ok = await Sensors.requestMotion();
        if (gen !== this.gen || !this.box) return;
        this.begin(ok === 'granted' || ok === 'none' ? 'sensor' : 'touch');
      };
    } else this.begin('sensor');
  },
  begin(mode) {
    const g = this.gen = (this.gen || 0) + 1;
    this.stopSensor?.(); this.stopSensor = null;
    this.mode = mode;
    this.peakTremor = 0; this.tremor = 0;
    if (this.d.phase === 'hold') this.holdStartedAt = Clock.now();
    send({ type: 'ready' });
    if (mode === 'sensor') {
      let got = false;
      this.stopSensor = Sensors.watchMotion(s => {
        got = true;
        if (!s.motionOnly) this.rest.push(s.gx, s.gy, s.gz);
        if (!live || window.gamePaused || document.hidden || this.d.phase !== 'hold' || this.d.broken) return;
        const hapticsActive = performance.now() < (this.muteShakeUntil || 0);
        const shakePart = !hapticsActive && s.shake != null ? s.shake / 4.5 : 0;
        const rotPart = !hapticsActive ? (s.rot || 0) / 140 : 0;
        const v = clamp(shakePart + rotPart, 0, 1);
        this.peakTremor = Math.max(this.peakTremor, v);
        this.tremor = Math.max(this.tremor * 0.6, v);
        this.push();
      });
      padAfter(1400, () => { if (g === this.gen && !got && this.box && this.mode === 'sensor') { this.stopSensor?.(); this.stopSensor = null; this.mode = 'touch'; if (this.d?.phase === 'hold') this.holdStartedAt = Clock.now(); this.render(); } });
    }
    clearInterval(this.hb);
    this.hb = setInterval(() => this.heartbeat(), 180);
    this.render();
  },
  updateBooBtn() {
    const b = $('icBoo'); if (!b) return;
    const l = Math.ceil((this.booCd - Clock.now()) / 1000);
    b.disabled = l > 0;
    b.textContent = l > 0 ? `📣 Recargando (${l}s)` : '📣 ¡BÚ! Asustar rival';
  },
  heartbeat() {
    if (!this.box || !live || window.gamePaused || document.hidden || this.d.phase !== 'hold') return;
    if (this.d.broken) { this.updateBooBtn(); return; }
    if (this.booNoteUntil && Clock.now() >= this.booNoteUntil) {
      this.booNoteUntil = 0;
      const el = $('icHp'), hp = this.d.hp ?? 100;
      if (el) { el.textContent = `Hielo: ${hp}%`; el.style.color = hp > 60 ? '#8ce0ff' : hp > 30 ? '#ffd166' : '#ff7b84'; }
    }
    const now = performance.now();
    if (this.mode === 'sensor') {
      if (this.rest.resting) { // apoyado en un mueble: el hielo se va derritiendo
        this.peakTremor = Math.max(this.peakTremor, 0.25);
        if ($('icHp')) { $('icHp').textContent = '✋ ¡En la mano! Apoyado no vale'; $('icHp').style.color = '#ffd166'; this.booNoteUntil = Clock.now() + 600; }
      }
      if (now - this.lastSend >= 400) this.push(true);
    } else if (this.mode === 'touch') {
      if (!this.touchDown) {
        const v = Clock.now() - this.holdStartedAt > 1200 ? 0.85 : 0;
        this.peakTremor = Math.max(this.peakTremor, v);
        if (v > 0 || now - this.lastSend >= 400) this.push(v > 0);
      } else if (now - this.lastSend >= 400) {
        this.push(true);
      }
    }
  },
  push(force = false) {
    if (!live || window.gamePaused) return;
    const t = performance.now();
    if (!force && t - this.lastSend < 75) return;
    const v = Math.round(clamp(this.peakTremor, 0, 1) * 100) / 100;
    if (!force && v === this._lastTremor && t - this.lastSend < 400) return;
    this.lastSend = t; this.peakTremor = 0; this._lastTremor = v;
    sendFast({ type: 'tremor', v });
    const fill = $('icFill');
    if (fill && v !== this._lastFillV) { this._lastFillV = v; fill.style.transform = `scaleX(${v.toFixed(2)})`; }
  },
  render() {
    if (!this.box) return;
    const d = this.d;
    if (d.phase === 'prep') {
      this.box.innerHTML = `<div class="r-ice">${prepBanner(d)}<div class="msg"><h1>🧊 Estatuas de hielo</h1><p>Mira la tele…</p></div></div>`;
    } else if (d.phase === 'pose') {
      this.box.innerHTML = `<div class="msg"><h1>🕺 ¡Colócate!</h1><p style="font-size:calc(22px*var(--tx,1));color:var(--gold)">${esc(d.pose)}</p><p>Ronda ${d.round} de ${d.total}</p></div>`;
    } else if (d.phase === 'hold') {
      if (d.broken) {
        this.box.innerHTML = `<div class="r-sab"><div class="r-top"><b>💥 ¡Te moviste! Ahora SABOTEA</b><small>Sin tocarles el móvil</small></div>
          <div class="r-chal">${esc(d.sabTip || '¡Hazles reír o ponles caras raras!')}</div>
          <button class="btn big" id="icBoo" style="width:100%">📣 ¡BÚ! Asustar rival</button>
          <p class="soft">Intenta que los demás rompan su hielo</p></div>`;
        onPress($('icBoo'), () => {
          if (!live || window.gamePaused || this.d.phase !== 'hold' || !this.d.broken || Clock.now() < this.booCd) return;
          this.booCd = Clock.now() + 900; send({ type: 'boo' }); buzz(40);
        });
        this.updateBooBtn();
      } else {
        this.box.innerHTML = `<div class="r-ice"><div class="r-top"><b>🧊 ¡CONGELADO!</b><small>${esc(d.pose)}</small></div>
          <div class="r-iceBox" id="icArea" style="position:relative;touch-action:none">${this.mode === 'touch' ? '<i id="icSpot" style="position:absolute;left:0;top:0;width:92px;height:92px;box-sizing:border-box;border-radius:50%;border:5px dashed #57e38d;background:rgba(87,227,141,.18);pointer-events:none"></i>' : ''}<div style="font-size:calc(66px*var(--tx,1))">🧊</div><b id="icHp" style="font-size:calc(24px*var(--tx,1));color:#8ce0ff">Hielo: ${d.hp ?? 100}%</b><p>${this.mode === 'touch' ? 'Pon el dedo en el círculo y síguelo sin salirte' : '¡NO MUEVAS EL MÓVIL!'}</p><div class="r-hbar"><i id="icFill"></i></div></div>${this.mode === 'sensor' ? '<button type="button" class="k-small" id="icSwap">👆 Prefiero el dedo</button>' : ''}</div>`;
        if ($('icSwap')) $('icSwap').onclick = () => { this.stopSensor?.(); this.stopSensor = null; this.mode = 'touch'; this.holdStartedAt = Clock.now(); this.render(); };
        if (this.mode === 'touch') {
          const area = $('icArea'), spot = $('icSpot'); let fx = 0, fy = 0, areaR = area.getBoundingClientRect(), spotR = (spot.offsetWidth || 92) / 2, lastBd = '';
          this.touchDown = false; this.touchId = null; cancelAnimationFrame(this.spotRaf);
          // La huella se mueve despacio: hay que seguirla sin salirse. Con el dedo parado sería imposible perder.
          const follow = () => {
            if (!this.box || !spot.isConnected || this.d.phase !== 'hold' || this.d.broken) return;
            this.spotRaf = requestAnimationFrame(follow);
            if (!areaR.width) areaR = area.getBoundingClientRect();
            const r = areaR, t = Clock.now() / 1000 + this.seed, R = spotR;
            const sx = r.width / 2 + Math.sin(t * 0.8) * (r.width / 2 - R - 10), sy = r.height / 2 + Math.sin(t * 1.25 + 1) * (r.height / 2 - R - 10);
            spot.style.transform = `translate3d(${(sx - R).toFixed(1)}px,${(sy - R).toFixed(1)}px,0)`;
            if (!this.touchDown || !live || window.gamePaused) return;
            const off = Math.hypot(fx - r.left - sx, fy - r.top - sy) - R;
            const bd = off > 0 ? '#ff7b84' : '#57e38d';
            if (bd !== lastBd) { lastBd = bd; spot.style.borderColor = bd; }
            if (off > 0) { this.peakTremor = Math.max(this.peakTremor, clamp(0.25 + off / (R * 2), 0, 1)); this.push(); }
          };
          follow();
          area.onpointerdown = e => {
            e.preventDefault();
            if (this.touchDown || !live || window.gamePaused || this.d.phase !== 'hold' || this.d.broken) return;
            areaR = area.getBoundingClientRect(); spotR = (spot.offsetWidth || 92) / 2;
            try { area.setPointerCapture(e.pointerId); } catch {}
            this.touchDown = true; this.touchId = e.pointerId; fx = e.clientX; fy = e.clientY;
            this.peakTremor = 0; this.push(true);
          };
          area.onpointermove = e => { if (this.touchDown && e.pointerId === this.touchId) { fx = e.clientX; fy = e.clientY; } };
          area.onpointerup = area.onpointercancel = area.onlostpointercapture = e => {
            if (!this.touchDown || (e?.pointerId != null && e.pointerId !== this.touchId)) return;
            this.touchDown = false; this.touchId = null;
            if (live && !window.gamePaused && this.d.phase === 'hold' && !this.d.broken) { this.peakTremor = 0.85; this.push(true); }
          };
        }
      }
    } else if (d.phase === 'result') {
      this.box.innerHTML = `<div class="msg ${d.broken ? 'bad' : 'good'}"><h1>${d.broken ? '💥 Se rompió' : '✨ ¡Estatua perfecta!'}</h1>${d.gained ? `<p class="plus">+${d.gained}</p>` : ''}<p>${d.points} puntos</p></div>`;
    } else {
      this.box.innerHTML = `<div class="msg"><h1>🧊 Estatuas de hielo</h1><p>Mira la tele…</p></div>`;
    }
  },
  event(e) {
    if (e.type === 'state') {
      this.d = { ...this.d, ...e }; this.tremor = 0; this.peakTremor = 0; this.touchDown = false;
      this.booCd = e.booCd || 0; this.booNoteUntil = 0;
      if (e.phase === 'hold') { this.holdStartedAt = Clock.now(); this.muteShakeUntil = performance.now() + 260; buzz(50); }
      if (this.mode) this.render();
    }
    else if (e.type === 'hp') {
      this.d.hp = e.hp;
      const el = $('icHp');
      if (el && Clock.now() >= this.booNoteUntil) { el.textContent = `Hielo: ${e.hp}%`; el.style.color = e.hp > 60 ? '#8ce0ff' : e.hp > 30 ? '#ffd166' : '#ff7b84'; }
    }
    else if (e.type === 'crack') { this.d.broken = true; if (e.sabTip) this.d.sabTip = e.sabTip; this.booCd = 0; buzz([120, 40, 120]); pulse('#ff4d5e', 300); if (this.mode) this.render(); }
    else if (e.type === 'booCd') { this.booCd = e.until; this.updateBooBtn(); }
    else if (e.type === 'booHit') {
      this.d.points = e.points;
      buzz([25, 30, 60]); pulse('#ffd166', 280);
      const top = this.box?.querySelector('.r-top b');
      if (top) top.textContent = `🎯 ¡Susto certero a ${e.toName}! +${e.pts}`;
    }
    else if (e.type === 'boo') {
      this.muteShakeUntil = performance.now() + 360;
      buzz([70, 30, 90]); pulse('#ffd166', 280);
      this.booNoteUntil = Clock.now() + 1800;
      const el = $('icHp');
      if (el) { el.textContent = `📣 ¡${e.by || 'Alguien'} te gritó ¡BÚ!!`; el.style.color = '#ffd166'; }
    }
  },
  stop() { this.gen = (this.gen || 0) + 1; clearInterval(this.hb); this.hb = 0; cancelAnimationFrame(this.spotRaf); this.stopSensor?.(); this.stopSensor = null; },
};

// 6) EL CAMARERO NAVIDEÑO (equilibrio 2D en bandeja con el móvil + respaldo táctil)
PADS['camarero-navideno'] = {
  panel: true, free: false,
  start(d) {
    this.d = d; this.mode = ''; this.tx = 0; this.ty = 0;
    this.bx = d.bx || 0; this.by = d.by || 0; this.tier = d.tier || 1; this.dropped = false;
    this.zeroGx = null; this.zeroGy = null; this.rawGx = 0; this.rawGy = 0;
    this.gotSensor = false; this.touchDown = false; this.lastSend = 0; this.lastFrame = 0; this.recoverUntil = d.recoverUntil || 0; this.nudgeCd = d.nudgeCd || 0; this.nudgeNoteUntil = 0; this.gen = (this.gen || 0) + 1;
  },
  keep() { this.d.endAt = 0; this.tx = 0; this.ty = 0; this.bx = 0; this.by = 0; this.tier = 1; this.dropped = false; this.touchDown = false; this.nudgeCd = 0; this.nudgeNoteUntil = 0; cancelAnimationFrame(this.raf); this.raf = 0; },
  resume(d) {
    this.d = d; this.tx = 0; this.ty = 0;
    this.bx = d.bx || 0; this.by = d.by || 0; this.tier = d.tier || 1; this.dropped = false;
    this.zeroGx = null; this.zeroGy = null;
    this.recoverUntil = d.recoverUntil || 0; this.nudgeCd = d.nudgeCd || 0; this.nudgeNoteUntil = 0; this.touchDown = false;
    if (this.mode) {
      if (!d.ready) send({ type: 'ready' });
      this.render();
      cancelAnimationFrame(this.raf); this.lastFrame = 0;
      this.loop();
    }
  },
  onPause(on) {
    if (on) {
      this.touchDown = false; this.touchId = null;
      this.tx = 0; this.ty = 0;
    } else if (this.d?.phase === 'prep' && this.mode) {
      send({ type: 'ready' });
    }
  },
  mount(box) {
    this.box = box; box.className = 'p-real'; keepAwake(true);
    this.stopSensor = null; this.raf = 0;
    this._onBlur = () => {
      if (!this.box) return;
      this.touchDown = false; this.touchId = null;
      if (this.mode === 'touch') { this.tx = 0; this.ty = 0; if (this.d?.phase === 'playing') this.push(true); }
    };
    this._onVis = () => { if (document.hidden) this._onBlur(); };
    addEventListener('blur', this._onBlur);
    document.addEventListener('visibilitychange', this._onVis);
    const gate = sensorGateHtml('🥂 El camarero navideño', 'Activa el sensor de inclinación para llevar el móvil como una bandeja real.', this.d.secure, Sensors.needsMotionPermission(), '📱 Activar bandeja', '👆 Jugar con el dedo');
    if (gate) {
      box.innerHTML = gate;
      if ($('rJump')) $('rJump').onclick = () => jumpToSecure(this.d.secure, $('rJump'));
      if ($('rTouch')) $('rTouch').onclick = () => this.begin('touch');
      if ($('rAsk')) $('rAsk').onclick = async () => {
        const gen = this.gen = (this.gen || 0) + 1; $('rAsk').disabled = true;
        const ok = await Sensors.requestMotion();
        if (gen !== this.gen || !this.box) return;
        this.begin(ok === 'granted' || ok === 'none' ? 'sensor' : 'touch');
      };
    } else this.begin('sensor');
  },
  begin(mode) {
    const g = this.gen = (this.gen || 0) + 1;
    this.stopSensor?.(); this.stopSensor = null;
    this.mode = mode;
    this.gotSensor = false;
    send({ type: 'ready' });
    if (mode === 'sensor') {
      let got = false;
      const dz = v => (Math.abs(v) < 0.06 ? 0 : Math.sign(v) * (Math.abs(v) - 0.06));
      this.stopSensor = Sensors.watchMotion(s => {
        got = true; this.gotSensor = true;
        if (!live || window.gamePaused || s.motionOnly) return;
        this.rawGx = s.gx; this.rawGy = s.gy;
        if (this.zeroGx === null) { this.zeroGx = clamp(s.gx, -0.45, 0.45); this.zeroGy = clamp(s.gy, -0.45, 0.45); }
        this.tx = clamp(dz(-(s.gx - this.zeroGx)) * 1.6, -1, 1);
        this.ty = clamp(dz(s.gy - this.zeroGy) * 1.6, -1, 1);
        this.push();
      });
      padAfter(1400, () => { if (g === this.gen && !got && this.box && this.mode === 'sensor') { this.stopSensor?.(); this.stopSensor = null; this.gotSensor = false; this.mode = 'touch'; this.render(); } });
    }
    this.render();
    cancelAnimationFrame(this.raf); this.lastFrame = 0;
    this.loop();
  },
  push(force = false) {
    if (!live || window.gamePaused || this.d?.phase !== 'playing') return;
    const t = performance.now();
    if (!force && t - this.lastSend < 60) return;
    const x = Math.round(this.tx * 100) / 100, y = Math.round(this.ty * 100) / 100;
    const key = `${x}|${y}`;
    if (!force && key === this._lastTrayKey && t - this.lastSend < 400) return;
    this.lastSend = t; this._lastTrayKey = key;
    sendFast({ type: 'tray', x, y });
  },
  render() {
    if (!this.box) return;
    const ev = this.d.event;
    this.box.innerHTML = `<div class="r-tray">${prepBanner(this.d)}<div class="r-top"><b id="wtEv">${ev ? esc(ev.label) : '🥂 ¡Equilibra la bandeja!'}</b><small id="wtSub">${this.d.points ? `${this.d.points} pts${this.tier > 1 ? ` · ×${this.tier}` : ''}` : (this.mode === 'touch' ? 'Arrastra para contrarrestar curvas' : 'Inclina el móvil contra las curvas')}</small></div>
      <div class="r-bubble" id="wtZone"><div class="r-ring"></div><div class="r-dot" id="wtDot">☕</div></div>
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap"><button class="k-small" id="wtNudge" disabled>🔔 Racha ×2 para empujar</button>${this.mode === 'sensor' ? '<button class="k-small" id="wtZero">🎯 Centrar</button><button class="k-small" id="wtSwap">Prefiero el dedo</button>' : ''}</div></div>`;
    if ($('wtNudge')) onPress($('wtNudge'), () => {
      if (!live || window.gamePaused || this.d.phase !== 'playing' || this.tier < 2 || this.dropped || Clock.now() < this.recoverUntil || Clock.now() < this.nudgeCd) return;
      this.nudgeCd = Clock.now() + 900; send({ type: 'nudge' }); buzz(35);
    });
    if ($('wtZero')) $('wtZero').onclick = () => { this.zeroGx = clamp(this.rawGx, -0.45, 0.45); this.zeroGy = clamp(this.rawGy, -0.45, 0.45); this.tx = 0; this.ty = 0; this.push(true); buzz(15); };
    if ($('wtSwap')) $('wtSwap').onclick = () => { this.stopSensor?.(); this.stopSensor = null; this.gotSensor = false; this.mode = 'touch'; this.tx = 0; this.ty = 0; this.render(); };
    this.els = { dot: $('wtDot'), z: $('wtZone'), nb: $('wtNudge'), ev: $('wtEv') };
    this._lNb = ''; this._lIco = ''; this._lBg = ''; this._lTr = '';
    const z = $('wtZone'), dotEl = $('wtDot');
    this.maxR = z && dotEl && z.clientWidth ? Math.max(18, (z.clientWidth - dotEl.offsetWidth) / 2 - 6) : 84;
    if (this.mode === 'touch') {
      this.touchDown = false; this.touchId = null; let zRect = null;
      const move = e => {
        if (!live || window.gamePaused) return;
        const r = zRect || (zRect = z.getBoundingClientRect());
        if (!r.width || !r.height) return;
        this.tx = clamp((e.clientX - r.left - r.width / 2) / (r.width * 0.42), -1, 1);
        this.ty = clamp((e.clientY - r.top - r.height / 2) / (r.height * 0.42), -1, 1);
        this.push();
      };
      const release = e => {
        if (!this.touchDown || (e?.pointerId != null && e.pointerId !== this.touchId)) return;
        this.touchDown = false; this.touchId = null; this.tx = 0; this.ty = 0; this.push(true);
      };
      z.onpointerdown = e => { if (this.touchDown) return; e.preventDefault(); zRect = z.getBoundingClientRect(); this.touchDown = true; this.touchId = e.pointerId; try { z.setPointerCapture(e.pointerId); } catch {} move(e); };
      z.onpointermove = e => { if (!this.touchDown || e.pointerId !== this.touchId) return; move(e); };
      z.onpointerup = z.onpointercancel = z.onlostpointercapture = release;
    }
  },
  loop() {
    if (!this.box) return;
    this.raf = requestAnimationFrame(() => this.loop());
    if (!live || window.gamePaused || document.hidden) return;
    const nowPerf = performance.now();
    if (this.d.phase === 'playing') {
      if (this.mode === 'touch' && nowPerf - this.lastSend >= 250) {
        this.push(true);
      } else if (this.mode === 'sensor' && this.gotSensor && nowPerf - this.lastSend >= 500) {
        this.push(true);
      }
    }
    const { dot, z, nb, ev } = this.els || {}, t = Clock.now();
    const dead = this.dropped || t < this.recoverUntil;
    if (this.nudgeNoteUntil && t >= this.nudgeNoteUntil) {
      this.nudgeNoteUntil = 0;
      if (ev) ev.textContent = this.d.event ? this.d.event.label : '🥂 ¡Equilibra la bandeja!';
    }
    if (nb) {
      const cdLeft = Math.ceil((this.nudgeCd - t) / 1000);
      const ready = this.d.phase === 'playing' && !dead && this.tier >= 2 && cdLeft <= 0;
      const txt = cdLeft > 0 ? `🔔 Empujar (${cdLeft}s)` : this.tier >= 2 ? '🔔 ¡Empujar rival!' : '🔔 Racha ×2 para empujar';
      const key = `${ready ? 1 : 0}|${txt}`;
      if (key !== this._lNb) {
        this._lNb = key;
        nb.disabled = !ready;
        nb.classList.toggle('hot', ready);
        nb.textContent = txt;
      }
    }
    if (dot) {
      const maxR = this.maxR || 84;
      const cx = this.d.phase === 'playing' ? this.bx : this.tx;
      const cy = this.d.phase === 'playing' ? this.by : this.ty;
      const dist = Math.hypot(cx, cy);
      const ico = dead ? '💥' : this.tier >= 3 ? '🏆' : this.tier === 2 ? '🥂' : '☕';
      const bg = dead ? '#dc2b3c' : dist < 0.42 ? '#ffd166' : dist < 0.72 ? '#1fa85f' : '#e8a100';
      if (ico !== this._lIco) { this._lIco = ico; dot.textContent = ico; }
      if (bg !== this._lBg) { this._lBg = bg; dot.style.background = bg; }
      const rx = cx * maxR, ry = cy * maxR;
      const k = dist > 1 ? 1 / dist : 1;
      const tr = `translate3d(${(rx * k).toFixed(1)}px,${(ry * k).toFixed(1)}px,0)`;
      if (tr !== this._lTr) { this._lTr = tr; dot.style.transform = tr; }
    }
  },
  event(e) {
    if (e.type === 'phase') { this.d.phase = e.phase; this.d.endAt = e.endAt; if (e.phase === 'playing') { this.zeroGx = null; this.zeroGy = null; } $('rPrep')?.remove(); }
    else if (e.type === 'cup') {
      this.bx = e.bx; this.by = e.by; this.tier = e.tier; this.d.points = e.points; this.dropped = !!e.dropped;
      if ($('wtSub')) $('wtSub').textContent = `${e.points} pts${e.tier > 1 ? ` · ×${e.tier}` : ''}`;
    }
    else if (e.type === 'hazard') { this.d.event = e.event; this.nudgeNoteUntil = 0; if ($('wtEv')) $('wtEv').textContent = e.event.label; buzz(35); pulse('#ffd166', 220); }
    else if (e.type === 'calm') { this.d.event = null; this.nudgeNoteUntil = 0; if ($('wtEv')) $('wtEv').textContent = '🥂 ¡Equilibra la bandeja!'; }
    else if (e.type === 'drop') { this.recoverUntil = e.until; this.dropped = true; buzz([90, 40, 120]); pulse('#ff4d5e', 300); }
    else if (e.type === 'nudgeCd') { this.nudgeCd = e.until; }
    else if (e.type === 'nudge') {
      buzz([50, 30, 70]); pulse('#ff9d4d', 280);
      this.nudgeNoteUntil = Clock.now() + 1600;
      if ($('wtEv')) $('wtEv').textContent = `🔔 ¡${e.by || 'Un rival'} te empujó!`;
    }
  },
  stop() {
    this.gen = (this.gen || 0) + 1;
    if (this._onBlur) removeEventListener('blur', this._onBlur);
    if (this._onVis) document.removeEventListener('visibilitychange', this._onVis);
    this._onBlur = this._onVis = null;
    this.stopSensor?.(); this.stopSensor = null; cancelAnimationFrame(this.raf); this.raf = 0;
  },
};
