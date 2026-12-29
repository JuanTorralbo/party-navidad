// STOP en la tele: la letra, quién va terminando y, después, el repaso de respuestas.
class StopView extends WinterPanel {
  start(s) { this.box.className = 'stopg'; this.key = ''; this.state(s); }
  tm(p) { return this.s.teams && p ? 't' + p.team : 'solo'; }
  who(id) { return this.s.people.find(p => p.id === id); }
  time(s) { const b = this.box.querySelector('.time i'); if (!b) return; b.getAnimations().forEach(a => a.cancel()); this.bar(b, s.from, s.until); this.until = s.until; }
  tops(s) { return s.teams ? `<span class="tps">${this.teams(s.scores)}</span>` : ''; }
  head(s, text) { return `<header><span class="topic">Letra ${s.round} de ${s.total}</span><span class="num">${text}</span>${this.tops(s)}</header>`; }
  state(s) {
    this.s = s; const key = s.step + s.round + '|' + (s.step === 'write' || s.step === 'table' ? '' : s.cat);
    if (key !== this.key) { this.key = key; this.close(); ({ countdown: () => this.intro(s), write: () => this.write(s), review: () => this.review(s), tally: () => this.tally(s), table: () => this.table(s) }[s.step] || (() => {}))(); }
    else if (s.step === 'review' && s.until !== this.until) this.time(s);
    this.until = s.until; if (s.step === 'write') this.marks(s); if (s.step === 'review' || s.step === 'tally') this.cards(s);
  }
  intro(s) { this.box.innerHTML = `<div class="q-wait">${s.people.map(p => `<div class="face ${this.tm(p)}">${avatarImg(p)}<span>${esc(p.name)}</span></div>`).join('')}</div>`; }
  ticks(s, n) { for (let i = n; i > 0; i--) if (s.until - i * 1000 > viewNow()) this.later(s.until - i * 1000, () => Sound.tickHot()); }
  write(s) {
    this.box.innerHTML = this.head(s, 'Escribid en el móvil') + `<div class="st-main"><div class="st-let"><b>?</b></div><div class="st-cats">${s.cats.map(([e, n]) => `<div><i>${e}</i><span>${n}</span></div>`).join('')}</div></div><div class="time"><i></i></div><footer>${s.people.map(p => `<div class="st-p ${this.tm(p)}" data-id="${p.id}">${avatarImg(p)}<div><span>${esc(p.name)}</span><em>${s.cats.map(() => '<u></u>').join('')}</em></div></div>`).join('')}</footer>`;
    const el = this.box.querySelector('.st-let b'), box = this.box.querySelector('.st-let'), all = 'ABCDEFGHIJLMNOPRSTV', openAt = s.openAt ?? s.from; let i = 0;
    const show = () => { el.textContent = s.letter; box.classList.add('on'); Sound.gold(); Sound.say(`Con la letra ${s.letter}`); this.bar(this.box.querySelector('.time i'), openAt, s.until); };
    if (s.caller || viewNow() >= openAt) show();
    else {
      const spin = () => {
        if (viewNow() >= openAt - 30) return show();
        el.textContent = all[(i += 7) % all.length];
        if (i % 3 === 0) Sound.flip();
        this.timers.push(afterGameMs(60 + 130 * clamp(1 - (openAt - viewNow()) / 1500), spin));
      };
      if (window.gamePaused) this.timers.push(afterGameMs(0, spin));
      else spin();
    }
    if (s.caller) this.called({ name: s.caller, stopFrom: s.stopFrom || s.from, until: s.until }); else this.ticks(s, 5);
  }
  marks(s) {
    const ids = new Set(s.people.map(p => p.id));
    this.box.querySelectorAll('.st-p[data-id]').forEach(el => { if (!ids.has(el.dataset.id)) el.remove(); });
    for (const p of s.people) { const el = this.box.querySelector(`.st-p[data-id="${p.id}"]`); if (!el) continue; const was = el.querySelectorAll('u.on').length; el.querySelectorAll('u').forEach((u, i) => u.classList.toggle('on', i < p.filled)); el.classList.toggle('full', p.filled === s.cats.length); if (p.filled > was) Sound.pop(); }
  }
  called(e) { this.close(); const n = this.box.querySelector('.num'), from = e.stopFrom || e.from; if (n) n.innerHTML = `<span class="double-pill">✋ ¡${esc(e.name || e.caller)} dice STOP!</span>`; const b = this.box.querySelector('.time i'); if (b) { b.getAnimations().forEach(a => a.cancel()); this.bar(b, from, e.until); } this.s.until = e.until; this.ticks({ until: e.until }, 7); this.box.classList.add('hurry'); this.later(e.until, () => this.box.classList.remove('hurry')); }
  event(e) { if (e.type === 'stop') { this.called(e); Sound.alert(); Sound.say(`¡Stop! de ${e.name}`); } }
  review(s) {
    this.box.classList.remove('hurry'); const [e, n] = s.cats[s.cat], c = s.items.length <= 4 ? 2 : s.items.length <= 9 ? 3 : 4;
    this.box.innerHTML = this.head(s, `<b class="st-tit">${e} ${n} con ${s.letter}</b>`) + `<div class="st-grid c${c}">${s.items.map((o, i) => { const p = this.who(o.id); return p ? `<div class="st-c ${this.tm(p)}" data-id="${o.id}" style="animation-delay:${i * 45}ms">${avatarImg(p)}<div><small>${esc(p.name)}</small><b>${o.text ? esc(o.text) : '—'}</b></div><em></em></div>` : ''; }).join('')}</div><div class="time"><i></i></div><p class="st-tip"></p>`;
    this.time(s); Sound.card();
  }
  tally(s) { if (!this.box.querySelector('.st-grid')) this.review(s); const t = this.box.querySelector('.st-tip'); if (t) t.textContent = 'Puntos de esta categoría'; const b = this.box.querySelector('.time i'); if (b) { b.getAnimations().forEach(a => a.cancel()); b.style.transform = 'scaleX(0)'; } const tp = this.box.querySelector('.tps'); if (tp) tp.innerHTML = this.teams(s.scores); s.items.some(o => o.pts) ? Sound.good() : Sound.wrong(); }
  cards(s) {
    const tip = this.box.querySelector('.st-tip'); if (tip && s.step === 'review') tip.textContent = s.items.some(o => o.text) ? `¿Alguna no vale? Tachadla en el móvil · Listos ${s.ready} de ${Math.max(s.humans, s.ready)}` : 'Nadie ha puesto nada';
    const ids = new Set(s.items.map(o => o.id));
    this.box.querySelectorAll('.st-c[data-id]').forEach(el => { if (!ids.has(el.dataset.id)) el.remove(); });
    for (const o of s.items) { const el = this.box.querySelector(`.st-c[data-id="${o.id}"]`); if (!el) continue; const done = s.step === 'tally'; el.className = `st-c ${this.tm(this.who(o.id))} ${o.state} ${done ? 'done' : ''}`; el.querySelector('em').innerHTML = done ? (o.text ? `<b class="p${o.pts}">${o.pts ? '+' + o.pts : '0'}</b>` : '') : o.state === 'wrong' ? 'No es con esa letra' : o.votes ? `👎 ${o.votes} de ${o.need}` : ''; }
  }
  table(s) {
    const list = [...s.people].sort((a, b) => b.points - a.points); this.box.innerHTML = this.head(s, s.round >= s.total ? 'Así acabáis' : 'Así vais') + `<div class="st-table c${list.length > 8 ? 2 : 1}" style="--r:${list.length > 8 ? Math.ceil(list.length / 2) : list.length}">${list.map((p, i) => `<div class="${this.tm(p)}" style="animation-delay:${i * 60}ms"><u class="m${list.findIndex(q => q.points === p.points) + 1}">${list.findIndex(q => q.points === p.points) + 1}</u>${avatarImg(p)}<span>${esc(p.name)}</span><small>+${p.gained}</small><b>${p.points}</b></div>`).join('')}</div>`; Sound.clear(true);
  }
}
