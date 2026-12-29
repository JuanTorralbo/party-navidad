// Mandos móviles para los 4 clásicos: Dominó, La Oca, Parchís y El Ahorcado.

const DOMINO_PIPS = {
  0: [], 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8],
};
function dominoHalfHTML(v) {
  const set = new Set(DOMINO_PIPS[v] || []);
  return `<span class="dh">${Array.from({ length: 9 }, (_, i) => `<i class="${set.has(i) ? 'on' : ''}"></i>`).join('')}</span>`;
}

// Aviso de que el juego va solo porque llevas un turno entero sin tocar nada.
const awayBar = d => (d.away ? '<button class="b-away" id="bHere">💤 Juego solo por ti. <b>Toca para volver</b></button>' : '');
const awayTap = () => { if ($('bHere')) onPress($('bHere'), () => { buzz(15); send({ type: 'here' }); $('bHere').textContent = '¡Ya estás de vuelta!'; }); };

// ---------- 1. DOMINÓ ----------
PADS.domino = {
  panel: true, free: true,
  start(d) { this.d = d; this.pick = null; this.sent = false; this.sentTimer = 0; },
  mount(box) { this.box = box; box.className = 'p-board p-dom'; this.render(); },
  stop() { cancelPadTimer(this.sentTimer); this.sentTimer = 0; },
  event(e) { if (e.type === 'sync') { cancelPadTimer(this.sentTimer); this.sentTimer = 0; this.d = e; this.pick = null; this.sent = false; if (this.box) this.render(); } },
  armRetry() { cancelPadTimer(this.sentTimer); this.sentTimer = padAfter(1600, () => { this.sentTimer = 0; if (this.sent && this.box) { this.sent = false; this.render(); } }); },
  render() {
    const d = this.d, myTurn = d.turn === me.id, ends = d.ends;
    const fitsL = t => !ends || t.a === ends[0] || t.b === ends[0];
    const fitsR = t => !ends || t.a === ends[1] || t.b === ends[1];
    const playable = d.hand.filter(t => fitsL(t) || fitsR(t));

    let actionHTML = '';
    if (myTurn && this.pick) {
      actionHTML = `<div class="b-sides"><p>¿En qué extremo pones ${this.pick.a}–${this.pick.b}?</p><div><button class="btn big" data-side="L" ${this.sent ? 'disabled' : ''}>⬅️ Izq (${ends[0]})</button><button class="btn big" data-side="R" ${this.sent ? 'disabled' : ''}>Der (${ends[1]}) ➡️</button></div><button class="btn ghost" id="dCancel">Cancelar</button></div>`;
    } else if (myTurn && !playable.length) {
      actionHTML = d.boneyard > 0
        ? `<button class="btn big" id="dDraw" ${this.sent ? 'disabled' : ''}>📥 Robar del pozo (${d.boneyard})</button>`
        : `<button class="btn big ghost" id="dPass" ${this.sent ? 'disabled' : ''}>⏭️ Pasar turno</button>`;
    }

    this.box.innerHTML = `
      <div class="b-head ${myTurn ? 'mine' : ''}">
        <b>${myTurn ? '¡Es tu turno!' : `Turno de ${esc(d.turnName || '…')}`}</b>
        <small>${ends ? `Extremos: ${ends[0]} | ${ends[1]} · ` : ''}Pozo: ${d.boneyard}</small>
      </div>
      ${awayBar(d)}${actionHTML}
      <div class="d-hand ${(d.hand || []).length <= 8 ? 'big' : ''}">${d.hand.map(t => {
        const ok = myTurn && !this.sent && (fitsL(t) || fitsR(t));
        return `<button class="d-tile ${ok ? 'ok' : ''}" data-id="${t.id}" ${ok ? '' : 'disabled'}>${dominoHalfHTML(t.a)}<hr>${dominoHalfHTML(t.b)}</button>`;
      }).join('')}</div>`;

    awayTap();
    const lock = () => { this.armRetry(); this.box.querySelectorAll('[data-side], #dDraw, #dPass, .d-tile.ok').forEach(el => { el.disabled = true; }); };
    if (this.pick) {
      this.box.querySelectorAll('[data-side]').forEach(b => {
        b.onclick = () => {
          if (this.sent || !this.pick) return;
          this.sent = true; lock();
          const id = this.pick.id; this.pick = null;
          buzz(12); send({ type: 'play', tile: id, side: b.dataset.side });
        };
      });
      $('dCancel').onclick = () => { if (this.sent) return; this.pick = null; this.render(); };
    }
    if ($('dDraw')) $('dDraw').onclick = () => { if (this.sent) return; this.sent = true; lock(); buzz(10); send({ type: 'draw' }); };
    if ($('dPass')) $('dPass').onclick = () => { if (this.sent) return; this.sent = true; lock(); buzz(10); send({ type: 'pass' }); };
    this.box.querySelectorAll('.d-tile.ok').forEach(b => {
      b.onclick = () => {
        if (this.sent) return;
        const t = d.hand.find(o => o.id === +b.dataset.id);
        if (!t) return;
        const l = fitsL(t), r = fitsR(t);
        if (ends && l && r && ends[0] !== ends[1]) { this.pick = t; this.render(); return; }
        this.sent = true; lock();
        buzz(12); send({ type: 'play', tile: t.id, side: l ? 'L' : 'R' });
      };
    });
  },
};

