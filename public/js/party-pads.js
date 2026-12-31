// Mandos de los juegos de mesa: la polilla tramposa, el impostor y quién es quién. Todos son paneles.
const secs = until => Math.max(0, Math.ceil((until - Clock.now()) / 1000));
const personBtn = (p, extra = '') => `<button data-id="${p.id}">${avatarImg(p)}<b>${esc(p.name)}</b>${extra}</button>`;

Object.assign(PADS, {
  // ---------- La polilla tramposa ----------
  // La mano son botones que se colocan con `transform`: así una actualización que llegue a mitad de un
  // gesto no le quita la carta de debajo del dedo a nadie.
  'polilla': {
    panel: true, free: true,
    start(d) {
      this.s = d.current; this.sel = null;
      this.slip = d.current?.slip?.until || 0; this.fake = !!d.current?.slip?.fake;
      this.slipPending = 0; this.slapped = !!d.current?.special?.done?.includes(me?.id); this.note = null;
    },
    mount(box) {
      this.box = box; box.className = 'p-moth'; this.cards = new Map(); this.whoKey = this.pilesHtml = this.barFor = this.waitFor = null;
      box.innerHTML = '<div class="top"><div class="piles"></div><div class="say"><b></b><span></span><div class="time"><i></i></div></div></div><div class="who"></div><div class="hand"></div><div class="acts"><button id="mPlay" disabled>Jugar</button><button id="mCheat" disabled>Colar</button><button id="mFake" disabled>Amago</button><button id="mDraw" disabled>Robar carta</button></div><button id="mSlap">¡ZAS!</button>';
      this.q = s => box.querySelector(s);
      onPress($('mPlay'), () => this.play(this.sel)); onPress($('mCheat'), () => this.cheat(this.sel)); onPress($('mFake'), () => this.cheat(this.sel, true));
      onPress($('mDraw'), () => { if (this.turn()) { send({ type: 'draw' }); buzz(10); } });
      onPress($('mSlap'), () => { if (!this.s || this.slapped || this.s.special?.done?.includes(me?.id)) return; this.slapped = true; send({ type: 'slap', t: Clock.now() }); buzz(60); this.render(); });
      this.fit = () => this.place(); addEventListener('resize', this.fit);
      this.ro?.disconnect(); this.ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(this.fit) : null;
      this.ro?.observe(this.q('.hand'));
      this._onBlur = () => this.onPause(true);
      this._onVis = () => { if (document.hidden) this.onPause(true); };
      addEventListener('blur', this._onBlur); document.addEventListener('visibilitychange', this._onVis);
      this.render();
    },
    onPause(on) {
      if (!on || !this.cards) return;
      let hadDrag = false;
      for (const el of this.cards.values()) {
        if (el.drag) {
          el.drag = null;
          el.style.transition = el.style.zIndex = '';
          el.style.transform = `translate(${el.x0}px,${el.y0}px)`;
          hadDrag = true;
        }
      }
      if (hadDrag && this.box) this.place();
    },
    stop() { removeEventListener('resize', this.fit); this.ro?.disconnect(); this.ro = null; if (this._onBlur) removeEventListener('blur', this._onBlur); if (this._onVis) document.removeEventListener('visibilitychange', this._onVis); this._onBlur = this._onVis = null; },
    event(e) {
      if (e.type === 'hand') { if (e.special?.kind !== 'mosquito') this.slapped = false; else if (e.special.done?.includes(me?.id)) this.slapped = true; const was = this.turn(); this.s = e; if (!was && this.turn()) { buzz([30, 40, 30]); pulse('#ffd166', 220); } }
      if (e.type === 'nope') { this.slipPending = 0; this.tell(e.text); buzz(90); pulse('#ff6b7a', 180); }
      if (e.type === 'gift') { this.tell(`${e.from} te regala una carta`); buzz(40); }
      if (e.type === 'slipping') { this.slipPending = 0; this.slip = e.until; this.fake = e.fake; padAt(e.until + 400, () => { if (this.slip === e.until) this.slip = 0; if (this.box) this.render(); }); }
      if (e.type === 'away') { this.slip = 0; this.slipPending = 0; this.tell('¡Colada! Nadie se ha dado cuenta', 'ok'); buzz([15, 30, 15]); pulse('#57e38d', 220); }
      if (e.type === 'caught') { this.slip = 0; this.slipPending = 0; this.tell(`¡${e.by} te ha pillado! Ahora la chinche eres tú`); buzz([120, 50, 120]); pulse('#ff4d5e', 300); }
      if (e.type === 'catch') { this.tell(`¡Has pillado a ${e.name}! Ya puedes hacer trampas`, 'ok'); buzz([20, 30, 20, 30, 60]); pulse('#57e38d', 260); }
      if (e.type === 'miss') { this.tell(`${e.name} no hacía nada. Robas una carta`); buzz(150); pulse('#ff6b7a', 240); }
      if (this.box && this.s) this.render();
    },
    tell(text, cls = '') { this.note = { text, cls, until: Clock.now() + 2600 }; padAfter(2650, () => { if (this.box) this.render(); }); },
    turn() { return !!this.s?.turn && !this.s.special; },
    // ¿Se puede soltar esta carta ahora mismo?
    ok(c) {
      const s = this.s; if (c.k === 'polilla') return false;
      if (s.special) return s.special.kind === 'cucaracha' && c.v === s.special.v;
      return this.turn() && s.piles.some(p => c.v === p.v % 5 + 1 || c.v === (p.v + 3) % 5 + 1);
    },
    gifting() { return this.s.special?.kind === 'arana' && this.s.mine; },
    canCheat() {
      if (!this.s) return false;
      const slipping = this.slip && Clock.now() < this.slip, pending = this.slipPending && Clock.now() < this.slipPending;
      return !this.s.guard && !this.s.special && !slipping && !pending && Clock.now() >= this.s.readyAt;
    },
    play(n) { if (!this.s) return; const c = this.s.hand.find(q => q.n === n); if (!c || this.gifting()) return; send({ type: 'play', n }); buzz(10); this.sel = null; this.render(); },
    cheat(n, fake = false) {
      if (!this.s || n === null || !this.canCheat()) return;
      if (!fake && this.s.hand.length < 2) { this.tell('La última no se puede colar'); this.render(); return; }
      this.slipPending = Clock.now() + 800;
      padAfter(820, () => { if (this.slipPending && Clock.now() >= this.slipPending) { this.slipPending = 0; if (this.box) this.render(); } });
      send({ type: 'cheat', n, fake, t: Clock.now() }); this.sel = null; this.render();
    },
    // Un aviso reciente manda en el título, pero sin tapar que es tu turno ni el tiempo que queda.
    status() {
      const [a, b, cls, until, total] = this.now(), n = this.note; if (!n || Clock.now() > n.until) return [a, b, cls, until, total];
      return [n.text, until ? `${a}: ${b[0].toLowerCase()}${b.slice(1)}` : '', n.cls || 'bad', until, total];
    },
    now() {
      const s = this.s, sp = s.special, mine = s.hand.some(c => this.ok(c)), slapped = this.slapped || !!sp?.done?.includes(me?.id);
      if (sp?.kind === 'mosquito') return s.mine ? ['¡Mosquito!', 'Los demás dan la palmada: el último roba dos'] : slapped ? ['¡Palmada dada!', 'Espera a los demás', 'ok'] : ['¡Mosquito!', '¡Da la palmada ya!', 'turn', sp.until, 4500];
      if (sp?.kind === 'cucaracha') return mine ? [`¡Suelta tu ${sp.v}!`, 'El primero que llegue se la quita', 'turn', sp.until, 4500] : ['Cucaracha', `Buscan otro ${sp.v} y no lo tienes`];
      if (sp?.kind === 'arana') return this.gifting() ? [this.sel === null ? 'Elige una carta para regalar' : '¿A quién se la das?', 'Las polillas no valen', 'turn', sp.until, 9000] : ['Araña', 'Alguien va a recibir una carta'];
      if (this.slip && Clock.now() < this.slip) return [this.fake ? 'Amagando…' : 'La carta está cayendo…', 'Disimula', 'sly', this.slip, 2600];
      if (s.turn) { const v = [...new Set(s.piles.flatMap(p => [(p.v + 3) % 5 + 1, p.v % 5 + 1]))].sort(); return mine ? ['Tu turno', `Juega ${v.slice(0, -1).join(', ')} o ${v.at(-1)}`, 'turn', s.turn, s.turnMs] : ['Tu turno', 'No te encaja ninguna: roba', 'turn', s.turn, s.turnMs]; }
      if (s.guard) return ['Eres la chinche', Clock.now() < s.blockedUntil ? 'Has fallado: espera un momento' : 'Mira la tele y toca a quien cuele una carta', 'guard'];
      return s.hand.length < 2 ? ['Te queda una', 'La última hay que jugarla en tu turno'] : ['Mira la tele', 'Desliza una carta hacia abajo para colarla'];
    },
    render() {
      const { s, q } = this; if (!s || !this.box) return;
      if (this.sel !== null && !s.hand.some(c => c.n === this.sel)) this.sel = null;
      const [a, b, cls = '', until, total] = this.status(), say = q('.say');
      this.box.className = `p-moth ${cls}`; say.querySelector('b').textContent = a; say.querySelector('span').textContent = b;
      const bar = q('.time i'); if (until !== this.barFor) { this.barFor = until; if (until) runBar(bar, until, total); } q('.time').style.visibility = until ? '' : 'hidden';
      const piles = s.piles.map(c => `<img src="${cardUrl(c)}" alt="${c.k === 'num' ? '' : CARD[c.k].name} ${c.v}">`).join(''); if (piles !== this.pilesHtml) q('.piles').innerHTML = this.pilesHtml = piles;
      // Gente: para acusar (chinche) o para regalar (araña)
      const give = this.gifting(), who = give || (s.guard && s.special?.kind !== 'arana') ? s.others.filter(o => give || !o.guard) : [], key = give + who.map(o => o.id + o.count).join() + (this.sel === null) + (Clock.now() < s.blockedUntil);
      if (key !== this.whoKey) {
        this.whoKey = key; const el = q('.who'), off = give ? this.sel === null : Clock.now() < s.blockedUntil; el.className = `who n${who.length > 8 ? 4 : who.length > 4 ? 3 : Math.max(2, who.length)} ${give ? 'give' : ''} ${who.length > 8 ? 'many' : ''}`; el.style.display = who.length ? '' : 'none';
        el.innerHTML = who.map(o => personBtn(o, `<i>${o.count}</i>`)).join('');
        el.querySelectorAll('button').forEach(btn => { btn.disabled = off; onPress(btn, () => { if (btn.disabled) return; if (give) { send({ type: 'give', to: btn.dataset.id, n: this.sel }); this.sel = null; } else send({ type: 'accuse', id: btn.dataset.id, t: Clock.now() }); buzz(20); btn.classList.add('hit'); }); });
        if (off && !give && this.blockFor !== s.blockedUntil) { this.blockFor = s.blockedUntil; padAt(s.blockedUntil + 20, () => { if (this.box) this.render(); }); }
      }
      const c = s.hand.find(o => o.n === this.sel), slap = s.special?.kind === 'mosquito' && !s.mine && !this.slapped && !s.special.done?.includes(me?.id);
      $('mPlay').style.display = $('mCheat').style.display = $('mFake').style.display = c && !give ? '' : 'none';
      $('mPlay').disabled = !c || !this.ok(c); $('mFake').disabled = !this.canCheat(); $('mCheat').disabled = !this.canCheat() || s.hand.length < 2;
      $('mCheat').style.visibility = $('mFake').style.visibility = s.guard ? 'hidden' : '';
      $('mDraw').style.display = c || give ? 'none' : ''; $('mDraw').disabled = !this.turn(); $('mSlap').style.display = slap ? 'block' : 'none';
      if (s.readyAt > Clock.now() && this.waitFor !== s.readyAt) { this.waitFor = s.readyAt; padAt(s.readyAt + 20, () => { if (this.box) this.render(); }); }
      this.place();
    },
    // Coloca las cartas lo más grandes que quepan.
    place() {
      const hand = this.q?.('.hand'); if (!hand || !this.s) return;
      const list = [...this.s.hand].sort((a, b) => (a.k === 'polilla') - (b.k === 'polilla') || a.v - b.v || a.n - b.n), n = list.length, W = hand.clientWidth - 8, H = hand.clientHeight, gap = 11;
      let best = { w: 0, cols: 1 }; for (let cols = 1; cols <= Math.max(1, n); cols++) { const rows = Math.ceil(n / cols), w = Math.min((W - gap * (cols - 1)) / cols, (H - gap * (rows - 1) - 12) / rows / CARD_H, 132); if (w > best.w) best = { w, cols, rows }; }
      const { w, cols, rows = 1 } = best, h = w * CARD_H, y0 = Math.max(8, (H - rows * (h + gap) + gap) / 2);
      for (const [k, el] of this.cards) if (!list.some(c => c.n === k)) { el.remove(); this.cards.delete(k); }
      list.forEach((c, i) => {
        let el = this.cards.get(c.n); if (!el) { el = this.make(c); hand.append(el); this.cards.set(c.n, el); }
        const row = i / cols | 0, inRow = row === rows - 1 ? n - row * cols : cols, x = 4 + (W - inRow * (w + gap) + gap) / 2 + (i % cols) * (w + gap), y = y0 + row * (h + gap);
        const good = this.gifting() ? c.k !== 'polilla' : this.ok(c), dim = this.gifting() ? c.k === 'polilla' : (this.turn() || this.s.special?.kind === 'cucaracha') && !good;
        Object.assign(el, { x0: x, y0: y - (this.sel === c.n ? 10 : 0) }); el.style.width = `${w}px`; el.style.height = `${h}px`; el.className = `${good ? 'good' : ''} ${dim ? 'dim' : ''} ${this.sel === c.n ? 'sel' : ''}`;
        if (!el.drag) el.style.transform = `translate(${x}px,${el.y0}px)`;
      });
    },
    make(c) {
      const el = document.createElement('button'); el.style.backgroundImage = `url(${cardUrl(c)})`; el.setAttribute('aria-label', `${c.k === 'num' ? 'Carta' : CARD[c.k].name} ${c.k === 'polilla' ? '' : c.v}`);
      const move = e => { if (window.gamePaused) return; const d = el.drag; if (!d || d.id !== e.pointerId) return; d.dx = e.clientX - d.x; d.dy = e.clientY - d.y; el.style.transition = 'none'; el.style.zIndex = 5; el.style.transform = `translate(${el.x0 + d.dx}px,${el.y0 + d.dy}px)`; };
      const pick = () => { if (this.gifting() && c.k === 'polilla') return; this.sel = this.sel === c.n ? null : c.n; buzz(6); };
      el.onpointerdown = e => { if (window.gamePaused || el.drag) return; e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch {} el.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; };
      el.onpointermove = move;
      el.onpointerup = el.onpointercancel = el.onlostpointercapture = e => {
        const d = el.drag; if (!d || d.id !== e.pointerId) return;
        if (!window.gamePaused) move(e);
        el.drag = null; el.style.transition = el.style.zIndex = '';
        if (!window.gamePaused && e.type === 'pointerup') { if (d.dy < -50 && !this.gifting()) this.play(c.n); else if (d.dy > 50 && !this.gifting()) { if (this.s.guard) this.tell('La chinche no puede hacer trampas'); this.cheat(c.n); } else if (Math.hypot(d.dx, d.dy) < 14) pick(); }
        if (this.box) this.render();
      };
      el.onkeydown = e => { if (window.gamePaused) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); this.render(); } };
      return el;
    },
  },

  // ---------- El impostor ----------
  'impostor': {
    panel: true, free: true,
    start(d) { this.s = d.current; this.key = ''; },
    mount(box) { this.box = box; box.className = 'p-spy'; this.key = ''; this.s ? this.render() : this.msg('Mira la tele', 'Empieza la primera ronda'); },
    event(e) {
      if (e.type === 'nope') { buzz(90); const el = $('sErr'); if (el) el.textContent = e.text; }
      if (e.type === 'state') { this.s = e; if (this.box && live) this.render(); }
    },
    msg(a, b = '', cls = '', extra = '') { this.box.innerHTML = `<div class="msg ${cls}"><h1>${a}</h1><p>${b}</p>${extra}</div>`; },
    onPause(on) { if (on) this._hidePeek?.(); },
    stop() { if (this._onBlur) removeEventListener('blur', this._onBlur); if (this._onVis) document.removeEventListener('visibilitychange', this._onVis); this._onBlur = this._onVis = null; this._hidePeek = null; },
    // El secreto solo se ve mientras se aprieta, para que nadie lo lea de reojo.
    peek(big) {
      const s = this.s, el = this.box.querySelector('.peek'), face = on => { el.classList.toggle('on', on); el.innerHTML = on ? (s.spy ? `<small>${esc(s.category)}</small><b>Eres el impostor</b>${big ? `<small>Disimula${s.spies > 1 ? ': hay otro como tú' : ''}</small>` : ''}` : `<small>${esc(s.category)}</small><b>${esc(s.word)}</b>`) : big ? '<b>Mantén pulsado</b><small>para ver tu palabra</small>' : '<small>Mantén pulsado para ver tu palabra</small>'; };
      this._hidePeek = () => face(false);
      if (this._onBlur) removeEventListener('blur', this._onBlur);
      if (this._onVis) document.removeEventListener('visibilitychange', this._onVis);
      this._onBlur = () => this._hidePeek?.();
      this._onVis = () => { if (document.hidden) this._hidePeek?.(); };
      addEventListener('blur', this._onBlur); document.addEventListener('visibilitychange', this._onVis);
      face(false);
      el.onpointerdown = e => { if (window.gamePaused) return; e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch {} face(true); buzz(10); if (s.phase === 'secret') send({ type: 'seen' }); };
      el.onpointerup = el.onpointercancel = el.onlostpointercapture = () => face(false);
      el.onkeydown = e => { if (e.key === ' ' && !e.repeat) { e.preventDefault(); face(true); if (s.phase === 'secret') send({ type: 'seen' }); } }; el.onkeyup = () => face(false);
    },
    ask(title, sub, place, button, type) {
      this.box.innerHTML = `<form class="pane"><h2>${title}</h2><p>${sub}</p><input id="sTxt" maxlength="${type === 'clue' ? 24 : 30}" placeholder="${place}" aria-label="${place}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="send"><p id="sErr" role="alert"></p><button class="btn big">${button}</button></form>${type === 'clue' ? '<button class="peek"></button>' : ''}`;
      const btn = this.box.querySelector('form button'); if (type === 'clue') { $('sTxt').oninput = () => { if (window.gamePaused) return; btn.textContent = $('sTxt').value.trim() ? 'Enviar a la tele' : button; }; this.peek(false); }
      this.box.querySelector('form').onsubmit = e => { e.preventDefault(); if (window.gamePaused) return; const text = $('sTxt').value.trim(); if (!text && type === 'final') return; send({ type, text }); };
    },
    render() {
      const s = this.s, key = [s.phase, s.round, s.turn, s.who, s.guessing, s.spies, s.others?.length || 0].join();
      if (key === this.key) { if (s.phase === 'vote') { const bar = this.box.querySelector('.time i'); if (bar && this.until !== s.until) { this.until = s.until; runBar(bar, s.until, 3000); } } return; }
      this.key = key; document.activeElement?.blur();
      if (s.phase === 'secret') { this.box.innerHTML = `<p class="n">Ronda ${s.round + 1} de ${s.total}</p><button class="peek big"></button><p>Que nadie mire tu móvil</p>`; this.peek(true); buzz([40, 40, 40]); pulse('#ffd166', 220); } else if (s.phase === 'clues' && s.turn) { this.ask('Te toca', 'Di una pista en voz alta, de una o dos palabras', 'Escríbela (opcional)', 'Ya la he dicho', 'clue'); buzz([60, 40, 60]); pulse('#ffd166', 240); } else if (s.phase === 'clues') { this.msg(`Habla ${esc(s.who || '')}`, 'Escucha su pista', '', '<button class="peek"></button>'); this.peek(false); } else if (s.phase === 'vote') this.vote(); else if (s.phase === 'reveal') this.msg('Mira la tele', 'Se cuentan los votos'); else if (s.phase === 'last') { if (s.guessing) { this.ask('¡Te han pillado!', `Adivina la palabra y te llevas puntos. Categoría: ${esc(s.category)}`, '¿Cuál era la palabra?', 'Enviar', 'final'); buzz([120, 50, 120]); pulse('#ff4d5e', 300); } else this.msg('Última oportunidad', 'El impostor intenta adivinar la palabra'); } else if (s.phase === 'score') { this.msg(s.gained ? `+${s.gained}` : 'Nada esta vez', `La palabra era «${esc(s.word)}»`, s.gained ? 'good' : 'bad', `<p>${s.points} puntos en total</p>`); buzz(s.gained ? [20, 30, 20] : 80); }
    },
    vote() {
      const s = this.s, mine = new Set(s.myVotes); this.until = s.until;
      this.box.innerHTML = `<h2>${s.spies > 1 ? 'Vota a los dos impostores' : '¿Quién es el impostor?'}</h2><div class="time"><i></i></div><div class="votes n${s.others.length > 8 ? 3 : 2}">${s.others.map(o => personBtn(o, o.clue ? `<span>${esc(o.clue)}</span>` : '')).join('')}</div><button class="peek"></button>`;
      runBar(this.box.querySelector('.time i'), s.until, Math.max(s.until - Clock.now(), 1)); this.peek(false); buzz([40, 40, 40]);
      const mark = () => this.box.querySelectorAll('.votes button').forEach(b => b.setAttribute('aria-pressed', mine.has(b.dataset.id))); mark();
      this.box.querySelectorAll('.votes button').forEach(b => { b.onclick = () => { if (window.gamePaused) return; const id = b.dataset.id; if (mine.has(id)) mine.delete(id); else { while (mine.size >= s.spies) mine.delete([...mine][0]); mine.add(id); } send({ type: 'vote', ids: [...mine] }); buzz(10); mark(); }; });
    },
  },

  // ---------- ¿Quién es quién? ----------
  'quien': {
    panel: true,
    start(d) { this.solo = d.mode !== 'equipos'; this.s = d.current; this.board = d.board; this.tab = 'q'; this.key = ''; this.mates = new Map(Array.isArray(d.current?.mates) ? d.current.mates : []); },
    mount(box) { this.box = box; box.className = 'p-who ' + (this.solo ? 'free' : 't' + me.team); this.key = ''; this.s ? this.render() : this.msg('Mira la tele', this.solo ? 'Ahí están las 24 caras' : 'Ahí está vuestro tablero'); },
    msg(a, b = '', cls = '', extra = '') { this.box.innerHTML = `<div class="msg ${cls}"><h1>${a}</h1><p>${b}</p>${extra}</div>`; },
    event(e) {
      if (e.type === 'mate') { this.mates.set(e.name, e.text); if (this.box && live) this.tags(); }
      if (e.type === 'state') { if (Array.isArray(e.mates)) this.mates = new Map(e.mates); else if (e.round !== this.s?.round) this.mates = new Map(); this.s = e; if (this.box && live) this.render(); }
    },
    render() {
      const s = this.s, key = s.phase + s.round;
      if (key === this.key) { if (this.until !== s.until) { this.until = s.until; const bar = this.box.querySelector('.time i'); if (bar) runBar(bar, s.until, 2000); } if (s.phase === 'vote' && !s.skip) this.tags(); return; }
      this.key = key; this.until = s.until;
      if (s.phase === 'reveal') {
        const l = s.last; buzz(l?.yes ? [20, 30, 20] : 60);
        return l?.text ? this.msg(l.win ? '¡Es esa persona!' : l.yes ? 'SÍ' : 'NO', esc(l.text), l.yes ? 'good' : 'bad', l.win ? '' : `<p>${s.left.length === 1 ? 'Queda 1 cara' : `Quedan ${s.left.length} caras`}</p>${s.skip ? `<p>${this.solo ? 'Te saltas' : 'Os saltáis'} la próxima pregunta</p>` : ''}`) : this.solo ? this.msg(l?.skipped ? 'Ya puedes volver a preguntar' : 'No has preguntado', 'Elige antes de que se acabe el tiempo') : this.msg(l?.skipped ? 'Ya podéis volver a preguntar' : 'No habéis preguntado', 'Votad antes de que se acabe el tiempo');
      }
      if (s.skip) return this.solo ? this.msg('Esta ronda no preguntas', 'Has fallado con el nombre') : this.msg('Esta ronda no preguntáis', 'Habéis fallado con el nombre');
      if (s.left.length === 1) this.tab = 'n';
      this.mine = s.vote; buzz([30, 40, 30]); this.panel();
    },
    panel() {
      const s = this.s, left = s.left.length, groups = [...new Set(s.questions.map(q => q.group))];
      this.box.innerHTML = `<div class="tabs"><button data-t="q">Preguntar</button><button data-t="n">Arriesgar</button></div><div class="time"><i></i></div><p class="n"></p><div class="scroll">${this.tab === 'q' ? groups.map(g => `<h3>${g}</h3><div class="qs">${s.questions.filter(q => q.group === g).map(q => `<button data-q="${q.id}"><span>${esc(q.text)}</span><em></em></button>`).join('')}</div>`).join('') : `<div class="faces">${s.left.map(i => `<button data-n="${i}"><img src="${faceUrl(this.board[i])}" alt=""><b>${esc(this.board[i].name)}</b><em></em></button>`).join('')}</div>`}</div>`;
      this.box.querySelector('.n').textContent = this.tab === 'n' ? (this.solo ? 'Si fallas, pierdes la ronda siguiente' : 'Si falláis, perdéis la ronda siguiente') : left === 1 ? (this.solo ? 'Solo queda una cara: arriesga' : 'Solo queda una cara: arriesgad') : `Quedan ${left} caras. ${this.solo ? 'Elige' : 'Vota'} una pregunta`;
      runBar(this.box.querySelector('.time i'), s.until, s.until - s.from);
      this.box.querySelectorAll('.tabs button').forEach(b => { b.setAttribute('aria-pressed', b.dataset.t === this.tab); b.onclick = () => { this.tab = b.dataset.t; this.panel(); }; });
      this.box.querySelectorAll('.scroll button').forEach(b => { b.onclick = () => { this.mine = b.dataset.q ? { q: b.dataset.q } : { name: +b.dataset.n }; send({ type: 'vote', ...this.mine }); buzz(10); this.tags(); }; });
      this.tags();
    },
    tags() { // lo que he votado yo y lo que vota mi equipo
      const count = new Map(); for (const [name, text] of this.mates) count.set(text, [...(count.get(text) || []), name]);
      this.box.querySelectorAll('.scroll button').forEach(b => {
        const text = b.dataset.q ? b.querySelector('span').textContent : `¿Es ${this.board[+b.dataset.n].name}?`, who = count.get(text) || [];
        b.setAttribute('aria-pressed', !!this.mine && (b.dataset.q ? this.mine.q === b.dataset.q : this.mine.name === +b.dataset.n)); b.querySelector('em').textContent = who.join(', ');
      });
    },
  },

  // ---------- ¿Qué soy yo? ----------
  'que-soy': {
    panel: true, free: true,
    start(d) { this.s = d.current; this.key = ''; this.clueCd = 0; this.passSure = false; },
    mount(box) {
      this.box = box; box.className = 'p-whoami'; this.key = '';
      if (this.s) this.render();
      else box.innerHTML = '<div class="msg"><h1>🏷️ ¿Qué soy yo?</h1><p>Prepárate… empieza el primer turno</p></div>';
    },
    stop() { this.clueCd = 0; this.passSure = false; },
    ansBadge(a) {
      const m = { yes: ['✅', 'SÍ', 'yes'], no: ['❌', 'NO', 'no'], maybe: ['🤷', 'A VECES', 'maybe'], hot: ['🔥', '¡CALIENTE!', 'hot'] }[a.v] || ['🤷', 'A VECES', 'maybe'];
      return `<span class="wa-pill ${m[2]}">${m[0]} <b>${esc(a.name)}:</b> ${m[1]}</span>`;
    },
    event(e) {
      if (e.type === 'state') { this.s = e; if (this.box && live) this.render(); return; }
      if (!this.box || !live) return;
      if (e.type === 'ans' && e.item) {
        const f = $('waMobFeed');
        if (f) {
          f.querySelector('.wa-wait')?.remove();
          f.insertAdjacentHTML('afterbegin', this.ansBadge(e.item));
          while (f.children.length > 5) f.lastElementChild.remove();
        }
        if (e.item.v === 'hot') { Haptics.turn(); } else Haptics.tap();
      } else if (e.type === 'attempt') {
        const note = $('waNote');
        if (note) {
          note.className = `wa-note ${e.close ? 'close' : 'no'}`;
          note.textContent = e.close ? `🔥 «${e.text}» — ¡Casi! Estás muy cerca` : `❌ No eres «${e.text}»`;
        }
        e.close ? Haptics.warn() : Haptics.bad();
      } else if (e.type === 'clue') {
        Haptics.turn();
      }
    },
    render() {
      const s = this.s; if (!s || !this.box) return;
      if (s.phase === 'reveal') {
        const k = `rev|${s.round}|${s.outcome?.won}|${s.gained}`;
        if (k === this.key) return;
        this.key = k; document.activeElement?.blur();
        const won = !!s.outcome?.won;
        const head = s.isGuesser
          ? (won ? `🎉 ¡Lo acertaste! +${s.gained}` : s.outcome?.how === 'pass' ? '⏭️ Te rendiste' : '⏰ ¡Se acabó el tiempo!')
          : (won ? `🎉 ¡${esc(s.guesserName)} lo acertó!${s.gained ? ` (+${s.gained})` : ''}` : `⏰ ${esc(s.guesserName)} no lo adivinó`);
        this.box.innerHTML = `<div class="msg ${won ? 'good' : 'bad'}"><div class="wa-rev-emo">${esc(s.card?.emoji || '🏷️')}</div><h1>${esc(s.card?.word || '')}</h1><p>${head}</p><p class="soft">Llevas ${s.points} puntos</p></div>`;
        won ? Haptics.win() : Haptics.bad();
        return;
      }
      if (s.phase !== 'turn') return;
      if (s.isGuesser) {
        // ¡Cuidado! No reconstruir el formulario mientras el adivinador escribe si solo llegan pistas nuevas
        const k = `g|${s.round}|${s.guesser}`;
        if (k !== this.key) {
          this.key = k; this.passSure = false;
          this.box.innerHTML = `<div class="wa-top"><b>🏷️ ¡Te toca adivinar!</b><small>${esc(s.category)}</small></div>
            <div class="time"><i></i></div>
            <div class="wa-mob-feed" id="waMobFeed">${(s.answers || []).slice(-5).reverse().map(a => this.ansBadge(a)).join('') || '<span class="wa-wait">Pregunta en voz alta al salón… aquí verás sus respuestas</span>'}</div>
            <div class="wa-mob-clues" id="waMobClues"></div>
            <p class="wa-note" id="waNote"></p>
            <form class="wa-form" id="waForm"><input id="waTxt" maxlength="36" placeholder="¿Qué eres? Escríbelo aquí…" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="send"><button class="btn" type="submit">🎯 Probar</button></form>
            <div class="wa-g-acts"><button class="btn ghost" id="waClueBtn" type="button">💡 Pedir pista</button><button class="btn ghost" id="waPassBtn" type="button">⏭️ Me rindo</button></div>`;
          runBar(this.box.querySelector('.time i'), s.endsAt, s.totalMs || 60000);
          $('waForm').onsubmit = e => {
            e.preventDefault(); if (window.gamePaused) return;
            const inp = $('waTxt'), v = inp.value.trim(); if (!v) return;
            send({ type: 'guess', text: v }); inp.value = ''; Haptics.tap();
          };
          $('waClueBtn').onclick = () => {
            if (window.gamePaused || Clock.now() < this.clueCd || !(this.s?.cluesLeft > 0)) return;
            this.clueCd = Clock.now() + 2800;
            send({ type: 'clue' }); Haptics.tap();
            this.syncGuesserClues();
            padAfter(2850, () => { if (this.box) this.syncGuesserClues(); });
          };
          $('waPassBtn').onclick = () => {
            if (window.gamePaused) return;
            const b = $('waPassBtn');
            if (!this.passSure) {
              this.passSure = true; b.textContent = '¿Seguro? Pulsa otra vez'; Haptics.warn();
              padAfter(3000, () => { this.passSure = false; if ($('waPassBtn')) $('waPassBtn').textContent = '⏭️ Me rindo'; });
              return;
            }
            send({ type: 'pass' }); Haptics.bad();
          };
          Haptics.turn();
        }
        this.syncGuesserClues();
      } else {
        const k = `a|${s.round}|${s.guesser}|${s.clues?.length || 0}|${s.confirmed ? 1 : 0}|${s.confirms}/${s.needConfirms}`;
        if (k === this.key) return;
        const freshTurn = !this.key.startsWith(`a|${s.round}|`);
        this.key = k;
        if (freshTurn) document.activeElement?.blur();
        this.box.innerHTML = `<div class="wa-top"><b>Adivina ${esc(s.guesserName)}</b><small>¡No digas la palabra!</small></div>
          <div class="time"><i></i></div>
          <div class="wa-secret"><span>${esc(s.card?.emoji || '🏷️')}</span><b>${esc(s.card?.word || '')}</b><small>${esc(s.category)}</small></div>
          <div class="wa-ans-grid">
            <button type="button" class="wa-b yes" data-a="yes">✅ SÍ</button>
            <button type="button" class="wa-b no" data-a="no">❌ NO</button>
            <button type="button" class="wa-b maybe" data-a="maybe">🤷 A VECES</button>
            <button type="button" class="wa-b hot" data-a="hot">🔥 ¡CALIENTE!</button>
          </div>
          <button type="button" class="btn wa-ok-btn${s.confirmed ? ' on' : ''}" id="waConfBtn">${s.confirmed ? `✅ Confirmado (${s.confirms}/${s.needConfirms})` : `🎉 ¡Lo acertó de voz!${s.confirms ? ` (${s.confirms}/${s.needConfirms})` : ''}`}</button>
          ${s.clues?.length ? `<div class="wa-aud-clues">${s.clues.map((c, i) => `<span>💡 ${i + 1}: ${esc(c)}</span>`).join('')}</div>` : ''}`;
        runBar(this.box.querySelector('.time i'), s.endsAt, s.totalMs || 60000);
        this.box.querySelectorAll('[data-a]').forEach(b => {
          onPress(b, () => {
            send({ type: 'ans', v: b.dataset.a });
            Haptics.tap();
            clearTimeout(b._popT);
            b.classList.add('pop');
            b._popT = setTimeout(() => b.classList.remove('pop'), 150);
          });
        });
        onPress($('waConfBtn'), () => { send({ type: 'confirm' }); Haptics.ok(); });
        if (freshTurn) Haptics.tap();
      }
    },
    syncGuesserClues() {
      const s = this.s, box = $('waMobClues'), btn = $('waClueBtn');
      if (box && s) box.innerHTML = (s.clues || []).map((c, i) => `<div class="wa-mc">💡 <b>Pista ${i + 1}:</b> ${esc(c)}</div>`).join('');
      if (btn && s) {
        const cool = Clock.now() < this.clueCd;
        btn.disabled = s.cluesLeft <= 0 || cool;
        btn.textContent = s.cluesLeft <= 0 ? 'Sin más pistas' : cool ? '⏳ Espera…' : `💡 Pista (${s.cluesLeft})`;
      }
    },
  },
});
