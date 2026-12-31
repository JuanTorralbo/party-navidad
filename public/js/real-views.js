// Vistas de tele para los 6 minijuegos interactivos con la vida real:
// Bandeja de nieve, Busca el color, ¡Sopla el regalo!, Ritmo y zambomba, Estatuas de hielo y El camarero navideño.

function drawPrepBadge(x, W, u, s, y = 128 * u) {
  if (s.phase !== 'prep') return;
  const label = `📱 Preparando móviles… ${s.ready || 0}/${s.readyTotal || 0} listos`;
  const bw = Math.min(W * 0.86, 820 * u), bh = 74 * u, bx = (W - bw) / 2;
  x.fillStyle = 'rgba(14,34,78,.92)';
  x.strokeStyle = '#57e38d'; x.lineWidth = 4 * u;
  x.beginPath(); x.roundRect(bx, y, bw, bh, 24 * u); x.fill(); x.stroke();
  outlined(x, label, W / 2, y + bh * 0.53, 31 * u, '#b8ffd0', 1, bw - 36 * u);
}

function syncPrepSkip(s) {
  const box = $('panel'); if (!box || MINI) return;
  const want = s?.phase === 'prep';
  const cur = $('realPrepGo');
  if (want && !cur) {
    box.className = '';
    box.innerHTML = `<button id="realPrepGo" type="button" class="btn" style="position:absolute;left:50%;top:21.5vh;transform:translateX(-50%);pointer-events:auto;font-size:clamp(18px,2.2vh,28px);padding:1.1vh 2.4vw;box-shadow:0 8px 24px rgba(0,0,0,.45)">▶ Empezar ya</button>`;
    $('realPrepGo').onclick = () => { $('realPrepGo').disabled = true; socket.emit('host:input', { type: 'begin' }); };
  } else if (!want && cur) {
    box.innerHTML = '';
  }
}

const _avatarCoinCache = new Map();
function drawAvatarCoin(x, cx, cy, r, p, mood = 'ok') {
  const k = Stage.k || 1, key = `${p.look}|${p.color}|${mood}|${Math.round(r * k)}`;
  let sp = _avatarCoinCache.get(key);
  if (!sp) {
    if (_avatarCoinCache.size > 120) _avatarCoinCache.clear();
    const s = r * 2.3;
    sp = layer(s, s, k, c => {
      const mid = s / 2;
      c.beginPath(); c.arc(mid, mid, r, 0, TAU); c.fillStyle = runnerColor(p.color); c.fill();
      c.save(); c.clip();
      c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(mid - r, mid - r, r * 2, r);
      c.translate(mid, mid + r * 0.22); c.scale(r * 0.56, r * 0.56);
      drawHead(c, p.look, mood);
      c.restore();
      c.strokeStyle = '#fff'; c.lineWidth = Math.max(2, r * 0.12);
      c.beginPath(); c.arc(mid, mid, r, 0, TAU); c.stroke();
    });
    _avatarCoinCache.set(key, sp);
  }
  const s = r * 2.3;
  x.drawImage(sp, cx - s / 2, cy - s / 2, s, s);
}

