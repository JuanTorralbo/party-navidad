// EL IMPOSTOR y ¿QUIÉN ES QUIÉN? en la tele. Son vistas de texto: HTML sobre el fondo de invierno.
class ImpostorView extends WinterPanel {
  start(s) { this.box.className = 'spy'; this.s = null; this.from = null; this.key = ''; this.phase = ''; this.state(s); }
  who(id) { return this.s.people.find(p => p.id === id); }
  names(ids) { return ids.map(id => this.who(id)?.name).filter(Boolean).map(esc).join(' y '); }
  startBar() {
    const s = this.s, bar = this.box.querySelector('.time i'); if (!bar) return;
    bar.getAnimations().forEach(a => a.cancel());
    if (s.until && s.until > viewNow()) { const from = this.from?.until === s.until ? this.from.at : viewNow(); this.from = { until: s.until, at: from }; this.bar(bar, from, s.until); } else bar.style.transform = 'scaleX(0)';
  }
  ticks() { for (let n = 5; n > 0; n--) if (this.s.until - n * 1000 > viewNow()) this.later(this.s.until - n * 1000, () => Sound.tickHot()); }
  state(s) {
    const prevUntil = this.s?.until;
    this.s = s; const key = `${s.phase}|${s.round}|${s.phase === 'clues' ? `${s.turn}|${s.clues.length}` : ''}|${s.people.length}|${s.waiting ? s.waiting.length : ''}`;
    if (key === this.key) {
      if (s.until !== prevUntil) { this.close(); this.startBar(); if (s.phase === 'vote') this.ticks(); }
      return this.marks();
    }
    const before = this.phase; this.key = key; this.phase = s.phase; this.close();
    const H = { countdown: () => this.grid('El impostor', 'Que nadie mire el móvil de nadie'), secret: () => this.secret(), clues: () => this.clues(), vote: () => this.vote(), reveal: () => this.reveal(), last: () => this.last(), score: () => this.score(), done: () => {} }[s.phase];
    H?.(); this.marks();
    if (before !== s.phase && ['secret', 'vote'].includes(s.phase)) {
      Sound.go();
      if (s.phase === 'vote') Sound.say('¡A votar! ¿Quién es el impostor?', { priority: true });
    }
  }
  event() {}
  clueOf(id) { const all = this.s.clues.filter(c => c.id === id), text = all.map(c => c.text).filter(Boolean); return text.length ? esc(text.join(' · ')) : all.length ? 'Lo ha dicho en voz alta' : ''; }
  grid(title, sub, extra = () => '', cls = () => '') {
    this.box.classList.remove('end');
    const s = this.s, n = s.people.length;
    this.box.innerHTML = `<header>${s.round >= 0 ? `<span class="topic">${esc(s.category || '')}</span><span class="num">Ronda ${s.round + 1} de ${s.total} · ${s.spies > 1 ? `${s.spies} impostores` : '1 impostor'}</span>` : ''}</header><div class="say"><h1>${title}</h1><p>${sub}</p></div><div class="time"><i></i></div><div class="suspects c${n <= 4 ? 2 : n <= 9 ? 3 : 4}">${s.people.map(p => `<div class="sus ${cls(p)}" data-id="${p.id}">${avatarImg(p)}<div><b>${esc(p.name)}</b><span>${this.clueOf(p.id)}</span></div><em class="${extra(p) === '✓' ? 'tick' : ''}">${extra(p)}</em></div>`).join('')}</div>`;
    this.startBar();
  }
  marks() { const on = { secret: this.s.seen, vote: this.s.voted }[this.s.phase]; if (on) this.box.querySelectorAll('.sus').forEach(el => { const was = el.classList.contains('in'), is = on.includes(el.dataset.id); el.classList.toggle('in', is); if (is && !was) Sound.pop(); }); }
  secret() { this.grid('Mirad vuestra palabra en el móvil', this.s.spies > 1 ? 'Dos de vosotros no tienen palabra: son los impostores' : 'Uno de vosotros no tiene palabra: es el impostor', () => '✓'); }
  clues() { const p = this.who(this.s.turn); this.grid(`${p ? avatarImg(p) : ''}${esc(p?.name || '')} da una pista`, 'En voz alta, una o dos palabras', () => '', q => (q.id === this.s.turn ? 'now' : '')); Sound.pop(); }
  vote() { this.grid(this.s.spies > 1 ? '¿Quiénes son los impostores?' : '¿Quién es el impostor?', this.s.spies > 1 ? 'Debatid y votad a dos en el móvil' : 'Debatid y votad en el móvil', () => '✓'); this.ticks(); }
  // Primero los votos, después una pausa con redoble y, por fin, la verdad.
  reveal() {
    const s = this.s, n = new Map(s.tallies), max = Math.max(1, ...n.values()), wait = s.until - 3600 - viewNow(), late = wait < 120;
    this.grid('Los votos han hablado…', s.out.length ? `Señaláis a ${this.names(s.out)}` : 'Hay empate: no señaláis a nadie', p => (n.get(p.id) ? `<i style="width:${n.get(p.id) / max * 6}vw"></i>${n.get(p.id)}` : ''), p => (s.out.includes(p.id) ? 'now' : ''));
    const show = () => {
      const ok = s.caught.length, h = this.box.querySelector('.say'), all = ok === s.spies;
      h.innerHTML = !s.out.length ? `<h1>${s.spies > 1 ? 'Los impostores siguen' : 'El impostor sigue'} entre vosotros</h1><p>Nadie ha salido señalado</p>` : ok ? `<h1>¡${this.names(s.caught)} ${ok > 1 ? 'eran impostores' : 'era impostor'}!</h1><p>${all ? (ok > 1 ? 'Aún pueden salvarse si adivinan la palabra' : 'Aún puede salvarse si adivina la palabra') : 'Pero queda otro sin descubrir'}</p>` : `<h1>${this.names(s.out)} ${s.out.length > 1 ? 'decían' : 'decía'} la verdad</h1><p>${s.spies > 1 ? 'Los impostores se han salido' : 'El impostor se ha salido'} con la suya</p>`;
      this.box.querySelectorAll('.sus').forEach(el => { if (s.out.includes(el.dataset.id)) el.classList.add(s.caught.includes(el.dataset.id) ? 'spy' : 'fair'); });
      ok ? Sound.gold() : Sound.wrong();
    };
    if (late) show(); else { Sound.drumroll(clamp(wait / 1000, 0.8, 2.6)); this.later(s.until - 3600, show); }
  }
  last() { const s = this.s; this.grid(`${this.names(s.waiting.length ? s.waiting : s.caught)}, ¿cuál era la palabra?`, `Última oportunidad. Categoría: ${esc(s.category)}`, () => '', p => (s.caught.includes(p.id) ? 'spy' : '')); }
  score() {
    const s = this.s, f = s.finals.map(o => `${esc(this.who(o.id)?.name || '')} ha dicho «${esc(o.text)}»${o.ok ? ' y ha acertado' : ''}`).join('. ');
    this.grid(`La palabra era <u>${esc(s.word)}</u>`, f || `${s.spyIds.length > 1 ? 'Los impostores eran' : 'El impostor era'} ${this.names(s.spyIds)}`, p => (p.gained ? `<b>+${p.gained}</b>${p.points}` : `${p.points}`), p => (s.spyIds.includes(p.id) ? 'spy' : p.gained ? 'good' : ''));
    this.box.classList.add('end'); this.later(s.until - 100, () => this.box.classList.remove('end')); Sound.good();
  }
  over() { this.close(); this.confetti.rain(this.W, this.H, 0, 220); }
}

