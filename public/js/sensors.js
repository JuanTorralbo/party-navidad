// Sensores reales del móvil (giroscopio, acelerómetro, micrófono y cámara de color).
// Unifica iOS (Safari/Chrome) y Android (Chrome/Firefox) en un único vector de gravedad [gx, gy, gz]
// donde plano boca arriba = [0, 0, +1], vertical de pie = [0, +1, 0], tumbado cabeza a la izq. = [+1, 0, 0].
const Sensors = {
  isIOS() {
    const ua = navigator.userAgent || '';
    return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  },
  needsMotionPermission() {
    return (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function')
      || (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function');
  },
  // Pide ambos permisos en el mismo clic síncrono (requisito estricto de iOS Safari).
  async requestMotion() {
    const reqs = [];
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      try { reqs.push(DeviceOrientationEvent.requestPermission()); } catch {}
    }
    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
      try { reqs.push(DeviceMotionEvent.requestPermission()); } catch {}
    }
    if (!reqs.length) return 'none';
    const res = await Promise.allSettled(reqs);
    if (res.some(r => r.status === 'fulfilled' && r.value === 'granted')) return 'granted';
    if (res.some(r => r.status === 'fulfilled' && r.value === 'denied')) return 'denied';
    return 'error';
  },
  // Escucha orientación + movimiento + RelativeOrientationSensor y entrega lecturas normalizadas.
  watchMotion(cb) {
    let alive = true, oriLive = false, genLive = false, genSensor = null;
    let lowG = null, slowG = null, prevG = null, prevT = 0, prevMotT = 0;
    const iosSign = this.isIOS() ? -1 : 1;
    const RAD = Math.PI / 180;

    const emit = (gx, gy, gz, shake, rot, source, motionOnly = false) => {
      if (!alive) return;
      const n = Math.hypot(gx, gy, gz);
      if (n < 0.05) return;
      gx /= n; gy /= n; gz /= n;
      const now = performance.now(), dt = prevT ? Math.max(0.008, Math.min(0.2, (now - prevT) / 1000)) : 0.016;
      if (prevG && rot === null) {
        const dot = Math.max(-1, Math.min(1, gx * prevG[0] + gy * prevG[1] + gz * prevG[2]));
        rot = (Math.acos(dot) / RAD) / dt;
      }
      prevG = [gx, gy, gz]; prevT = now;
      const flatDeg = Math.acos(Math.max(-1, Math.min(1, gz))) / RAD;
      cb({ gx, gy, gz, flatDeg, shake: shake === null ? null : (shake || 0), rot: rot || 0, source, motionOnly });
    };

    const fromEuler = (alpha, beta, gamma, source) => {
      if (beta === null || gamma === null || beta === undefined || gamma === undefined) return;
      if (!oriLive && Math.abs(beta) < 0.01 && Math.abs(gamma) < 0.01) return; // descarta ceros falsos
      oriLive = true;
      const cb2 = Math.cos(beta * RAD), sb = Math.sin(beta * RAD), cg = Math.cos(gamma * RAD), sg = Math.sin(gamma * RAD);
      emit(-cb2 * sg, sb, cb2 * cg, null, null, source, false);
    };

    const onOri = e => { if (genLive) return; fromEuler(e.alpha || 0, e.beta, e.gamma, 'ori'); };
    const onAbs = e => { if (oriLive || genLive) return; fromEuler(e.alpha || 0, e.beta, e.gamma, 'abs'); };
    const onMot = e => {
      if (!alive) return;
      const a = e.accelerationIncludingGravity;
      const lin = e.acceleration;
      const rr = e.rotationRate;
      const hasRr = rr && (Number.isFinite(rr.alpha) || Number.isFinite(rr.beta) || Number.isFinite(rr.gamma));
      const rot = hasRr ? Math.hypot(
        Number.isFinite(rr.alpha) ? rr.alpha : 0,
        Number.isFinite(rr.beta) ? rr.beta : 0,
        Number.isFinite(rr.gamma) ? rr.gamma : 0,
      ) : null;
      let shake = 0;
      if (lin && (Number.isFinite(lin.x) || Number.isFinite(lin.y) || Number.isFinite(lin.z))) {
        const lx = Number.isFinite(lin.x) ? lin.x : 0;
        const ly = Number.isFinite(lin.y) ? lin.y : 0;
        const lz = Number.isFinite(lin.z) ? lin.z : 0;
        if (lx || ly || lz) shake = Math.hypot(lx, ly, lz);
      }
      if (a && Number.isFinite(a.x) && Number.isFinite(a.y) && Number.isFinite(a.z)) {
        const n = Math.hypot(a.x, a.y, a.z);
        if (n > 2) {
          const raw = [a.x * iosSign, a.y * iosSign, a.z * iosSign];
          const nowM = performance.now();
          const motDt = prevMotT ? Math.max(0.004, Math.min(0.15, (nowM - prevMotT) / 1000)) : 0.016;
          prevMotT = nowM;
          if (!lowG) { lowG = [...raw]; slowG = [...raw]; }
          else {
            // Filtro paso-bajo invariante al refresco del móvil (20Hz, 60Hz o 120Hz responden igual)
            const k = 1 - Math.exp(-motDt / 0.055);
            lowG = [lowG[0] + (raw[0] - lowG[0]) * k, lowG[1] + (raw[1] - lowG[1]) * k, lowG[2] + (raw[2] - lowG[2]) * k];
            const ks = 1 - Math.exp(-motDt / 0.25);
            slowG = [slowG[0] + (raw[0] - slowG[0]) * ks, slowG[1] + (raw[1] - slowG[1]) * ks, slowG[2] + (raw[2] - slowG[2]) * ks];
          }
          if (!shake) shake = Math.hypot(raw[0] - slowG[0], raw[1] - slowG[1], raw[2] - slowG[2]);
          if (!(oriLive || genLive)) {
            emit(lowG[0], lowG[1], lowG[2], shake, rot, 'mot', false);
            return;
          }
        }
      }
      // Si la orientación viene de orientación/cuaternión, reenviamos shake/rot reales sin tocar prevG ni recalcular rot.
      if ((oriLive || genLive) && prevG) {
        cb({
          gx: prevG[0],
          gy: prevG[1],
          gz: prevG[2],
          flatDeg: Math.acos(Math.max(-1, Math.min(1, prevG[2]))) / RAD,
          shake,
          rot: rot || 0,
          source: 'mot',
          motionOnly: true,
        });
      }
    };

    try {
      if (typeof RelativeOrientationSensor !== 'undefined') {
        genSensor = new RelativeOrientationSensor({ frequency: 60, referenceFrame: 'device' });
        genSensor.addEventListener('reading', () => {
          if (!alive || !genSensor?.quaternion) return;
          const [x, y, z, w] = genSensor.quaternion;
          genLive = true;
          oriLive = true;
          // Componente Z mundial de los ejes X, Y, Z del dispositivo:
          const gx = 2 * (x * z - y * w);
          const gy = 2 * (y * z + x * w);
          const gz = 1 - 2 * (x * x + y * y);
          emit(gx, gy, gz, null, null, 'gen', false);
        });
        genSensor.addEventListener('error', () => { try { genSensor.stop(); } catch {} genSensor = null; genLive = false; });
        genSensor.start();
      }
    } catch { genSensor = null; genLive = false; }

    const onResumed = () => { prevG = null; prevT = 0; prevMotT = 0; };
    addEventListener('deviceorientation', onOri);
    addEventListener('deviceorientationabsolute', onAbs);
    addEventListener('devicemotion', onMot);
    addEventListener('game:resumed', onResumed);

    return () => {
      alive = false;
      try { genSensor?.stop(); } catch {}
      removeEventListener('deviceorientation', onOri);
      removeEventListener('deviceorientationabsolute', onAbs);
      removeEventListener('devicemotion', onMot);
      removeEventListener('game:resumed', onResumed);
    };
  },

  // Micrófono en vivo para detectar soplidos / volumen (nunca graba ni envía audio).
  async watchMic(cb) {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('no-mic');
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) throw new Error('no-ac');
    const ctx = new AC();
    ctx.resume().catch(() => {});
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        video: false,
      });
    } catch (err) {
      if (err?.name === 'NotAllowedError' || err?.name === 'NotFoundError') {
        ctx.close().catch(() => {});
        throw err;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      } catch (err2) {
        ctx.close().catch(() => {});
        throw err2;
      }
    }
    let src, analyser, timeBuf, freqBuf;
    try {
      if (ctx.state === 'suspended') {
        await Promise.race([
          ctx.resume().catch(() => {}),
          new Promise(r => setTimeout(r, 400)),
        ]);
      }
      src = ctx.createMediaStreamSource(stream);
      analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.45;
      src.connect(analyser);
      timeBuf = new Uint8Array(analyser.fftSize);
      freqBuf = new Uint8Array(analyser.frequencyBinCount);
    } catch (err) {
      stream.getTracks().forEach(t => t.stop());
      ctx.close().catch(() => {});
      throw err;
    }
    let alive = true, raf = 0, floor = 0.02, odd = false, recovering = false, curStream = stream, curSrc = src;
    const unlock = () => { if (ctx.state !== 'running') ctx.resume().catch(() => {}); };
    const reacquireMic = async () => {
      if (!alive || recovering || !navigator.mediaDevices?.getUserMedia) return;
      if (curStream.getAudioTracks().some(t => t.readyState === 'live')) return;
      recovering = true;
      try {
        const next = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, video: false });
        if (!alive) { next.getTracks().forEach(t => t.stop()); return; }
        curStream.getTracks().forEach(t => t.stop());
        try { curSrc.disconnect(); } catch {}
        curStream = next;
        curSrc = ctx.createMediaStreamSource(curStream);
        curSrc.connect(analyser);
        unlock();
      } catch {} finally { recovering = false; }
    };
    const onVis = () => { if (!document.hidden) { unlock(); reacquireMic(); } };
    addEventListener('pointerdown', unlock, { passive: true });
    addEventListener('touchstart', unlock, { passive: true });
    document.addEventListener('visibilitychange', onVis);
    const tick = () => {
      if (!alive) return;
      raf = requestAnimationFrame(tick);
      if (window.gamePaused || document.hidden) return;
      if (window.LOW_POWER && (odd = !odd)) return; // ~30 Hz en móviles modestos
      analyser.getByteTimeDomainData(timeBuf);
      analyser.getByteFrequencyData(freqBuf);
      let sum = 0;
      for (let i = 0; i < timeBuf.length; i++) { const v = (timeBuf[i] - 128) / 128; sum += v * v; }
      const rms = Math.sqrt(sum / timeBuf.length);
      // Soplar al micrófono llena frecuencias medias-bajas y ruido ancho
      let hi = 0;
      for (let i = 4; i < Math.min(48, freqBuf.length); i++) hi += freqBuf[i];
      const spec = hi / (44 * 255);
      const raw = Math.min(1, rms * 2.2 + spec * 0.55);
      if (raw < floor) floor = floor * 0.92 + raw * 0.08;
      else if (raw < 0.22) floor = floor * 0.996 + raw * 0.004;
      const level = Math.max(0, Math.min(1, (raw - floor * 0.85) * 1.45));
      cb(level, raw);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      removeEventListener('pointerdown', unlock);
      removeEventListener('touchstart', unlock);
      document.removeEventListener('visibilitychange', onVis);
      curStream.getTracks().forEach(t => t.stop());
      ctx.close().catch(() => {});
    };
  },

  // Cámara trasera (o frontal si se cambia) en vivo para detectar el color dominante en el centro de la pantalla.
  async watchColor(videoEl, cb, facing = 'environment') {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('no-cam');
    let stream;
    try {
      const vw = window.LOW_POWER ? 320 : 640, vh = window.LOW_POWER ? 240 : 480;
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: vw }, height: { ideal: vh } }, audio: false });
    } catch (err) {
      if (err?.name === 'NotAllowedError' || err?.name === 'NotFoundError') throw err;
      stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    }
    if (!videoEl?.isConnected) {
      stream.getTracks().forEach(t => t.stop());
      throw new Error('detached');
    }
    const cv = document.createElement('canvas'); cv.width = 24; cv.height = 24;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    if (!cx) {
      stream.getTracks().forEach(t => t.stop());
      throw new Error('no-canvas');
    }
    videoEl.muted = true;
    videoEl.playsInline = true;
    videoEl.srcObject = stream;
    try {
      await videoEl.play();
    } catch (err) {
      stream.getTracks().forEach(t => t.stop());
      videoEl.srcObject = null;
      throw err;
    }
    if (!videoEl.isConnected) {
      stream.getTracks().forEach(t => t.stop());
      videoEl.srcObject = null;
      throw new Error('detached');
    }
    let alive = true, timer = 0, curStream = stream, recovering = false;
    const onVis = async () => {
      if (!alive || document.hidden || !videoEl.isConnected) return;
      const live = curStream.getVideoTracks().some(t => t.readyState === 'live');
      if (!live && !recovering) {
        recovering = true;
        try {
          const vw = window.LOW_POWER ? 320 : 640, vh = window.LOW_POWER ? 240 : 480;
          const next = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: vw }, height: { ideal: vh } }, audio: false }).catch(() => navigator.mediaDevices.getUserMedia({ video: true, audio: false }));
          if (!alive || !videoEl.isConnected) { next.getTracks().forEach(t => t.stop()); return; }
          curStream.getTracks().forEach(t => t.stop());
          curStream = next;
          videoEl.srcObject = curStream;
          await videoEl.play().catch(() => {});
        } catch {} finally { recovering = false; }
      } else if (videoEl.paused) {
        videoEl.play().catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', onVis);
    const classify = (r, g, b) => {
      const rn = r / 255, gn = g / 255, bn = b / 255;
      const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn), d = max - min;
      const v = max, s = max ? d / max : 0;
      let h = 0;
      if (d > 0.001) {
        if (max === rn) h = ((gn - bn) / d) % 6;
        else if (max === gn) h = (bn - rn) / d + 2;
        else h = (rn - gn) / d + 4;
        h *= 60; if (h < 0) h += 360;
      }
      let name = '';
      if (v < 0.17 || (v < 0.27 && s < 0.42)) name = 'negro';
      else if ((v > 0.56 && s < 0.24) || (h >= 20 && h <= 58 && s < 0.28 && v > 0.72)) name = 'blanco';
      else if (s >= 0.22) {
        if (h < 18 || h >= 338) name = 'rojo';
        else if (h < 42) name = 'naranja';
        else if (h < 72) name = 'amarillo';
        else if (h < 165) name = 'verde';
        else if (h < 258) name = 'azul';
        else if (h < 338) name = 'morado';
      }
      return { name, r: Math.round(r), g: Math.round(g), b: Math.round(b), h: Math.round(h), s, v };
    };
    const sample = () => {
      if (!alive) return;
      try {
        if (!window.gamePaused && !document.hidden && videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
          const vw = videoEl.videoWidth, vh = videoEl.videoHeight, side = Math.min(vw, vh) * 0.26;
          cx.drawImage(videoEl, (vw - side) / 2, (vh - side) / 2, side, side, 0, 0, 24, 24);
          const data = cx.getImageData(0, 0, 24, 24).data;
          // Muestreo circular ponderado al centro + separación de píxeles saturados para evitar lavado con reflejos
          let R = 0, G = 0, B = 0, W = 0, sR = 0, sG = 0, sB = 0, sW = 0;
          for (let py = 0; py < 24; py++) {
            const dy = py - 11.5;
            for (let px = 0; px < 24; px++) {
              const dx = px - 11.5, d2 = dx * dx + dy * dy;
              if (d2 > 132) continue; // solo dentro del círculo central
              const i = (py * 24 + px) * 4;
              const r = data[i], g = data[i + 1], b = data[i + 2];
              const w = d2 < 45 ? 2 : 1;
              R += r * w; G += g * w; B += b * w; W += w;
              const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
              if (mx > 52 && (mx - mn) / mx > 0.24) { sR += r * w; sG += g * w; sB += b * w; sW += w; }
            }
          }
          if (W) {
            const useSat = sW >= W * 0.35;
            cb(classify(useSat ? sR / sW : R / W, useSat ? sG / sW : G / W, useSat ? sB / sW : B / W));
          }
        }
      } catch {}
      if (alive) timer = setTimeout(sample, window.LOW_POWER ? 125 : 80);
    };
    timer = setTimeout(sample, window.LOW_POWER ? 125 : 80);
    return () => {
      alive = false;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVis);
      curStream.getTracks().forEach(t => t.stop());
      videoEl.srcObject = null;
    };
  },
};

// ¿Está apoyado en una mesa? En la mano, hasta el pulso más firme se mueve algo en un par de segundos; sobre un mueble, nada.
function restDetector(limit = 0.004, ms = 2500) {
  const nowMs = () => (typeof Clock !== 'undefined' ? Clock.now() : performance.now());
  let ax = 9, ay = 9, az = 9, since = nowMs();
  return {
    push(gx, gy, gz = 0) { if (Math.hypot(gx - ax, gy - ay, gz - az) > limit) { ax = gx; ay = gy; az = gz; since = nowMs(); } }, // los tres ejes: de pie, el pulso solo se nota en gz
    reset() { ax = 9; since = nowMs(); },
    get resting() { return ax !== 9 && nowMs() - since > ms; },
  };
}
// Algunos navegadores (sobre todo Brave) traen el sensor de movimiento apagado: aquí se dice dónde encenderlo.
const sensorHelp = () => (Sensors.isIOS() ? '' : '<p class="soft" style="font-size:calc(14px*var(--tx,1))">¿No lo detecta? Toca el icono a la izquierda de la dirección → <b>Permisos</b> → <b>Sensores de movimiento</b> → <b>Permitir</b>, y vuelve a intentarlo.</p>');
