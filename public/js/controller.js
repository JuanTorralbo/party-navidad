// Mando del móvil: entrar, sala de espera y partida. Los mandos de cada juego están en pads.js.

// Al pasar a la página segura (juego de la cámara), los datos pueden llegar por ?room=...&handoff=...
// (sobrevive al aviso de certificado de Safari en iPhone) o tras la almohadilla (#) como respaldo.
const searchParams = new URLSearchParams(location.search);
let pendingHandoff = searchParams.get('handoff') || '';
const queryRoom = (searchParams.get('room') || searchParams.get('sala') || '').toUpperCase();
if (location.hash.length > 1) {
  const q = new URLSearchParams(location.hash.slice(1));
  if (q.get('token') && q.get('room')) { for (const k of ['room', 'token']) sessionStorage.setItem(k, q.get(k)); for (const k of ['name', 'look']) if (q.get(k)) localStorage.setItem(k, q.get(k)); }
}
if (queryRoom) sessionStorage.setItem('room', queryRoom);
if (pendingHandoff || location.hash.length > 1) history.replaceState(null, '', location.pathname);

// Identifica a este móvil para recuperar su sitio si se bloquea o recarga.
// Clave propia de este móvil: sirve para reconocer al que tiene el mando fijo aunque entre el último.
let device = localStorage.getItem('party_dev'); if (!device) localStorage.setItem('party_dev', device = Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(36)).join(''));
let token = sessionStorage.getItem('token') || Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(36)).join('');
sessionStorage.setItem('token', token);

// Detección automática de móvil de pocos recursos (<=3GB RAM, <=4 núcleos, ahorro de datos o movimiento reducido).
const AUTO_LOW_POWER = Boolean(
  (navigator.deviceMemory && navigator.deviceMemory <= 3) ||
  (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) ||
  navigator.connection?.saveData ||
  matchMedia('(prefers-reduced-motion: reduce)').matches
);
const savedLite = localStorage.getItem('liteMode');
window.LOW_POWER = savedLite === null ? AUTO_LOW_POWER : savedLite === '1';
function applyLiteMode(on) {
  window.LOW_POWER = !!on;
  document.documentElement.classList.toggle('lite', window.LOW_POWER);
  const b = $('liteBtn');
  if (b) {
    b.classList.toggle('on', window.LOW_POWER);
    b.textContent = window.LOW_POWER ? '⚡ Ligero: sí' : '⚡ Ligero: no';
  }
}
applyLiteMode(window.LOW_POWER);
if ($('liteBtn')) $('liteBtn').onclick = () => {
  const next = !window.LOW_POWER;
  localStorage.setItem('liteMode', next ? '1' : '0');
  applyLiteMode(next);
  buzz(12);
};

// ---------- Pantalla completa ----------
// El navegador solo la permite justo después de un toque: se pide al pulsar «Entrar» y, si se pierde (al bloquear el
// móvil, cambiar de aplicación o recargar), vuelve con el siguiente toque. En iPhone no existe y no se ofrece.
const Full = {
  el: document.documentElement,
  can: !!(document.fullscreenEnabled || document.webkitFullscreenEnabled) && matchMedia('(pointer: coarse)').matches,
  want: localStorage.getItem('fullScreen') !== '0',
  on: () => !!(document.fullscreenElement || document.webkitFullscreenElement),
  enter() {
    if (!this.can || !this.want || this.on()) return;
    try { (this.el.requestFullscreen || this.el.webkitRequestFullscreen).call(this.el, { navigationUI: 'hide' })?.catch?.(() => {}); } catch {}
  },
  exit() { try { (document.exitFullscreen || document.webkitExitFullscreen).call(document)?.catch?.(() => {}); } catch {} },
  draw() { const b = $('fullBtn'); if (!b) return; b.hidden = !this.can; b.classList.toggle('on', this.want); b.textContent = `⛶ Pantalla completa: ${this.want ? 'sí' : 'no'}`; },
};
Full.draw();
$('fullBtn').onclick = () => {
  Full.want = !Full.want; localStorage.setItem('fullScreen', Full.want ? '1' : '0');
  if (Full.want) Full.enter(); else if (Full.on()) Full.exit();
  Full.draw(); buzz(12);
};
if (Full.can) addEventListener('pointerup', e => {
  // Antes de entrar manda el botón «Entrar»; los enlaces y los permisos (cámara, micrófono…) van sin nada en medio.
  if (!me || Full.on() || e.target.closest?.('a,#fullBtn,#rAsk,#rMic,#rCam,#eCam,#rJump,#eJump,#kJump,#stJump')) return;
  setTimeout(() => Full.enter(), 0);
}, true);

const show = id => {
  document.querySelectorAll('section').forEach(s => s.classList.toggle('on', s.id === id));
  document.body.classList.toggle('in-game', id === 'play');
  Mini.layout();
};
const showing = id => $(id).classList.contains('on');
let me = null, pad = null, live = false, cancelCountdown = () => {};

// Mantiene la pantalla encendida mientras estás en una sala (protegido contra carreras y reintento iOS).
let wakeWanted = false, wakeLock = null, wakeReqId = 0, wakeRetryArmed = false;
async function keepAwake(on) {
  wakeWanted = !!on;
  const reqId = ++wakeReqId;
  if (!wakeWanted) {
    wakeRetryArmed = false;
    try { wakeLock?.release?.().catch(() => {}); } catch {}
    wakeLock = null;
    return;
  }
  if (!('wakeLock' in navigator) || document.hidden || wakeLock) return;
  try {
    const sentinel = await navigator.wakeLock.request('screen');
    if (reqId !== wakeReqId || !wakeWanted) { sentinel.release?.().catch(() => {}); return; }
    wakeLock = sentinel;
    wakeRetryArmed = false;
    sentinel.addEventListener('release', () => { if (wakeLock === sentinel) wakeLock = null; });
  } catch {
    if (wakeWanted && !wakeRetryArmed) {
      wakeRetryArmed = true;
      const retry = () => { wakeRetryArmed = false; if (wakeWanted) keepAwake(true); };
      addEventListener('pointerdown', retry, { once: true, passive: true });
    }
  }
}

// Motor unificado de feedback táctil + visual (iPhone no soporta navigator.vibrate).
let pulseTimer = 0;
function pulse(color = '#ffd166', ms = 180) {
  const el = $('pulse'); if (!el) return;
  clearTimeout(pulseTimer); el.style.setProperty('--p', color); el.classList.add('on');
  pulseTimer = setTimeout(() => el.classList.remove('on'), ms);
}
window.Haptics = {
  tap: () => buzz(10),
  ok: () => { buzz(18); pulse('#57e38d', 150); },
  warn: () => { buzz([25, 25, 25]); pulse('#ffd166', 180); },
  bad: () => { buzz([45, 30, 45]); pulse('#ff6b7a', 220); },
  turn: () => { buzz([18, 25, 30]); pulse('#ffd166', 200); },
  win: () => { buzz([40, 40, 40, 40, 120]); pulse('#ffd166', 320); },
};
function popBtn(el, txt) {
  if (!el || window.LOW_POWER) return;
  const r = el.getBoundingClientRect();
  const s = document.createElement('span');
  s.className = 'local-pop';
  s.textContent = txt;
  s.style.left = `${r.left + r.width / 2}px`;
  s.style.top = `${r.top}px`;
  document.body.append(s);
  setTimeout(() => s.remove(), 660);
}