// ---------- 2. LA OCA ----------
PADS.oca = {
  panel: true, free: true,
  start(d) { this.d = d; this.rolled = false; this.rollTimer = 0; },
  mount(box) { this.box = box; box.className = 'p-board p-dice'; this.render(); },
  stop() { cancelPadTimer(this.rollTimer); this.rollTimer = 0; },
  event(e) { if (e.type === 'sync') { cancelPadTimer(this.rollTimer); this.rollTimer = 0; this.d = e; this.rolled = false; if (this.box) this.render(); } },
  render() {
    const d = this.d, myTurn = d.turn === me.id, canRoll = myTurn && !d.busy;
    const status = d.me?.well ? '🕳️ En el Pozo' : d.me?.skip ? `⏳ Pierdes ${d.me.skip} ${d.me.skip === 1 ? 'turno' : 'turnos'}` : `Casilla ${d.me?.pos ?? 0} de 63`;
    this.box.innerHTML = `
      <div class="b-head ${myTurn ? 'mine' : ''}">
        <b>${canRoll ? '¡Te toca tirar!' : myTurn ? 'Espera…' : `Turno de ${esc(d.turnName || '…')}`}</b>
        <small>${status}</small>
      </div>
      ${awayBar(d) || `<div class="b-banner">${esc(d.banner || '')}</div>`}
      <button class="roll-btn ${canRoll ? 'on' : ''}" id="ocaRoll" ${canRoll && !this.rolled ? '' : 'disabled'}>
        <span>🎲</span><b>${canRoll ? 'TIRAR DADO' : 'ESPERA'}</b>
      </button>`;
    awayTap();
    const btn = $('ocaRoll');
    if (btn && canRoll) {
      btn.onclick = () => {
        if (this.rolled) return;
        this.rolled = true; btn.disabled = true;
        cancelPadTimer(this.rollTimer);
        this.rollTimer = padAfter(1600, () => { this.rollTimer = 0; if (this.rolled && this.box) { this.rolled = false; this.render(); } });
        buzz([15, 20, 30]); pulse('#ffd166', 200);
        send({ type: 'roll' });
      };
    }
  },
};

// ---------- 3. PARCHÍS ----------
const P_SEAT_COL = ['#e5b219', '#2b7de9', '#e23a4a', '#24a862'];
PADS.parchis = {
  panel: true, free: true,
  start(d) { this.d = d; this.sent = false; this.sentTimer = 0; },
  mount(box) { this.box = box; box.className = 'p-board p-dice'; this.render(); },
  stop() { cancelPadTimer(this.sentTimer); this.sentTimer = 0; },
  event(e) { if (e.type === 'sync') { cancelPadTimer(this.sentTimer); this.sentTimer = 0; this.d = e; this.sent = false; if (this.box) this.render(); } },
  armRetry() { cancelPadTimer(this.sentTimer); this.sentTimer = padAfter(1600, () => { this.sentTimer = 0; if (this.sent && this.box) { this.sent = false; this.render(); } }); },
  render() {
    const d = this.d, myTurn = d.turn === me.id;
    const col = P_SEAT_COL[d.seat ?? 0];
    let body = '';
    if (myTurn && d.stage === 'move' && d.moves?.length) {
      body = `<div class="p-moves"><p>Elige ficha para mover ${d.pendingSteps} ${d.pendingSteps === 1 ? 'casilla' : 'casillas'}:</p>${d.moves.map(mv => `<button class="btn big mv-btn" style="border-left:8px solid ${col}" data-ti="${mv.ti}">${esc(mv.label)}</button>`).join('')}</div>`;
    } else {
      body = `<button class="roll-btn ${myTurn && d.stage === 'roll' ? 'on' : ''}" id="pRoll" style="--c:${col}" ${myTurn && d.stage === 'roll' && !this.sent ? '' : 'disabled'}>
        <span>🎲</span><b>${myTurn && d.stage === 'roll' ? 'TIRAR DADO' : d.die ? `Dado: ${d.die}` : 'ESPERA'}</b>
      </button>`;
    }
    this.box.innerHTML = `
      <div class="b-head ${myTurn ? 'mine' : ''}" style="border-color:${col}">
        <b>${myTurn ? '¡Tu turno!' : `Turno de ${esc(d.turnName || '…')}`}</b>
        <small>Color: ${esc(d.seatName || '')} · Meta: ${(d.tokens || []).filter(v => v === 71).length}/${(d.tokens || []).length}</small>
      </div>
      ${awayBar(d) || `<div class="b-banner">${esc(d.banner || '')}</div>`}
      ${body}`;
    awayTap();

    if ($('pRoll') && myTurn && d.stage === 'roll') {
      $('pRoll').onclick = () => {
        if (window.gamePaused || this.sent) return;
        this.sent = true; $('pRoll').disabled = true; this.armRetry();
        buzz([15, 20, 30]); pulse(col, 200);
        send({ type: 'roll' });
      };
    }
    this.box.querySelectorAll('.mv-btn').forEach(b => {
      b.onclick = () => {
        if (window.gamePaused || this.sent) return;
        this.sent = true; this.armRetry(); buzz(14);
        send({ type: 'move', ti: +b.dataset.ti });
      };
    });
  },
};

