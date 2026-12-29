// QUIZ en la tele. El texto es HTML (nítido y con saltos de línea bien hechos) sobre un fondo dibujado.
class WinterPanel { // fondo común de las vistas con panel
  constructor() { this.confetti = new Confetti(); this.flakes = new Flakes(80); this.timers = []; this.box = $('panel'); }
  resize(W, H, k) { this.W = W; this.H = H; this.k = k; this.u = Math.min(W / 1920, H / 1080); this.back = layer(W, H, k, x => { drawSky(x, W, H, { top: '#070d2b', mid: '#17306b', low: '#4a7bb0', aurora: ['#5ef0c0', '#6aa8ff', '#c98cff'], seed: 9, moon: false }); drawRidge(x, W, H, H * 0.3, '#24457f', '#a9c8ee', 13); drawRidge(x, W, H, H * 0.14, '#162f5f', '#6d93c9', 23); const r = seeded(5); for (let i = 0; i < 26; i++) drawPine(x, r() * W, H + H * 0.01, H * (0.08 + r() * 0.13), '#0e2350', 'rgba(210,230,255,.5)'); x.fillStyle = 'rgba(5,10,34,.35)'; x.fillRect(0, 0, W, H); }); }
  drawBg(x, dt) { x.drawImage(this.back, 0, 0, this.W, this.H); this.flakes.frame(x, dt, this.W, this.H); }
  frame(x, dt) { this.drawBg(x, dt); this.confetti.frame(x, dt, this.H); }
  later(at, fn) { this.timers.push(atServerTime(at, fn, viewNow)); }
  close() { this.timers.forEach(t => (typeof t === 'function' ? t() : clearTimeout(t))); this.timers = []; }
  over(s) { this.close(); if (s.winner !== null || s.free) this.confetti.rain(this.W, this.H, 0, 220); }
  // Barra de tiempo: la anima el navegador sola, sin gastar nada en cada fotograma.
  bar(el, from, to) { const now = viewNow(), total = Math.max(1, to - from), k = clamp((to - now) / total); const a = el.animate([{ transform: `scaleX(${k})` }, { transform: 'scaleX(0)' }], { duration: Math.max(1, to - now), fill: 'forwards' }); if (window.gamePaused) { a._p = true; a.pause(); } }
  teams(scores) { return !scores ? '' : [0, 1].map(t => `<span class="tp t${t}">${TEAM[t].name} <b>${scores[t]}</b></span>`).join(''); }
}

class QuizView extends WinterPanel {
  start(s) { this.box.className = 'quiz'; this.key = ''; this.state(s); }
  state(s) {
    const key = s.phase + s.round;
    if (key === this.key) {
      this.s = s;
      if (s.phase === 'question' || s.phase === 'countdown') {
        const alive = new Set(s.people.map(p => p.id));
        this.box.querySelectorAll('.face[data-id]').forEach(el => { if (!alive.has(el.dataset.id)) el.remove(); });
        const tps = this.box.querySelector('.tps'); if (tps) tps.innerHTML = this.teams(s.scores);
      }
      return;
    }
    this.key = key; this.close(); this.s = s;
    if (s.phase === 'question') this.ask(s); else if (s.phase === 'reveal') this.reveal(s);
    else if (s.phase === 'countdown') this.box.innerHTML = `<div class="q-wait">${this.faces(s)}</div>`;
  }
  faces(s, extra = () => '') { return s.people.map(p => `<div class="face ${s.scores ? 't' + p.team : 'solo'}" data-id="${p.id}">${avatarImg(p)}<span>${esc(p.name)}</span>${extra(p)}</div>`).join(''); }
  head(s) { return `<header><span class="topic">${esc(s.topic)}</span><span class="num">Pregunta ${s.round + 1} de ${s.total}${s.double ? '<span class="double-pill">⭐ ¡VALE DOBLE!</span>' : ''}</span><span class="tps">${this.teams(s.scores)}</span></header>`; }
  body(s) { return `<div class="q ${s.text.length > 70 ? 'long' : ''}">${s.big ? `<div class="emo">${esc(s.big)}</div>` : ''}<h1>${esc(s.text)}</h1><p class="fact"></p></div>`; }
  ask(s) {
    this.box.innerHTML = this.head(s) + this.body(s) + `<div class="time"><i></i></div><div class="opts n${s.options.length}">${s.options.map((o, i) => { const st = optionStyle(i, s.options.length); return `<div class="opt" style="--c:${st.color}">${st.icon}<span>${esc(o)}</span><em></em></div>`; }).join('')}</div><footer>${this.faces(s, () => '<u>✓</u>')}</footer>`;
    const open = () => { this.box.classList.add('open'); Sound.pop(); this.bar(this.box.querySelector('.time i'), s.openAt, s.closeAt); };
    this.box.classList.remove('open', 'done');
    if (viewNow() >= s.openAt) open(); else { Sound.bell(880, 0, 0.12); this.later(s.openAt, open); }
    if (s.double) Sound.say('¡Última pregunta! ¡Vale doble!', { priority: true });
    for (let n = 3; n > 0; n--) if (s.closeAt - n * 1000 > viewNow()) this.later(s.closeAt - n * 1000, () => Sound.tickHot());
    s.answered.forEach(id => this.mark(id));
  }
  mark(id) { this.box.querySelector(`.face[data-id="${id}"]`)?.classList.add('in'); }
  event(e) { if (e.type === 'answered') { this.mark(e.id); Sound.pop(); } }
  reveal(s) {
    if (!this.box.querySelector('.opts')) this.ask(s); // la tele se recargó justo ahora
    this.close(); this.box.classList.add('open', 'done');
    this.box.querySelector('.time i').getAnimations().forEach(a => a.pause());
    const who = new Map(s.people.map(p => [p.id, p]));
    this.box.querySelectorAll('.opt').forEach((el, i) => { el.classList.toggle('good', i === s.correct); el.querySelector('em').innerHTML = s.votes[i].slice(0, 10).map(id => who.has(id) ? avatarImg(who.get(id)) : '').join(''); });
    this.box.querySelector('.fact').textContent = s.fact;
    this.box.querySelector('.tps').innerHTML = this.teams(s.scores);
    const order = [...s.people].sort((a, b) => b.points - a.points);
    this.box.querySelector('footer').innerHTML = order.map((p, i) => `<div class="face ${s.scores ? 't' + p.team : 'solo'} ${p.gained ? 'won' : ''}">${avatarImg(p)}<span>${i + 1}. ${esc(p.name)}</span>${p.streak >= 2 ? `<span class="streak">🔥${p.streak}</span>` : ''}<small>${p.points}${p.gained ? ` <b>+${p.gained}</b>` : ''}</small></div>`).join('');
    const maxStreak = Math.max(0, ...s.people.filter(p => p.gained).map(p => p.streak || 0));
    if (maxStreak >= 3) Sound.streak(maxStreak);
    else s.votes[s.correct].length ? Sound.good() : Sound.wrong();
  }
}