// Lo que se haya escrito mientras la página terminaba de cargar no se borra.
$('room').value = (queryRoom || $('room').value || sessionStorage.getItem('room') || '').toUpperCase();
$('name').value = $('name').value || localStorage.getItem('name') || '';

// ---------- Personaje y perfil ----------
let lookDrawn = '', colorsDrawn = '';
function drawLooks() {
  const key = `${me.color}|${me.look}|${me.team}`;
  if (key !== lookDrawn) {
    lookDrawn = key;
    $('looks').innerHTML = LOOKS.map((n, i) => `<button data-i="${i}" aria-label="${n}" aria-pressed="${i === me.look}">${avatarImg({ look: i, color: me.color }, 'av')}</button>`).join('');
    $('looks').querySelectorAll('button').forEach(b => { b.onclick = () => { Haptics.tap(); localStorage.setItem('look', b.dataset.i); socket.emit('player:look', +b.dataset.i); }; });
  }
  const cBox = $('colors');
  if (cBox && `${me.color}` !== colorsDrawn) {
    colorsDrawn = `${me.color}`;
    cBox.innerHTML = RUNNER_COLORS.map((hex, i) => `<button type="button" style="--c:${hex}" data-c="${i}" aria-label="Color ${i + 1}" aria-pressed="${i === me.color}"></button>`).join('');
    cBox.querySelectorAll('button').forEach(b => { b.onclick = () => { Haptics.tap(); socket.emit('player:profile', { color: +b.dataset.c }); }; });
  }
}
if ($('editNameBtn')) $('editNameBtn').onclick = () => {
  if (!me || room.playing) return;
  const next = prompt('Nuevo nombre (máx. 14 letras):', me.name);
  if (next === null) return;
  const clean = next.trim().slice(0, 14);
  if (!clean || clean === me.name) return;
  socket.emit('player:profile', { name: clean }, res => {
    if (res?.ok && res.player) {
      me.name = res.player.name;
      $('hello').textContent = `¡Hola, ${me.name}!`;
      $('name').value = me.name;
      localStorage.setItem('name', me.name);
      Haptics.ok();
    }
  });
};

// ---------- Entrar y volver a entrar ----------
let joining = false, joinTimer = 0;
function join(again) {
  if (joining && !again) return;
  const code = $('room').value.trim().toUpperCase(), handoff = pendingHandoff;
  const name = $('name').value.trim(); $('joinBtn').textContent = 'Entrar';
  if (!code) return void ($('err').textContent = 'Escribe el código que sale en la tele');
  if (!name && !handoff) { if (!again) $('err').textContent = 'Escribe tu nombre'; return; }
  $('err').textContent = '';
  joining = true; if (!again) Full.enter();
  if (!again) { $('joinBtn').disabled = true; $('joinBtn').textContent = 'Entrando…'; }
  clearTimeout(joinTimer);
  joinTimer = setTimeout(() => {
    if (!joining) return;
    joining = false;
    $('joinBtn').disabled = false; $('joinBtn').textContent = 'Entrar';
    if (!me) $('err').textContent = 'Sin respuesta del servidor. Inténtalo de nuevo.';
  }, 6000);
  if (name) localStorage.setItem('name', name);
  const recovery = localStorage.getItem('party_rec_' + code) || '', savedLook = localStorage.getItem('look');
  socket.emit('player:join', { code, name, token, device, recovery, handoff, look: savedLook === null ? null : +savedLook }, res => {
    joining = false; clearTimeout(joinTimer);
    $('joinBtn').disabled = false; $('joinBtn').textContent = 'Entrar';
    if (res.error) { pendingHandoff = ''; me = null; setBoss(false); tvNote(true); dropRoomStorage(); keepAwake(false); closeBoss(); Mini.leave(); stopPad(); show('join'); $('err').textContent = again ? 'La sala se cerró' : res.error; return; }
    pendingHandoff = '';
    if (res.token) { token = res.token; sessionStorage.setItem('token', token); localStorage.setItem('party_rec_' + code, token); }
    sessionStorage.setItem('room', code);
    if (res.serverNow != null) Clock.snap(res.serverNow);
    if (res.picks) cachedPicks = res.picks;
    me = res.player; news = res.news || null; room = { ...room, noTv: !!res.noTv, playing: res.playing };
    $('name').value = me.name; localStorage.setItem('name', me.name);
    keepAwake(true);
    boss = false; // en cuanto llegue la sala se vuelve a pedir lo que enseña la tele
    $('hello').textContent = `¡Hola, ${me.name}!`; drawLooks();
    waitText(); Mini.enter(code, !!res.noTv);
    tvNote(res.tv !== false || res.noTv);
    if (!res.playing) { stopPad(); show('wait'); }
    else if (!showing('play')) show('wait');
    if (res.paused) applyPause(true, res.paused, 0, true, res.pausedElapsed || 0);
    else if (window.gamePaused) applyPause(false, null, 0, true);
  });
}
$('joinBtn').onclick = () => join(false);
// Sala sin tele: la crea este móvil y entra en ella; los demás, con su código o su QR.
$('soloBtn').onclick = () => {
  if (!$('name').value.trim()) return void ($('err').textContent = 'Escribe tu nombre');
  $('soloBtn').disabled = true; setTimeout(() => { $('soloBtn').disabled = false; }, 3000);
  socket.emit('phone:create', r => { $('soloBtn').disabled = false; if (r?.error) return void ($('err').textContent = r.error); $('room').value = r.code; join(false); });
};
$('name').onkeydown = $('room').onkeydown = e => { if (e.key === 'Enter') join(false); };
socket.on('connect', () => { $('lost').style.display = 'none'; if (me || pendingHandoff || (sessionStorage.getItem('room') && $('name').value.trim())) join(true); });
let lostTimer = 0;
socket.on('connect', () => clearTimeout(lostTimer));
socket.on('disconnect', () => {
  if (!me) return;
  $('lost').textContent = 'Reconectando… (toca para reintentar)'; $('lost').style.display = 'block';
  clearTimeout(lostTimer);
  // La dirección de internet cambia si se corta el túnel: esta ya no volverá. Con el mismo nombre se recupera el sitio.
  lostTimer = setTimeout(() => { if (!socket.connected) $('lost').textContent = 'Sin conexión. Escanea otra vez el QR de la tele y entra con el mismo nombre'; }, 15000);
});
$('lost').onclick = () => { if (!socket.connected) { $('lost').textContent = 'Reintentando…'; socket.connect(); } };