// 1) BANDEJA DE NIEVE: personajes sujetando su bandeja en el paisaje nevado mientras cae nieve y los saboteadores atacan.
class SnowTrayView extends WinterPanel {
  start(s) { this.s = s; this.fx = []; this.done = false; this.smooth = new Map(); this.lastPos = new Map(); $('panel').innerHTML = ''; $('panel').className = ''; syncPrepSkip(s); }
  state(s) {
    const prev = this.s?.phase; this.s = s; syncPrepSkip(s);
    if (prev !== s.phase && s.phase === 'switch') { Sound.say('¡Cambio de papeles!', { priority: true }); Stage.flash('#ffd166', 0.2); }
  }
  event(e) {
    const t = performance.now();
    if (e.type === 'wind') {
      this.fx.push({ kind: 'wind', to: e.to, text: `💨 ${e.name}${e.toName ? ` → ${e.toName}` : ''}`, at: t });
      Stage.shake(0.28);
      const pt = this.lastPos?.get(e.to);
      if (pt) Stage.burst(pt.cx, pt.cy, ['#a8e8ff', '#ffffff'], 12, 4.5);
      Sound.alert();
    } else if (e.type === 'scare') {
      this.fx.push({ kind: 'scare', to: e.to, text: `👻 ${e.name}${e.toName ? ` → ${e.toName}` : ''}`, at: t });
      Stage.shake(0.22);
      Sound.pop();
    } else if (e.type === 'spill') {
      this.fx.push({ kind: 'spill', to: e.id, at: t });
      Stage.shake(0.45);
      const pt = this.lastPos?.get(e.id);
      if (pt) Stage.burst(pt.cx, pt.cy - 10 * this.u, ['#e8f6ff', '#ffffff', '#b8dcff'], 18, 310);
      Sound.splat();
    } else if (e.type === 'gold') {
      Stage.flash('#ffd166', 0.22);
      Sound.gold(); Sound.say('¡Nieve dorada por dos!', { priority: true });
    } else if (e.type === 'challenge') Sound.bell(784, 0, 0.14);
  }
  over(s) { super.over(s); this.s = { ...this.s, ...s, phase: 'finished' }; this.done = true; syncPrepSkip(null); }
  frame(x, dt) {
    this.drawBg(x, dt);
    const { W, H, u, k, s } = this; if (!s) return;
    const t = viewNow(), now = performance.now();
    const carriers = s.people.filter(p => p.role === 'carrier');
    const saboteurs = s.people.filter(p => p.role === 'saboteur');
    const left = s.phase === 'playing' || s.phase === 'switch' || s.phase === 'prep' ? Math.max(0, s.endAt - t) : 0;

    // Suelo nevado festivo para anclar visualmente a los personajes
    const groundY = H - 150 * u;
    x.fillStyle = 'rgba(218,236,255,.16)';
    x.beginPath(); x.ellipse(W / 2, groundY + 60 * u, W * 0.65, 110 * u, 0, 0, TAU); x.fill();

    // Banner superior (preparación, reto de saboteadores o cambio de turno)
    if (s.phase === 'prep') {
      drawPrepBadge(x, W, u, s, 124 * u);
    } else if (s.phase === 'playing' && s.challenge) {
      const bw = Math.min(W * 0.88, 1360 * u), bh = 86 * u, bx = (W - bw) / 2, by = 120 * u;
      x.fillStyle = s.gold ? 'rgba(130,86,10,.92)' : 'rgba(12,24,62,.88)';
      x.strokeStyle = s.gold ? '#ffd166' : 'rgba(255,222,150,.5)'; x.lineWidth = 4 * u;
      x.beginPath(); x.roundRect(bx, by, bw, bh, 26 * u); x.fill(); x.stroke();
      outlined(x, s.gold ? '🌟 ¡NIEVE DORADA ×2! · ' + s.challenge : `😈 Saboteadores: ${s.challenge}`, W / 2, by + bh * 0.52, 31 * u, '#ffe79e', 1, bw - 44 * u);
    } else if (s.phase === 'switch') {
      outlined(x, '🔄 ¡CAMBIO DE PAPELES!', W / 2, H * 0.36, 82 * u, '#ffd166', 1, W * 0.9);
      outlined(x, 'Ahora acumula nieve el otro bando', W / 2, H * 0.48, 42 * u, '#fff', 1, W * 0.9);
    }

    // Personajes portadores sosteniendo sus bandejas
    const pos = new Map();
    if (s.phase !== 'switch' && carriers.length) {
      const cols = carriers.length <= 4 ? carriers.length : Math.ceil(carriers.length / 2);
      const rows = Math.ceil(carriers.length / cols);
      const areaTop = rows > 1 ? 226 * u : 235 * u, areaH = H - (rows > 1 ? 330 : 355) * u;
      const cw = Math.min(580 * u, (W - 90 * u) / cols), ch = areaH / rows;
      const topAmt = Math.max(0, ...carriers.map(c => s.phase === 'finished' ? c.total : c.snow));
      carriers.forEach((p, idx) => {
        const col = idx % cols, row = idx / cols | 0;
        const cx = (W - cols * cw) / 2 + (col + 0.5) * cw;
        const baseY = areaTop + (row + (rows > 1 ? 0.80 : 0.88)) * ch;
        const scaleM = clamp(Math.min(cw * 0.24, ch * (rows > 1 ? 0.21 : 0.24)), 36 * u, (rows > 1 ? 80 : 138) * u);
        const trayY = baseY - scaleM * 2.18;
        const tw = Math.min(cw * 0.76, scaleM * 3.15);
        const targetAng = clamp(-p.gx, -0.8, 0.8) * 0.65;
        const ok = p.deg <= 13, warn = p.deg <= 24;
        const rawAmt = s.phase === 'finished' ? p.total : p.snow;
        let sm = this.smooth.get(p.id);
        if (!sm) { sm = { ang: targetAng, amt: rawAmt }; this.smooth.set(p.id, sm); }
        sm.ang = ease(sm.ang, targetAng, dt, 50);
        sm.amt = ease(sm.amt, rawAmt, dt, 70);
        const ang = sm.ang, amt = rawAmt;
        const inactive = s.phase === 'playing' && (p.active === false || p.rest);
        const isLead = topAmt > 10 && amt === topAmt;
        pos.set(p.id, { cx, cy: trayY, tw });

        // Sombra en el suelo
        oval(x, cx, baseY + 4 * u, scaleM * 0.75, scaleM * 0.16, 'rgba(6,12,30,.45)');

        // Nube nevada arriba + copos cayendo sobre la bandeja
        const cloudY = trayY - Math.min((rows > 1 ? 78 : 135) * u, ch * (rows > 1 ? 0.2 : 0.34));
        if (s.phase === 'playing' && !inactive) {
          x.save();
          const cCol = s.gold ? 'rgba(255,232,165,.34)' : 'rgba(220,238,255,.28)';
          dot(x, cx - 28 * u, cloudY + 4 * u, 26 * u, cCol);
          dot(x, cx + 28 * u, cloudY + 4 * u, 25 * u, cCol);
          dot(x, cx, cloudY - 8 * u, 32 * u, cCol);
          const fcol = s.gold ? '#ffe484' : '#ffffff';
          for (let f = 0; f < 7; f++) {
            const prog = ((now * 0.0006 + idx * 0.23 + f * 0.145) % 1);
            const fx = cx + Math.sin(now * 0.0032 + f * 2.1 + idx) * tw * 0.36;
            const fy = cloudY + prog * (trayY - cloudY - 12 * u);
            x.globalAlpha = Math.sin(prog * Math.PI) * 0.92;
            dot(x, fx, fy, (s.gold ? 5.5 : 4.2) * u, fcol);
          }
          x.restore();
        }

        // Personaje sujetando la bandeja arriba
        x.save();
        if (inactive) x.globalAlpha = 0.5;
        putBuddy(x, scaleM, k, p, cx, baseY, p.scared ? 'crouch' : 'cheer', 0, false);

        // Bandeja navideña inclinándose sobre sus manos
        x.translate(cx, trayY);
        if (p.wind) {
          x.strokeStyle = 'rgba(150,228,255,.9)'; x.lineWidth = 4.5 * u; x.lineCap = 'round';
          const shift = ((now * 0.38) % (tw * 0.5)) - tw * 0.25;
          for (let j = -1; j <= 1; j++) {
            x.beginPath();
            x.moveTo(-tw * 0.68 + shift, j * 24 * u - 14 * u);
            x.lineTo(tw * 0.38 + shift, j * 24 * u - 26 * u);
            x.stroke();
          }
        }
        x.rotate(ang);
        // Halo dorado brillante cuando cae nieve ×2
        if (s.gold && !inactive) {
          x.save();
          x.globalAlpha = 0.25 + 0.15 * Math.sin(now * 0.008 + idx);
          stamp(x, GOLD_GLOW, 0, -24 * u, tw * 1.15);
          x.restore();
        }
        // Montículo de nieve esponjosa con sombra suave
        const pile = clamp(sm.amt / 420, 0, 1) * Math.min(110 * u, ch * 0.28);
        if (pile > 4 * u) {
          x.fillStyle = s.gold ? '#fff0b2' : '#e4f0ff';
          x.beginPath();
          x.moveTo(-tw * 0.44, -8 * u);
          x.quadraticCurveTo(0, -pile * 2.0, tw * 0.44, -8 * u);
          x.closePath(); x.fill();
          x.fillStyle = s.gold ? '#fff8d8' : '#ffffff';
          x.beginPath();
          x.moveTo(-tw * 0.38, -10 * u);
          x.quadraticCurveTo(-tw * 0.06, -pile * 1.85, tw * 0.32, -10 * u);
          x.closePath(); x.fill();
        }
        // Bandeja de madera/oro + barra de estado de nivel
        x.fillStyle = '#5c3318';
        x.strokeStyle = isLead ? '#ffd166' : '#f2d39c'; x.lineWidth = (isLead ? 4.5 : 3.5) * u;
        x.beginPath(); x.roundRect(-tw * 0.52, -10 * u, tw * 1.04, 24 * u, 12 * u); x.fill(); x.stroke();
        x.fillStyle = inactive ? '#5c6680' : ok ? '#1fa85f' : warn ? '#e8a100' : '#dc2b3c';
        x.beginPath(); x.roundRect(-tw * 0.44, -4 * u, tw * 0.88, 12 * u, 6 * u); x.fill();
        x.restore();

        // Nombre + gramos debajo del personaje
        outlined(x, `${isLead ? '👑 ' : ''}${p.name}`, cx, baseY + (rows > 1 ? 20 : 26) * u, (rows > 1 ? 24 : 28) * u, runnerColor(p.color), 1, cw * 0.92);
        const sub = inactive ? `❄️ ${amt} g · ${p.rest ? '✋ ¡en la mano!' : '📵 sin señal'}` : `❄️ ${amt} g · ${p.deg}°`;
        outlined(x, sub, cx, baseY + (rows > 1 ? 46 : 58) * u, (rows > 1 ? 21 : 24) * u, inactive ? '#9fb0cf' : ok ? '#8dffb0' : warn ? '#ffd166' : '#ff8a8f', 1, cw * 0.92);
      });
    }
    this.lastPos = pos;

    // Barra inferior de saboteadores con sus avatares
    if (saboteurs.length) {
      x.fillStyle = 'rgba(8,14,38,.8)'; x.fillRect(0, H - 84 * u, W, 84 * u);
      x.strokeStyle = 'rgba(255,222,150,.22)'; x.lineWidth = 2 * u;
      x.beginPath(); x.moveTo(0, H - 84 * u); x.lineTo(W, H - 84 * u); x.stroke();
      const turnTxt = s.phase === 'prep' ? 'Preparando' : `Turno ${s.round}/${s.total}`;
      const label = `😈 Sabotean: ${saboteurs.map(p => p.name).join(' · ')}   |   ${turnTxt}`;
      const avN = Math.min(4, saboteurs.length), avW = avN * 44 * u + 40 * u;
      outlined(x, label, avW + (W - avW) / 2, H - 42 * u, 26 * u, '#dbe7fa', 1, W - avW - 44 * u);
      saboteurs.slice(0, 4).forEach((p, i) => drawAvatarCoin(x, 42 * u + i * 44 * u, H - 42 * u, 20 * u, p));
    }

    this.fx = this.fx.filter(f => now - f.at < 1200);
    for (const f of this.fx) {
      const q = (now - f.at) / 1200;
      if (f.kind === 'spill') {
        const pt = pos.get(f.to);
        if (pt && q < 0.75) {
          const p2 = q / 0.75;
          x.save(); x.globalAlpha = 1 - p2;
          for (let i = 0; i < 10; i++) {
            const a = -Math.PI + (i / 9) * Math.PI + (i % 2 ? 0.12 : -0.12);
            const dist = (24 + p2 * 115) * u;
            dot(x, pt.cx + Math.cos(a) * dist, pt.cy - 10 * u + Math.sin(a) * dist * 0.75 + p2 * p2 * 70 * u, (9 - p2 * 5) * u, '#f2f8ff');
          }
          x.restore();
        }
      } else if (f.text) {
        outlined(x, f.text, W / 2, H * 0.25 - (now - f.at) * 0.04, 42 * u, '#a8e0ff', 1 - q, W * 0.85);
      }
    }
    scoreBar(x, W, u, s.scores, this.done ? 0 : left, s.phase === 'switch' ? 'Cambio…' : '', s.phase === 'prep' || s.phase === 'switch');
    this.confetti.frame(x, dt, H);
  }
}