// ---------- 4. EL AHORCADO ----------
const PAD_ALPHA = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'.split('');
PADS.ahorcado = {
  panel: true, free: true,
  start(d) { this.d = d; },
  // Se monta una sola vez y luego solo se actualiza: si no, cada jugada ajena borraría lo que estás escribiendo.
  mount(box) {
    this.box = box; box.className = 'p-board p-hang';
    box.innerHTML = `<div class="b-head"><b></b><small></small></div><div class="b-banner"></div><div class="h-word"></div>
      <form class="h-solve"><input id="hIn" placeholder="¿La sabes? Escríbela…" aria-label="Escribe la palabra entera" maxlength="28" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go"><button class="btn" type="submit">Resolver</button></form>
      <div class="h-keys">${PAD_ALPHA.map(ch => `<button type="button" data-ch="${ch}">${ch}</button>`).join('')}</div>`;
    this.head = box.querySelector('.b-head'); this.banner = box.querySelector('.b-banner'); this.word = box.querySelector('.h-word'); this.keys = [...box.querySelectorAll('.h-keys button')];
    this.input = $('hIn'); this.btn = box.querySelector('.h-solve button');
    this.keys.forEach(b => { b.onclick = () => { if (window.gamePaused || this.sent) return; this.sent = true; cancelPadTimer(this.sentTimer); this.sentTimer = padAfter(1600, () => { this.sentTimer = 0; if (this.sent && this.box) { this.sent = false; this.render(); } }); buzz(12); send({ type: 'letter', ch: b.dataset.ch }); b.classList.add('sent'); }; });
    // Mientras se escribe, el teclado de letras se aparta para que quepa el del móvil.
    this.input.onfocus = () => { clearTimeout(this.blurTimer); box.classList.add('typing'); };
    this.input.onblur = () => { this.blurTimer = setTimeout(() => box.classList.remove('typing'), 250); };
    this.btn.onpointerdown = e => e.preventDefault();
    box.querySelector('form').onsubmit = e => {
      e.preventDefault();
      if (window.gamePaused) return;
      const val = this.input.value.trim();
      if (!val || this.btn.disabled) return;
      buzz([15, 25, 15]); send({ type: 'solve', word: val }); this.input.value = ''; this.input.blur();
    };
    this.render();
  },
  stop() { clearTimeout(this.blurTimer); cancelPadTimer(this.unblock); cancelPadTimer(this.sentTimer); this.unblock = 0; this.sentTimer = 0; },
  event(e) {
    if (e.type !== 'sync') return;
    cancelPadTimer(this.sentTimer); this.sentTimer = 0;
    if (e.round !== this.d.round && this.input) { this.input.value = ''; this.input.blur(); }
    if (e.blockedUntil > (this.d.blockedUntil || 0)) { buzz(180); pulse('#ff4d5e', 260); }
    this.d = e; if (this.box) this.render();
  },
  updateSolve() {
    cancelPadTimer(this.unblock); this.unblock = 0;
    const d = this.d, playing = d.roundState === 'playing';
    const wait = (d.blockedUntil || 0) - Clock.now();
    this.btn.disabled = !playing || wait > 0;
    this.btn.textContent = wait > 0 ? `Espera ${Math.ceil(wait / 1000)} s` : 'Resolver';
    if (playing && wait > 0) this.unblock = padAfter(Math.min(wait, 500) + 10, () => this.box && this.updateSolve());
  },
  render() {
    const d = this.d, playing = d.roundState === 'playing', myTurn = d.turn === me.id && playing, guessed = new Set(d.guessed || []), wrong = new Set(d.wrong || []);
    this.sent = false;
    if (!playing && this.input) this.input.blur();
    this.head.classList.toggle('mine', myTurn);
    this.head.innerHTML = `<b>${myTurn ? '¡Elige una letra!' : !playing ? (d.roundState === 'countdown' ? 'Preparados…' : 'Fin de ronda') : `Turno de ${esc(d.turnName || '…')}`}</b><small>${esc(d.category || '')} · Fallos ${d.misses}/${d.maxMisses} · ${d.points} pts</small>${awayBar(d)}`;
    awayTap();
    this.banner.textContent = d.banner || '';
    this.banner.style.display = d.banner ? '' : 'none';
    this.word.innerHTML = (d.masked || '').split(' ').map(w => `<span>${[...w].map(c => `<i>${esc(c)}</i>`).join('')}</span>`).join(' ');
    for (const b of this.keys) { const ch = b.dataset.ch, miss = wrong.has(ch); b.className = miss ? 'miss' : guessed.has(ch) ? 'hit' : ''; b.disabled = !myTurn || guessed.has(ch); }
    // Resolver se puede siempre, salvo un rato después de haber fallado.
    this.updateSolve();
  },
};