$('tm0').onclick = () => socket.emit('player:team', 0);
$('tm1').onclick = () => socket.emit('player:team', 1);
if ($('readyBtn')) $('readyBtn').onclick = () => { if (!me) return; buzz(16); socket.emit('player:ready'); };
let lastReactAt = -1000, lastPokeAt = -2000, pokeToastTimer = 0, lastPokeFrom = '';
document.querySelectorAll('[data-r]').forEach(b => {
  b.onclick = () => {
    const t = performance.now();
    if (!me || t - lastReactAt < 340) return;
    lastReactAt = t;
    Haptics.tap();
    popBtn(b, b.textContent.trim().slice(0, 2));
    socket.emit('player:react', b.dataset.r);
  };
});
function sendPoke(targetId, btn) {
  const t = performance.now();
  if (!me || !targetId || targetId === me.id || t - lastPokeAt < 1000) return;
  lastPokeAt = t;
  buzz(18);
  if (btn) popBtn(btn, '❄️');
  socket.emit('player:poke', targetId);
}
if ($('pokeBack')) $('pokeBack').onclick = () => {
  if (lastPokeFrom) sendPoke(lastPokeFrom);
  $('pokeToast')?.classList.remove('on');
};
let voteOffset = 0, lastLobby = null, voteDrawn = '', pokeDrawn = '', cachedPicks = [];
function renderVoteBox(l, force = false) {
  const box = $('voteBox'), row = $('voteRow');
  if (!box || !row) return;
  if (l?.picks) cachedPicks = l.picks;
  const picks = cachedPicks.filter(g => l && l.players.length >= g.min && l.players.length <= g.max);
  box.hidden = !me || !l || l.playing || !picks.length;
  if (box.hidden) { voteDrawn = ''; return; }
  const counts = new Map();
  for (const gid of Object.values(l.votes || {})) counts.set(gid, (counts.get(gid) || 0) + 1);
  const myVote = l.votes?.[me.id] || '';
  const voted = picks.filter(g => counts.has(g.id)).sort((a, b) => (counts.get(b.id) || 0) - (counts.get(a.id) || 0));
  const rest = picks.filter(g => !counts.has(g.id));
  const shown = [...voted.slice(0, 4)];
  const need = Math.max(0, 4 - shown.length);
  for (let i = 0; i < need && i < rest.length; i++) shown.push(rest[(voteOffset + i) % rest.length]);
  const key = `${myVote}|${voteOffset}|${shown.map(g => `${g.id}:${counts.get(g.id) || 0}`).join(',')}`;
  if (!force && key === voteDrawn) return;
  voteDrawn = key;
  row.innerHTML = shown.map(g => {
    const c = counts.get(g.id) || 0;
    return `<button type="button" class="vote-btn${myVote === g.id ? ' on' : ''}" data-vt="${esc(g.id)}">${esc(g.emoji || '🎮')} ${esc(g.name)}${c ? ` · <b>${c}</b>` : ''}</button>`;
  }).join('') + (need > 0 && rest.length > need ? '<button type="button" class="vote-btn more" id="voteMore">🔀 Otros</button>' : '');
  row.querySelectorAll('[data-vt]').forEach(b => {
    b.onclick = () => { buzz(14); socket.emit('player:vote', b.dataset.vt); };
  });
  if ($('voteMore')) $('voteMore').onclick = () => { voteOffset = (voteOffset + 3) % Math.max(1, rest.length); buzz(10); renderVoteBox(lastLobby, true); };
}
if ($('rematchBtn')) $('rematchBtn').onclick = () => {
  if (!me) return;
  $('rematchBtn').disabled = true;
  $('rematchBtn').classList.add('sent');
  $('rematchBtn').textContent = '✅ Revancha pedida…';
  buzz(20);
  socket.emit('player:rematch');
};
socket.on('rematch', d => {
  if (!d) return;
  const ob = $('obRematch');
  if (ob && !$('overBoss')?.hidden) {
    ob.textContent = d.ready ? `🔥 ¡Revancha (${d.count}/${d.total})!` : `🔁 Revancha (${d.count}/${d.total})`;
  }
  const b = $('rematchBtn');
  if (!b || b.hidden) return;
  if (d.by?.id === me?.id) { b.disabled = true; b.classList.add('sent'); }
  b.textContent = d.ready ? `🔥 ¡Revancha (${d.count}/${d.total})! ¡VAMOS!` : `🔥 Revancha (${d.count}/${d.total})${b.disabled ? ' ✅' : ' · ¡Pulsa!'}`;
  if (d.ready) { buzz([30, 30, 60]); pulse('#ffd166', 280); }
});
socket.on('poke', d => {
  if (!me || !d?.from || d.to?.id !== me.id || showing('play')) return;
  lastPokeFrom = d.from.id;
  if ($('pokeMsg')) $('pokeMsg').textContent = `❄️ ¡${d.from.name} te ha tirado una bola!`;
  $('pokeToast')?.classList.add('on');
  buzz([25, 30, 50]); pulse('#8ce0ff', 280);
  clearTimeout(pokeToastTimer);
  pokeToastTimer = setTimeout(() => $('pokeToast')?.classList.remove('on'), 3800);
});
setInterval(() => { if (showing('wait') && Clock.rtt !== null) $('ping').textContent = `Conexión: ${Math.max(1, Math.round(Clock.rtt))} ms${Clock.rtt > 120 ? ' · WiFi floja: acércate al router' : ''}`; }, 1000);