// 2) BUSCA EL COLOR: tarjeta luminosa de color + muestras RGB reales capturadas por cada móvil.
class ColorHuntView extends WinterPanel {
  start(s) { this.box.className = 'quiz'; this.key = ''; this.state(s); }
  state(s) {
    this.s = s;
    const key = s.phase === 'prep' ? `${s.phase}|${s.round}|${s.people.length}|${s.ready}/${s.readyTotal}` : `${s.phase}|${s.round}`;
    if (key === this.key && (s.phase === 'hunt' || s.phase === 'prep' || s.phase === 'reveal')) return;
    this.key = key; this.close();
    if (s.phase === 'prep' || s.phase === 'countdown' || !s.target) {
      const badge = s.phase === 'prep'
        ? `<div style="margin:2.5vh auto 0;display:flex;flex-direction:column;align-items:center;gap:1.6vh"><div style="padding:1.4vh 3.2vw;border-radius:999px;background:rgba(14,34,78,.92);border:3px solid #57e38d;color:#b8ffd0;font-size:3.2vh;font-weight:900;box-shadow:0 8px 24px rgba(0,0,0,.45)">📱 Preparando móviles… ${s.ready || 0}/${s.readyTotal || 0} listos</div>${MINI ? '' : '<button id="colPrepGo" type="button" class="btn" style="pointer-events:auto;font-size:2.4vh;padding:1vh 2.4vw">▶ Empezar ya</button>'}</div>`
        : '';
      this.box.innerHTML = `${badge}<div class="q-wait">${s.people.map(p => `<div class="face ${s.scores ? 't' + p.team : 'solo'} ${p.ready ? 'in' : ''}">${avatarImg(p)}<span>${esc(p.name)}</span><u>✓</u></div>`).join('')}</div>`;
      if ($('colPrepGo')) $('colPrepGo').onclick = () => { $('colPrepGo').disabled = true; socket.emit('host:input', { type: 'begin' }); };
      return;
    }
    const c = s.target, order = [...s.people].sort((a, b) => b.points - a.points);
    const light = c.id === 'blanco' || c.id === 'amarillo';
    const dark = c.id === 'negro';
    const bg = light
      ? `radial-gradient(circle at 50% 35%,${c.hex},rgba(30,38,68,.92))`
      : dark
        ? `radial-gradient(circle at 50% 35%,#2b3248,#070b18 75%)`
        : `radial-gradient(circle at 50% 35%,${c.hex}ee,rgba(8,14,40,.94))`;
    const borderCol = dark ? '#d5deea' : c.hex;
    const h1Style = light
      ? 'font-size:9vh;color:#171324;text-shadow:0 2px 0 rgba(255,255,255,.9),0 6px 20px rgba(255,255,255,.65)'
      : 'font-size:9vh;color:#fff;text-shadow:0 4px 18px rgba(0,0,0,.75)';
    const pStyle = light
      ? 'font-size:3.2vh;color:#fff;margin-top:1.4vh;text-shadow:0 2px 10px rgba(0,0,0,.85);background:rgba(12,18,40,.62);padding:.8vh 2vw;border-radius:999px'
      : 'font-size:3.2vh;color:#fff;margin-top:1.4vh;text-shadow:0 2px 10px rgba(0,0,0,.65)';
    const orb = `<div style="width:14vh;height:14vh;border-radius:50%;background:${c.hex};border:6px solid ${dark ? '#fff' : 'rgba(255,255,255,.85)'};box-shadow:0 12px 36px rgba(0,0,0,.45),inset 0 -10px 24px rgba(0,0,0,.28),inset 0 8px 18px rgba(255,255,255,.35);margin-bottom:1.6vh"></div>`;
    this.box.innerHTML = `<header><span class="topic">🎨 Busca el color</span><span class="num">Color ${s.round} de ${s.total}</span><span class="tps">${this.teams(s.scores)}</span></header>
      <div class="q" style="background:${bg};border:5px solid ${borderCol}">
        ${orb}
        <h1 style="${h1Style}">¡BUSCA ALGO ${esc(c.name)}!</h1>
        <p style="${pStyle}">${s.phase === 'reveal' ? 'Muestras encontradas en el salón' : 'Apunta con la cámara del móvil a un objeto real'}</p>
      </div>
      <div class="time"><i></i></div>
      <footer>${order.map(p => `<div class="face ${s.scores ? 't' + p.team : 'solo'} ${p.sample ? 'in won' : ''}" data-id="${p.id}">${avatarImg(p)}<span>${esc(p.name)}</span>${p.sample ? `<b style="display:inline-block;width:28px;height:28px;border-radius:50%;background:${esc(p.sample)};border:3px solid #fff"></b>` : '<u>✓</u>'}<small>${p.points}${p.gained ? ` <b>+${p.gained}</b>` : ''}</small></div>`).join('')}</footer>`;
    const bar = this.box.querySelector('.time i');
    if (s.phase === 'hunt') {
      this.bar(bar, s.from, s.until);
      for (let n = 3; n > 0; n--) if (s.until - n * 1000 > viewNow()) this.later(s.until - n * 1000, () => Sound.tickHot());
      Sound.bell(880, 0, 0.14);
      Sound.say(`¡Busca algo ${c.name.toLowerCase()}!`, { rate: 1.06, priority: true });
    } else {
      bar.style.transform = 'scaleX(0)';
      s.people.some(p => p.sample) ? Sound.good() : Sound.wrong();
    }
  }
  event(e) {
    if (e.type === 'found') {
      const el = this.box.querySelector(`.face[data-id="${e.id}"]`);
      if (el) {
        el.classList.add('in', 'won');
        const u = el.querySelector('u');
        if (u) u.outerHTML = `<b style="display:inline-block;width:28px;height:28px;border-radius:50%;background:${esc(e.rgb)};border:3px solid #fff"></b>`;
        const sm = el.querySelector('small');
        if (sm && e.points != null) sm.innerHTML = `${e.points}${e.gained ? ` <b>+${e.gained}</b>` : ''}`;
      }
      if (e.scores) {
        const tps = this.box.querySelector('.tps');
        if (tps) tps.innerHTML = this.teams(e.scores);
      }
      if (e.first) {
        const sub = this.box.querySelector('.q p');
        if (sub && e.name) sub.textContent = `⚡ ¡${e.name} lo encontró primero! (+${e.gained}) ¡Date prisa!`;
        if (e.name) Sound.say(`¡${e.name} lo encontró primero!`, { rate: 1.08 });
        const card = this.box.querySelector('.q');
        if (card) { card.classList.remove('pop'); void card.offsetWidth; card.classList.add('pop'); }
        if (typeof burstConfetti === 'function') burstConfetti();
      }
      e.first ? Sound.gold() : Sound.good();
    }
  }
}

