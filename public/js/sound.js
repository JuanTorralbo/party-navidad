// Sonido: efectos sintetizados con WebAudio (cero espera) + música real en MP3 desde public/audio/
// (con detección automática de tus propias canciones y respaldo sintetizado si falta algún archivo).
const Sound = {
  ctx: null, muted: localStorage.getItem('muted') === '1', musicOff: localStorage.getItem('musicOff') === '1',
  voiceOff: localStorage.getItem('voiceOff') === '1',
  sfxVol: (() => { const v = parseFloat(localStorage.getItem('sfxVol')); return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 1; })(),
  bgmLevel: (() => { const v = parseFloat(localStorage.getItem('bgmLevel')); return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.85; })(),
  voiceVol: (() => { const v = parseFloat(localStorage.getItem('voiceVol')); return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 1; })(),
  voiceName: localStorage.getItem('voiceName') || '',
  loop: null, currentTheme: null, bgmNodes: new Set(), onState: null, paused: false, videoMuted: false, synthActive: false, musicGen: 0,
  track: null, trackGain: null, trackUrl: '', fadeTimer: 0, musicVol: 0.42, customIdx: 0, themeIdx: 0,
  _voice: null, _voicesReady: false, _utt: null, _sayGen: 0, _sayAt: 0, _sayTimer: 0, _duckTimer: 0, _ducked: false,
  catalog: { themes: { race: '/audio/race.mp3', party: '/audio/party.mp3', rush: '/audio/rush.mp3', festive: '/audio/festive.mp3', lobby: '/audio/festive.mp3' }, custom: [] },
  catalogReady: null,

  loadCatalog() {
    if (!this.catalogReady) {
      this.catalogReady = fetch('/api/music', { cache: 'no-store' })
        .then(r => (r.ok ? r.json() : null))
        .then(d => { if (d && d.themes) this.catalog = { themes: { ...this.catalog.themes, ...d.themes }, custom: d.custom || [] }; })
        .catch(() => {});
    }
    return this.catalogReady;
  },

  // Los navegadores solo dejan sonar tras un clic o toque: llamar desde uno.
  unlock() {
    this.loadCatalog();
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!this.ctx) {
      this.ctx = new AC({ latencyHint: 'interactive' });
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.knee.value = 18; comp.ratio.value = 6;
      this.out = this.ctx.createGain(); this.out.gain.value = this.muted ? 0 : 0.62;
      this.sfx = this.ctx.createGain(); this.sfx.gain.value = this.sfxVol;
      this.bgm = this.ctx.createGain(); this.bgm.gain.value = this.musicOff ? 0 : this.bgmLevel;
      this.sfx.connect(this.out); this.bgm.connect(this.out);
      this.out.connect(comp).connect(this.ctx.destination);
      const len = this.ctx.sampleRate, buf = this.ctx.createBuffer(1, len, len), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
      this.ctx.onstatechange = () => this.onState?.();
    }
    const resumeMusic = () => {
      this.onState?.();
      if (this.paused) return;
      if (this.track && !this.track._gain) this.attachTrack(this.track);
      if (this.currentTheme && !this.musicOff && !this.muted && !this.videoMuted && (!this.track || this.track.paused) && !this.loop) {
        this.music(this.currentTheme);
      }
    };
    if (this.paused) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().then(resumeMusic).catch(() => {});
    else resumeMusic();
  },
  isLocked() { return !this.muted && !this.paused && (!this.ctx || this.ctx.state !== 'running'); },
  setPaused(on, silent = false) {
    on = !!on;
    if (on === this.paused) return;
    this.paused = on;
    if (on) {
      if (!silent && !this.muted && this.ctx && this.ctx.state === 'running') {
        this.pauseSfx();
      }
      clearInterval(this.fadeTimer); this.fadeTimer = 0;
      clearTimeout(this.loop); this.loop = null;
      if (this.bgmNodes.size) {
        const nodes = [...this.bgmNodes]; this.bgmNodes.clear();
        for (const n of nodes) { try { n.stop(); n.disconnect(); } catch {} }
      }
      if (this.track) { try { this.track.pause(); } catch {} }
      if (this.ctx && this.ctx.state === 'running') {
        const c = this.ctx;
        clearTimeout(this._susT);
        if (silent) { try { c.suspend().catch(() => {}); } catch {} }
        else this._susT = setTimeout(() => { if (this.paused && this.ctx === c && c.state === 'running') { try { c.suspend().catch(() => {}); } catch {} } }, 180);
      }
      this.hush();
    } else {
      clearTimeout(this._susT); this._susT = 0;
      this.hush();
      if (silent) {
        if (this.ctx && this.ctx.state === 'suspended') { try { this.ctx.resume().catch(() => {}); } catch {} }
        if (!this.muted && !this.musicOff && !this.videoMuted && this.currentTheme) {
          if (this.track && this.track.paused) this.fadeTrack(this.track, this.musicVol, 180, true);
          else if (!this.track && this.synthActive) this.synthMusic(this.currentTheme);
        }
        return;
      }
      const gen = this.musicGen;
      const resumePlayback = () => {
        if (this.paused) return;
        this.resumeSfx();
        if (gen !== this.musicGen || this.muted || this.musicOff || this.videoMuted || !this.currentTheme) return;
        if (this.track) {
          this.fadeTrack(this.track, this.musicVol, 180, true);
        } else if (this.synthActive) {
          this.synthMusic(this.currentTheme);
        } else {
          this.music(this.currentTheme);
        }
      };
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().then(resumePlayback).catch(() => {});
      } else {
        resumePlayback();
      }
    }
  },
  setVideoMute(on) {
    on = !!on;
    if (on === this.videoMuted) return;
    this.videoMuted = on;
    if (on) {
      clearInterval(this.fadeTimer); this.fadeTimer = 0;
      clearTimeout(this.loop); this.loop = null;
      if (this.bgmNodes.size) {
        const nodes = [...this.bgmNodes]; this.bgmNodes.clear();
        for (const n of nodes) { try { n.stop(); n.disconnect(); } catch {} }
      }
      if (this.track) { try { this.track.pause(); } catch {} }
      if (this.bgm && this.ctx) {
        this.bgm.gain.cancelScheduledValues(this.ctx.currentTime);
        this.bgm.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      }
    } else if (!this.paused && !this.muted && !this.musicOff && this.currentTheme) {
      if (this.bgm && this.ctx) {
        this.bgm.gain.cancelScheduledValues(this.ctx.currentTime);
        this.bgm.gain.setTargetAtTime(this._ducked ? this.bgmLevel * 0.22 : this.bgmLevel, this.ctx.currentTime, 0.08);
      }
      if (this.track && this.track.paused) this.fadeTrack(this.track, this.musicVol, 260, true);
      else if (!this.track && this.synthActive) this.synthMusic(this.currentTheme);
      else if (!this.track) this.music(this.currentTheme);
    }
  },
  // Conecta un <audio> al bus WebAudio para controlar volumen también en iOS/iPad (donde audio.volume es de solo lectura).
  attachTrack(audio) {
    if (!this.ctx || !this.bgm) return audio._gain || null;
    if (!this.musicOff && !this.videoMuted) {
      this.bgm.gain.cancelScheduledValues(this.ctx.currentTime);
      this.bgm.gain.setValueAtTime(this._ducked ? this.bgmLevel * 0.22 : this.bgmLevel, this.ctx.currentTime);
    }
    if (audio._gain) return audio._gain;
    try {
      const src = this.ctx.createMediaElementSource(audio), g = this.ctx.createGain();
      g.gain.value = audio.paused ? 0 : audio.volume; src.connect(g).connect(this.bgm);
      audio._src = src; audio._gain = g; audio.volume = 1;
      return g;
    } catch { return null; }
  },
  toggle() {
    this.muted = !this.muted; if (typeof MINI === 'undefined' || !MINI) localStorage.setItem('muted', this.muted ? '1' : '0');
    if (this.muted) { clearInterval(this.fadeTimer); this.fadeTimer = 0; this.hush(); }
    if (this.out && this.ctx) this.out.gain.setTargetAtTime(this.muted ? 0 : 0.62, this.ctx.currentTime, 0.02);
    if (this.track) {
      if (this.muted) { this.setTrackVol(this.track, 0); this.track.pause(); }
      else if (!this.paused && !this.musicOff && !this.videoMuted && this.currentTheme) this.fadeTrack(this.track, this.musicVol, 180, true);
    } else if (!this.paused && !this.muted && !this.musicOff && !this.videoMuted && this.currentTheme) {
      this.music(this.currentTheme);
    }
    this.onState?.();
    return this.muted;
  },
  toggleMusic() {
    this.musicOff = !this.musicOff; localStorage.setItem('musicOff', this.musicOff ? '1' : '0');
    if (this.musicOff) {
      clearTimeout(this.loop); this.loop = null;
      if (this.bgmNodes.size) {
        const nodes = [...this.bgmNodes]; this.bgmNodes.clear();
        for (const n of nodes) { try { n.stop(); n.disconnect(); } catch {} }
      }
    }
    if (this.bgm && this.ctx) this.bgm.gain.setTargetAtTime(this.musicOff || this.videoMuted ? 0 : (this._ducked ? this.bgmLevel * 0.22 : this.bgmLevel), this.ctx.currentTime, 0.04);
    if (this.track) {
      if (this.musicOff) this.fadeTrack(this.track, 0, 140, false, true);
      else if (!this.paused && !this.muted && !this.videoMuted && this.currentTheme) this.fadeTrack(this.track, this.musicVol, 240, true);
    } else if (!this.paused && !this.musicOff && !this.muted && !this.videoMuted && this.currentTheme && !this.loop) {
      this.music(this.currentTheme);
    }
    this.onState?.();
    return this.musicOff;
  },
  toggleVoice() {
    this.voiceOff = !this.voiceOff; localStorage.setItem('voiceOff', this.voiceOff ? '1' : '0');
    if (this.voiceOff) this.hush();
    else this.say('¡Voz activada! ¡Que empiece la fiesta!', { priority: true });
    this.onState?.();
    return this.voiceOff;
  },
  setSfxVol(v) {
    this.sfxVol = Math.max(0, Math.min(1, +v || 0));
    localStorage.setItem('sfxVol', String(this.sfxVol));
    if (this.sfx && this.ctx) this.sfx.gain.setTargetAtTime(this.sfxVol, this.ctx.currentTime, 0.03);
  },
  setBgmLevel(v) {
    this.bgmLevel = Math.max(0, Math.min(1, +v || 0));
    localStorage.setItem('bgmLevel', String(this.bgmLevel));
    if (this.bgm && this.ctx && !this.musicOff && !this.videoMuted) this.bgm.gain.setTargetAtTime(this._ducked ? this.bgmLevel * 0.22 : this.bgmLevel, this.ctx.currentTime, 0.03);
  },
  setVoiceVol(v) {
    this.voiceVol = Math.max(0, Math.min(1, +v || 0));
    localStorage.setItem('voiceVol', String(this.voiceVol));
  },
  setVoice(name) {
    this.voiceName = typeof name === 'string' ? name : '';
    localStorage.setItem('voiceName', this.voiceName);
    this._voice = this.pickVoice();
  },
  nextTrack() {
    const order = ['festive', 'party', 'race', 'rush'];
    const wasLobby = this.currentTheme === 'lobby';
    this.themeIdx = (this.themeIdx + 1) % order.length;
    const next = order[this.themeIdx];
    this.music(next, wasLobby ? 0.22 : 0.42);
    if (wasLobby) this.currentTheme = 'lobby';
    return next;
  },
  ready() { return !this.paused && this.ctx && this.ctx.state === 'running' && !this.muted; },

  tone(freq, { at = 0, dur = 0.15, vol = 0.3, type = 'sine', to = freq, bus } = {}) {
    if (!this.ready()) return null;
    const t = this.ctx.currentTime + at, d = Math.max(0.015, dur), o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(bus || this.sfx); o.start(t); o.stop(t + d + 0.02);
    if (bus === this.bgm) { this.bgmNodes.add(o); o.onended = () => this.bgmNodes.delete(o); }
    return o;
  },
  noise({ at = 0, dur = 0.15, vol = 0.2, freq = 2000, to = freq, q = 0.8, bus } = {}) {
    if (!this.ready()) return null;
    const t = this.ctx.currentTime + at, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noiseBuf; s.loop = true; f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(60, to), t + dur);
    g.gain.setValueAtTime(Math.max(0.0002, vol), t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(bus || this.sfx); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
    if (bus === this.bgm) { this.bgmNodes.add(s); s.onended = () => this.bgmNodes.delete(s); }
    return s;
  },
  bell(freq, at = 0, vol = 0.12, bus) {
    this.tone(freq, { at, dur: 0.48, vol, bus });
    this.tone(freq * 2.76, { at, dur: 0.2, vol: vol * 0.3, bus });
  },
  jingle(at = 0, vol = 0.025, bus) { // cascabel suave
    this.noise({ at, dur: 0.06, vol, freq: 7800, to: 5400, q: 3.2, bus });
  },

  // ---------- Efectos ----------
  pauseSfx() {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    [[587, 0], [440, 0.065]].forEach(([f, at]) => {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(f, t + at);
      g.gain.setValueAtTime(0.0001, t + at); g.gain.exponentialRampToValueAtTime(0.16, t + at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.09);
      o.connect(g).connect(this.sfx); o.start(t + at); o.stop(t + at + 0.11);
    });
  },
  resumeSfx() {
    if (!this.ready()) return;
    this.tone(440, { at: 0, dur: 0.08, vol: 0.14, type: 'triangle' });
    this.tone(659, { at: 0.06, dur: 0.11, vol: 0.16, type: 'triangle' });
  },
  join() { [523, 659, 784].forEach((f, i) => this.bell(f, i * 0.055, 0.11)); },
  tick() { this.tone(660, { dur: 0.11, vol: 0.24, type: 'triangle' }); },
  tickHot() { this.tone(990, { dur: 0.09, vol: 0.26, type: 'triangle' }); this.tone(1320, { at: 0.02, dur: 0.07, vol: 0.1, type: 'sine' }); },
  go() { [0, 4, 7, 12].forEach((s, i) => this.bell(660 * 2 ** (s / 12), i * 0.055, 0.2)); },
  hiss() {
    const t = performance.now();
    if (t - (this.lastHiss || 0) < 45) return; // con muchos toques a la vez basta uno
    this.lastHiss = t; this.noise({ dur: 0.12, vol: 0.1, freq: 5200, to: 2600 });
  },
  fizzle() { this.noise({ dur: 1.4, vol: 0.42, freq: 4200, to: 380, q: 0.5 }); },
  jump() { this.tone(310, { dur: 0.15, vol: 0.1, type: 'triangle', to: 740 }); },
  clear(perfect) { this.bell(perfect ? 1568 : 1175, 0, perfect ? 0.15 : 0.08); if (perfect) this.bell(2093, 0.065, 0.11); },
  crash() { this.noise({ dur: 0.28, vol: 0.34, freq: 500, to: 120 }); this.tone(170, { dur: 0.24, vol: 0.28, type: 'square', to: 55 }); },
  toss() { this.noise({ dur: 0.16, vol: 0.12, freq: 950, to: 2600 }); },
  card() { this.noise({ dur: 0.08, vol: 0.13, freq: 1800, to: 3600, q: 1.5 }); },
  splat() { this.noise({ dur: 0.14, vol: 0.22, freq: 1500, to: 350, q: 0.6 }); },
  freeze() { [1900, 2500, 3100].forEach((f, i) => this.tone(f, { at: i * 0.038, dur: 0.24, vol: 0.09, type: 'triangle', to: f * 0.7 })); this.splat(); },
  gold() { [0, 4, 7, 12, 16].forEach((n, i) => this.bell(784 * 2 ** (n / 12), i * 0.048, 0.14)); },
  sleigh() { [0, 2, 4, 7, 9, 12].forEach((n, i) => { this.bell(988 * 2 ** (n / 12), i * 0.045, 0.07); this.jingle(i * 0.07, 0.05); }); },
  alert() { this.tone(220, { dur: 0.34, vol: 0.28, type: 'sawtooth', to: 196 }); this.tone(233, { dur: 0.34, vol: 0.2, type: 'square', to: 208 }); },
  chant(i) { this.tone([392, 440, 494][i] || 440, { dur: 0.22, vol: 0.18, type: 'triangle' }); },
  flip(delay = 0) { this.tone(420, { at: delay, dur: 0.045, vol: 0.07, type: 'triangle', to: 220 }); this.noise({ at: delay, dur: 0.035, vol: 0.06, freq: 2400, to: 900, q: 1.8 }); },
  drumroll(sec = 2.2) {
    if (!this.ready()) return;
    const hits = Math.min(28, Math.max(8, Math.round(sec * 11)));
    for (let i = 0; i < hits; i++) {
      const k = i / hits, at = k * sec;
      this.noise({ at, dur: 0.045, vol: 0.04 + k * 0.11, freq: 1100 + k * 900, q: 1.2 });
      if (i % 2 === 0) this.tone(130 + k * 45, { at, dur: 0.05, vol: 0.05 + k * 0.06, type: 'triangle', to: 85 });
    }
  },
  streak(n = 2) {
    const base = 587 * 2 ** (Math.min(n, 6) / 12);
    [0, 4, 7, 12].forEach((s, i) => this.bell(base * 2 ** (s / 12), i * 0.045, 0.13));
  },
  good() { [0, 4, 7].forEach((n, i) => this.bell(659 * 2 ** (n / 12), i * 0.065, 0.15)); },
  wrong() { this.tone(233, { dur: 0.2, vol: 0.16, type: 'triangle', to: 185 }); },
  // Motor de voz en español: selecciona la mejor voz natural (descarta voces robóticas como Eddy/Flo/Reed),
  // atenúa automáticamente la música de fondo mientras habla y evita el bug de cancelación/GC de Chrome y Safari.
  initVoices() {
    if (!window.speechSynthesis || this._voicesReady) return;
    this._voicesReady = true;
    const refresh = () => { this._voice = this.pickVoice(); };
    refresh();
    try { speechSynthesis.addEventListener('voiceschanged', refresh); } catch { speechSynthesis.onvoiceschanged = refresh; }
  },
  listSpanishVoices() {
    if (!window.speechSynthesis) return [];
    const list = speechSynthesis.getVoices().filter(v => /^es/i.test(v.lang));
    if (!list.length) return [];
    const NOVELTY = /\b(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|bells|boing|bubbles|cellos|jester|organ|superstar|trinoids|whisper|wobble|zarvox|bad news|good news|bahh|albert|kathy|junior|ralph)\b/i;
    const GOOD_NAMES = /m[oó]nica|marisol|jorge|luc[ií]a|helena|elena|conchita|laura|elvira|[aá]lvaro|paulina|dalia|enrique|sof[ií]a|isabela/i;
    const QUALITY = /enhanced|mejorada|premium|siri|natural|neural|online/i;
    const score = v => {
      let s = /es[-_]ES/i.test(v.lang) ? 50 : 15;
      if (NOVELTY.test(v.name)) s -= 600;
      if (/google\s+español/i.test(v.name)) s += /es[-_]ES/i.test(v.lang) ? 235 : 190;
      if (QUALITY.test(v.name)) s += 220;
      if (GOOD_NAMES.test(v.name)) s += 130;
      if (v.localService) s += 18;
      if (v.default) s += 8;
      return s;
    };
    const sorted = [...list].sort((a, b) => score(b) - score(a));
    const clean = sorted.filter(v => !NOVELTY.test(v.name));
    return clean.length ? clean : sorted;
  },
  pickVoice() {
    const list = this.listSpanishVoices();
    if (!list.length) return null;
    if (this.voiceName) {
      const exact = list.find(v => v.name === this.voiceName);
      if (exact) return exact;
    }
    return list[0] || null;
  },
  duck(on) {
    this._ducked = !!on;
    if (this.bgm && this.ctx && !this.musicOff && !this.videoMuted) {
      const t = this.ctx.currentTime;
      this.bgm.gain.cancelScheduledValues(t);
      this.bgm.gain.setTargetAtTime(on ? this.bgmLevel * 0.22 : this.bgmLevel, t, on ? 0.035 : 0.14);
    }
    if (this.track && !this.track._gain && !this.musicOff && !this.videoMuted && !this.muted) {
      try { this.track.volume = Math.max(0, Math.min(1, on ? this.musicVol * 0.25 : this.musicVol)); } catch {}
    }
  },
  say(text, opts = {}) {
    if (typeof MINI !== 'undefined' && MINI) return;
    if (this.muted || this.voiceOff || this.voiceVol <= 0.01 || (this.paused && !opts.force) || !window.speechSynthesis) return;
    const clean = String(text || '').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').replace(/\s+/g, ' ').trim();
    if (!clean) return;
    if (!opts.priority && speechSynthesis.speaking && performance.now() - this._sayAt < 750) return;
    this.initVoices();
    const voice = this._voice || this.pickVoice();
    if (!voice) {
      const all = speechSynthesis.getVoices();
      if (all.length) return;
    }
    const gen = ++this._sayGen;
    clearTimeout(this._sayTimer); clearTimeout(this._duckTimer);
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = voice?.lang || 'es-ES';
    if (voice) u.voice = voice;
    u.rate = Math.max(0.82, Math.min(1.3, opts.rate ?? 1.03));
    u.pitch = Math.max(0.85, Math.min(1.22, opts.pitch ?? 1.02));
    u.volume = this.voiceVol;
    const done = () => {
      if (gen !== this._sayGen) return;
      clearTimeout(this._duckTimer); this._duckTimer = 0;
      this._utt = null;
      this.duck(false);
    };
    u.onstart = () => { if (gen === this._sayGen) this.duck(true); };
    u.onend = u.onerror = done;
    const fire = () => {
      if (gen !== this._sayGen) return;
      if (this.muted || this.voiceOff || (this.paused && !opts.force)) { this.duck(false); return; }
      this.duck(true);
      this._utt = u;
      this._sayAt = performance.now();
      const maxMs = Math.max(2000, Math.min(9000, clean.length * 90 + 1400));
      this._duckTimer = setTimeout(done, maxMs);
      try { if (speechSynthesis.paused) speechSynthesis.resume(); speechSynthesis.speak(u); } catch { done(); }
    };
    if (speechSynthesis.speaking || speechSynthesis.pending) {
      try { speechSynthesis.cancel(); } catch {}
      this._sayTimer = setTimeout(fire, 18);
    } else {
      fire();
    }
  },
  hush() {
    this._sayGen++;
    clearTimeout(this._sayTimer); this._sayTimer = 0;
    clearTimeout(this._duckTimer); this._duckTimer = 0;
    this._utt = null;
    this.duck(false);
    try { window.speechSynthesis?.cancel(); } catch {}
  },
  pop() { this.tone(520, { dur: 0.065, vol: 0.095, to: 880 }); },
  win() { [[0, 0], [4, .12], [7, .24], [12, .36], [7, .52], [12, .66]].forEach(([s, at]) => { this.bell(523 * 2 ** (s / 12), at, 0.2); this.tone(261 * 2 ** (s / 12), { at, dur: 0.3, vol: 0.12, type: 'triangle' }); }); },
  partyWin() {
    [[0, 0], [4, .11], [7, .22], [12, .33], [11, .48], [12, .6], [16, .74], [19, .92]].forEach(([s, at]) => {
      this.bell(523 * 2 ** (s / 12), at, 0.19);
      this.tone(261 * 2 ** (s / 12), { at, dur: 0.36, vol: 0.12, type: 'triangle' });
    });
    for (let i = 0; i < 6; i++) this.jingle(i * 0.16, 0.045);
  },

  // ---------- Música de fondo real (MP3 en public/audio/) con corte limpio y respaldo sintetizado ----------
  setTrackVol(audio, v) {
    const clamped = Math.max(0, Math.min(1, v));
    if (audio._gain && this.ctx) audio._gain.gain.setValueAtTime(clamped, this.ctx.currentTime);
    else try { audio.volume = clamped; } catch {}
  },
  getTrackVol(audio) { return audio._gain ? audio._gain.gain.value : audio.volume; },
  fadeTrack(audio, to, ms = 220, playFirst = false, pauseEnd = false) {
    clearInterval(this.fadeTimer);
    this.attachTrack(audio);
    if ((playFirst || to > 0) && this.bgm && this.ctx && !this.musicOff && !this.videoMuted) {
      this.bgm.gain.cancelScheduledValues(this.ctx.currentTime);
      this.bgm.gain.setValueAtTime(this._ducked ? this.bgmLevel * 0.22 : this.bgmLevel, this.ctx.currentTime);
    }
    if (playFirst) audio.play().catch(() => {});
    const from = this.getTrackVol(audio), steps = Math.max(1, Math.round(ms / 20));
    let i = 0;
    this.fadeTimer = setInterval(() => {
      i++;
      const k = Math.min(1, i / steps);
      this.setTrackVol(audio, from + (to - from) * k);
      if (k >= 1) {
        clearInterval(this.fadeTimer);
        if (pauseEnd) { try { audio.pause(); } catch {} }
      }
    }, 20);
  },
  pickTrackUrl(id) {
    const { themes, custom } = this.catalog;
    if (custom.length) {
      const url = custom[this.customIdx % custom.length];
      this.customIdx++;
      return url;
    }
    return themes[id] || themes.party || themes.race || `/audio/${id}.mp3`;
  },
  stopMusic() {
    this.musicGen++;
    clearTimeout(this.loop); this.loop = null; this.currentTheme = null; this.synthActive = false;
    clearInterval(this.fadeTimer); this.fadeTimer = 0;
    if (this.track) {
      const old = this.track; this.track = null; this.trackUrl = '';
      const startVol = this.getTrackVol(old);
      let step = 0;
      const tmr = setInterval(() => {
        step++;
        this.setTrackVol(old, startVol * (1 - step / 8));
        if (step >= 8) {
          clearInterval(tmr);
          try { old.pause(); old.currentTime = 0; old._src?.disconnect(); old._gain?.disconnect(); old.removeAttribute('src'); old.load(); } catch {}
        }
      }, 22);
    }
    if (!this.ctx || !this.bgm || !this.bgmNodes.size) return;
    const t = this.ctx.currentTime;
    this.bgm.gain.cancelScheduledValues(t);
    this.bgm.gain.setTargetAtTime(0.0001, t, 0.03);
    const nodes = [...this.bgmNodes]; this.bgmNodes.clear();
    setTimeout(() => {
      for (const n of nodes) { try { n.stop(); n.disconnect(); } catch {} }
      if (this.bgm && this.ctx && !this.musicOff && !this.bgmNodes.size) {
        this.bgm.gain.cancelScheduledValues(this.ctx.currentTime);
        this.bgm.gain.setValueAtTime(this._ducked ? this.bgmLevel * 0.22 : this.bgmLevel, this.ctx.currentTime);
      }
    }, 110);
  },
  music(theme, vol) {
    if (!theme) return this.stopMusic();
    const id = theme === true ? 'race' : theme;
    this.stopMusic();
    const gen = ++this.musicGen;
    this.currentTheme = id;
    this.musicVol = vol ?? (id === 'lobby' ? 0.22 : 0.42); // en la sala, de fondo: que se pueda hablar
    if (this.paused || this.muted || this.musicOff || this.videoMuted) return;
    this.loadCatalog().then(() => {
      if (gen !== this.musicGen || this.paused || this.videoMuted || this.currentTheme !== id || this.muted || this.musicOff) return;
      const url = this.pickTrackUrl(id);
      const audio = new Audio(url);
      audio.loop = true;
      audio.preload = 'auto';
      if (!this.attachTrack(audio)) audio.volume = 0;
      let failed = false;
      const fallback = () => {
        if (failed || gen !== this.musicGen || this.currentTheme !== id) return;
        failed = true;
        if (this.track === audio) { this.track = null; this.trackUrl = ''; }
        this.synthActive = true;
        if (!this.paused) this.synthMusic(id);
      };
      audio.addEventListener('error', fallback, { once: true });
      this.track = audio;
      this.trackUrl = url;
      const p = audio.play();
      if (p && p.then) {
        p.then(() => {
          if (gen !== this.musicGen) { try { audio.pause(); } catch {} return; }
          if (!this.paused && !this.videoMuted && this.track === audio && !this.muted && !this.musicOff) this.fadeTrack(audio, this.musicVol, 350);
          else { try { audio.pause(); } catch {} }
        }).catch(err => {
          // Si el navegador aún bloquea autoplay o se pausó durante la carga, no degradar a sintetizador.
          if (gen !== this.musicGen || this.paused || this.videoMuted || this.muted || this.musicOff) return;
          if (err && (err.name === 'NotAllowedError' || err.name === 'AbortError')) return;
          fallback();
        });
      } else if (!this.paused && !this.videoMuted) {
        this.fadeTrack(audio, this.musicVol, 350);
      } else {
        try { audio.pause(); } catch {}
      }
    });
  },
  synthMusic(id) {
    if (this.paused || this.videoMuted || this.currentTheme !== id || !this.ready() || this.musicOff) return;
    this.synthActive = true;
    if (this.bgm && this.ctx) {
      this.bgm.gain.cancelScheduledValues(this.ctx.currentTime);
      this.bgm.gain.setValueAtTime(this.musicOff ? 0 : (this._ducked ? this.bgmLevel * 0.22 : this.bgmLevel), this.ctx.currentTime);
    }
    const N = { C4: 261.6, D4: 293.7, E4: 329.6, F4: 349.2, G4: 392, A4: 440, B4: 493.9, C5: 523.3, D5: 587.3, E5: 659.3, F5: 698.5, G5: 784, A5: 880, B5: 987.8, C6: 1046.5, G3: 196, F3: 174.6, C3: 130.8, A3: 220, D3: 146.8, E3: 164.8 };
    const THEMES = {
      race: {
        beat: 0.205,
        mel: [[N.E5,1],[N.E5,1],[N.E5,2],[N.E5,1],[N.E5,1],[N.E5,2],[N.E5,1],[N.G5,1],[N.C5,1.5],[N.D5,.5],[N.E5,4],[N.F5,1],[N.F5,1],[N.F5,1.5],[N.F5,.5],[N.F5,1],[N.E5,1],[N.E5,1],[N.E5,.5],[N.E5,.5],[N.E5,1],[N.D5,1],[N.D5,1],[N.E5,1],[N.D5,2],[N.G5,2]],
        bass: [[N.C4,2],[N.G3,2],[N.C4,2],[N.G3,2],[N.C4,2],[N.G3,2],[N.C4,2],[N.G3,2],[N.F3,2],[N.C4,2],[N.C4,2],[N.G3,2],[N.D4,2],[N.G3,2],[N.G3,4]],
      },
      party: {
        beat: 0.24,
        mel: [[N.D5,1],[N.G5,1],[N.G5,.5],[N.A5,.5],[N.G5,.5],[N.F5,.5],[N.E5,1],[N.E5,1],[N.E5,1],[N.A5,1],[N.A5,.5],[N.B5,.5],[N.A5,.5],[N.G5,.5],[N.F5,1],[N.D5,1],[N.D5,1],[N.B5,1],[N.B5,.5],[N.C6,.5],[N.B5,.5],[N.A5,.5],[N.G5,1],[N.E5,1],[N.D5,.5],[N.D5,.5],[N.E5,1],[N.A5,1],[N.F5,1],[N.G5,2]],
        bass: [[N.G3,1],[N.G3,3],[N.C4,3],[N.A3,3],[N.D4,3],[N.G3,3],[N.C4,3],[N.A3,1],[N.D4,2],[N.G3,2]],
      },
      rush: {
        beat: 0.16,
        mel: [[N.G5,1],[N.E5,1],[N.C5,1],[N.E5,1],[N.G5,1],[N.A5,1],[N.G5,2],[N.F5,1],[N.D5,1],[N.B4,1],[N.D5,1],[N.F5,1],[N.G5,1],[N.E5,2]],
        bass: [[N.C4,2],[N.G3,2],[N.C4,2],[N.E4,2],[N.G3,2],[N.D4,2],[N.G3,2],[N.C4,2]],
      },
    };
    const song = THEMES[id] || THEMES.party, b = song.beat;
    const play = () => {
      if (this.paused || this.currentTheme !== id || !this.ready() || this.musicOff) return;
      let at = 0.05;
      for (const [f, n] of song.mel) { this.bell(f, at, 0.048, this.bgm); at += n * b; }
      let bat = 0.05;
      for (const [f, n] of song.bass) { this.tone(f, { at: bat, dur: n * b * 0.85, vol: 0.04, type: 'triangle', bus: this.bgm }); bat += n * b; }
      for (let t = 0.05; t < at - b * 0.5; t += b * 2) { this.jingle(t + b, 0.022, this.bgm); }
      this.loop = setTimeout(play, Math.max(200, (at - 0.04) * 1000));
    };
    play();
  },
};
Sound.loadCatalog();
Sound.initVoices();
