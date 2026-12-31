// ADIVINA LA CANCIÓN en la tele: Fase 1 (solo karaoke sin voz) -> Fase 2 (con letra) -> Revelación con videoclip.
class SongView extends WinterPanel {
  start(s) {
    this.box.className = 'quiz song';
    this.key = '';
    this.ytId = '';
    this.ytPlayer = null;
    this.ytReady = false;
    this.ytGen = 0;
    this.ytFailed = false;
    this.ytPlayTimer = 0;
    this.lastRound = -1;
    Sound.setVideoMute(true);
    this.state(s);
  }

  stopVideo(keepMute = false) {
    this.ytGen++;
    clearTimeout(this.ytPlayTimer);
    this.ytPlayTimer = 0;
    if (this.ytPlayer) { try { this.ytPlayer.destroy(); } catch {} this.ytPlayer = null; }
    this.ytId = '';
    this.ytReady = false;
    this.ytFailed = false;
    if (!keepMute) Sound.setVideoMute(false);
  }

  onPause(on) {
    if (!this.ytPlayer || !this.ytReady) return;
    try { on ? this.ytPlayer.pauseVideo?.() : this.ytPlayer.playVideo?.(); } catch {}
  }

  onMute(muted) {
    if (!this.ytPlayer || !this.ytReady) return;
    try { muted ? this.ytPlayer.mute?.() : this.ytPlayer.unMute?.(); } catch {}
  }

  close() { super.close(); this.stopVideo(false); }
  over(s) { this.stopVideo(false); super.over(s); }

  state(s) {
    const key = `${s.phase}:${s.round}`;
    if (key === this.key) {
      this.s = s;
      if (s.phase === 'karaoke' || s.phase === 'vocal' || s.phase === 'countdown') {
        const alive = new Set(s.people.map(p => p.id));
        this.box.querySelectorAll('.face[data-id]').forEach(el => { if (!alive.has(el.dataset.id)) el.remove(); });
        const tps = this.box.querySelector('.tps');
        if (tps) tps.innerHTML = this.teams(s.scores);
      }
      return;
    }
    this.key = key;
    super.close();
    this.s = s;
    if (s.phase === 'karaoke') this.askKaraoke(s);
    else if (s.phase === 'vocal') this.enterVocal(s);
    else if (s.phase === 'reveal') this.reveal(s);
    else if (s.phase === 'countdown') {
      this.stopVideo(true);
      this.box.innerHTML = `<div class="q-wait">${this.faces(s)}</div>`;
    }
  }

  faces(s, extra = () => '') {
    return s.people.map(p => `<div class="face ${s.scores ? 't' + p.team : 'solo'}" data-id="${p.id}">${avatarImg(p)}<span>${esc(p.name)}</span>${extra(p)}</div>`).join('');
  }

  head(s) {
    return `<header><span class="topic">${esc(s.topic)}</span><span class="num">Canción ${s.round + 1} de ${s.total}${s.double ? '<span class="double-pill">⭐ ¡VALE DOBLE!</span>' : ''}</span><span class="tps">${this.teams(s.scores)}</span></header>`;
  }

  stepper(phase) {
    const kCls = phase === 'karaoke' ? 'on' : 'past';
    const vCls = phase === 'vocal' ? 'on' : phase === 'reveal' ? 'past' : '';
    const rCls = phase === 'reveal' ? 'on' : '';
    return `<div class="s-steps"><span class="st k ${kCls}">🎹 1. Solo karaoke</span><i>›</i><span class="st v ${vCls}">🎤 2. Con letra</span><i>›</i><span class="st r ${rCls}">🎬 3. Videoclip</span></div>`;
  }

  ytHtml(mode) {
    if (typeof MINI !== 'undefined' && MINI) {
      const lbl = mode === 'karaoke' ? 'Solo karaoke sonando en la tele' : 'Canción con letra en la tele';
      return `<div class="q-yt mini-yt"><div class="yt-err"><span>${mode === 'karaoke' ? '🎹' : '🎤'}</span><b>${lbl}</b><small>Mira la pantalla principal</small></div></div>`;
    }
    const isK = mode === 'karaoke';
    const openCls = mode === 'reveal' ? ' open-yt' : '';
    return `<div class="q-yt song-yt mode-${mode}${openCls}"><div class="yt-mount"></div><div class="yt-veil"><div class="yt-vinyl"><span>${isK ? '🎹' : '🎤'}</span></div><div class="yt-eq"><i></i><i></i><i></i><i></i><i></i></div><b>${isK ? 'Solo karaoke (sin voz)' : '¡Ahora con letra!'}</b><small>${isK ? 'Acertar aquí da hasta 1.400 pts' : 'Escucha la voz original'}</small></div><button type="button" class="yt-unblock" hidden>▶ Toca para activar el sonido</button></div>`;
  }