// 3) ¡SOPLA EL REGALO!: globos 3D con personajes volando sin solaparse recogiendo estrellas y esquivando tormentas.
class BlowGiftView extends WinterPanel {
  start(s) { this.s = s; this.stateAt = viewNow(); this.fx = []; this.done = false; this.smoothY = new Map(); $('panel').innerHTML = ''; $('panel').className = ''; syncPrepSkip(s); }
  state(s) { this.s = s; this.stateAt = viewNow(); syncPrepSkip(s); }
  event(e) {
    const t = performance.now();
    if (e.type === 'hit') {
      this.fx.push({ x: e.x, y: e.y, gold: e.pts >= 25, text: e.pts > 0 ? `+${e.pts}` : `${e.pts}`, color: e.pts > 0 ? '#ffd166' : '#ff7b84', at: t });
      const topY = (!this.s?.scores && this.s?.phase !== 'prep' ? 184 : 140) * this.u, spanY = (this.H - 70 * this.u) - topY;
      const px = e.x * this.W, py = topY + e.y * spanY;
      if (e.pts < 0) {
        Stage.shake(0.55);
        Stage.flash('#ff6b7a', 0.16);
        Stage.burst(px, py, ['#ff6b7a', '#ffd166', '#9fb4e0'], 16, 5.5);
      } else {
        Stage.burst(px, py, e.pts >= 25 ? ['#ffd166', '#fff4b8', '#ffffff'] : ['#fff0b3', '#ffd166'], e.pts >= 25 ? 24 : 12, e.pts >= 25 ? 6 : 4.5);
        if (e.pts >= 25) Stage.flash('#ffd166', 0.14);
      }
      e.pts >= 25 ? Sound.gold() : e.pts > 0 ? Sound.pop() : Sound.crash();
    } else if (e.type === 'gust') {
      this.fx.push({ kind: 'gust', text: `🎁💨 ¡${e.name} soltó una ráfaga!`, color: '#a8e4ff', at: t });
      Stage.shake(0.45);
      Stage.flash('#8ce0ff', 0.18);
      Sound.alert();
      Sound.say(`¡Ráfaga de ${e.name}!`, { rate: 1.1 });
    } else if (e.type === 'rain') {
      this.fx.push({ kind: 'gust', text: '🌟 ¡LLUVIA DORADA! ¡A POR TODAS!', color: '#ffd166', at: t });
      Stage.shake(0.32);
      Stage.flash('#ffd166', 0.24);
      Sound.gold();
      Sound.say('¡Lluvia dorada!', { rate: 1.12, priority: true });
    }
  }
  over(s) { super.over(s); this.s = { ...this.s, ...s, phase: 'finished' }; this.done = true; syncPrepSkip(null); }
  frame(x, dt) {
    this.drawBg(x, dt);
    const { W, H, u, s } = this; if (!s) return;
    const t = viewNow(), now = performance.now(), left = s.phase === 'playing' || s.phase === 'prep' ? Math.max(0, s.endAt - t) : 0;
    const topY = (!s.scores && s.phase !== 'prep' ? 184 : 140) * u, botY = H - 70 * u, spanY = botY - topY;
    const age = s.phase === 'playing' ? clamp((t - (this.stateAt || t)) / 1000, 0, 0.14) : 0;

    // Estelas suaves de viento nocturno
    x.save();
    x.strokeStyle = 'rgba(180,220,255,.14)'; x.lineWidth = 2.5 * u; x.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const sx = W - (((now * (0.12 + i * 0.025) + i * 330 * u) % (W + 260 * u)) - 130 * u);
      const sy = topY + ((i * 0.17 + 0.08) % 0.85) * spanY;
      x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + (80 + i * 16) * u, sy); x.stroke();
    }
    x.restore();

    // Estrellas brillantes y nubes de tormenta (interpoladas a 60 FPS usando su velocidad)
    const sk = Math.round(u * this.k * 100);
    if (!this._storm || this._stormKey !== sk) {
      this._stormKey = sk;
      this._storm = layer(124 * u, 92 * u, this.k, c => {
        c.translate(62 * u, 48 * u);
        ball3d(c, -24 * u, 6 * u, 26 * u, '#566494', '#262e4b');
        ball3d(c, 24 * u, 6 * u, 24 * u, '#566494', '#262e4b');
        ball3d(c, 0, -8 * u, 32 * u, '#6878ad', '#2c3556');
        outlined(c, '⚡', 0, 12 * u, 38 * u, '#ffd166');
      });
      this._balloons = new Map();
    }
    for (const o of s.items || []) {
      const px = (o.x - (o.v || 0) * age) * W, py = topY + o.y * spanY;
      if (o.k === 'storm') {
        x.drawImage(this._storm, px - 62 * u, py - 48 * u, 124 * u, 92 * u);
      } else if (o.k === 'gift') {
        stamp(x, GOLD_GLOW, px, py, 92 * u);
        x.save(); x.translate(px, py); x.rotate(Math.sin(now * 0.005 + o.n) * 0.14);
        x.fillStyle = '#e6394b'; x.strokeStyle = '#fff4cc'; x.lineWidth = 3 * u;
        x.beginPath(); x.roundRect(-24 * u, -22 * u, 48 * u, 44 * u, 8 * u); x.fill(); x.stroke();
        x.fillStyle = '#ffd166';
        x.fillRect(-5 * u, -22 * u, 10 * u, 44 * u);
        x.fillRect(-24 * u, -5 * u, 48 * u, 10 * u);
        outlined(x, '🎁', 0, -34 * u, 26 * u, '#ffe79e');
        x.restore();
      } else {
        const r = (o.k === 'gold' ? 36 : 25) * u;
        stamp(x, GOLD_GLOW, px, py, r * (o.k === 'gold' ? 2.5 : 1.5));
        x.fillStyle = o.k === 'gold' ? '#ffd166' : '#fff0b3';
        x.strokeStyle = '#fff9df'; x.lineWidth = 2.5 * u;
        x.beginPath();
        for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5 + now * 0.0022, q = i % 2 ? r * 0.46 : r; i ? x.lineTo(px + Math.cos(a) * q, py + Math.sin(a) * q) : x.moveTo(px + Math.cos(a) * q, py + Math.sin(a) * q); }
        x.closePath(); x.fill(); x.stroke();
      }
    }

    // Globos 3D bien separados horizontalmente para que nunca se pisen los nombres ni los regalos
    const n = s.people.length;
    const cols = Math.min(4, Math.max(1, n));
    const laneLeft = W * 0.11, laneRight = W * 0.41;
    const topPts = Math.max(0, ...s.people.map(p => p.points));
    s.people.forEach((p, idx) => {
      const col = idx % cols;
      const px = p.px != null ? p.px * W : (cols === 1 ? W * 0.24 : laneLeft + (col / (cols - 1)) * (laneRight - laneLeft));
      const prevY = this.smoothY.has(p.id) ? this.smoothY.get(p.id) : p.y;
      const sy = ease(prevY, p.y, dt, 48);
      this.smoothY.set(p.id, sy);
      const vy = sy - prevY;
      const bob = Math.sin(now * 0.0042 + idx * 1.4) * 5 * u, big = n <= 4 ? 1.5 : n <= 8 ? 1.25 : 1;
      const tilt = clamp(vy * 7, -0.22, 0.22) + Math.sin(now * 0.003 + idx) * 0.04;
      const py = topY + sy * spanY + bob, c = runnerColor(p.color);
      // Ondas de aire cuando sopla
      if (p.blow > 0.14) {
        x.strokeStyle = 'rgba(200,242,255,.72)'; x.lineWidth = 4 * u; x.lineCap = 'round';
        for (let j = 0; j < 2; j++) {
          const d = ((now * 0.14 + j * 24) % 48) * u;
          x.globalAlpha = 1 - d / (48 * u);
          x.beginPath(); x.arc(px, py + 62 * u + d, (14 + p.blow * 22) * u, Math.PI * 1.15, Math.PI * 1.85); x.stroke();
        }
        x.globalAlpha = 1;
      }
      x.save();
      x.translate(px, py);
      x.rotate(tilt); x.scale(big, big);
      x.globalAlpha = p.stun ? 0.5 : 1;
      // Cuerdas del globo
      x.strokeStyle = 'rgba(255,255,255,.78)'; x.lineWidth = 2.8 * u;
      x.beginPath(); x.moveTo(-11 * u, 14 * u); x.lineTo(-9 * u, 34 * u); x.moveTo(11 * u, 14 * u); x.lineTo(9 * u, 34 * u); x.stroke();
      // Globo 3D con brillo especular cacheado por color + avatar dentro
      let bal = this._balloons.get(p.color);
      if (!bal) {
        bal = layer(76 * u, 76 * u, this.k, ctx => {
          ctx.translate(38 * u, 38 * u);
          ball3d(ctx, 0, 0, 33 * u, '#ffffff', c);
          oval(ctx, -11 * u, -12 * u, 9 * u, 5 * u, 'rgba(255,255,255,.48)', -0.5);
        });
        this._balloons.set(p.color, bal);
      }
      x.drawImage(bal, -38 * u, -52 * u, 76 * u, 76 * u);
      drawAvatarCoin(x, 0, -12 * u, 17 * u, p, p.stun ? 'bad' : 'ok');
      // Caja de regalo con lazo dorado
      x.fillStyle = s.teams ? TEAM[p.team].main : '#e23a4a';
      x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 2 * u;
      x.beginPath(); x.roundRect(-17 * u, 32 * u, 34 * u, 28 * u, 5 * u); x.fill(); x.stroke();
      x.fillStyle = '#ffd166';
      x.fillRect(-3 * u, 32 * u, 6 * u, 28 * u);
      x.fillRect(-17 * u, 43 * u, 34 * u, 6 * u);
      x.restore();
      const lead = topPts > 0 && p.points === topPts;
      outlined(x, `${lead ? '👑 ' : ''}${p.name} · ${p.points}`, px, py - (58 * big + 6 * (big - 1)) * u, (n <= 8 ? 25 : 22) * u, c, 1, 175 * u);
    });

    let bfw = 0;
    for (let i = 0; i < this.fx.length; i++) if (now - this.fx[i].at < (this.fx[i].kind === 'gust' ? 1400 : 900)) this.fx[bfw++] = this.fx[i];
    this.fx.length = bfw;
    for (const f of this.fx) {
      if (f.kind === 'gust') {
        const q = (now - f.at) / 1400;
        outlined(x, f.text, W / 2, topY + 46 * u - q * 36 * u, 40 * u, f.color, 1 - q, W * 0.86);
        continue;
      }
      const q = (now - f.at) / 900, px = f.x * W, py = topY + f.y * spanY;
      if (f.gold) { x.save(); x.globalAlpha = (1 - q) * 0.75; x.strokeStyle = '#ffd166'; x.lineWidth = 5 * u; x.beginPath(); x.arc(px, py, (26 + q * 82) * u, 0, TAU); x.stroke(); x.restore(); }
      outlined(x, f.text, px, py - q * 50 * u, (f.gold ? 46 : 38) * u, f.color, 1 - q);
    }
    if (s.phase === 'prep') drawPrepBadge(x, W, u, s, 128 * u);
    else if (!s.scores) rankRow(x, W, u, s.people);
    if (s.rain && s.phase === 'playing') outlined(x, '🌟 ¡LLUVIA DORADA!', W / 2, H - 36 * u, 30 * u, '#ffd166', 0.85 + 0.15 * Math.sin(now / 120));
    scoreBar(x, W, u, s.scores, this.done ? 0 : left, '', s.phase === 'prep');
    this.confetti.frame(x, dt, H);
  }
}

