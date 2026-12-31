// Los mandos de cada juego. Dos tipos:
//  · botón gigante (tap/hold): usan #tap, con texto, dibujo y aviso.
//  · panel propio (panel: true): montan su HTML en #custom cuando empieza la partida.
// Todo lo que depende del instante lleva `t`: la hora del servidor a la que se tocó.
const send = data => { Clock.lastTx = performance.now(); socket.emit('input', data); };
const sendFast = data => { Clock.lastTx = performance.now(); socket.volatile.emit('input', data); };

const PADS = {
  'apaga-la-llama': {
    go: '¡TOCA!',
    gustly(gusts = []) {
      const at = (t, fn) => { if (t > Clock.now()) padAt(t, fn); };
      const show = (cls, txt, mile) => { $('tap').classList.remove('wind', 'water'); if (cls) $('tap').classList.add(cls); if (txt) $('tapTxt').textContent = txt; this.gust = !!cls; this.mile = mile; refresh(); };
      for (const g of gusts) {
        const wind = g.kind === 'viento', t = Clock.now();
        const warn = () => { if (live) { this.gust = true; this.mile = wind ? 'Viene viento: prepárate para parar' : 'Llega el agua…'; refresh(); } };
        const on = () => { if (!live) return; show(wind ? 'wind' : 'water', wind ? '¡QUIETO!' : '¡DOBLE!', wind ? 'No toques: avivas el fuego' : 'Cada toque vale por dos'); buzz(wind ? [120, 50, 120] : [20, 20, 20]); };
        if (t >= g.from && t < g.to) padAfter(0, on);
        else if (t >= g.warn && t < g.from) padAfter(0, warn);
        at(g.warn, warn); at(g.from, on); at(g.to, () => { if (live) show('', '¡TOCA!', ''); });
      }
    },
    stop() { this.gust = false; $('tap').classList.remove('wind', 'water'); },
    start(d) { $('tap').classList.remove('wind', 'water'); this.taps = d.taps || 0; this.mile = ''; this.gust = false; this.gustly(d.gusts); drawIcon((x, s) => drawExtinguisher(x, s)); },
    info() { return this.mile || (this.taps ? `${this.taps} toques` : 'Apaga tu chimenea'); },
    tap() { this.taps++; send({ type: 'tap', t: Clock.now() }); },
    event(e) {
      if (e.type === 'life') {
        const msg = { 75: '🔥 ¡Sigue así!', 50: '🔥 ¡A mitad de camino!', 25: '💨 ¡Casi apagada!', 10: '⚡ ¡Último empujón!' }[e.pct];
        if (msg) {
          buzz([15, 25, 15]); pulse('#ffd166', 220);
          if (this.gust || $('tap').classList.contains('wind') || $('tap').classList.contains('water')) return;
          this.mile = msg;
          padAfter(1800, () => { if (this.mile === msg && !this.gust && !$('tap').classList.contains('wind') && !$('tap').classList.contains('water')) { this.mile = ''; refresh(); } });
        }
      }
    },
  },

  'carrera-de-renos': {
    go: '¡SALTA!',
    start(d) {
      this.turboUntil = 0; this.text = `Eres el reno ${d.slot + 1}`;
      drawIcon((x, s) => { x.translate(s * 0.46, s * 0.86); x.scale(s * 0.27, s * 0.27); drawReindeer(x, { color: runnerColor(d.color), number: d.slot + 1, red: d.slot === 0, run: null }); });
    },
    info() { return this.text; },
    tap() { send({ type: 'tap', t: Clock.now() }); },
    event(e) {
      if (e.type === 'hit') { flash('bad', 260); buzz([60, 30, 60]); this.text = '¡Ay! Has tropezado'; }
      if (e.type === 'turbo') { this.turboUntil = Clock.now() + e.ms; buzz([20, 20, 20, 20, 60]); pulse('#ffd166', 320); }
      if (e.type === 'clear') this.text = Clock.now() < this.turboUntil ? '✨ ¡Turbo mágico!' : e.perfect ? '¡Salto perfecto!' : '¡Buen salto!';
    },
  },

  'calibrar': {
    go: 'Toca al ritmo', start() { this.n = 0; drawIcon((x, s) => { x.translate(s / 2, s / 2); x.fillStyle = '#ffd166'; x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = s * (i % 2 ? 0.18 : 0.42); x.lineTo(Math.cos(a) * q, Math.sin(a) * q); } x.fill(); }); },
    info() { return this.n ? `${this.n} toques` : 'Mira la tele'; },
    tap() { this.n++; send({ type: 'tap', t: Clock.now() }); },
  },

  // Mantener pulsado para andar.
  'papa-noel': {
    go: 'MANTÉN', hold: true,
    start(d) {
      this.until = d.stunUntil || 0; this.done = !!d.done; this.on = false; this.icon();
      if (this.until > Clock.now()) this.stun(this.until);
    },
    icon() { drawIcon((x, s) => { x.translate(s * 0.5, s * 0.97); x.scale(s * 0.4, s * 0.4); drawBuddy(x, me, { kind: this.done ? 'cheer' : this.on ? 'run' : 'stand', run: 0.2 }); }); },
    info() { return this.done ? '¡Has llegado! Espera a los demás' : Clock.now() < this.until ? 'Retrocedes un poco' : this.on ? 'Suelta cuando se gire' : 'Mira a Papá Noel'; },
    stun(until) {
      this.until = until; this.on = false; $('tap').classList.remove('held'); $('tap').classList.add('stop'); $('tapTxt').textContent = '¡PILLADO!'; this.icon();
      padAt(until, () => { $('tap').classList.remove('stop'); if (!this.done && !this.on) { $('tapTxt').textContent = 'MANTÉN'; refresh(); } });
    },
    onPause(on) {
      if (!on || !this.on) return;
      this.on = false;
      $('tap').classList.remove('held');
      if (!this.done && Clock.now() >= this.until) $('tapTxt').textContent = 'MANTÉN';
      this.icon(); refresh();
    },
    press(on) {
      if (this.done || on === this.on || (on && Clock.now() < this.until)) return;
      this.on = on; send({ type: 'hold', on, t: Clock.now() });
      $('tap').classList.toggle('held', on); $('tapTxt').textContent = on ? '¡ANDA!' : 'MANTÉN'; buzz(8); this.icon(); refresh();
    },
    event(e) {
      if (e.type === 'caught') { this.stun(e.until); buzz([90, 40, 90]); pulse('#ff4d5e', 260); }
      if (e.type === 'arrive') { this.done = true; this.on = false; $('tap').classList.remove('held'); $('tapTxt').textContent = '¡LLEGASTE!'; buzz([30, 30, 30, 30, 80]); pulse('#ffd166', 280); this.icon(); }
    },
  },

  'quiz': {
    panel: true,
    start(d) { this.now = d.current; this.round = d.round ?? -1; },
    mount(box) { box.className = 'p-quiz'; this.box = box; this.now ? this.ask(this.now) : this.wait('Mira la tele', this.round >= 0 ? 'Espera a la siguiente pregunta' : 'Llega la primera pregunta'); },
    wait(a, b) { this.box.innerHTML = `<div class="msg"><h1>${a}</h1><p>${b}</p></div>`; },
    event(e) {
      if (e.type === 'question') { this.now = e; if (this.box && live) this.ask(e); }
      if (e.type === 'half' && this.box && this.mine === null) this.cut?.(e.hide);
      if (e.type === 'bet' && this.box && this.mine === null) this.markBet?.();
      if (e.type === 'reveal' && this.box) this.reveal(e);
    },
    ask(q) {
      this.mine = null; this.hide = q.hide || []; this.betOn = !!q.bet;
      this.box.innerHTML = `<p class="n">Pregunta ${q.round + 1} de ${q.total}</p><h2>${q.big ? `<b>${esc(q.big)}</b> ` : ''}${esc(q.text)}</h2><div class="time"><i></i></div><div class="btns n${q.options.length}">${q.options.map((o, i) => { const s = optionStyle(i, q.options.length); return `<button disabled style="--c:${s.color}" data-i="${i}">${s.icon}<span>${esc(o)}</span></button>`; }).join('')}</div>`;
      const buttons = [...this.box.querySelectorAll('.btns button')], bar = this.box.querySelector('i');
      let half = null, betBtn = null;
      const showHalf = q.half && q.options.length > 2;
      const showBet = q.dbl || q.bet;
      if (showHalf || showBet) {
        this.box.insertAdjacentHTML('beforeend', `<div class="q-tools">${showHalf ? '<button type="button" class="half" disabled>✂️ 50:50</button>' : ''}${showBet ? `<button type="button" class="bet-btn${q.bet ? ' on' : ''}" disabled>${q.bet ? '⚡ ×2 ACTIVADO' : '🎲 ×2 Doble'}</button>` : ''}</div>`);
        half = this.box.querySelector('.half');
        betBtn = this.box.querySelector('.bet-btn');
      }
      this.cut = hide => { this.hide = hide; hide.forEach(i => { buttons[i].disabled = true; buttons[i].classList.add('cut'); }); half?.remove(); half = null; };
      this.markBet = () => {
        this.betOn = true;
        if (betBtn) { betBtn.disabled = true; betBtn.classList.add('on'); betBtn.textContent = '⚡ ×2 ACTIVADO'; }
        Haptics.turn();
      };
      if (half) {
        onPress(half, () => {
          if (half.disabled || this.mine !== null) return;
          half.disabled = true; buzz(15); send({ type: 'half', t: Clock.now() });
          padAfter(600, () => { if (half && this.mine === null && !this.hide.length && Clock.now() < q.closeAt) half.disabled = false; });
        });
      }
      if (betBtn && !q.bet) {
        onPress(betBtn, () => {
          if (betBtn.disabled || this.mine !== null || this.betOn) return;
          betBtn.disabled = true; buzz(20); send({ type: 'bet', t: Clock.now() });
          padAfter(600, () => { if (betBtn && this.mine === null && !this.betOn && Clock.now() < q.closeAt) betBtn.disabled = false; });
        });
      }
      if (this.hide.length) this.cut(this.hide);
      const open = () => {
        buttons.forEach((b, i) => { b.disabled = this.hide.includes(i); });
        if (half) half.disabled = false;
        if (betBtn && !this.betOn) betBtn.disabled = false;
        const total = Math.max(1, q.closeAt - q.openAt), left = q.closeAt - Clock.now();
        const a = bar.animate([{ transform: `scaleX(${clamp(left / total)})` }, { transform: 'scaleX(0)' }], { duration: Math.max(1, left), fill: 'forwards' });
        if (window.gamePaused) { a._p = true; a.pause(); }
        padAt(q.closeAt, () => { if (this.mine === null) { buttons.forEach(b => { b.disabled = true; }); if (half) half.disabled = true; if (betBtn) betBtn.disabled = true; } });
      };
      buttons.forEach((b, i) => onPress(b, () => {
        if (this.mine !== null || b.disabled) return;
        this.mine = i; send({ type: 'answer', i, t: Clock.now() }); buzz(12);
        buttons.forEach(o => { o.disabled = o !== b; }); b.classList.add('sel');
        half?.remove(); half = null;
        if (betBtn && !this.betOn) { betBtn.remove(); betBtn = null; }
        this.box.querySelector('.n').textContent = this.betOn ? '⚡ Respuesta enviada (×2 Doble)' : 'Respuesta enviada';
      }));
      if (q.openAt > Clock.now()) padAt(q.openAt, open); else open();
    },
    reveal(e) {
      this.now = null;
      const ok = e.mine === e.correct;
      const title = ok ? (e.bet ? '⚡ ¡DOBLE ACERTADO!' : '¡Correcto!') : e.bet ? '💥 ¡Te la jugaste!' : e.mine === null ? 'Sin respuesta' : 'Fallaste';
      const ptsLine = ok ? `<p class="plus">+${e.gained}</p>` : e.gained < 0 ? `<p class="plus neg">${e.gained}</p>` : '';
      const fastLine = e.fastest ? '<p class="q-fast-m">⚡ ¡Fuiste el más rápido!</p>' : '';
      this.box.innerHTML = `<div class="msg ${ok ? 'good' : 'bad'}"><h1>${title}</h1>${ptsLine}${fastLine}${e.streak > 1 ? `<p>🔥 Racha de ${e.streak} aciertos</p>` : ''}<p>${e.points} puntos</p><p>Vas en el puesto ${e.rank} de ${e.of}</p></div>`;
      if (ok && (e.bet || e.streak >= 3)) Haptics.win();
      else buzz(ok ? [20, 30, 20] : 120);
    },
  },

  'adivina-la-cancion': {
    panel: true,
    start(d) { this.now = d.current; this.round = d.round ?? -1; },
    mount(box) {
      box.className = 'p-quiz p-song';
      this.box = box;
      this.now ? this.ask(this.now) : this.wait('Escucha la tele', this.round >= 0 ? 'Llega la siguiente canción…' : '¡Prepara el oído! Primero suena el karaoke');
    },
    wait(a, b) { this.box.innerHTML = `<div class="msg"><h1>${a}</h1><p>${b}</p></div>`; },
    event(e) {
      if (e.type === 'song') { this.now = e; if (this.box && live) this.ask(e); }
      if (e.type === 'vocal' && this.box && this.now && this.now.round === e.round) this.toVocal(e);
      if (e.type === 'half' && this.box && this.mine === null) this.cut?.(e.hide);
      if (e.type === 'bet' && this.box && this.mine === null) this.markBet?.();
      if (e.type === 'wantVocal' && this.box && this.mine === null) this.markSkip?.();
      if (e.type === 'reveal' && this.box) this.reveal(e);
    },
    animBar(from, to) {
      const bar = this.box?.querySelector('.time i');
      if (!bar) return;
      bar.getAnimations().forEach(a => a.cancel());
      const total = Math.max(1, to - from), left = to - Clock.now();
      const a = bar.animate([{ transform: `scaleX(${clamp(left / total)})` }, { transform: 'scaleX(0)' }], { duration: Math.max(1, left), fill: 'forwards' });
      if (window.gamePaused) { a._p = true; a.pause(); }
    },
    ask(q) {
      this.mine = q.mine ?? null;
      this.myStage = q.myStage || null;
      this.hide = q.hide || [];
      this.betOn = !!q.bet;
      this.stage = q.stage || 'karaoke';
      this.wantVocalOn = !!q.wantVocal;
      this.round = q.round;
      const isK = this.stage === 'karaoke';
      this.box.className = `p-quiz p-song st-${this.stage}`;
      this.box.innerHTML = `<div class="s-mhead"><span class="n">Canción ${q.round + 1}/${q.total}${q.double ? ' ⭐×2' : ''}</span><span class="s-mpill ${this.stage}">${isK ? '🎹 SOLO KARAOKE' : '🎤 CON LETRA'}</span></div><p class="s-mhint">${this.mine !== null ? (this.myStage === 'karaoke' ? '🎹 ¡Enviada en karaoke! Esperando resultado…' : '🎤 Respuesta enviada') : isK ? '⚡ Acertar ahora da hasta 1.400 pts · Si dudas, espera a la voz' : `🎵 ¡Entra la voz!${q.year ? ` · Año ${q.year}` : ''}`}</p><div class="time"><i></i></div><div class="btns n4 s-btns">${q.options.map((o, i) => { const s = optionStyle(i, q.options.length); return `<button disabled style="--c:${s.color}" data-i="${i}">${s.icon}<span class="s-bt"><b>${esc(o.title)}</b><small>${esc(o.artist)}</small></span></button>`; }).join('')}</div>`;
      const buttons = [...this.box.querySelectorAll('.btns button')];
      this.buttons = buttons;

      let half = null, betBtn = null, skipBtn = null;
      const showHalf = this.mine === null && q.half && q.options.length > 2;
      const showBet = this.mine === null && (q.dbl || q.bet);
      const showSkip = this.mine === null && isK;
      if (showHalf || showBet || showSkip) {
        this.box.insertAdjacentHTML('beforeend', `<div class="q-tools">${showSkip ? `<button type="button" class="skip-btn${q.wantVocal ? ' on' : ''}" disabled>${q.wantVocal ? '⏭ Esperando letra…' : '🎤 Pedir letra'}</button>` : ''}${showHalf ? '<button type="button" class="half" disabled>✂️ 50:50</button>' : ''}${showBet ? `<button type="button" class="bet-btn${q.bet ? ' on' : ''}" disabled>${q.bet ? '⚡ ×2' : '🎲 ×2'}</button>` : ''}</div>`);
        skipBtn = this.box.querySelector('.skip-btn');
        half = this.box.querySelector('.half');
        betBtn = this.box.querySelector('.bet-btn');
      }
      this.skipBtn = skipBtn;
      this.halfBtn = half;
      this.betBtn = betBtn;

      this.cut = hide => {
        this.hide = hide;
        hide.forEach(i => { if (buttons[i]) { buttons[i].disabled = true; buttons[i].classList.add('cut'); } });
        half?.remove(); half = null; this.halfBtn = null;
      };
      this.markBet = () => {
        this.betOn = true;
        if (betBtn) { betBtn.disabled = true; betBtn.classList.add('on'); betBtn.textContent = '⚡ ×2'; }
        Haptics.turn();
      };
      this.markSkip = () => {
        this.wantVocalOn = true;
        if (skipBtn) { skipBtn.disabled = true; skipBtn.classList.add('on'); skipBtn.textContent = '⏭ Esperando letra…'; }
      };

      if (half) {
        onPress(half, () => {
          if (half.disabled || this.mine !== null) return;
          half.disabled = true; buzz(15); send({ type: 'half', t: Clock.now() });
          padAfter(600, () => { if (half && this.mine === null && !this.hide.length && Clock.now() < this.now.closeAt) half.disabled = false; });
        });
      }
      if (betBtn && !q.bet) {
        onPress(betBtn, () => {
          if (betBtn.disabled || this.mine !== null || this.betOn) return;
          betBtn.disabled = true; buzz(20); send({ type: 'bet', t: Clock.now() });
          padAfter(600, () => { if (betBtn && this.mine === null && !this.betOn && Clock.now() < this.now.closeAt) betBtn.disabled = false; });
        });
      }
      if (skipBtn && !q.wantVocal) {
        onPress(skipBtn, () => {
          if (skipBtn.disabled || this.mine !== null || this.wantVocalOn || this.stage !== 'karaoke') return;
          skipBtn.disabled = true; buzz(12); send({ type: 'wantVocal', t: Clock.now() });
          padAfter(600, () => { if (skipBtn && this.mine === null && !this.wantVocalOn && this.stage === 'karaoke') skipBtn.disabled = false; });
        });
      }
      if (this.hide.length) this.cut(this.hide);

      const open = () => {
        if (this.mine === null) {
          buttons.forEach((b, i) => { b.disabled = this.hide.includes(i); });
          if (half) half.disabled = false;
          if (betBtn && !this.betOn) betBtn.disabled = false;
          if (skipBtn && !this.wantVocalOn && this.stage === 'karaoke') skipBtn.disabled = false;
        } else if (buttons[this.mine]) {
          buttons[this.mine].classList.add('sel');
        }
        this.animBar(this.stage === 'karaoke' ? q.openAt : q.vocalAt, this.stage === 'karaoke' ? q.vocalAt : q.closeAt);
      };

      buttons.forEach((b, i) => onPress(b, () => {
        if (this.mine !== null || b.disabled) return;
        this.mine = i;
        this.myStage = this.stage;
        send({ type: 'answer', i, t: Clock.now() });
        buzz(this.stage === 'karaoke' ? [15, 20, 25] : 12);
        buttons.forEach(o => { o.disabled = o !== b; });
        b.classList.add('sel');
        half?.remove(); half = null; this.halfBtn = null;
        skipBtn?.remove(); skipBtn = null; this.skipBtn = null;
        if (betBtn && !this.betOn) { betBtn.remove(); betBtn = null; this.betBtn = null; }
        const hint = this.box.querySelector('.s-mhint');
        if (hint) {
          const stTxt = this.myStage === 'karaoke' ? '🎹 ¡Enviada en karaoke!' : '🎤 Respuesta enviada';
          hint.textContent = this.betOn ? `${stTxt} (⚡×2 Doble)` : stTxt;
        }
      }));

      if (q.openAt > Clock.now()) padAt(q.openAt, open); else open();
    },
    toVocal(e) {
      this.stage = 'vocal';
      this.now.stage = 'vocal';
      this.now.vocalAt = e.vocalAt;
      this.now.closeAt = e.closeAt;
      this.now.year = e.year;
      this.box.className = 'p-quiz p-song st-vocal';
      const pill = this.box.querySelector('.s-mpill');
      if (pill) { pill.className = 's-mpill vocal'; pill.textContent = '🎤 CON LETRA'; }
      const hint = this.box.querySelector('.s-mhint');
      if (hint && this.mine === null) hint.textContent = `🎵 ¡Entra la voz!${e.year ? ` · Año ${e.year}` : ''}`;
      if (this.skipBtn) { this.skipBtn.remove(); this.skipBtn = null; }
      this.animBar(e.vocalAt, e.closeAt);
      if (this.mine === null) {
        buzz([18, 30, 18]);
        pulse('#ffd166', 240);
        padAt(e.closeAt, () => {
          if (this.mine === null && this.stage === 'vocal') {
            this.buttons?.forEach(b => { b.disabled = true; });
            if (this.halfBtn) this.halfBtn.disabled = true;
            if (this.betBtn) this.betBtn.disabled = true;
          }
        });
      }
    },
    reveal(e) {
      this.now = null;
      const ok = e.mine === e.correct;
      const inK = ok && e.myStage === 'karaoke';
      const title = ok
        ? (e.bet ? '⚡ ¡DOBLE ACERTADO!' : inK ? '🎹 ¡CLAVADA EN KARAOKE!' : '🎤 ¡Correcto!')
        : e.bet ? '💥 ¡Te la jugaste!' : e.mine === null ? 'Sin respuesta' : 'Fallaste';
      const ptsLine = ok ? `<p class="plus">+${e.gained}</p>` : e.gained < 0 ? `<p class="plus neg">${e.gained}</p>` : '';
      const fastLine = e.fastest ? '<p class="q-fast-m">⚡ ¡Fuiste el más rápido!</p>' : '';
      this.box.innerHTML = `<div class="msg ${ok ? 'good' : 'bad'}"><h1>${title}</h1><p class="s-rev-song">🎵 «${esc(e.title)}» — ${esc(e.artist)}</p>${ptsLine}${fastLine}${e.streak > 1 ? `<p>🔥 Racha de ${e.streak} aciertos</p>` : ''}<p>${e.points} puntos · Puesto ${e.rank} de ${e.of}</p></div>`;
      if (ok && (inK || e.bet || e.streak >= 3)) Haptics.win();
      else buzz(ok ? [20, 30, 20] : 120);
    },
  },

  // Tirachinas: se arrastra hacia atrás y se suelta. Se puede empezar en cualquier punto.
  'bolas-de-nieve': {
    panel: true,
    start(d) { this.side = d.side ?? me.team; this.color = d.mode === 'equipos' ? 't' + me.team : 'free'; this.giant = !!d.giant; this.until = d.frozenUntil || 0; this.reload = 0; this.note = null; this.noteId = 0; this.pull = null; this.raf = 0; },
    freeze(until) {
      this.until = until; this.pull = null;
      clearInterval(this.freezeTick);
      this.freezeTick = setInterval(() => { if (window.gamePaused) return; this.draw(); if (Clock.now() >= this.until) { clearInterval(this.freezeTick); this.freezeTick = 0; } }, 250);
      padAt(until + 25, () => this.draw());
    },
    mount(box) {
      box.className = 'p-sling ' + this.color; box.innerHTML = '<canvas></canvas>';
      const c = this.c = box.firstChild, x = this.x = c.getContext('2d'), k = this.k = Math.min(window.LOW_POWER ? 1.25 : 2, devicePixelRatio || 1);
      const fit = this.fit = () => { const r = box.getBoundingClientRect(); this.W = r.width; this.H = r.height; this.rect = c.getBoundingClientRect(); if (!r.width || !r.height) return; c.width = Math.round(r.width * k); c.height = Math.round(r.height * k); this.draw(); };
      fit(); addEventListener('resize', fit);
      this.ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
      this.ro?.observe(box);
      let sent = 0, lastAimAt = 0, lastA = 99, lastP = -1;
      const aim = () => { const p = this.pull, span = Math.min(this.W || 0, this.H || 0); if (!p || span <= 0) return null; const dx = p.x - p.x0, dy = p.y - p.y0, len = Math.hypot(dx, dy); return { a: Math.atan2(dy, -dx), p: clamp(len / (span * 0.36)), len }; };
      this.aim = aim;
      const push = () => {
        this.raf = 0;
        const q = aim();
        if (q && q.p >= 0.08) {
          const nowT = performance.now(), a = Math.round(q.a * 100) / 100, p = Math.round(q.p * 100) / 100;
          if (!sent || (nowT - lastAimAt >= 33 && (Math.abs(a - lastA) >= 0.02 || Math.abs(p - lastP) >= 0.015 || nowT - lastAimAt >= 250))) {
            sent = 1; lastAimAt = nowT; lastA = a; lastP = p;
            sendFast({ type: 'aim', a, p });
          }
        } else if (sent) { sent = 0; lastA = 99; lastP = -1; send({ type: 'duck' }); }
        this.draw();
      };
      const later = () => { if (!this.raf) this.raf = requestAnimationFrame(push); };
      const abort = () => { if (!this.pull) return; this.pull = null; sent = 0; cancelAnimationFrame(this.raf); this.raf = 0; send({ type: 'duck' }); this.draw(); };
      this._onBlur = abort; this._onVis = () => { if (document.hidden) abort(); };
      addEventListener('blur', this._onBlur); document.addEventListener('visibilitychange', this._onVis);
      box.onpointerdown = e => { if (window.gamePaused || this.pull || e.isPrimary === false) return; if (Clock.now() < this.until) return; this.rect = c.getBoundingClientRect(); try { box.setPointerCapture(e.pointerId); } catch {} this.pull = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY }; later(); };
      box.onpointermove = e => { if (window.gamePaused || this.pull?.id !== e.pointerId) return; this.pull.x = e.clientX; this.pull.y = e.clientY; later(); };
      const end = fire => e => {
        if (this.pull?.id !== e.pointerId) return;
        this.pull.x = Number.isFinite(e.clientX) ? e.clientX : this.pull.x;
        this.pull.y = Number.isFinite(e.clientY) ? e.clientY : this.pull.y;
        const q = aim(); this.pull = null; sent = 0; cancelAnimationFrame(this.raf); this.raf = 0;
        if (!window.gamePaused && fire && q && q.p >= 0.08 && Clock.now() >= this.reload) { send({ type: 'throw', a: q.a, p: q.p }); this.reload = Clock.now() + 550; this.giant = false; buzz(15); padAfter(560, () => this.draw()); } else send({ type: 'duck' });
        this.draw();
      };
      box.onpointerup = end(true); box.onpointercancel = box.onlostpointercapture = end(false);
      if (this.until > Clock.now()) { this.freeze(this.until); this.draw(); }
    },
    onPause(on) {
      if (!on || !this.pull) return;
      this.pull = null;
      cancelAnimationFrame(this.raf); this.raf = 0;
      this.draw();
    },
    stop() {
      removeEventListener('resize', this.fit);
      if (this._onBlur) removeEventListener('blur', this._onBlur);
      if (this._onVis) document.removeEventListener('visibilitychange', this._onVis);
      this._onBlur = this._onVis = null;
      this.ro?.disconnect(); this.ro = null;
      cancelAnimationFrame(this.raf); this.raf = 0;
      clearInterval(this.freezeTick); this.freezeTick = 0;
      this.pull = null; this.x = this.c = null;
    },
    event(e) {
      if (e.type === 'frozen') {
        this.freeze(e.until); buzz([120, 40, 120]); pulse('#8cd8ff', 280);
      }
      if (e.type === 'score') { const msg = `+${e.points}`, id = ++this.noteId; this.note = msg; buzz([20, 30, 20]); pulse('#ffd166', 220); padAfter(900, () => { if (this.note === msg && this.noteId === id) { this.note = null; this.draw(); } }); }
      if (e.type === 'giant') { this.giant = true; buzz([30, 30, 90]); pulse('#8cd8ff', 260); }
      if (e.type === 'blizzard') { const msg = '❄️ ¡Ventisca ×2!', id = ++this.noteId; this.note = msg; buzz([25, 25, 60]); pulse('#8ce0ff', 260); padAfter(2200, () => { if (this.note === msg && this.noteId === id) { this.note = null; this.draw(); } }); }
      if (e.type === 'sudden') { const msg = '¡Punto de oro!', id = ++this.noteId; this.note = msg; pulse('#ffd166', 260); padAfter(2000, () => { if (this.note === msg && this.noteId === id) { this.note = null; this.draw(); } }); }
      this.draw();
    },
    draw() {
      const { x, W, H, k } = this; if (!x) return;
      x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, W, H); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineCap = 'round';
      const text = (s, y, size, c = '#fff') => { x.fillStyle = c; x.font = `900 ${size}px ui-rounded,system-ui,sans-serif`; x.fillText(s, W / 2, y); }, u = Math.min(W, H);
      if (Clock.now() < this.until) {
        const left = Math.max(1, Math.ceil((this.until - Clock.now()) / 1000));
        x.fillStyle = 'rgba(160,220,255,.55)'; x.fillRect(0, 0, W, H); x.save(); x.translate(W / 2, H * 0.6); x.scale(u * 0.22, u * 0.22); drawBuddy(x, me, { kind: 'frozen' }); x.restore();
        text('¡Congelado!', H * 0.76, u * 0.12);
        return text(`Libre en ${left} s`, H * 0.85, u * 0.065, '#eef8ff');
      }
      const q = this.pull && this.aim(), side = this.side ? -1 : 1;
      if (q) {
        const { x0, y0, x: px, y: py } = this.pull, r = this.rect || this.c.getBoundingClientRect(), ax = x0 - r.left, ay = y0 - r.top, fx = px - r.left, fy = py - r.top, full = u * 0.36, d = Math.min(1, full / Math.max(1, q.len)), bx = ax + (fx - ax) * d, by = ay + (fy - ay) * d;
        x.strokeStyle = 'rgba(255,255,255,.25)'; x.lineWidth = 3; x.beginPath(); x.arc(ax, ay, full, 0, TAU); x.stroke();
        x.strokeStyle = '#ffd166'; x.lineWidth = 10; x.beginPath(); x.moveTo(ax - 26, ay); x.lineTo(bx, by); x.lineTo(ax + 26, ay); x.stroke();
        if (q.p >= 0.08) { const L = u * (0.12 + 0.3 * q.p), cx = Math.cos(q.a), cy = -Math.sin(q.a), ex = ax + cx * L, ey = ay + cy * L; x.strokeStyle = '#fff'; x.lineWidth = 12; x.beginPath(); x.moveTo(ax, ay); x.lineTo(ex, ey); x.moveTo(ex - (cx * 0.8 - cy * 0.6) * 30, ey - (cy * 0.8 + cx * 0.6) * 30); x.lineTo(ex, ey); x.lineTo(ex - (cx * 0.8 + cy * 0.6) * 30, ey - (cy * 0.8 - cx * 0.6) * 30); x.stroke(); }
        ball3d(x, bx, by, this.giant ? 62 : 34, '#ffffff', '#b9cdf2');
        text(`Fuerza ${Math.round(q.p * 100)} %`, 34, 24);
      } else {
        const wait = Clock.now() < this.reload, cx = W / 2, cy = H * 0.46, dx = -side * u * 0.2, dy = u * 0.16;
        x.globalAlpha = wait ? 0.35 : 0.9; x.setLineDash([2, 16]); x.strokeStyle = '#fff'; x.lineWidth = 6; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + dx, cy + dy); x.stroke(); x.setLineDash([]); ball3d(x, cx, cy, this.giant ? 62 : 34, '#ffffff', '#b9cdf2'); x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = 5; x.beginPath(); x.arc(cx + dx, cy + dy, 26, 0, TAU); x.stroke(); x.globalAlpha = 1;
        text(wait ? 'Haciendo otra bola…' : this.giant ? '¡Bola gigante!' : 'Arrastra y suelta', H * 0.74, u * 0.085); text(this.giant ? 'Atraviesa los muros' : 'Con el dedo fuera estás a cubierto', H * 0.74 + u * 0.1, u * 0.048, 'rgba(255,255,255,.85)');
      }
      if (this.note) text(this.note, H * 0.2, u * 0.16, '#ffd166');
    },
  },

  'dibuja': {
    panel: true,
    start(d) { this.now = d.current; this.fit = null; this.raf = 0; this.pending = []; this.cancelStroke = null; },
    mount(box) { this.box = box; box.className = 'p-draw'; this.now ? this.turn(this.now, this.now.strokes) : this.wait('Mira la tele', 'Ahora se elige quién dibuja'); },
    onPause(on) { if (on) this.cancelStroke?.(); },
    stop() { this.cancelStroke = null; if (this._onBlur) removeEventListener('blur', this._onBlur); if (this._onVis) document.removeEventListener('visibilitychange', this._onVis); this._onBlur = this._onVis = null; this.ro?.disconnect(); this.ro = null; if (this.fit) removeEventListener('resize', this.fit); this.fit = null; cancelAnimationFrame(this.raf); this.raf = 0; },
    wait(a, b) { this.box.innerHTML = `<div class="msg"><h1>${a}</h1><p>${b}</p></div>`; },
    event(e) {
      if (e.type === 'turn') { this.now = e; if (this.box && live) this.turn(e, null); return; }
      if (!this.box) return;
      if (e.type === 'hint' && $('gHint')) $('gHint').textContent = e.hint;
      if (e.type === 'progress' && $('dProg')) { $('dProg').textContent = `${e.guessed}/${e.guessers} ✓`; buzz(15); pulse('#57e38d', 180); }
      if (e.type === 'guess') this.verdict(e);
      if (e.type === 'reveal') {
        this.now = null; this.cancelStroke = null; document.activeElement?.blur();
        if (this.fit) { removeEventListener('resize', this.fit); this.fit = null; }
        cancelAnimationFrame(this.raf); this.raf = 0;
        const ok = e.ok || (e.drew && e.gained);
        this.box.innerHTML = `<div class="msg ${ok ? 'good' : 'bad'}"><p>Era</p><h1>${esc(e.word)}</h1><p class="plus">${e.gained ? '+' + e.gained : e.drew ? 'Nadie lo ha adivinado' : 'Otra vez será'}</p><p>${e.points} puntos</p></div>`;
      }
    },
    turn(d, strokes) {
      this.cancelStroke = null;
      if (this.fit) { removeEventListener('resize', this.fit); this.fit = null; }
      cancelAnimationFrame(this.raf); this.raf = 0;
      d.role === 'draw' ? this.canvas(d, strokes || []) : this.guess(d);
      buzz(d.role === 'draw' ? [60, 40, 60] : 15);
      if (d.role === 'draw') pulse('#ffd166', 240);
    },
    guess(d) {
      this.pending = [];
      if (d.ok) return this.wait('¡Acertaste!', 'Espera a los demás');
      this.box.innerHTML = `<div class="time"><i></i></div><form><p class="n">Dibuja ${esc(d.drawer)}</p><p id="gHint">${esc(d.hint)}</p><input id="gTxt" maxlength="30" placeholder="¿Qué es?" aria-label="Tu respuesta" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="send"><button class="btn big">Enviar</button></form><div id="gLog"></div>`;
      if (d.endsAt) runBar(this.box.querySelector('.time i'), d.endsAt, Math.max(1000, d.endsAt - (d.startsAt || Clock.now())));
      const form = this.box.querySelector('form');
      form.onsubmit = e => { e.preventDefault(); if (window.gamePaused) return; const v = $('gTxt').value.trim(); if (v) { this.pending.push(v); send({ type: 'guess', text: v }); } $('gTxt').value = ''; $('gTxt').focus(); };
    },
    verdict(e) {
      if (e.verdict === 'yes') { this.pending = []; document.activeElement?.blur(); buzz([20, 30, 20]); pulse('#57e38d', 260); this.box.innerHTML = `<div class="msg good"><h1>¡Acertaste!</h1><p class="plus">+${e.gained}</p><p>No digas nada: los demás siguen pensando</p></div>`; return; }
      const sent = this.pending.shift() || '';
      $('gLog')?.insertAdjacentHTML('afterbegin', `<p class="${e.verdict}">${esc(e.text || sent)}${e.verdict === 'close' ? ': ¡casi!' : ''}</p>`);
      if (e.verdict === 'close') { buzz(40); pulse('#ffd166', 180); }
    },
    canvas(d, strokes) {
      let color = 0, width = 1, swapping = false;
      const prog = typeof d.guessers === 'number' ? `<span class="prog" id="dProg">${d.guessed || 0}/${d.guessers} ✓</span>` : '';
      this.box.innerHTML = `<div class="dhead"><p class="word">Dibuja: <b>${esc(d.word)}</b></p>${d.swap ? '<button class="swap" id="dSwap" aria-label="Cambiar de palabra">🔁 Otra</button>' : ''}${prog}</div><div class="time"><i></i></div><div class="paper"><canvas></canvas></div><div class="tools"><div class="inks">${INK.map((c, i) => `<button style="--c:${c}" data-c="${i}" aria-label="${['Negro', 'Rojo', 'Azul', 'Verde', 'Amarillo', 'Marrón', 'Naranja', 'Goma'][i]}">${i === 7 ? '🧼' : ''}</button>`).join('')}</div><div class="row">${PEN.map((w, i) => `<button class="pen" data-w="${i}" aria-label="Grosor ${i + 1}"><i style="width:${8 + i * 9}px;height:${8 + i * 9}px"></i></button>`).join('')}<button class="act" id="dUndo">Deshacer</button><button class="act" id="dClear">Borrar</button></div></div>`;
      if (d.endsAt) runBar(this.box.querySelector('.time i'), d.endsAt, Math.max(1000, d.endsAt - (d.startsAt || Clock.now())));
      if ($('dSwap')) onPress($('dSwap'), () => {
        if (swapping) return;
        swapping = true; buzz(12); $('dSwap')?.remove();
        send({ type: 'draw', op: 'swap' });
        padTimer(setTimeout(() => { swapping = false; }, 1000));
      });
      const c = this.box.querySelector('canvas'), x = c.getContext('2d'), list = strokes.map(s => [...s]);
      const redraw = () => { x.fillStyle = '#fff'; x.fillRect(0, 0, 1000, 1000); for (const [q, w, ...pts] of list) inkLine(x, q, w, pts); };
      const fit = this.fit = () => { const r = c.getBoundingClientRect(), k = Math.min(window.LOW_POWER ? 1.25 : 2, devicePixelRatio || 1); if (!r.width) return; c.width = c.height = Math.round(r.width * k); x.setTransform(c.width / 1000, 0, 0, c.width / 1000, 0, 0); redraw(); };
      fit(); addEventListener('resize', fit);
      this.ro?.disconnect(); this.ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
      this.ro?.observe(this.box.querySelector('.paper'));
      // Se pinta al instante en el móvil; a la tele van los puntos agrupados a ~30 Hz (y al levantar el dedo al instante).
      let id = null, rect = null, fresh = [], more = false, clearSure = false, clearTimer = 0, inkTimer = 0;
      const flushInk = () => { clearTimeout(inkTimer); inkTimer = 0; cancelAnimationFrame(this.raf); this.raf = 0; if (!fresh.length) return; for (let i = 0; i < fresh.length; i += 400) { send({ type: 'draw', c: color, w: width, more, pts: fresh.slice(i, i + 400) }); more = true; } fresh = []; };
      const endStroke = () => { if (id !== null) { flushInk(); id = null; fresh = []; more = false; } };
      this.cancelStroke = () => { clearTimeout(inkTimer); inkTimer = 0; cancelAnimationFrame(this.raf); this.raf = 0; id = null; fresh = []; more = false; };
      if (this._onBlur) removeEventListener('blur', this._onBlur);
      if (this._onVis) document.removeEventListener('visibilitychange', this._onVis);
      this._onBlur = () => endStroke(); this._onVis = () => { if (document.hidden) endStroke(); };
      addEventListener('blur', this._onBlur); document.addEventListener('visibilitychange', this._onVis);
      const mark = () => { this.box.querySelectorAll('[data-c]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.c === color)); this.box.querySelectorAll('[data-w]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.w === width)); }; mark();
      this.box.querySelectorAll('[data-c]').forEach(b => onPress(b, () => { endStroke(); color = +b.dataset.c; mark(); }));
      this.box.querySelectorAll('[data-w]').forEach(b => onPress(b, () => { endStroke(); width = +b.dataset.w; mark(); }));
      onPress($('dUndo'), () => { endStroke(); if (list.pop()) { send({ type: 'draw', op: 'undo' }); redraw(); } });
      onPress($('dClear'), () => {
        const b = $('dClear'); if (!b || !list.length) return;
        if (!clearSure) {
          clearSure = true; b.textContent = '¿Seguro?'; buzz(12);
          clearTimeout(clearTimer);
          clearTimer = setTimeout(() => { clearSure = false; if (b.isConnected) b.textContent = 'Borrar'; }, 2500);
          return;
        }
        clearSure = false; clearTimeout(clearTimer); b.textContent = 'Borrar';
        endStroke(); list.length = 0; send({ type: 'draw', op: 'clear' }); redraw();
      });
      const add = e => {
        const cur = list.at(-1);
        if (!cur || !rect || !rect.width || !rect.height) return;
        const px = Math.round(clamp((e.clientX - rect.left) / rect.width * 1000, 0, 1000)), py = Math.round(clamp((e.clientY - rect.top) / rect.height * 1000, 0, 1000)), n = cur.length;
        if (n > 2 && Math.hypot(cur[n - 2] - px, cur[n - 1] - py) < 3) return;
        inkLine(x, color, width, [px, py], n > 2 ? cur.slice(-2) : null); cur.push(px, py); fresh.push(px, py);
        if (!inkTimer) inkTimer = setTimeout(flushInk, 33);
      };
      c.onpointerdown = e => { if (window.gamePaused || id !== null || swapping) return; id = e.pointerId; $('dSwap')?.remove(); try { c.setPointerCapture(id); } catch {} rect = c.getBoundingClientRect(); list.push([color, width]); more = false; add(e); };
      c.onpointermove = e => { if (window.gamePaused || e.pointerId !== id) return; const all = e.getCoalescedEvents?.(); (all?.length ? all : [e]).forEach(add); };
      c.onpointerup = c.onpointercancel = c.onlostpointercapture = e => { if (e.pointerId !== id) return; id = null; if (!window.gamePaused) flushInk(); };
    },
  },
};