  showYtFallback() {
    this.ytFailed = true;
    clearTimeout(this.ytPlayTimer);
    this.ytPlayTimer = 0;
    const wrap = this.box.querySelector('.q-yt');
    if (wrap) wrap.innerHTML = '<div class="yt-err"><span>🎵</span><b>Audio no disponible ahora</b><small>Comprueba la conexión de la tele</small></div>';
    if (this.ytPlayer) { try { this.ytPlayer.destroy(); } catch {} this.ytPlayer = null; }
    this.ytId = '';
    this.ytReady = false;
  }

  playVideo(v, mode) {
    if (typeof MINI !== 'undefined' && MINI) return;
    if (!v?.id) return;
    Sound.setVideoMute(true);
    const wrap = this.box.querySelector('.q-yt');
    if (wrap) {
      wrap.classList.remove('mode-karaoke', 'mode-vocal', 'mode-reveal');
      wrap.classList.add('mode-' + mode);
      wrap.classList.toggle('open-yt', mode === 'reveal');
      const vIcon = wrap.querySelector('.yt-vinyl span');
      const vTitle = wrap.querySelector('.yt-veil b');
      const vSub = wrap.querySelector('.yt-veil small');
      if (vIcon) vIcon.textContent = mode === 'karaoke' ? '🎹' : '🎤';
      if (vTitle) vTitle.textContent = mode === 'karaoke' ? 'Solo karaoke (sin voz)' : '¡Ahora con letra!';
      if (vSub) vSub.textContent = mode === 'karaoke' ? 'Acertar aquí da hasta 1.400 pts' : 'Escucha la voz original';
    }

    // Si ya tenemos el reproductor montado y listo, cambiamos de vídeo al instante sin recrear el iframe.
    if (this.ytPlayer && this.ytReady && !this.ytFailed) {
      if (this.ytId === v.id) {
        if (!window.gamePaused) { try { this.ytPlayer.playVideo(); } catch {} }
        return;
      }
      this.ytId = v.id;
      try {
        this.ytPlayer.loadVideoById({ videoId: v.id, startSeconds: Math.max(0, v.start | 0) });
        if (Sound.muted) this.ytPlayer.mute(); else this.ytPlayer.unMute();
        if (window.gamePaused) this.ytPlayer.pauseVideo();
        return;
      } catch {}
    }

    const mount = this.box.querySelector('.yt-mount');
    if (!mount) return;
    const gen = ++this.ytGen;
    this.ytId = v.id;
    this.ytReady = false;
    this.ytFailed = false;
    loadYtApi().then(YT => {
      if (gen !== this.ytGen || !mount.isConnected) return;
      let started = false;
      const unblockBtn = () => this.box.querySelector('.yt-unblock');
      this.ytPlayer = new YT.Player(mount, {
        width: '100%',
        height: '100%',
        videoId: v.id,
        playerVars: {
          autoplay: 1,
          start: Math.max(0, v.start | 0),
          mute: Sound.muted ? 1 : 0,
          rel: 0,
          modestbranding: 1,
          iv_load_policy: 3,
          playsinline: 1,
          origin: location.origin,
        },
        events: {
          onReady: e => {
            if (gen !== this.ytGen) { try { e.target.destroy(); } catch {} return; }
            this.ytReady = true;
            const iframe = e.target.getIframe?.();
            if (iframe) iframe.className = 'yt-if';
            if (window.gamePaused) { try { e.target.pauseVideo(); } catch {} return; }
            try { e.target.playVideo(); } catch {}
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
              const btn = unblockBtn();
              if (btn) btn.hidden = true;
            }
          },
          onError: () => { if (gen === this.ytGen) this.showYtFallback(); },
        },
      });
    }).catch(() => { if (gen === this.ytGen) this.showYtFallback(); });
  }

  buildStageHtml(s, mode) {
    const isK = mode === 'karaoke';
    const headline = isK ? '🎹 ¿Qué canción suena?' : '🎤 ¡Ahora con letra!';
    const sub = isK
      ? 'Fase 1: solo karaoke sin voz · ¡Acierta ya para bonus!'
      : `Fase 2: versión cantada${s.year ? ` · Año ${s.year}` : ''}`;
    const optsHtml = s.options.map((o, i) => {
      const st = optionStyle(i, s.options.length);
      return `<div class="opt song-opt" style="--c:${st.color}"><i class="opt-bar"></i>${st.icon}<span class="s-opt-txt"><b>${esc(o.title)}</b><small>${esc(o.artist)}</small></span><b class="opt-pct"></b><em></em></div>`;
    }).join('');
    return this.head(s)
      + this.stepper(mode)
      + `<div class="q has-yt song-hero mode-${mode}">${this.ytHtml(mode)}<div class="q-copy"><div class="s-badge ${mode}">${isK ? '⚡ HASTA 1.400 PTS EN KARAOKE' : '🎵 VERSIÓN CON VOZ · HASTA 850 PTS'}</div><h1 class="s-title">${headline}</h1><p class="s-sub">${sub}</p><p class="fact"></p><div class="s-meta-row"><div class="q-fast" hidden></div><div class="s-skip-pill" hidden></div></div></div></div>`
      + `<div class="time song-time mode-${mode}"><i></i></div>`
      + `<div class="opts n${s.options.length}">${optsHtml}</div>`
      + `<footer>${this.faces(s, () => '<i class="bet-pill">⚡×2</i><i class="st-pill"></i><u>✓</u>')}</footer>`;
  }

  askKaraoke(s, silent = false) {
    this.stopVideo(true);
    this.lastRound = s.round;
    this.box.className = 'quiz song phase-karaoke';
    this.box.innerHTML = this.buildStageHtml(s, 'karaoke');
    if (s.video) this.playVideo(s.video, 'karaoke');
    if (silent) return;
    const open = () => {
      this.box.classList.add('open');
      Sound.pop();
      const bar = this.box.querySelector('.time i');
      if (bar) this.bar(bar, s.openAt, s.vocalAt);
    };
    if (viewNow() >= s.openAt) open();
    else {
      Sound.bell(880, 0, 0.12);
      this.later(s.openAt, open);
    }
    (s.answered || []).forEach(a => this.markAnswered(a.id, a.stage));
    (s.bets || []).forEach(id => this.markBet(id));
    if (s.wantVocal?.length) this.updateSkipPill(s.wantVocal.length, s.undecidedCount || s.wantVocal.length);
  }

  enterVocal(s) {
    const sameRound = this.lastRound === s.round && !!this.box.querySelector('.opts');
    if (!sameRound) {
      this.stopVideo(true);
      this.lastRound = s.round;
      this.box.innerHTML = this.buildStageHtml(s, 'vocal');
    } else {
      const steps = this.box.querySelector('.s-steps');
      if (steps) steps.outerHTML = this.stepper('vocal');
      const hero = this.box.querySelector('.song-hero');
      if (hero) { hero.classList.remove('mode-karaoke'); hero.classList.add('mode-vocal'); }
      const badge = this.box.querySelector('.s-badge');
      if (badge) { badge.className = 's-badge vocal'; badge.textContent = '🎵 VERSIÓN CON VOZ · HASTA 850 PTS'; }
      const h1 = this.box.querySelector('.s-title');
      if (h1) h1.textContent = '🎤 ¡Ahora con letra!';
      const sub = this.box.querySelector('.s-sub');
      if (sub) sub.textContent = `Fase 2: versión cantada${s.year ? ` · Año ${s.year}` : ''}`;
      const skip = this.box.querySelector('.s-skip-pill');
      if (skip) skip.hidden = true;
      const tWrap = this.box.querySelector('.song-time');
      if (tWrap) { tWrap.classList.remove('mode-karaoke'); tWrap.classList.add('mode-vocal'); }
    }
    this.box.className = 'quiz song open phase-vocal';
    if (s.video) this.playVideo(s.video, 'vocal');
    const bar = this.box.querySelector('.time i');
    if (bar) {
      bar.getAnimations().forEach(a => a.cancel());
      this.bar(bar, s.vocalAt, s.closeAt);
    }
    Sound.bell(740, 0, 0.14);
    for (let n = 3; n > 0; n--) {
      if (s.closeAt - n * 1000 > viewNow()) this.later(s.closeAt - n * 1000, () => Sound.tickHot());
    }
    (s.answered || []).forEach(a => this.markAnswered(a.id, a.stage));
    (s.bets || []).forEach(id => this.markBet(id));
  }

  markAnswered(id, stage) {
    const el = this.box.querySelector(`.face[data-id="${id}"]`);
    if (!el) return;
    el.classList.add('in');
    const st = el.querySelector('.st-pill');
    if (st && stage) {
      st.textContent = stage === 'karaoke' ? '🎹' : '🎤';
      st.classList.add('on', stage);
    }
  }

  markBet(id) {
    this.box.querySelector(`.face[data-id="${id}"]`)?.classList.add('bet');
  }

  updateSkipPill(count, needed) {
    const el = this.box.querySelector('.s-skip-pill');
    if (!el) return;
    if (count > 0 && needed > 0) {
      el.hidden = false;
      el.textContent = `⏭ Piden letra: ${count}/${needed}`;
    } else {
      el.hidden = true;
    }
  }

  event(e) {
    if (e.type === 'answered') {
      this.markAnswered(e.id, e.stage);
      Sound.pop();
    } else if (e.type === 'bet') {
      this.markBet(e.id);
      Sound.streak(2);
    } else if (e.type === 'wantVocal') {
      this.updateSkipPill(e.count, e.needed);
      Sound.tick();
    }
  }

  reveal(s) {
    if (this.lastRound !== s.round || !this.box.querySelector('.opts')) {
      this.askKaraoke(s, true);
    }
    super.close();
    this.box.className = 'quiz song open done phase-reveal';
    this.box.querySelector('.time i')?.getAnimations().forEach(a => a.pause());

    const steps = this.box.querySelector('.s-steps');
    if (steps) steps.outerHTML = this.stepper('reveal');
    const hero = this.box.querySelector('.song-hero');
    if (hero) { hero.classList.remove('mode-karaoke', 'mode-vocal'); hero.classList.add('mode-reveal'); }
    const badge = this.box.querySelector('.s-badge');
    if (badge) {
      badge.className = 's-badge reveal';
      badge.textContent = s.karaokeCount > 0
        ? `🎹 ¡${s.karaokeCount} ${s.karaokeCount === 1 ? 'acertó' : 'acertaron'} en solo karaoke!`
        : '🎬 VIDEOCLIP ORIGINAL';
    }
    const h1 = this.box.querySelector('.s-title');
    if (h1) h1.textContent = `«${s.title}»`;
    const sub = this.box.querySelector('.s-sub');
    if (sub) sub.textContent = `${s.artist}${s.year ? ` · ${s.year}` : ''}`;
    const skip = this.box.querySelector('.s-skip-pill');
    if (skip) skip.hidden = true;

    if (s.video) this.playVideo(s.video, 'reveal');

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

    const factEl = this.box.querySelector('.fact');
    if (factEl) factEl.textContent = s.fact || '';
    const fastEl = this.box.querySelector('.q-fast');
    if (fastEl) {
      if (s.fastest) {
        fastEl.hidden = false;
        const stTag = s.fastest.stage === 'karaoke' ? '🎹 karaoke' : '🎤 con letra';
        fastEl.textContent = `⚡ Más rápido: ${s.fastest.name} (${stTag} · ${(s.fastest.ms / 1000).toFixed(1).replace('.', ',')} s)`;
      } else {
        fastEl.hidden = true;
      }
    }

    const tps = this.box.querySelector('.tps');
    if (tps) tps.innerHTML = this.teams(s.scores);

    const order = [...s.people].sort((a, b) => b.points - a.points);
    const footer = this.box.querySelector('footer');
    if (footer) {
      footer.innerHTML = order.map((p, i) => {
        const delta = p.gained > 0 ? ` <b>+${p.gained}</b>` : p.gained < 0 ? ` <b class="neg">${p.gained}</b>` : '';
        const stBadge = p.gained > 0 && p.stage ? `<i class="st-pill on ${p.stage}">${p.stage === 'karaoke' ? '🎹' : '🎤'}</i>` : '';
        return `<div class="face ${s.scores ? 't' + p.team : 'solo'} ${p.gained > 0 ? 'won' : ''}${p.bet ? ' bet' : ''}">${avatarImg(p)}<span>${i + 1}. ${esc(p.name)}</span>${stBadge}${p.bet ? '<i class="bet-pill">⚡×2</i>' : ''}${p.streak >= 2 ? `<span class="streak">🔥${p.streak}</span>` : ''}<small>${p.points}${delta}</small></div>`;
      }).join('');
    }

    const maxStreak = Math.max(0, ...s.people.filter(p => p.gained > 0).map(p => p.streak || 0));
    if (s.allRight) Sound.gold();
    else if (s.noneRight) Sound.wrong();
    else if (maxStreak >= 3) Sound.streak(maxStreak);
    else s.votes[s.correct].length ? Sound.good() : Sound.wrong();
  }
}