// 4) RITMO Y ZAMBOMBA: escenario festivo con focos, barras luminosas y personajes bailando encima al ritmo.
class ShakeRhythmView extends WinterPanel {
  start(s) { this.s = s; this.fx = []; this.done = false; this.smoothE = new Map(); this.lastCol = new Map(); $('panel').innerHTML = ''; $('panel').className = ''; syncPrepSkip(s); }
  state(s) { this.s = s; syncPrepSkip(s); }
  event(e) {
    const t = performance.now();
    if (e.type === 'cue') {
      Stage.shake(e.cue.mega ? 0.42 : 0.24);
      Stage.flash(e.cue.color || '#ffd166', e.cue.mega ? 0.24 : 0.14);
      e.cue.id === 'freeze' ? Sound.alert() : (e.cue.id === 'double' || e.cue.mega) ? Sound.gold() : Sound.go();
      Sound.say(e.cue.label, { rate: 1.14, priority: true });
    } else if (e.type === 'foul') {
      this.fx.push({ id: e.id, text: '💥 ¡Te moviste!', color: '#ff7b84', at: t });
      Stage.shake(0.42);
      const pt = this.lastCol?.get(e.id);
      if (pt) Stage.burst(pt.cx, pt.y, ['#ff6b7a', '#ffd166'], 14, 4.8);
      Sound.wrong();
    } else if (e.type === 'up') {
      this.fx.push({ id: e.id, text: '🙌 +35', color: '#57e38d', at: t });
      const pt = this.lastCol?.get(e.id);
      if (pt) Stage.burst(pt.cx, pt.y, ['#57e38d', '#ffd166', '#ffffff'], 18, 5.4);
      Sound.clear(true);
    } else if (e.type === 'fever') {
      Stage.flash('#ffd166', 0.24);
      Stage.shake(0.32);
      Sound.gold(); Sound.say('¡Subidón grupal!', { rate: 1.14 });
    }
  }
  over(s) { super.over(s); this.s = { ...this.s, ...s, phase: 'finished' }; this.done = true; syncPrepSkip(null); }
  frame(x, dt) {
    this.drawBg(x, dt);
    const { W, H, u, k, s } = this; if (!s) return;
    const t = viewNow(), now = performance.now(), left = s.phase === 'playing' || s.phase === 'prep' ? Math.max(0, s.endAt - t) : 0;
    const cue = s.cue || { id: 'shake', label: '🥁 ¡Prepárate!', color: '#ffd166' };

    // Focos de escenario festivos desde arriba
    if (s.phase === 'playing') {
      const tint = cue.id === 'freeze' ? 'rgba(70,175,255,.12)' : cue.mega ? 'rgba(255,112,200,.16)' : cue.id === 'double' ? 'rgba(255,209,102,.13)' : cue.id === 'up' ? 'rgba(87,227,141,.11)' : 'rgba(255,215,130,.07)';
      x.save();
      for (let i = 0; i < 3; i++) {
        const bx = W * (0.2 + i * 0.3), sway = Math.sin(now * 0.0018 + i * 2) * 140 * u;
        x.fillStyle = tint;
        x.beginPath(); x.moveTo(bx, 0); x.lineTo(bx - 160 * u + sway, H); x.lineTo(bx + 160 * u + sway, H); x.closePath(); x.fill();
      }
      x.restore();
    }

    // Cartel gigante de orden o aviso de preparación
    if (s.phase === 'prep') {
      drawPrepBadge(x, W, u, s, 140 * u);
    } else {
      const pulse = 1 + Math.sin(now / 110) * 0.03;
      x.save(); x.translate(W / 2, 188 * u); x.scale(pulse, pulse);
      const bw = Math.min(W * 0.88, 920 * u), bh = 108 * u;
      x.fillStyle = cue.id === 'freeze' ? 'rgba(18,54,110,.92)' : 'rgba(18,22,58,.9)';
      x.strokeStyle = cue.color; x.lineWidth = 6 * u;
      x.beginPath(); x.roundRect(-bw / 2, -bh / 2, bw, bh, 34 * u); x.fill(); x.stroke();
      outlined(x, cue.label, 0, 4 * u, 54 * u, cue.color, 1, bw - 48 * u);
      x.restore();
      if (s.fever) {
        outlined(x, '🔥 ¡SUBIDÓN GRUPAL ×1.5!', W / 2, 266 * u, 32 * u, '#ffe066', 1, W * 0.85);
        x.save();
        for (let f = 0; f < 10; f++) {
          const prog = (now * 0.0009 + f * 0.13) % 1;
          const fx = W * (0.1 + ((f * 0.19) % 0.8)) + Math.sin(now * 0.004 + f) * 28 * u;
          const fy = H - 120 * u - prog * (H - 360 * u);
          x.globalAlpha = Math.sin(prog * Math.PI) * 0.7;
          dot(x, fx, fy, 4.5 * u, f % 2 ? '#ffd166' : '#fff5c4');
        }
        x.restore();
      }
    }

    // Ecualizador por jugador con su personaje bailando encima
    const ps = s.people, n = ps.length, pad = 60 * u, gap = (n >= 12 ? 14 : 26) * u;
    const colW = Math.min(210 * u, (W - pad * 2 - gap * Math.max(0, n - 1)) / Math.max(1, n));
    const totalW = n * colW + Math.max(0, n - 1) * gap, startX = (W - totalW) / 2;
    const baseY = H - 102 * u, maxH = H - 460 * u;
    const nameFs = clamp(colW * (n >= 8 ? 0.24 : 0.22), 14 * u, 28 * u);
    const ptsFs = clamp(colW * 0.3, 16 * u, 30 * u);
    const buddyM = clamp(colW * 0.34, 24 * u, 54 * u);
    const colsMap = new Map();
    ps.forEach((p, i) => {
      const se = ease(this.smoothE.has(p.id) ? this.smoothE.get(p.id) : p.energy, p.energy, dt, 55);
      this.smoothE.set(p.id, se);
      const vib = se > 0.45 ? Math.sin(now * 0.09 + i) * se * 6 * u : 0;
      const cx = startX + i * (colW + gap) + colW / 2, c = runnerColor(p.color);
      const h = Math.max(26 * u, clamp(se, 0, 1) * maxH);
      const barTop = baseY - h;
      colsMap.set(p.id, { cx, y: barTop });
      const bw = colW * 0.68;
      // Columna de fondo con marcas LED
      x.fillStyle = 'rgba(8,14,40,.55)'; x.strokeStyle = 'rgba(255,255,255,.15)'; x.lineWidth = 2.5 * u;
      x.beginPath(); x.roundRect(cx - bw / 2, baseY - maxH, bw, maxH, 18 * u); x.fill(); x.stroke();
      // Barra luminosa + brillo interior
      const foul = cue.id === 'freeze' && p.energy > 0.24;
      x.fillStyle = foul ? '#e63946' : p.up ? '#57e38d' : c;
      x.beginPath(); x.roundRect(cx + vib - bw / 2, barTop, bw, h, 18 * u); x.fill();
      x.fillStyle = 'rgba(255,255,255,.26)';
      x.beginPath(); x.roundRect(cx + vib - bw * 0.36, barTop + 6 * u, bw * 0.2, Math.max(8 * u, h - 12 * u), 8 * u); x.fill();
      // Personaje bailando encima de su barra + notas musicales cuando agita fuerte
      const kind = foul ? 'frozen' : (p.up || p.energy > 0.55) ? 'cheer' : p.energy > 0.18 ? 'run' : 'stand';
      putBuddy(x, buddyM, k, p, cx + vib, barTop - 4 * u, kind, (now * 0.004 + i * 0.3) % 1, false);
      if (s.phase === 'playing' && !foul && p.energy > 0.62 && (cue.id === 'shake' || cue.id === 'double' || cue.mega)) {
        const noteQ = ((now * 0.0014 + i * 0.37) % 1);
        const nx = cx + Math.sin(noteQ * TAU + i) * 34 * u;
        const ny = barTop - buddyM * 1.9 - noteQ * 68 * u;
        outlined(x, i % 2 ? '🎶' : '🎵', nx, ny, 24 * u, cue.mega ? '#ff9be0' : cue.id === 'double' ? '#ffd166' : '#8dffb0', 1 - noteQ);
      }
      outlined(x, p.up ? '🙌' : `${p.points}`, cx, barTop - buddyM * 2.55 - 12 * u, ptsFs, '#fff', 1, colW + gap * 0.6);
      outlined(x, p.name, cx, baseY + 34 * u, nameFs, c, 1, colW + gap * 0.7);
    });
    this.lastCol = colsMap;

    this.fx = this.fx.filter(f => now - f.at < 1000);
    for (const f of this.fx) {
      const i = ps.findIndex(p => p.id === f.id); if (i < 0) continue;
      const cx = startX + i * (colW + gap) + colW / 2, q = (now - f.at) / 1000;
      outlined(x, f.text, cx, baseY - maxH * 0.72 - q * 50 * u, 32 * u, f.color, 1 - q);
    }
    scoreBar(x, W, u, s.scores, this.done ? 0 : left, '', s.phase === 'prep');
    this.confetti.frame(x, dt, H);
  }
}