socket.on('lobby', l => {
  const p = me && l.players.find(x => x.id === me.id);
  if (!p) return;
  Object.assign(me, { name: p.name, team: p.team, look: p.look, color: p.color });
  $('hello').textContent = `¡Hola, ${me.name}!${l.fixed === me.id ? ' 👑' : ''}`;
  drawLooks();
  room = { code: l.code, noTv: l.noTv, playing: l.playing, secure: l.secure || '', boss: l.players.find(x => x.id === l.boss)?.name || '' }; $('inviteBtn').textContent = l.noTv ? `📲 Sala ${l.code} · Invitar` : '📲 Añadir a alguien (QR)';
  setBoss(l.boss === me.id);
  $('tm0').classList.toggle('sel', p.team === 0); $('tm1').classList.toggle('sel', p.team === 1);
  if ($('readyBtn')) {
    $('readyBtn').hidden = !!l.playing;
    $('readyBtn').classList.toggle('on', !!p.ready);
    $('readyBtn').textContent = p.ready ? '✅ ¡Listo! (toca para quitar)' : '✋ ¡Estoy listo!';
  }
  if ($('readyCount')) {
    const humans = l.players.filter(x => !x.bot && x.connected);
    const rdy = humans.filter(x => x.ready).length;
    $('readyCount').textContent = !l.playing && humans.length >= 2 && rdy > 0 ? (rdy === humans.length ? `✅ ¡Todos listos (${rdy}/${humans.length})!` : `✋ ${rdy}/${humans.length} listos`) : '';
  }
  const others = l.players.filter(x => x.id !== me.id && (x.connected || x.bot));
  const fillPoke = (boxId, rowId, hide) => {
    const box = $(boxId), row = $(rowId);
    if (!box || !row) return;
    box.hidden = hide || !others.length;
    if (!box.hidden) {
      row.innerHTML = others.map(x => `<button type="button" class="poke-btn" data-pk="${x.id}">${avatarImg(x)}<span>${esc(x.name)}</span></button>`).join('');
      row.querySelectorAll('[data-pk]').forEach(b => { b.onclick = () => sendPoke(b.dataset.pk, b); });
    }
  };
  const pKey = others.map(x => `${x.id}:${x.name}:${x.look}:${x.color}`).join('|');
  if (pKey !== pokeDrawn || $('pokeBox')?.hidden !== (!others.length || l.playing)) {
    pokeDrawn = pKey;
    fillPoke('pokeBox', 'pokeRow', !!l.playing);
    fillPoke('overPoke', 'overPokeRow', false);
  }
  lastLobby = l;
  if ($('boss').classList.contains('on') && bossView === 'sala' && boss) openBoss('sala');
  renderVoteBox(l);
  if (!l.playing) {
    if (window.gamePaused) applyPause(false, null, 0, true);
    $('pauseScreen')?.classList.remove('on');
    waitText();
    if (pad || !showing('wait')) { stopPad(); show('wait'); }
  }
});
const dropRoomStorage = () => { const c = sessionStorage.getItem('room'); if (c) localStorage.removeItem('party_rec_' + c); sessionStorage.removeItem('room'); };
socket.on('room:closed', () => { me = null; Mini.leave(); closeBoss(); setBoss(false); tvNote(true); dropRoomStorage(); keepAwake(false); stopPad(); show('join'); $('err').textContent = 'La sala se cerró'; });
socket.on('player:kicked', () => { me = null; Mini.leave(); closeBoss(); setBoss(false); dropRoomStorage(); keepAwake(false); stopPad(); show('join'); $('err').textContent = 'Te han sacado de la sala'; });