// ---------- Utilidades de los mandos ----------
const padTimers = new Set();
const padTimer = t => { padTimers.add(t); return t; };
const padAt = (at, fn) => {
  const stop = atServerTime(at, () => { padTimers.delete(stop); fn(); });
  padTimers.add(stop); return stop;
};
const padAfter = (ms, fn) => {
  const stop = afterGameMs(ms, () => { padTimers.delete(stop); fn(); });
  padTimers.add(stop); return stop;
};
const cancelPadTimer = t => { if (!t) return; padTimers.delete(t); if (typeof t === 'function') t(); else clearTimeout(t); };
function clearPadTimers() { for (const t of [...padTimers]) cancelPadTimer(t); padTimers.clear(); }
const buzz = p => navigator.vibrate?.(p);
function runBar(el, until, total) {
  if (!el) return;
  const left = until - Clock.now(); el.getAnimations().forEach(a => a.cancel());
  if (left > 0) {
    const a = el.animate([{ transform: `scaleX(${clamp(left / Math.max(1, total))})` }, { transform: 'scaleX(0)' }], { duration: left, fill: 'forwards' });
    if (window.gamePaused) { a._p = true; a.pause(); }
  } else el.style.transform = 'scaleX(0)';
}
// Responde al contacto, sin esperar a que se levante el dedo como hace `click`.
function onPress(el, fn) {
  el.addEventListener('pointerdown', e => { if (window.gamePaused || e.isPrimary === false || (e.pointerType === 'mouse' && e.button !== 0)) return; e.preventDefault(); fn(); });
  el.addEventListener('keydown', e => { if (window.gamePaused) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } });
}