// 5) ESTATUAS DE HIELO: personajes congelados dentro de bloques de hielo cristalinos que se agrietan al temblar.
class IceStatueView extends WinterPanel {
  start(s) { this.s = s; this.fx = []; this.done = false; this.smoothHp = new Map(); this.lastPos = new Map(); $('panel').innerHTML = ''; $('panel').className = ''; syncPrepSkip(s); }
  state(s) {
    const prev = this.s?.phase; this.s = s; syncPrepSkip(s);
    if (prev !== s.phase) {
      if (s.phase === 'pose') { Sound.bell(784, 0, 0.14); if (s.pose) Sound.say(s.pose, { priority: true }); }
      else if (s.phase === 'hold') { Stage.flash('#8ce0ff', 0.22); Sound.go(); Sound.say('¡Congelados! ¡No te muevas!', { rate: 1.08, priority: true }); }
      else if (s.phase === 'result') Sound.good();
    }
  }
  event(e) {
    if (e.type === 'crack') {
      Stage.shake(0.65);
      Stage.flash('#8ce0ff', 0.24);
      const pt = this.lastPos?.get(e.id);
      if (pt) Stage.burst(pt.cx, pt.cy, ['#c8f5ff', '#8ce0ff', '#ffffff', '#ff9aa4'], 24, 6.2);
      Sound.freeze();
    } else if (e.type === 'boo') {
      this.fx.push({ id: e.to, text: `📣 ¡BÚ! (${e.by})`, at: performance.now() });
      Stage.shake(0.28);
      const pt = this.lastPos?.get(e.to);
      if (pt) Stage.burst(pt.cx, pt.cy, ['#ffd166', '#ffffff'], 12, 4.6);
      Sound.pop();
    } else if (e.type === 'booHit') {
      this.fx.push({ id: e.to, text: `🎯 ¡Susto certero! ${e.byName} +${e.pts}`, at: performance.now() });
      Stage.flash('#ffd166', 0.22);
      const pt = this.lastPos?.get(e.to);
      if (pt) Stage.burst(pt.cx, pt.cy, ['#ffd166', '#ff9aa4', '#ffffff'], 24, 6);
      Sound.gold();
      if (e.byName) Sound.say(`¡Susto certero de ${e.byName}!`, { rate: 1.12 });
    }
  }
  over(s) { super.over(s); this.s = { ...this.s, ...s, phase: 'finished' }; this.done = true; syncPrepSkip(null); }
  frame(x, dt) {
    this.drawBg(x, dt);
    const { W, H, u, k: dprK, s } = this; if (!s) return;
    const t = viewNow(), left = s.until ? Math.max(0, s.until - t) : 0;

    // Cabecera con la postura o aviso de preparación
    const bw = Math.min(W * 0.9, 1420 * u), bh = 126 * u, bx = (W - bw) / 2, by = 122 * u;
    x.fillStyle = s.phase === 'hold' ? 'rgba(14,68,124,.92)' : s.phase === 'prep' ? 'rgba(14,34,78,.92)' : 'rgba(12,24,60,.88)';
    x.strokeStyle = s.phase === 'hold' ? '#8ce0ff' : s.phase === 'prep' ? '#57e38d' : '#ffd166'; x.lineWidth = 5 * u;
    x.beginPath(); x.roundRect(bx, by, bw, bh, 30 * u); x.fill(); x.stroke();
    const tag = s.phase === 'prep'
      ? `📱 Preparando móviles… ${s.ready || 0}/${s.readyTotal || 0} listos`
      : s.phase === 'pose' ? `Postura ${s.round}/${s.total} · ¡COLÓCATE!`
      : s.phase === 'hold' ? '🧊 ¡CONGELADOS! ¡NO TE MUEVAS!'
      : s.phase === 'result' ? '✨ ¡FIN DE POSTURA!' : 'Estatuas de hielo';
    outlined(x, tag, W / 2, by + 38 * u, 30 * u, s.phase === 'hold' ? '#8ce0ff' : s.phase === 'prep' ? '#b8ffd0' : '#ffd166', 1, bw - 48 * u);
    outlined(x, s.phase === 'prep' ? 'Activa el sensor en tu móvil' : (s.pose || 'Prepárate…'), W / 2, by + 88 * u, 40 * u, '#fff', 1, bw - 48 * u);

    // Bloques de hielo con el personaje dentro + pedestal nevado
    const ps = s.people, cols = ps.length <= 4 ? ps.length : Math.min(6, Math.ceil(ps.length / 2));
    const rows = Math.ceil(ps.length / Math.max(1, cols));
    const top = 278 * u, availH = H - 320 * u;
    const cw = Math.min(540 * u, (W - 90 * u) / Math.max(1, cols)), ch = availH / Math.max(1, rows);
    const pos = new Map();
    ps.forEach((p, idx) => {
      const col = idx % cols, row = idx / cols | 0;
      const cx = (W - cols * cw) / 2 + (col + 0.5) * cw, cy = top + (row + 0.5) * ch;
      const shake = !p.broken && p.tremor > 0.12 ? (Math.random() - 0.5) * p.tremor * 18 * u : 0;
      const h = Math.min(ch * 0.9, cw * 1.1), w = Math.min(cw * 0.88, h * 1.3);
      pos.set(p.id, { cx, cy, h });
      const k = Math.min(u, h / 240);
      x.save(); x.translate(cx + shake, cy);

      // Pedestal de hielo/nieve abajo
      oval(x, 0, h * 0.44, w * 0.44, Math.max(8 * u, 16 * k), 'rgba(6,14,38,.45)');
      // Cuerpo cristalino del bloque
      x.fillStyle = p.broken ? 'rgba(130,24,38,.74)' : 'rgba(120,214,255,.26)';
      x.strokeStyle = p.broken ? '#ff7b84' : p.hp > 60 ? '#c8f5ff' : '#ffd166';
      x.lineWidth = Math.max(2 * u, 4.5 * k);
      x.beginPath(); x.roundRect(-w / 2, -h / 2, w, h, Math.max(12 * u, 24 * k)); x.fill(); x.stroke();

      // Reflejo diagonal cristalino del bloque de hielo
      if (!p.broken) {
        x.save();
        x.beginPath(); x.roundRect(-w / 2, -h / 2, w, h, Math.max(12 * u, 24 * k)); x.clip();
        x.fillStyle = 'rgba(255,255,255,.14)';
        x.beginPath(); x.moveTo(-w * 0.55, -h * 0.25); x.lineTo(w * 0.2, -h * 0.55); x.lineTo(w * 0.42, -h * 0.55); x.lineTo(-w * 0.55, -h * 0.02); x.closePath(); x.fill();
        x.beginPath(); x.moveTo(-w * 0.55, h * 0.12); x.lineTo(w * 0.55, -h * 0.35); x.lineTo(w * 0.55, -h * 0.22); x.lineTo(-w * 0.55, h * 0.26); x.closePath(); x.fill();
        x.restore();
      }

      // Personaje congelado dentro del bloque
      const bm = Math.min(w * 0.26, h * 0.185);
      putBuddy(x, bm, dprK, p, 0, h * 0.2, p.broken || (s.phase === 'hold' && p.hp < 40) ? 'crouch' : s.phase === 'hold' ? 'stand' : 'cheer', 0, false);

      // Grietas cristalinas progresivas según baja la integridad
      if (p.broken || p.hp < 75) {
        x.strokeStyle = p.broken ? 'rgba(255,180,190,.85)' : 'rgba(225,250,255,.85)';
        x.lineWidth = Math.max(1.5 * u, 3 * k); x.lineCap = 'round';
        x.beginPath();
        x.moveTo(-w * 0.4, -h * 0.44); x.lineTo(-w * 0.12, -h * 0.16); x.lineTo(-w * 0.24, h * 0.04);
        if (p.broken || p.hp < 45) {
          x.moveTo(w * 0.4, -h * 0.32); x.lineTo(w * 0.12, -h * 0.04); x.lineTo(w * 0.26, h * 0.2);
        }
        if (p.broken || p.hp < 22) {
          x.moveTo(-w * 0.12, -h * 0.16); x.lineTo(w * 0.12, -h * 0.04);
          x.moveTo(w * 0.12, -h * 0.04); x.lineTo(-w * 0.04, h * 0.32);
        }
        x.stroke();
      }

      // Nombre arriba + barra de integridad y puntos abajo
      outlined(x, p.name, 0, -h * 0.41, Math.min(34 * u, h * 0.1), runnerColor(p.color), 1, w * 0.88);
      const shp = ease(this.smoothHp.has(p.id) ? this.smoothHp.get(p.id) : p.hp, p.hp, dt, 65);
      this.smoothHp.set(p.id, shp);
      const barW = w * 0.78, barH = Math.max(9 * u, 18 * k), barY = h * 0.255;
      x.fillStyle = 'rgba(0,0,0,.48)'; x.beginPath(); x.roundRect(-barW / 2, barY, barW, barH, barH / 2); x.fill();
      if (!p.broken) {
        x.fillStyle = p.hp > 60 ? '#6ee2ff' : p.hp > 30 ? '#ffd166' : '#ff6b6b';
        x.beginPath(); x.roundRect(-barW / 2, barY, barW * clamp(shp / 100, 0, 1), barH, barH / 2); x.fill();
      }
      const stTxt = p.broken ? '💥 ¡SE MOVIÓ!' : `🧊 ${p.hp}% · ${p.points} pts${p.gained ? ` (+${p.gained})` : ''}`;
      outlined(x, stTxt, 0, h * 0.415, Math.min(28 * u, h * 0.085), p.broken ? '#ff9aa4' : '#ffd166', 1, w * 0.9);
      x.restore();
    });
    this.lastPos = pos;
    const now = performance.now();
    this.fx = (this.fx || []).filter(f => now - f.at < 1300);
    for (const f of this.fx) {
      const pt = pos.get(f.id); if (!pt) continue;
      const q = (now - f.at) / 1300;
      outlined(x, f.text, pt.cx, pt.cy - pt.h * 0.42 - q * 48 * u, 30 * u, '#ffe066', 1 - q, cw * 1.15);
    }
    scoreBar(x, W, u, s.scores, this.done ? 0 : left, '', s.phase !== 'hold');
    this.confetti.frame(x, dt, H);
  }
}

