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

let ytApiReady = null, ytOrigCb = null;
function loadYtApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!ytApiReady) {
    ytApiReady = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      let settled = false;
      const fail = () => {
        if (settled) return; settled = true;
        clearTimeout(to); s.remove(); ytApiReady = null;
        reject(new Error('yt_offline'));
      };
      const to = setTimeout(fail, 6000);
      if (!ytOrigCb) ytOrigCb = window.onYouTubeIframeAPIReady || null;
      window.onYouTubeIframeAPIReady = () => {
        if (settled) return; settled = true;
        clearTimeout(to); ytOrigCb?.(); resolve(window.YT);
      };
      s.src = 'https://www.youtube.com/iframe_api';
      s.async = true;
      s.onerror = fail;
      document.head.appendChild(s);
    });
  }
  return ytApiReady;
}

class QuizView extends WinterPanel {
  start(s) {
    this.box.className = 'quiz'; this.key = ''; this.ytId = ''; this.ytPlayer = null; this.ytGen = 0; this.ytFailed = false; this.ytPlayTimer = 0;
    this.state(s);
  }
  stopVideo() {
    this.ytGen++;
    clearTimeout(this.ytPlayTimer); this.ytPlayTimer = 0;
    if (this.ytPlayer) { try { this.ytPlayer.destroy(); } catch {} this.ytPlayer = null; }
    this.ytId = ''; this.ytFailed = false;
    Sound.setVideoMute(false);
  }
  onPause(on) {
    if (!this.ytPlayer) return;
    try { on ? this.ytPlayer.pauseVideo?.() : this.ytPlayer.playVideo?.(); } catch {}
  }
  onMute(muted) {
    if (!this.ytPlayer) return;
    try { muted ? this.ytPlayer.mute?.() : this.ytPlayer.unMute?.(); } catch {}
  }
  close() { super.close(); this.stopVideo(); }
  over(s) { this.stopVideo(); super.over(s); }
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
    this.key = key; super.close(); this.s = s;
    if (s.phase === 'question') this.ask(s); else if (s.phase === 'reveal') this.reveal(s);
    else if (s.phase === 'countdown') { this.stopVideo(); this.box.innerHTML = `<div class="q-wait">${this.faces(s)}</div>`; }
  }
  faces(s, extra = () => '') { return s.people.map(p => `<div class="face ${s.scores ? 't' + p.team : 'solo'}" data-id="${p.id}">${avatarImg(p)}<span>${esc(p.name)}</span>${extra(p)}</div>`).join(''); }
  head(s) { return `<header><span class="topic">${esc(s.topic)}</span><span class="num">Pregunta ${s.round + 1} de ${s.total}${s.double ? '<span class="double-pill">⭐ ¡VALE DOBLE!</span>' : ''}</span><span class="tps">${this.teams(s.scores)}</span></header>`; }
  ytHtml(v, revealed) {
    if (!v || !v.id) return '';
    if (typeof MINI !== 'undefined' && MINI) {
      return `<div class="q-yt mini-yt"><div class="yt-err"><span>${v.mode === 'audio' ? '🎵' : '📺'}</span><b>${v.mode === 'audio' ? 'Canción sonando en la tele' : 'Vídeo en la tele'}</b><small>Mira la pantalla principal</small></div></div>`;
    }
    const audioVeil = v.mode === 'audio'
      ? `<div class="yt-veil"><div class="yt-vinyl"><span>🎵</span></div><div class="yt-eq"><i></i><i></i><i></i><i></i><i></i></div><b>Escucha en la tele…</b><small>El vídeo se destapa al revelar</small></div>`
      : '';
    const topMask = v.mode === 'video' ? '<div class="yt-topmask"><span class="yt-badge">📺 Vídeo de YouTube</span></div>' : '';
    const refTag = v.mode === 'reveal' ? '<span class="yt-reftag">▶ Referencia YouTube</span>' : '';
    return `<div class="q-yt ${v.mode || 'video'}${revealed ? ' open-yt' : ''}"><div class="yt-mount"></div>${topMask}${audioVeil}${refTag}<button type="button" class="yt-unblock" hidden>▶ Toca para activar el sonido</button></div>`;
  }
  showYtFallback() {
    this.ytFailed = true;
    clearTimeout(this.ytPlayTimer); this.ytPlayTimer = 0;
    const wrap = this.box.querySelector('.q-yt');
    if (wrap) wrap.innerHTML = '<div class="yt-err"><span>📺</span><b>Vídeo no disponible ahora</b><small>Responde usando el enunciado</small></div>';
    if (this.ytPlayer) { try { this.ytPlayer.destroy(); } catch {} this.ytPlayer = null; }
    this.ytId = ''; Sound.setVideoMute(false);
  }
  bindVideo(v) {
    if (typeof MINI !== 'undefined' && MINI) return;
    const mount = this.box.querySelector('.yt-mount');
    if (!mount || !v?.id) return;
    const gen = ++this.ytGen;
    this.ytId = v.id; this.ytFailed = false;
    Sound.setVideoMute(true);
    loadYtApi().then(YT => {
      if (gen !== this.ytGen || !mount.isConnected) return;
      let started = false;
      const unblockBtn = () => this.box.querySelector('.yt-unblock');
      this.ytPlayer = new YT.Player(mount, {
        width: '100%', height: '100%', videoId: v.id,
        playerVars: {
          autoplay: 1, start: Math.max(0, v.start | 0), mute: Sound.muted ? 1 : 0,
          rel: 0, modestbranding: 1, iv_load_policy: 3, playsinline: 1, origin: location.origin,
        },
        events: {
          onReady: e => {
            if (gen !== this.ytGen) { try { e.target.destroy(); } catch {} return; }
            const iframe = e.target.getIframe?.();
            if (iframe) iframe.className = 'yt-if';
            if (window.gamePaused) { try { e.target.pauseVideo(); } catch {} return; }
            try { e.target.playVideo(); } catch {}
            // Si el navegador bloqueó el autoplay con sonido, ofrecemos botón táctil inmediato para desbloquearlo.
            clearTimeout(this.ytPlayTimer);
            this.ytPlayTimer = setTimeout(() => {
              if (gen !== this.ytGen || started || window.gamePaused) return;
              const btn = unblockBtn();
              if (btn) {
                btn.hidden = false;
                btn.onclick = () => {
                  btn.hidden = true;
                  try { Sound.unlock(); if (!Sound.muted) e.target.unMute(); e.target.playVideo(); } catch {}
                };
              }
            }, 1400);
          },
          onStateChange: e => {
            if (gen !== this.ytGen) return;
            if (e.data === YT.PlayerState.PLAYING || e.data === YT.PlayerState.BUFFERING) {
              started = true;
              clearTimeout(this.ytPlayTimer);
              const btn = unblockBtn(); if (btn) btn.hidden = true;
            }
          },
          onError: () => { if (gen === this.ytGen) this.showYtFallback(); },
        },
      });
    }).catch(() => { if (gen === this.ytGen) this.showYtFallback(); });
  }
  body(s, revealed = false) {
    const hasYt = !!(s.video && s.video.id);
    const yt = hasYt ? this.ytHtml(s.video, revealed) : '';
    return `<div class="q ${s.text.length > 70 ? 'long' : ''}${hasYt ? ' has-yt' : ''}">${yt}<div class="q-copy">${s.big ? `<div class="emo">${esc(s.big)}</div>` : ''}<h1>${esc(s.text)}</h1><p class="fact"></p><div class="q-fast" hidden></div></div></div>`;
  }
  ask(s, silent = false) {
    this.stopVideo();
    this.box.innerHTML = this.head(s) + this.body(s, false) + `<div class="time"><i></i></div><div class="opts n${s.options.length}">${s.options.map((o, i) => { const st = optionStyle(i, s.options.length); return `<div class="opt" style="--c:${st.color}"><i class="opt-bar"></i>${st.icon}<span>${esc(o)}</span><b class="opt-pct"></b><em></em></div>`; }).join('')}</div><footer>${this.faces(s, () => '<i class="bet-pill">⚡×2</i><u>✓</u>')}</footer>`;
    if (s.video) this.bindVideo(s.video);
    if (silent) return;
    const open = () => { this.box.classList.add('open'); Sound.pop(); this.bar(this.box.querySelector('.time i'), s.openAt, s.closeAt); };
    this.box.classList.remove('open', 'done');
    if (viewNow() >= s.openAt) open(); else { Sound.bell(880, 0, 0.12); this.later(s.openAt, open); }
    if (s.double && s.video?.mode !== 'audio') Sound.say('¡Última pregunta! ¡Vale doble!', { priority: true });
    for (let n = 3; n > 0; n--) if (s.closeAt - n * 1000 > viewNow()) this.later(s.closeAt - n * 1000, () => Sound.tickHot());
    s.answered.forEach(id => this.mark(id));
    (s.bets || []).forEach(id => this.markBet(id));
  }
  mark(id) { this.box.querySelector(`.face[data-id="${id}"]`)?.classList.add('in'); }
  markBet(id) { this.box.querySelector(`.face[data-id="${id}"]`)?.classList.add('bet'); }
  event(e) {
    if (e.type === 'answered') { this.mark(e.id); Sound.pop(); }
    else if (e.type === 'bet') { this.markBet(e.id); Sound.streak(2); }
  }
  reveal(s) {
    if (!this.box.querySelector('.opts')) this.ask(s, true); // la tele se recargó justo ahora
    super.close(); this.box.classList.add('open', 'done');
    this.box.querySelector('.time i').getAnimations().forEach(a => a.pause());
    const existingYt = this.box.querySelector('.q-yt');
    if (s.video && existingYt && this.ytId === s.video.id) {
      existingYt.classList.add('open-yt');
    } else if (s.video && s.video.id && !this.ytFailed && !existingYt) {
      const qBox = this.box.querySelector('.q');
      if (qBox) {
        qBox.classList.add('has-yt');
        qBox.insertAdjacentHTML('afterbegin', this.ytHtml(s.video, true));
        this.bindVideo(s.video);
      }
    } else if (!s.video) {
      this.stopVideo();
    }
    const who = new Map(s.people.map(p => [p.id, p]));
    const totVotes = s.votes.reduce((a, v) => a + v.length, 0);
    this.box.querySelectorAll('.opt').forEach((el, i) => {
      el.classList.toggle('good', i === s.correct);
      const cnt = s.votes[i].length;
      const pct = totVotes ? Math.round((cnt / totVotes) * 100) : 0;
      const bar = el.querySelector('.opt-bar');
      if (bar) bar.style.width = `${pct}%`;
      const pctEl = el.querySelector('.opt-pct');
      if (pctEl) pctEl.textContent = totVotes ? `${pct}%` : '';
      el.querySelector('em').innerHTML = s.votes[i].slice(0, 10).map(id => who.has(id) ? avatarImg(who.get(id)) : '').join('');
    });
    this.box.querySelector('.fact').textContent = s.fact;
    const fastEl = this.box.querySelector('.q-fast');
    if (fastEl) {
      if (s.fastest) {
        fastEl.hidden = false;
        fastEl.textContent = `⚡ Más rápido: ${s.fastest.name} (${(s.fastest.ms / 1000).toFixed(1).replace('.', ',')} s)`;
      } else fastEl.hidden = true;
    }
    this.box.querySelector('.tps').innerHTML = this.teams(s.scores);
    const order = [...s.people].sort((a, b) => b.points - a.points);
    this.box.querySelector('footer').innerHTML = order.map((p, i) => {
      const delta = p.gained > 0 ? ` <b>+${p.gained}</b>` : p.gained < 0 ? ` <b class="neg">${p.gained}</b>` : '';
      return `<div class="face ${s.scores ? 't' + p.team : 'solo'} ${p.gained > 0 ? 'won' : ''}${p.bet ? ' bet' : ''}">${avatarImg(p)}<span>${i + 1}. ${esc(p.name)}</span>${p.bet ? '<i class="bet-pill">⚡×2</i>' : ''}${p.streak >= 2 ? `<span class="streak">🔥${p.streak}</span>` : ''}<small>${p.points}${delta}</small></div>`;
    }).join('');
    const maxStreak = Math.max(0, ...s.people.filter(p => p.gained > 0).map(p => p.streak || 0));
    if (s.allRight) {
      Sound.gold();
      if (!s.video) Sound.say('¡Pleno del salón!', { rate: 1.08 });
    } else if (s.noneRight) {
      Sound.wrong();
      if (!s.video) Sound.say('¡Uf, no la acertó nadie!', { rate: 1.05 });
    } else if (maxStreak >= 3) Sound.streak(maxStreak);
    else s.votes[s.correct].length ? Sound.good() : Sound.wrong();
  }
}