class WhoView extends WinterPanel {
  start(s) {
    this.box.className = 'who-is'; this.key = ''; this.board = s.board || this.board || [];
    if (!s.teams) return this.soloStart(s);
    this.box.innerHTML = `<div class="time"><i></i></div>${[0, 1].map(t => `<section class="side t${t}"><header><span class="tp t${t}">${TEAM[t].name} busca a…</span><b class="left"></b><span class="team"></span></header><div class="ask"></div><div class="tiles">${this.board.map((f, i) => `<div class="tile" data-i="${i}"><div><img src="${faceUrl(f, 190)}" alt=""><b>${esc(f.name)}</b></div></div>`).join('')}</div></section>`).join('')}`;
    this.state(s);
  }
  state(s) {
    if (s.board) this.board = s.board;
    this.s = s; const key = `${s.phase}${s.round}`, fresh = key !== this.key; this.key = key;
    if (!s.teams) { this.soloState(s); return this.clock(s, fresh); }
    [0, 1].forEach(t => {
      const el = this.box.querySelector('.side.t' + t), side = s.sides[t], up = new Set(side.left), l = side.last;
      el.querySelector('.left').textContent = side.left.length === 1 ? 'Queda 1' : `Quedan ${side.left.length}`;
      el.querySelector('.team').innerHTML = s.people.filter(p => p.team === t).map(p => `<span class="${s.phase === 'vote' && s.voted.includes(p.id) ? 'in' : ''}">${avatarImg(p)}</span>`).join('');
      const ask = el.querySelector('.ask'), show = s.phase !== 'vote' && l;
      ask.className = 'ask ' + (show && l.text ? (l.yes ? 'yes' : 'no') : '');
      ask.innerHTML = show ? (l.text ? `<span>${esc(l.text)}</span><b>${l.yes ? 'SÍ' : 'NO'}</b>` : l.skipped ? '<span>Esta ronda no pregunta, por arriesgarse</span>' : '<span>Nadie ha votado a tiempo</span>') : side.skip ? '<span>Habéis fallado: esta ronda no hay pregunta</span>' : s.phase === 'vote' ? `<span>Votad ${s.round ? 'otra' : 'una'} pregunta en el móvil</span>` : '<span>¿Quién será?</span>';
      // Las caras bajan una tras otra, un momento después de leerse la respuesta.
      let n = 0; el.querySelectorAll('.tile').forEach((tile, i) => {
        const down = !up.has(i);
        if (down && !tile.classList.contains('down')) {
          const delay = fresh && s.phase === 'reveal' ? 900 + n * 55 : 0;
          tile.style.transitionDelay = `${delay}ms`;
          if (delay && n < 12) Sound.flip(delay / 1000);
          n++;
        }
        tile.classList.toggle('down', down); tile.classList.toggle('found', side.secret === i);
      });
    });
    this.clock(s, fresh);
  }
  // Cada cual con su personaje: a un lado las 24 caras y, al otro, cómo va cada persona.
  soloStart(s) {
    this.box.classList.add('solo');
    this.box.innerHTML = `<div class="time"><i></i></div><section class="side"><header><span class="num">Cada cual busca su personaje secreto</span></header><div class="tiles">${this.board.map((f, i) => `<div class="tile" data-i="${i}"><div><img src="${faceUrl(f, 190)}" alt=""><b>${esc(f.name)}</b></div></div>`).join('')}</div></section><section class="hunt ${s.people.length > 14 ? 'many lots' : s.people.length > 8 ? 'many' : ''}"></section>`;
    this.state(s);
  }
  soloState(s) {
    const list = [...s.people].sort((a, b) => s.sides[a.side].left.length - s.sides[b.side].left.length), end = s.phase === 'finished' || s.phase === 'done', brd = s.board || this.board || [];
    this.box.querySelector('.hunt').innerHTML = list.map(p => {
      const q = s.sides[p.side], l = q.last, n = q.left.length, show = s.phase !== 'vote' && l;
      const text = end || l?.win ? (q.secret === null || !brd[q.secret] ? '' : `Era ${esc(brd[q.secret].name)}`) : show ? (l.text ? `${esc(l.text)} <u class="${l.yes ? 'yes' : 'no'}">${l.yes ? 'SÍ' : 'NO'}</u>` : l.skipped ? 'Esta ronda no pregunta' : 'No ha preguntado') : q.skip ? 'Falló: esta ronda no pregunta' : s.voted.includes(p.id) ? '✓ Ya ha elegido' : 'Eligiendo pregunta…';
      return `<div class="${l?.win ? 'win' : ''}">${avatarImg(p)}<div><b>${esc(p.name)}</b><small>${text}</small><em style="--w:${(24 - n) / 23}"></em></div><strong>${l?.win ? '🎯' : n}</strong></div>`;
    }).join('');
    const won = new Set(s.sides.filter(q => q.last?.win).map(q => q.secret)); this.box.querySelectorAll('.tile').forEach((t, i) => t.classList.toggle('found', won.has(i)));
  }
  clock(s, fresh) {
    const bar = this.box.querySelector('.time i');
    if (s.phase === 'vote') { if (this.until !== s.until) { this.until = s.until; bar.getAnimations().forEach(a => a.cancel()); this.bar(bar, s.from, s.until); } if (fresh) Sound.pop(); } else { bar.getAnimations().forEach(a => a.cancel()); bar.style.transform = 'scaleX(0)'; if (fresh && s.phase === 'reveal') s.sides.some(q => q.last?.yes) ? Sound.good() : Sound.chant(1); }
  }
  event() {}
  over(s) { this.state(s); if (s.winner !== null) Sound.gold(); super.over(s); }
}