// 6) EL CAMARERO NAVIDEÑO: bandejas plateadas 3D con avatar camarero y taza de chocolate caliente humeante.
class WaiterView extends WinterPanel {
  start(s) { this.s = s; this.fx = []; this.done = false; this.smoothCup = new Map(); this.lastPos = new Map(); $('panel').innerHTML = ''; $('panel').className = ''; syncPrepSkip(s); }
  state(s) { this.s = s; syncPrepSkip(s); }
  event(e) {
    const t = performance.now();
    if (e.type === 'hazard') {
      Stage.shake(0.28);
      Stage.flash(e.event?.id === 'ice' ? '#8ce0ff' : '#ffd166', 0.16);
      Sound.alert(); if (e.event?.label) Sound.say(e.event.label, { rate: 1.12, priority: true });
    } else if (e.type === 'drop') {
      this.fx.push({ kind: 'drop', id: e.id, at: t });
      Stage.shake(0.55);
      Stage.flash('#ff6b7a', 0.18);
      const pt = this.lastPos?.get(e.id);
      if (pt) Stage.burst(pt.cx, pt.cy, ['#ffd166', '#c97a40', '#ffffff'], 20, 5.5);
      Sound.crash();
    } else if (e.type === 'nudge') {
      this.fx.push({ kind: 'nudge', id: e.to, text: `🔔 ${e.by} → ${e.toName}`, at: t });
      Stage.shake(0.32);
      const pt = this.lastPos?.get(e.to);
      if (pt) Stage.burst(pt.cx, pt.cy, ['#ffd166', '#fff5cc'], 14, 4.8);
      Sound.bell(880, 0, 0.14);
    }
  }
  over(s) { super.over(s); this.s = { ...this.s, ...s, phase: 'finished' }; this.done = true; syncPrepSkip(null); }
  frame(x, dt) {
    this.drawBg(x, dt);
    const { W, H, u, s } = this; if (!s) return;
    const t = viewNow(), now = performance.now(), left = s.phase === 'playing' || s.phase === 'prep' ? Math.max(0, s.endAt - t) : 0;

    // Aviso de curva / bache del salón o preparación
    if (s.phase === 'prep') {
      drawPrepBadge(x, W, u, s, 126 * u);
    } else if (s.event) {
      const bw = Math.min(W * 0.86, 860 * u), bh = 86 * u, bx = (W - bw) / 2, by = 122 * u;
      x.fillStyle = s.event.id === 'ice' ? 'rgba(18,74,132,.92)' : 'rgba(150,42,26,.92)';
      x.strokeStyle = s.event.id === 'ice' ? '#8ce0ff' : '#ffd166'; x.lineWidth = 4 * u;
      x.beginPath(); x.roundRect(bx, by, bw, bh, 26 * u); x.fill(); x.stroke();
      outlined(x, s.event.label, W / 2, by + bh * 0.54, 40 * u, '#ffe79e', 1, bw - 140 * u);
      const fm = Math.hypot(s.event.fx || 0, s.event.fy || 0);
      if (fm > 0.05) {
        const ang = Math.atan2(s.event.fy, s.event.fx);
        const bob = Math.sin(now * 0.015) * 6 * u;
        for (const side of [-1, 1]) {
          x.save();
          x.translate(W / 2 + side * (bw * 0.42) + Math.cos(ang) * bob, by + bh * 0.5 + Math.sin(ang) * bob);
          x.rotate(ang);
          x.fillStyle = '#ffd166';
          x.beginPath(); x.moveTo(18 * u, 0); x.lineTo(-10 * u, -13 * u); x.lineTo(-4 * u, 0); x.lineTo(-10 * u, 13 * u); x.closePath(); x.fill();
          x.restore();
        }
      }
    } else if (s.phase === 'playing') {
      const bw = Math.min(W * 0.84, 960 * u), bh = 66 * u, bx = (W - bw) / 2, by = 132 * u;
      x.fillStyle = 'rgba(10,20,52,.78)'; x.strokeStyle = 'rgba(255,222,150,.35)'; x.lineWidth = 3 * u;
      x.beginPath(); x.roundRect(bx, by, bw, bh, 22 * u); x.fill(); x.stroke();
      outlined(x, '🥂 Mantén las tazas en el centro dorado de tu bandeja', W / 2, by + bh * 0.54, 29 * u, '#ffe79e', 1, bw - 32 * u);
    }

    const ps = s.people, cols = ps.length <= 4 ? ps.length : Math.min(6, Math.ceil(ps.length / 2));
    const rows = Math.ceil(ps.length / Math.max(1, cols));
    const top = 238 * u, availH = H - 280 * u, cw = Math.min(600 * u, (W - 80 * u) / Math.max(1, cols)), ch = availH / Math.max(1, rows);
    const pos = new Map();
    this._trays ||= new Map(); this._cups ||= new Map();
    if (this._trays.size > 16) this._trays.clear();
    if (this._cups.size > 48) this._cups.clear();
    ps.forEach((p, idx) => {
      const col = idx % cols, row = idx / cols | 0;
      const cx = (W - cols * cw) / 2 + (col + 0.5) * cw, R = Math.min(cw * 0.42, (ch - 66 * u) / 2.4, 250 * u);
      const cy = top + row * ch + (ch - 2.4 * R - 56 * u) / 2 + R * 1.36;
      pos.set(p.id, { cx, cy, R });

      // Sombra y bandeja plateada con borde metálico cacheadas (evita 24+ gradientes radiales/frame)
      const tk = `${Math.round(R * this.k)}|${p.recover ? 1 : 0}`, tPad = R * 1.15;
      let trayImg = this._trays.get(tk);
      if (!trayImg) {
        trayImg = layer(tPad * 2, tPad * 2 + 16 * u, this.k, ctx => {
          ctx.translate(tPad, tPad);
          oval(ctx, 0, 12 * u, R * 1.04, R * 1.02, 'rgba(4,8,24,.5)');
          ball3d(ctx, 0, 0, R * 1.05, '#f4f8ff', '#8b9bb8');
          ball3d(ctx, 0, 0, R * 0.94, p.recover ? '#6e2838' : '#2e4b8d', p.recover ? '#3b1520' : '#13234c');
          ctx.strokeStyle = 'rgba(255,255,255,.1)'; ctx.lineWidth = 2 * u;
          ctx.beginPath(); ctx.moveTo(-R * 0.78, 0); ctx.lineTo(R * 0.78, 0); ctx.moveTo(0, -R * 0.78); ctx.lineTo(0, R * 0.78); ctx.stroke();
        });
        this._trays.set(tk, trayImg);
      }
      x.drawImage(trayImg, cx - tPad, cy - tPad, tPad * 2, tPad * 2 + 16 * u);
      if (p.tier >= 3) {
        x.strokeStyle = '#ffd166'; x.lineWidth = 5 * u;
        x.beginPath(); x.arc(cx, cy, R * 1.04, 0, TAU); x.stroke();
      }
      const dist = Math.hypot(p.bx, p.by);
      const inCenter = !p.recover && dist < 0.42;
      if (inCenter) dot(x, cx, cy, R * 0.42, 'rgba(255,209,102,.22)');
      x.strokeStyle = inCenter ? '#ffd166' : 'rgba(255,209,102,.65)'; x.lineWidth = (inCenter ? 4 : 3) * u; x.setLineDash([6 * u, 6 * u]);
      x.beginPath(); x.arc(cx, cy, R * 0.42, 0, TAU); x.stroke(); x.setLineDash([]);

      // Avatar camarero en la parte superior de la bandeja + pajarita roja
      const avR = clamp(R * 0.24, 12 * u, 28 * u);
      drawAvatarCoin(x, cx, cy - R * 1.08, avR, p, p.recover ? 'bad' : 'ok');
      x.fillStyle = '#e23a4a';
      x.beginPath(); x.moveTo(cx, cy - R * 1.08 + avR * 0.95); x.lineTo(cx - avR * 0.46, cy - R * 1.08 + avR * 0.7); x.lineTo(cx - avR * 0.46, cy - R * 1.08 + avR * 1.2); x.closePath(); x.fill();
      x.beginPath(); x.moveTo(cx, cy - R * 1.08 + avR * 0.95); x.lineTo(cx + avR * 0.46, cy - R * 1.08 + avR * 0.7); x.lineTo(cx + avR * 0.46, cy - R * 1.08 + avR * 1.2); x.closePath(); x.fill();
      dot(x, cx, cy - R * 1.08 + avR * 0.95, avR * 0.16, '#ffd166');

      if (p.recover) {
        this.smoothCup.set(p.id, { bx: 0, by: 0 });
        outlined(x, '💥 ¡CRASH!', cx, cy, Math.min(34 * u, R * 0.36), '#ff8a8f', 1, R * 1.7);
      } else {
        let sc = this.smoothCup.get(p.id);
        if (!sc) { sc = { bx: p.bx, by: p.by }; this.smoothCup.set(p.id, sc); }
        sc.bx = ease(sc.bx, p.bx, dt, 42);
        sc.by = ease(sc.by, p.by, dt, 42);
        const cupX = cx + sc.bx * R * 0.82, cupY = cy + sc.by * R * 0.82, cr = R * 0.28;
        // Platillo blanco + taza navideña cacheados por (color, tier>=3, tamaño)
        const ck = `${p.color}|${p.tier >= 3 ? 1 : 0}|${Math.round(cr * this.k)}`, cPad = cr * 1.45;
        let cupImg = this._cups.get(ck);
        if (!cupImg) {
          const rc = runnerColor(p.color);
          cupImg = layer(cPad * 2, cPad * 2, this.k, ctx => {
            ctx.translate(cPad, cPad);
            dot(ctx, 3 * u, 5 * u, cr * 1.08, 'rgba(0,0,0,.38)');
            ball3d(ctx, 0, 0, cr * 1.05, '#ffffff', '#cfd8e8');
            ctx.strokeStyle = rc; ctx.lineWidth = Math.max(2, cr * 0.16);
            ctx.beginPath(); ctx.arc(cr * 0.78, 0, cr * 0.32, -Math.PI * 0.45, Math.PI * 0.45); ctx.stroke();
            ball3d(ctx, 0, 0, cr * 0.78, p.tier >= 3 ? '#ffe79e' : rc, p.tier >= 3 ? '#c98a12' : '#1b2b55');
            dot(ctx, 0, 0, cr * 0.56, '#5c2d16'); // chocolate caliente
            dot(ctx, -cr * 0.12, -cr * 0.1, cr * 0.24, '#fff6e8'); // nube de nata
          });
          this._cups.set(ck, cupImg);
        }
        x.drawImage(cupImg, cupX - cPad, cupY - cPad, cPad * 2, cPad * 2);
        // Volutas suaves de vapor subiendo de la taza
        x.save();
        x.strokeStyle = 'rgba(255,250,240,.55)'; x.lineWidth = Math.max(1.8, cr * 0.09); x.lineCap = 'round';
        for (let w = 0; w < 2; w++) {
          const prog = (now * 0.001 + idx * 0.29 + w * 0.5) % 1;
          const sx = cupX + (w ? 1 : -1) * cr * 0.18 + Math.sin(prog * TAU + idx) * cr * 0.16;
          const sy = cupY - cr * 0.2 - prog * cr * 1.1;
          x.globalAlpha = Math.sin(prog * Math.PI) * 0.65;
          x.beginPath(); x.moveTo(sx, sy); x.quadraticCurveTo(sx + cr * 0.16, sy - cr * 0.25, sx - cr * 0.06, sy - cr * 0.45); x.stroke();
        }
        x.restore();
        if (p.tier > 1) outlined(x, `×${p.tier}`, cupX, cupY - cr * 1.15, Math.max(16 * u, cr * 0.7), '#ffd166');
      }
      outlined(x, `${p.name} · ${p.points}`, cx, cy + R + Math.min(30 * u, ch * 0.14), Math.min(30 * u, cw * 0.12, ch * 0.11), runnerColor(p.color), 1, cw * 0.92);
    });
    this.lastPos = pos;

    let wfw = 0;
    for (let i = 0; i < this.fx.length; i++) if (now - this.fx[i].at < 1100) this.fx[wfw++] = this.fx[i];
    this.fx.length = wfw;
    for (const f of this.fx) {
      const pt = pos.get(f.id); if (!pt) continue;
      const q = (now - f.at) / 1100;
      if (f.kind === 'nudge') {
        x.save(); x.globalAlpha = 1 - q;
        x.strokeStyle = '#ffd166'; x.lineWidth = 6 * u * (1 - q);
        x.beginPath(); x.arc(pt.cx, pt.cy, pt.R * (0.55 + q * 0.75), 0, TAU); x.stroke();
        x.restore();
        if (f.text) outlined(x, f.text, pt.cx, pt.cy - pt.R - 18 * u - q * 44 * u, 28 * u, '#ffe066', 1 - q, cw * 1.15);
      } else if (q < 0.82) {
        const q2 = q / 0.82;
        x.save(); x.globalAlpha = 1 - q2;
        x.strokeStyle = '#ff9a62'; x.lineWidth = 6 * u * (1 - q2);
        x.beginPath(); x.arc(pt.cx, pt.cy, pt.R * (0.4 + q2 * 0.9), 0, TAU); x.stroke();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU + q2 * 0.4;
          const dist = pt.R * (0.3 + q2 * 1.05);
          dot(x, pt.cx + Math.cos(a) * dist, pt.cy + Math.sin(a) * dist, (9 - q2 * 6) * u, i % 2 ? '#ffd166' : '#c97a40');
        }
        x.restore();
      }
    }
    scoreBar(x, W, u, s.scores, this.done ? 0 : left, '', s.phase === 'prep');
    this.confetti.frame(x, dt, H);
  }
}