// Lo que se lee mientras se espera: por dónde va la fiesta, quién la ha ganado o quién elige.
let news = null, room = {};
function waitText() {
  const e = news?.end, inParty = !!news?.inParty && news.view === 'next' && !room.playing;
  // En la fiesta, lo primero que se ve es qué juego viene y cómo va cada cual.
  const ended = !inParty && !room.playing && !!e?.table?.length;
  $('partyNow').hidden = !inParty && !ended; $('wait').classList.toggle('fiesta', inParty);
  const t = (inParty ? news.table : e?.table) || [], mine = t.find(([id]) => id === me?.id)?.[1] || 0, place = t.filter(([, p]) => p > mine).length + 1, pts = `${mine} ${mine === 1 ? 'punto' : 'puntos'}`;
  if (ended) $('partyNow').innerHTML = `<small>🏆 Fin de la fiesta</small><b>${e.best.length === 1 ? (e.best[0] === me?.name && place === 1 ? '¡Has ganado la fiesta!' : `¡Gana ${esc(e.best[0])}!`) : '¡Empate en la fiesta!'}</b>${t.some(([id]) => id === me?.id) ? `<span>Has quedado en el puesto ${place} de ${t.length} · ${pts}</span>` : ''}`;
  if (inParty) {
    $('partyNow').innerHTML = `<small>🎉 Modo fiesta · Juego ${news.n} de ${news.total}</small><b>${esc(news.emoji || '')} ${esc(news.name)}</b>${t.length ? `<span>Vas en el puesto ${place} de ${Math.max(t.length, place)} · ${pts}</span>` : ''}<em>Empieza enseguida</em>`;
  }
  $('waitTxt').innerHTML = room.playing ? 'Hay una partida en marcha.<br>Entras en la siguiente.'
    : news?.view === 'next' ? ''
    : e?.list?.length ? `<b class="champ">🏆 ${e.best.length === 1 ? `¡${esc(e.best[0])} gana la fiesta!` : '¡Empate en la fiesta!'}</b><br>${e.list.slice(0, 6).map(([n, p], i) => `${i + 1}. ${esc(n)} ${p}`).join(' · ')}`
    : room.noTv ? (boss ? 'Cuando estéis todos, elige juego.' : `${esc(room.boss)} elige el juego.`)
    : 'Mira la pantalla grande.<br>El juego empezará pronto.';
}
socket.on('news', n => { news = n; if (me) waitText(); });
// El QR se puede enseñar en cualquier momento: en la sala, en la pausa o al acabar. Quien entra a media partida juega en la siguiente.
const openInvite = () => socket.emit('invite', r => {
  closeSensorDiag();
  $('boss').classList.add('on'); bossView = 'invitar'; $('bossTitle').textContent = 'Invitar'; $('bossBody').scrollTop = 0;
  $('bossBody').innerHTML = `<h3>Que lo escaneen con la cámara</h3><img class="qrbox" src="${r.qr}" alt="Código QR de la sala"><h3>O que escriban este código</h3><p class="bigcode">${esc(r.code)}</p><button class="btn big" id="sendUrl">Enviar enlace</button>${boss && !room.noTv ? '<button class="btn ghost" id="qrTv">📺 Enseñar el QR en la tele</button>' : ''}<p class="soft">${room.playing ? 'Quien entre ahora jugará en la siguiente partida.' : 'Se puede entrar en cualquier momento, también a media partida.'}</p>`;
  if ($('qrTv')) $('qrTv').onclick = () => { act({ do: 'qr' }); $('qrTv').textContent = '✅ Ya sale en la tele'; };
  $('sendUrl').onclick = async () => {
    try { if (navigator.share) return await navigator.share({ title: 'Party Navidad', text: '¡Juega con nosotros!', url: r.url }); await navigator.clipboard.writeText(r.url); $('sendUrl').textContent = '¡Copiado!'; }
    catch (err) { if (err.name !== 'AbortError') $('sendUrl').textContent = r.url.replace(/^https?:\/\//, ''); }
  };
});

for (const id of ['inviteBtn', 'pauseInvite', 'overInvite']) $(id).onclick = openInvite;

// La tele se ha quedado sin conexión: la sala sigue abierta y conviene saberlo.
function tvNote(ok) { $('lost').textContent = ok ? 'Reconectando…' : 'La tele se ha desconectado. Esperad un momento…'; $('lost').style.display = ok ? 'none' : 'block'; }
socket.on('tv', ok => { if (me) tvNote(ok); });

// ---------- Elegir juego desde el móvil (solo quien lleva más tiempo en la sala) ----------
let boss = false, panel = null, lastLobbyPanel = null, bossView = '', bossMode = 'auto', bossLen = 'normal', bossSize = '5', bossCat = 'all', bossQuery = '';
const BOSS_CATS = {
  real: new Set(['duendes', 'karts', 'bandeja-de-nieve', 'caza-el-color', 'sopla-el-regalo', 'agita-la-zambomba', 'estatua-de-hielo', 'camarero-navideno']),
  action: new Set(['apaga-la-llama', 'carrera-de-renos', 'bolas-de-nieve', 'papa-noel', 'serpientes']),
  party: new Set(['quiz', 'adivina-la-cancion', 'dibuja', 'polilla', 'impostor', 'quien', 'que-soy', 'stop']),
  classic: new Set(['domino', 'oca', 'parchis', 'ahorcado', 'bingo', 'flota']),
};
function absorbPanel(p) {
  if (!p) return;
  panel = p;
  if (p.games) lastLobbyPanel = p;
  else if (p.lobbyGames) lastLobbyPanel = { view: 'lobby', games: p.lobbyGames, favs: p.lobbyFavs || [], party: !!p.lobbyParty, both: [0, 1].every(t => (lastLobby?.players || []).some(x => x.team === t)) };
}
function setBoss(on) {
  if (on === boss) return;
  boss = on; if (!on) { panel = null; lastLobbyPanel = null; return drawBoss(); }
  socket.emit('boss:panel', p => { absorbPanel(p); drawBoss(); });
}
socket.on('panel', p => { boss = true; absorbPanel(p); drawBoss(); });
const act = d => { socket.emit('boss:do', d); buzz(15); };
function drawBoss() {
  const lob = boss && panel?.view === 'lobby', next = boss && panel?.view === 'next';
  $('bossBtn').hidden = !lob; $('bossNext').hidden = !next;
  $('overInvite').hidden = !boss;
  if ($('overBoss')) $('overBoss').hidden = !boss || !showing('over') || !!$('rematchBtn')?.hidden;
  if (me) waitText();
  if (!lob) {
    if (!(showing('over') && !panel?.inParty) && !['invitar', 'sensores', 'sala'].includes(bossView)) closeBoss();
  } else if ($('boss').classList.contains('on') && bossView === '') {
    if (document.activeElement?.id !== 'bSearch') renderBossList();
  }
  if (next) {
    $('bossNext').innerHTML = `<div><button class="btn" data-do="go">Empezar ya</button><button class="btn ghost" data-do="pause">${panel.paused ? 'Seguir cuenta' : 'Pausar'}</button><button class="btn ghost" data-do="skip">Saltar</button><button class="btn ghost" data-do="stop">Terminar</button></div>`;
    $('bossNext').querySelectorAll('button').forEach(b => {
      b.onclick = () => {
        if (b.dataset.do === 'stop' && !b.dataset.sure) {
          b.dataset.sure = 1; b.textContent = '¿Seguro?';
          setTimeout(() => { if (b.isConnected && b.dataset.sure) { delete b.dataset.sure; b.textContent = 'Terminar'; } }, 3500);
          return;
        }
        act({ do: b.dataset.do });
      };
    });
  }
}
let stopSensorDiag = null;
function closeSensorDiag() { stopSensorDiag?.(); stopSensorDiag = null; }
function closeBoss() { closeSensorDiag(); $('boss').classList.remove('on'); bossView = ''; }
function openSensorTest() {
  closeSensorDiag();
  bossView = 'sensores';
  $('bossTitle').textContent = 'Probar sensores';
  $('boss').classList.add('on');
  const body = $('bossBody'); body.scrollTop = 0;
  const needHttps = !isSecureContext && room.secure;
  body.innerHTML = `<div class="sens-box">
    ${needHttps ? `<div class="sens-row"><h3>🔒 Conexión segura (HTTPS)</h3><p class="soft">Para usar cámara, micrófono e inclinación abre la página segura antes de empezar.</p>${typeof certHelp === 'function' ? certHelp(room.secure) : ''}<button class="btn big" id="stJump">🔒 Abrir página segura</button></div>` : ''}
    <div class="sens-row">
      <h3>📱 Inclinación y movimiento</h3>
      <div class="sens-dial"><div class="sens-dot" id="stDot"></div></div>
      <p class="soft" id="stTilt">Pulsa para comprobar giroscopio y acelerómetro</p>
      <button class="btn" id="stMotBtn" type="button">📱 Probar inclinación</button>
    </div>
    <div class="sens-row">
      <h3>🎤 Micrófono (Sopla el regalo)</h3>
      <div class="sens-bar"><i id="stMicBar"></i></div>
      <p class="soft" id="stMicTxt">Pulsa para comprobar el soplo</p>
      <button class="btn ghost" id="stMicBtn" type="button">🎤 Probar micrófono</button>
    </div>
  </div>`;
  let stopM = null, stopA = null, motGen = 0, micGen = 0;
  stopSensorDiag = () => { motGen++; micGen++; stopM?.(); stopM = null; stopA?.(); stopA = null; };
  if ($('stJump')) $('stJump').onclick = () => jumpToSecure(room.secure, $('stJump'));
  const startMotion = async () => {
    const g = ++motGen;
    if ($('stMotBtn')) $('stMotBtn').disabled = true;
    const ok = await Sensors.requestMotion();
    if (g !== motGen || bossView !== 'sensores') return;
    if (ok === 'denied' || ok === 'error') {
      if ($('stTilt')) $('stTilt').textContent = '⚠️ Permiso denegado o bloqueado (siempre podrás jugar con el dedo)';
      if ($('stMotBtn')) $('stMotBtn').disabled = false;
      return;
    }
    stopM?.();
    let got = false;
    stopM = Sensors.watchMotion(s => {
      if (g !== motGen || bossView !== 'sensores' || s.motionOnly) return;
      got = true;
      const dot = $('stDot'), txt = $('stTilt');
      if (dot) {
        const dx = clamp(s.gx * 52, -46, 46), dy = clamp(-s.gy * 52, -46, 46);
        dot.style.transform = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px)`;
        dot.style.background = s.flatDeg <= 13 ? '#1fa85f' : s.flatDeg <= 24 ? '#e8a100' : '#dc2b3c';
      }
      if (txt) txt.textContent = `✅ Sensor activo · Inclinación: ${Math.round(s.flatDeg)}° (${s.source})`;
    });
    setTimeout(() => {
      if (g === motGen && bossView === 'sensores' && !got) {
        stopM?.(); stopM = null;
        if ($('stTilt')) $('stTilt').textContent = 'ℹ️ Sin lecturas de sensor en este navegador (se usará modo táctil)';
        if ($('stMotBtn')) $('stMotBtn').disabled = false;
      }
    }, 1500);
  };
  if ($('stMotBtn')) $('stMotBtn').onclick = startMotion;
  if (!needHttps && !Sensors.needsMotionPermission()) startMotion();
  if ($('stMicBtn')) $('stMicBtn').onclick = async () => {
    const g = ++micGen;
    $('stMicBtn').disabled = true;
    stopA?.(); stopA = null;
    try {
      const stop = await Sensors.watchMic(v => {
        if (g !== micGen || bossView !== 'sensores') return;
        if ($('stMicBar')) $('stMicBar').style.width = `${Math.round(v * 100)}%`;
        if ($('stMicTxt')) $('stMicTxt').textContent = v > 0.25 ? '✅ ¡Soplo detectado!' : '✅ Micrófono activo · Sopla suave';
      });
      if (g !== micGen || bossView !== 'sensores') return stop();
      stopA = stop;
    } catch {
      if (g !== micGen || bossView !== 'sensores') return;
      if ($('stMicTxt')) $('stMicTxt').textContent = '⚠️ Micrófono no disponible (podrás usar el fuelle táctil)';
      if ($('stMicBtn')) $('stMicBtn').disabled = false;
    }
  };
}
if ($('sensorBtn')) $('sensorBtn').onclick = () => openSensorTest();
// '' = lista de juegos, 'fiesta' = modo fiesta, id = opciones de un juego
function openBoss(view) {
  const srcPanel = panel?.games ? panel : lastLobbyPanel;
  if (!srcPanel?.games) return;
  closeSensorDiag();
  const body = $('bossBody'), top = view === bossView ? body.scrollTop : 0; bossView = view; $('boss').classList.add('on');
  const g = srcPanel.games.find(q => q.id === view);
  if (g) {
    const now = optionsOf(g, g.last, srcPanel.both); $('bossTitle').textContent = g.name;
    body.innerHTML = `<img class="cover" src="/img/cover-${g.id}.jpg" alt="" onerror="this.remove()"><div id="bossOpts"></div><div class="boss-foot"><button class="btn big" id="bossGo">${room.noTv ? '¡A jugar!' : 'Empezar en la tele'}</button></div>`;
    drawOptions($('bossOpts'), g, now, srcPanel.both);
    $('bossGo').onclick = () => { act({ do: 'play', game: g.id, opts: now }); closeBoss(); };
  } else if (view === 'fiesta') {
    let size = bossSize; $('bossTitle').textContent = 'Modo fiesta';
    body.innerHTML = `<h3>¿Cuántos juegos?</h3><div class="bo" id="bSize"><button data-c="fav">⭐ Los favoritos</button><button data-c="real">📱 Mundo real</button><button data-c="3">⚡ Rápida: 3 juegos</button><button data-c="5">🎄 Normal: 5 juegos</button><button data-c="classic">🎲 Los clásicos</button><button data-c="all">✨ Todos</button></div><h3>¿Cómo se juega?</h3><div class="bo two" id="bMode"><button data-c="auto">🎁 Lo habitual</button><button data-c="solo">👤 Individual</button><button data-c="equipos">👥 Por equipos</button><button data-c="mix">🔀 Alternando</button></div><h3>¿Partidas cortas o largas?</h3><div class="bo three" id="bLen"><button data-c="corta">⚡ Cortas</button><button data-c="normal">🎄 Normales</button><button data-c="larga">⏳ Largas</button></div><div class="boss-foot"><button class="btn big" id="bossGo">Empezar la fiesta</button></div>`;
    const mark = () => { for (const [id, now, set] of [['bSize', size, v => { size = bossSize = v; }], ['bMode', bossMode, v => { bossMode = v; }], ['bLen', bossLen, v => { bossLen = v; }]]) $(id).querySelectorAll('button').forEach(b => { b.setAttribute('aria-pressed', b.dataset.c === now); b.onclick = () => { set(b.dataset.c); mark(); }; }); }; mark();
    $('bossGo').onclick = () => { act({ do: 'party', size, mode: bossMode, len: bossLen }); closeBoss(); };
  } else if (view === 'sala') {
    bossView = 'sala'; $('bossTitle').textContent = 'Gestionar sala';
    const ps = lastLobby?.players || [];
    body.innerHTML = `<div class="botrow"><button class="btn ghost" data-do="shuffle">🔀 Mezclar equipos</button><button class="btn ghost" data-do="bots">🤖 +2 bots</button>${ps.some(x => x.bot) ? '<button class="btn ghost" data-do="nobots">Quitar bots</button>' : ''}</div>
      ${!lastLobby?.fixedName || lastLobby.fixed === me.id ? `<button class="btn ghost" id="fixBoss" aria-pressed="${lastLobby?.fixed === me.id}">${lastLobby?.fixed === me.id ? '👑 Este móvil manda siempre · Quitar' : '👑 Mandar siempre desde este móvil'}</button>` : ''}
      <h3>Jugadores (${ps.length})</h3>
      ${ps.map(x => `<div class="room-row">${avatarImg(x)}<b>${esc(x.name)}${x.ready ? ' ✅' : ''}${!x.connected && !x.bot ? ' · 💤' : ''}</b><button type="button" data-mv="${x.id}">${x.team ? '🟢→🔴' : '🔴→🟢'}</button>${x.id !== me.id ? `<button type="button" data-kk="${x.id}">✕</button>` : ''}</div>`).join('')}`;
    body.querySelectorAll('[data-do]').forEach(b => { b.onclick = () => act({ do: b.dataset.do }); });
    if ($('fixBoss')) $('fixBoss').onclick = () => { buzz(15); socket.emit('boss:fix', lastLobby.fixed !== me.id); };
    body.querySelectorAll('[data-mv]').forEach(b => { b.onclick = () => act({ do: 'move', id: b.dataset.mv }); });
    body.querySelectorAll('[data-kk]').forEach(b => { b.onclick = () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = '¿Echar?'; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = '✕'; } }, 2500); return; } act({ do: 'kick', id: b.dataset.kk }); }; });
  } else {
    bossView = ''; $('bossTitle').textContent = 'Elegir juego';
    const vCounts = new Map();
    for (const gid of Object.values(lastLobby?.votes || {})) vCounts.set(gid, (vCounts.get(gid) || 0) + 1);
    const pills = [
      ['all', '✨ Todos'], ['votes', `🗳️ Votados${vCounts.size ? ` (${vCounts.size})` : ''}`],
      ['fav', '⭐ Favoritos'], ['real', '📱 Real'], ['action', '⚡ Acción'], ['party', '🧠 Mesa'], ['classic', '🎲 Clásicos'],
    ];
    body.innerHTML = `<div class="b-quick"><button type="button" id="bRnd">🎲 Sorpresa</button><button type="button" id="bFiesta" ${srcPanel.party ? '' : 'disabled'}>🎉 Fiesta</button><button type="button" id="bRoom">👥 Sala</button></div>
      <div class="b-pills">${pills.map(([id, lbl]) => `<button type="button" data-bc="${id}" aria-pressed="${bossCat === id}">${lbl}</button>`).join('')}</div>
      <input class="b-search" id="bSearch" type="search" placeholder="🔎 Buscar entre ${srcPanel.games.length} juegos…" value="${esc(bossQuery)}">
      <div id="bossList" class="b-list"></div>`;
    if ($('bRnd')) $('bRnd').onclick = () => { act({ do: 'random' }); closeBoss(); };
    if ($('bFiesta')) $('bFiesta').onclick = () => openBoss('fiesta');
    if ($('bRoom')) $('bRoom').onclick = () => openBoss('sala');
    body.querySelectorAll('[data-bc]').forEach(b => {
      b.onclick = () => {
        bossCat = b.dataset.bc;
        body.querySelectorAll('[data-bc]').forEach(x => x.setAttribute('aria-pressed', x.dataset.bc === bossCat));
        renderBossList();
      };
    });
    if ($('bSearch')) $('bSearch').oninput = e => { bossQuery = e.target.value; renderBossList(); };
    renderBossList();
  }
  body.scrollTop = top;
}
function renderBossList() {
  const srcPanel = panel?.games ? panel : lastLobbyPanel;
  const box = $('bossList');
  if (!srcPanel?.games || !box) return;
  const vCounts = new Map();
  for (const gid of Object.values(lastLobby?.votes || {})) vCounts.set(gid, (vCounts.get(gid) || 0) + 1);
  const qNorm = bossQuery.trim().toLowerCase();
  const list = [...srcPanel.games]
    .filter(q => {
      if (bossCat === 'fav' && !srcPanel.favs.includes(q.id)) return false;
      if (bossCat === 'votes' && !vCounts.has(q.id)) return false;
      if (BOSS_CATS[bossCat] && !BOSS_CATS[bossCat].has(q.id)) return false;
      if (qNorm && !q.name.toLowerCase().includes(qNorm)) return false;
      return true;
    })
    .sort((a, b) => (vCounts.get(b.id) || 0) - (vCounts.get(a.id) || 0));
  box.innerHTML = list.length ? list.map(q => {
    const vc = vCounts.get(q.id) || 0;
    return `<div class="bgr"><button class="bg" data-g="${q.id}" ${q.why ? 'disabled' : ''}><img src="/img/cover-${q.id}.jpg" alt="" loading="lazy" onerror="this.style.visibility='hidden'"><span>${esc(q.name)}${vc ? `<b class="vbadge">🗳️ ${vc}</b>` : ''}${q.why ? `<small>${esc(q.why)}</small>` : ''}</span></button><button class="fav" data-f="${q.id}" aria-pressed="${srcPanel.favs.includes(q.id)}" aria-label="${srcPanel.favs.includes(q.id) ? 'Quitar de' : 'Poner en'} favoritos: ${esc(q.name)}">${srcPanel.favs.includes(q.id) ? '★' : '☆'}</button></div>`;
  }).join('') : '<p class="soft" style="padding:18px 0">No hay juegos en este filtro.</p>';
  box.querySelectorAll('.fav').forEach(b => { b.onclick = () => act({ do: 'fav', game: b.dataset.f }); });
  box.querySelectorAll('.bg').forEach(b => { b.onclick = () => openBoss(b.dataset.g); });
}
$('bossBtn').onclick = () => openBoss('');
$('bossBack').onclick = () => (bossView && bossView !== 'invitar' && bossView !== 'sensores' ? openBoss('') : closeBoss());
if ($('obRematch')) $('obRematch').onclick = () => act({ do: 'rematch' });
if ($('obRandom')) $('obRandom').onclick = () => act({ do: 'random' });
if ($('obPick')) $('obPick').onclick = () => openBoss('');

// ---------- Pausa global (cualquier jugador puede pausar y todos ven quién lo hizo) ----------
let pauseTickM = 0, pauseStartM = 0;
const stopPauseClockM = () => { clearInterval(pauseTickM); pauseTickM = 0; if ($('pauseClockM')) $('pauseClockM').textContent = ''; };
const fmtPauseM = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `En pausa ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function applyPause(paused, by, shift = 0, silent = false, elapsed = 0) {
  Clock.setPaused(paused, shift, silent);
  if (paused) { hold(false); document.activeElement?.blur?.(); }
  pad?.onPause?.(paused);
  document.getAnimations().forEach(a => { try { if (paused) { if (a.playState === 'running' && a.effect?.target?.closest?.('#play')) { a._p = true; a.pause(); } } else if (a._p) { a._p = false; a.play(); } } catch {} });
  const scr = $('pauseScreen');
  if (!scr) return;
  if (paused && by && showing('play')) {
    $('pauseBy').innerHTML = `${by.id === 'tv' ? '📺' : avatarImg(by)}<small>por:</small><span>${esc(by.name)}</span>`;
    pauseStartM = Date.now() - Math.max(0, elapsed || 0);
    clearInterval(pauseTickM);
    const showT = () => { if ($('pauseClockM')) $('pauseClockM').textContent = fmtPauseM(Date.now() - pauseStartM); };
    showT(); pauseTickM = setInterval(showT, 1000);
    scr.classList.add('on');
  } else {
    stopPauseClockM();
    scr.classList.remove('on');
  }
}
// Solo se congela el mando: quien entra con el juego en pausa tiene que ver su sala, no la pantalla a medio aparecer.
socket.on('game:pause', d => {
  if (!d.paused && d.ending) {
    stopPauseClockM();
    $('pauseScreen')?.classList.remove('on');
    Clock.setPaused(false, d.shift || 0, true);
    pad?.onPause?.(false);
    document.getAnimations().forEach(a => { try { if (a._p) { a._p = false; a.play(); } } catch {} });
    return;
  }
  applyPause(!!d.paused, d.by, d.shift || 0, !!d.silent, d.elapsed || 0);
});
$('pauseBtn').onclick = () => { buzz(20); socket.emit('player:pause', true); };
$('pauseGo').onclick = () => { buzz(20); socket.emit('player:pause', false); };

// ---------- Partida ----------
function stopPad() {
  clearPadTimers(); cancelCountdown();
  pad?.stop?.(); if (pad) pad.box = null;
  if (window.gamePaused) applyPause(false, null, 0, true);
  $('pauseScreen')?.classList.remove('on');
  $('play').classList.remove('no-pause');
  $('pauseBtn').style.display = '';
  live = false; pad = null; Clock.pace(1000);
  $('custom').innerHTML = ''; $('custom').className = ''; $('custom').style.cssText = '';
  for (const ev of ['onpointerdown', 'onpointermove', 'onpointerup', 'onpointercancel', 'onlostpointercapture']) $('custom')[ev] = null;
}
const refresh = () => { if (pad?.info) $('info').textContent = pad.info(); };
const FAST_CLOCK = new Set(['karts', 'carrera-de-renos', 'bolas-de-nieve', 'papa-noel', 'apaga-la-llama', 'duendes', 'serpientes', 'calibrar']);

socket.on('game:start', d => {
  if (!me || !PADS[d.id]) return;
  $('pokeToast')?.classList.remove('on');
  closeBoss();
  const restorePaused = d.paused || null;
  if (d.setup && pad === PADS[d.id] && pad.box) {
    if (window.gamePaused && !restorePaused) applyPause(false, null, 0, true);
    $('play').classList.toggle('no-pause', d.id === 'calibrar');
    $('pauseBtn').style.display = d.id === 'calibrar' ? 'none' : '';
    live = true; show('play'); pad.resume(d);
    if (restorePaused) applyPause(true, restorePaused.by, 0, true, restorePaused.elapsed || 0);
    return;
  } // ha vuelto la conexión a mitad
  stopPad(); pad = PADS[d.id];
  Clock.pace(FAST_CLOCK.has(d.id) ? (window.LOW_POWER ? 200 : 100) : 600);
  if (pad.turned) pad.turned = 0; if (Mini.game !== d.id) { Mini.game = d.id; Mini.hide = Mini.big = false; }
  $('play').classList.toggle('no-pause', d.id === 'calibrar');
  $('pauseBtn').style.display = d.id === 'calibrar' ? 'none' : '';
  // Primero, la cuenta atrás con las instrucciones; los paneles propios se montan al empezar.
  $('tap').className = pad.free || d.mode !== 'equipos' ? 'free' : 't' + me.team; $('tap').style.display = ''; $('icon').style.display = pad.panel ? 'none' : '';
  $('info').textContent = '';
  $('howto').innerHTML = d.instructions.map(t => `<li>${esc(t)}</li>`).join('');
  show('play');
  if (restorePaused) Clock.setPaused(true, 0, true);
  pad.start(d); refresh();
  if (d.setup) {
    live = true; $('tap').style.display = 'none'; pad.mount($('custom'));
    if (restorePaused) applyPause(true, restorePaused.by, 0, true, restorePaused.elapsed || 0);
    return;
  } // este lleva su propia cuenta atrás
  cancelCountdown = countdown(d.startAt, n => { $('tapTxt').textContent = n; }, () => {
    live = true; $('howto').innerHTML = '';
    if (pad.panel) { $('tap').style.display = 'none'; pad.mount($('custom')); } else {
      $('tapTxt').textContent = pad.done ? '¡LLEGASTE!' : (pad.until && Clock.now() < pad.until) ? '¡PILLADO!' : pad.go;
      refresh();
      if (preHeld && pad.hold && !window.gamePaused) hold(true);
    }
  });
  if (restorePaused) applyPause(true, restorePaused.by, 0, true, restorePaused.elapsed || 0);
});
socket.on('game:event', e => { if (pad?.event) { pad.event(e); refresh(); } });
socket.on('game:over', r => {
  document.activeElement?.blur();
  if (r.partial && pad?.keep && pad.box) {
    clearPadTimers(); cancelCountdown();
    pad.keep();
    if (window.gamePaused) applyPause(false, null, 0, true);
    live = false;
  } else stopPad();
  show('over'); // entre partida y partida, la cámara sigue encendida
  $('overTxt').textContent = r.title || (r.won === null ? '¡Empate!' : r.won ? '¡Habéis ganado!' : 'Esta vez no');
  $('overSub').textContent = r.note; if (r.won) { buzz([40, 40, 40, 40, 120]); pulse('#ffd166', 320); }
  const ranked = r.place != null && r.of != null;
  $('overMatch').textContent = matchText(r); $('overWho').innerHTML = avatarImg(me);
  $('overPlace').hidden = !ranked; $('overPlace').textContent = ranked ? `Puesto ${r.place} de ${r.of}` : '';
  const ptsFinal = r.partial ? r.total : r.pts;
  $('overPts').hidden = r.pts == null;
  $('overPts').innerHTML = r.pts == null ? '' : `<small>Tu puntuación</small><b id="overPtsVal">${window.LOW_POWER ? ptsFinal : 0}</b>${r.partial && r.pts !== r.total ? `<small>+${r.pts} en esta partida</small>` : ''}`;
  if (r.pts != null && !window.LOW_POWER && ptsFinal > 0) {
    const valEl = $('overPtsVal'), t0 = performance.now(), dur = 520;
    const stepPts = nowT => {
      if (!valEl?.isConnected) return;
      const q = Math.min(1, (nowT - t0) / dur);
      valEl.textContent = Math.round(ptsFinal * (1 - (1 - q) ** 3));
      if (q < 1) requestAnimationFrame(stepPts);
    };
    requestAnimationFrame(stepPts);
  }
  $('overTeams').innerHTML = r.sides ? `<small>Por equipos · vas con el ${TEAM[r.team].name}</small>${sidesHtml(r)}` : '';
  $('overRank').innerHTML = r.partial ? 'Enseguida empieza la siguiente…' : r.points ? `<b>+${r.points}</b> para el ranking${r.general ? `. Vas en el puesto ${r.general}` : ''}` : '';
  const blockRematch = !!r.partial || !!panel?.inParty || !!news?.inParty || panel?.gameId === 'calibrar' || pad === PADS.calibrar;
  if ($('rematchBtn')) {
    $('rematchBtn').hidden = blockRematch;
    $('rematchBtn').disabled = false;
    $('rematchBtn').classList.remove('sent');
    $('rematchBtn').textContent = '🔁 Pedir revancha';
  }
  if ($('obRematch')) $('obRematch').textContent = '🔁 Revancha';
  if ($('overBoss')) $('overBoss').hidden = !boss || blockRematch;
});

// El aviso sale en el mismo instante del contacto; lo visual va después.
let flashTimer = 0, preHeld = false;
function flash(cls, ms) {
  clearTimeout(flashTimer);
  $('tap').classList.remove('hit', 'bad'); $('tap').classList.add(cls);
  flashTimer = setTimeout(() => $('tap').classList.remove(cls), ms);
}
function tap() {
  if (!live || !pad?.tap || window.gamePaused) return;
  pad.tap(); flash('hit', 70); refresh(); buzz(10);
}
const hold = on => {
  preHeld = !!on;
  if (pad?.hold && ((live && !window.gamePaused) || !on)) pad.press(on);
};
$('tap').addEventListener('touchstart', e => { e.preventDefault(); hold(true); for (let i = 0; i < e.changedTouches.length; i++) tap(); }, { passive: false });
for (const ev of ['touchend', 'touchcancel']) $('tap').addEventListener(ev, e => { e.preventDefault(); if (!e.targetTouches.length) hold(false); }, { passive: false });
$('tap').addEventListener('mousedown', () => { hold(true); tap(); });
addEventListener('mouseup', () => hold(false));
document.addEventListener('visibilitychange', () => { if (document.hidden) hold(false); else if (wakeWanted) keepAwake(true); });
addEventListener('blur', () => hold(false));
addEventListener('keydown', e => { if (e.code === 'Space' && !e.repeat && showing('play') && !pad?.panel && !window.gamePaused) { e.preventDefault(); hold(true); tap(); } });
addEventListener('keyup', e => { if (e.code === 'Space') hold(false); });
addEventListener('contextmenu', e => e.preventDefault());

socket.connect();
if (window.early) join(false); // pulsó «Entrar» antes de que esto cargara