// ---------- Dibujos ----------
let lastIcon = null, iconSize = '';
function drawIcon(draw) {
  lastIcon = draw;
  const c = $('icon'); if (!c || !draw) return;
  const r = c.getBoundingClientRect(), d = Math.min(window.LOW_POWER ? 1.25 : 2, devicePixelRatio || 1);
  const w = Math.round(r.width * d), h = Math.round(r.height * d);
  if (!w || !h) { c.width = c.height = 0; iconSize = ''; return; }
  iconSize = `${w}x${h}`;
  c.width = w; c.height = h;
  const x = c.getContext('2d'), s = Math.min(w, h);
  x.translate((w - s) / 2, (h - s) / 2); draw(x, s);
}
function redrawIcon() {
  if (!lastIcon || typeof pad === 'undefined' || !pad || pad.panel) return;
  const c = $('icon'); if (!c) return;
  const r = c.getBoundingClientRect(), d = Math.min(window.LOW_POWER ? 1.25 : 2, devicePixelRatio || 1);
  const w = Math.round(r.width * d), h = Math.round(r.height * d);
  if (w && h && `${w}x${h}` !== iconSize) drawIcon(lastIcon);
}
addEventListener('resize', redrawIcon);
addEventListener('orientationchange', () => setTimeout(redrawIcon, 120));
if (typeof ResizeObserver !== 'undefined' && $('icon')) new ResizeObserver(redrawIcon).observe($('icon'));
function drawExtinguisher(x, s) {
  x.scale(s / 100, s / 100); x.lineCap = x.lineJoin = 'round';
  x.strokeStyle = '#1b1420'; x.lineWidth = 5; x.beginPath(); x.moveTo(54, 21); x.bezierCurveTo(84, 18, 84, 42, 80, 58); x.stroke();
  x.fillStyle = '#1b1420'; path(x, [[76, 56], [85, 57], [89, 74], [71, 73]], true); x.fill();
  const g = x.createLinearGradient(30, 0, 68, 0); g.addColorStop(0, '#ff7b84'); g.addColorStop(0.35, '#e3263a'); g.addColorStop(1, '#8c1020');
  x.fillStyle = g; x.beginPath(); x.roundRect(30, 30, 38, 66, [17, 17, 7, 7]); x.fill();
  x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 2; x.beginPath(); x.roundRect(30, 30, 38, 66, [17, 17, 7, 7]); x.stroke();
  x.fillStyle = '#fff6e4'; x.beginPath(); x.roundRect(35, 52, 28, 26, 4); x.fill();
  x.fillStyle = '#ff9a2e'; path(x, [[49, 55], [56, 62, 57, 74, 49, 75], [41, 74, 42, 66, 46, 63], [46, 60, 47, 58, 49, 55]], true); x.fill();
  x.fillStyle = '#2b2430'; x.fillRect(44, 20, 10, 11); x.beginPath(); x.roundRect(34, 13, 30, 7, 3); x.fill(); x.save(); x.translate(36, 12); x.rotate(-0.28); x.beginPath(); x.roundRect(0, -4, 30, 6, 3); x.fill(); x.restore();
}
