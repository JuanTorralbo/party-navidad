// Pantalla grande: sala, selector de juego, modo fiesta y partida.
// Cada juego es una vista con: resize(W,H,k), start(s), state(s), event(e), over(s), frame(ctx,dt).
const VIEWS = { 'karts': KartView, 'polilla': MothView, 'impostor': ImpostorView, 'quien': WhoView, 'que-soy': WhoAmIView, 'duendes': ElfView, 'bandeja-de-nieve': SnowTrayView, 'caza-el-color': ColorHuntView, 'sopla-el-regalo': BlowGiftView, 'agita-la-zambomba': ShakeRhythmView, 'estatua-de-hielo': IceStatueView, 'camarero-navideno': WaiterView, 'quiz': QuizView, 'adivina-la-cancion': SongView, 'bolas-de-nieve': SnowballView, 'papa-noel': SantaView, 'carrera-de-renos': RaceView, 'dibuja': DrawView, 'apaga-la-llama': FlameView, 'domino': DominoView, 'oca': OcaView, 'parchis': ParchisView, 'ahorcado': HangmanView, 'bingo': BingoView, 'serpientes': SnakeView, 'flota': FleetView, 'stop': StopView, 'calibrar': CalibrateView };
const GO_TEXT = { 'karts': '¡Gas!', 'polilla': '¡Haced trampas!', 'impostor': '¡Al móvil!', 'quien': '¡Preguntad!', 'que-soy': '¡A preguntar!', 'duendes': '¡A cazar!', 'bandeja-de-nieve': '¡Plano!', 'caza-el-color': '¡A buscar!', 'sopla-el-regalo': '¡A soplar!', 'agita-la-zambomba': '¡A agitar!', 'estatua-de-hielo': '¡Posturas!', 'camarero-navideno': '¡Equilibrio!', 'quiz': '¡Vamos!', 'adivina-la-cancion': '¡Oído!', 'bolas-de-nieve': '¡Fuego!', 'papa-noel': '¡Adelante!', 'carrera-de-renos': '¡A correr!', 'dibuja': '¡A dibujar!', 'apaga-la-llama': '¡TOCA!', 'domino': '¡Al dominó!', 'oca': '¡A tirar!', 'parchis': '¡A jugar!', 'ahorcado': '¡A adivinar!', 'bingo': '¡Suerte!', 'serpientes': '¡A comer!', 'flota': '¡Al ataque!', 'stop': '¡Atentos!', 'calibrar': 'Mira el anillo' };
const MUSIC = { 'karts': 'race', 'polilla': 'lobby', 'impostor': 'lobby', 'quien': 'lobby', 'que-soy': 'lobby', 'quiz': 'lobby', 'adivina-la-cancion': 'lobby', 'bandeja-de-nieve': 'party', 'caza-el-color': 'rush', 'sopla-el-regalo': 'festive', 'agita-la-zambomba': 'rush', 'estatua-de-hielo': 'festive', 'camarero-navideno': 'party', 'carrera-de-renos': 'race', 'bolas-de-nieve': 'party', 'duendes': 'party', 'apaga-la-llama': 'rush', 'dibuja': 'festive', 'domino': 'festive', 'oca': 'party', 'parchis': 'festive', 'ahorcado': 'festive', 'bingo': 'festive', 'serpientes': 'rush', 'flota': 'party', 'stop': 'lobby' };

// ---------- Conexión ----------
let roomUrl = '', knownHumans = null, isMiniHost = !MINI, lobbyDirty = false;
const store = { get(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch { return null; } }, set(k, v) { sessionStorage.setItem(k, JSON.stringify(v)); } };
socket.on('connect', () => {
  $('lost').style.display = 'none';
  if (MINI) return watch();
  socket.emit('host:create', { token: sessionStorage.getItem('hostToken'), last: localStorage.getItem('hostToken') }, res => {
    if (res.serverNow != null) Clock.snap(res.serverNow);
    if (res.paused) applyPause(true, res.paused, 0, true, res.pausedElapsed || 0);
    else if (window.gamePaused) applyPause(false, null, 0, true);
    sessionStorage.setItem('hostToken', res.token); localStorage.setItem('hostToken', res.token); panelSent = '';
    if (partyRoom && partyRoom !== res.token) { party = null; clearInterval(partyTimer); }
    if (!party) restoreParty(res.token);
    roomUrl = res.url;
    $('qr').src = res.qr; $('code').textContent = res.code; QrPop.set(res.qr, res.code); $('url').textContent = res.url.replace(/^https?:\/\//, '').split('?')[0];
    showRanking(res.ranking); renderLobby(res.lobby);
  });
});
socket.on('disconnect', () => { if (!MINI) $('lost').style.display = 'block'; });

// ---------- Dentro de un móvil (?mini=CÓDIGO) ----------
// Se ve lo mismo que en la tele, sin sonido ni botones. En una sala sin tele, uno de los móviles hace de tele.
if (MINI) {
  document.documentElement.classList.add('mini'); HTMLElement.prototype.focus = () => {}; // que no le quite el teclado al mando
  Sound.muted = true; $('scene').style.display = 'none';
  window.miniSound = () => { Sound.unlock(); return !Sound.toggle(); };
  addEventListener('visibilitychange', () => { if (document.hidden) socket.emit('mini:away'); });
  socket.on('mini:off', () => { isMiniHost = false; party = null; clearInterval(partyTimer); });
}
// El QR, a mano en cualquier momento: en la pausa, entre juego y juego, con la tecla Q o pedido desde el móvil que manda.
const QrPop = {
  timer: 0, seen: null,
  set(qr, code) { document.querySelectorAll('.qr-img').forEach(i => { i.src = qr; }); if (code) document.querySelectorAll('.qr-code').forEach(b => { b.textContent = code; }); },
  show() { if (MINI || $('pauseBox').style.display === 'flex') return; /* en la pausa ya sale */ this.note(''); $('qrPop').hidden = false; clearTimeout(this.timer); this.timer = setTimeout(() => this.hide(), 60000); },
  hide() { clearTimeout(this.timer); $('qrPop').hidden = true; },
  note(name) { document.querySelectorAll('.qr-note').forEach(n => { n.classList.toggle('in', !!name); n.textContent = name ? `✅ ${name} ya está dentro` : '¿Falta alguien? Que lo escanee'; }); },
  people(list) { const now = list.filter(p => !p.bot), fresh = this.seen && now.filter(p => !this.seen.has(p.id)); this.seen = new Set(now.map(p => p.id)); if (fresh?.length) this.note(fresh.map(p => p.name).join(' y ')); },
};
let wasId = ''; // si hacía de tele y se le cortó, lo dice para que no se espere a la conexión vieja
function watch() {
  isMiniHost = false; party = null; clearInterval(partyTimer); const was = wasId; wasId = socket.id;
  socket.emit('mini:watch', MINI, was, res => {
    if (res.serverNow != null) Clock.snap(res.serverNow);
    if (res.paused) applyPause(true, res.paused, 0, true, res.pausedElapsed || 0);
    else if (window.gamePaused) applyPause(false, null, 0, true);
    if (res.lobby) renderLobby(res.lobby);
  });
}
socket.on('mini:host', d => { // le toca hacer de tele: sigue la fiesta por donde iba
  isMiniHost = true;
  panelSent = ''; try { const s = JSON.parse(d.party); if (s) { partyMode = s.mode || 'auto'; partySize = s.size || 'normal'; party = { queue: s.queue, total: s.total, points: new Map(s.points), flip: s.flip, now: '' }; } } catch {}
  renderLobby(d.lobby);
});
socket.on('lobby', renderLobby);
socket.on('host:qr', d => {
  if (!d?.url || !d?.qr) return;
  roomUrl = d.url;
  $('qr').src = d.qr; QrPop.set(d.qr);
  $('url').textContent = d.url.replace(/^https?:\/\//, '').split('?')[0];
});
socket.on('ranking', showRanking);
let reactStamp = [], lastComboAt = 0;
socket.on('react', d => {
  if (MINI) return;
  const layer = $('reactLayer'); if (!layer || !d?.emoji) return;
  if (layer.childElementCount >= 20) layer.firstElementChild?.remove();
  const el = document.createElement('div');
  el.className = `react-pop${d.text ? ' shout' : ''}`;
  el.style.left = `${(d.text ? 16 : 10) + Math.random() * (d.text ? 68 : 80)}%`;
  el.style.setProperty('--dx', `${Math.round((Math.random() - 0.5) * 110)}px`);
  el.style.setProperty('--c', runnerColor(d.color || 0));
  el.innerHTML = d.text
    ? `<b>${esc(d.emoji)} ${esc(d.text)}</b><span>${esc(d.name || '')}</span>`
    : `<i>${esc(d.emoji)}</i><span>${esc(d.name || '')}</span>`;
  layer.append(el);
  if (!MINI && !window.gamePaused) Sound.pop();
  setTimeout(() => el.remove(), d.text ? 2950 : 2450);

  // Combo de grupo cuando varios jugadores reaccionan juntos
  const nowMs = Date.now();
  reactStamp = reactStamp.filter(x => nowMs - x < 2400);
  reactStamp.push(nowMs);
  if (reactStamp.length >= 3 && nowMs - lastComboAt > 5000) {
    lastComboAt = nowMs; reactStamp = [];
    const c = document.createElement('div');
    c.className = 'react-combo';
    c.textContent = '🔥 ¡LA SALA ESTÁ ON FIRE!';
    layer.append(c);
    if (!MINI && !window.gamePaused) Sound.gold();
    setTimeout(() => c.remove(), 2200);
  }
});
socket.on('poke', d => {
  if (MINI) return;
  const layer = $('reactLayer'); if (!layer || !d?.from || !d?.to) return;
  const chip = document.querySelector(`.chip[data-id="${d.to.id}"]`);
  if (chip) {
    const r = chip.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      chip.classList.remove('hit'); void chip.offsetWidth; chip.classList.add('hit');
      const sp = document.createElement('div');
      sp.className = 'poke-splat';
      sp.style.left = `${r.left + r.width / 2}px`;
      sp.style.top = `${r.top + r.height / 2}px`;
      sp.textContent = '❄️';
      layer.append(sp);
      setTimeout(() => sp.remove(), 750);
    }
  }
  layer.querySelectorAll('.poke-toast').forEach(n => n.remove());
  const toast = document.createElement('div');
  toast.className = 'poke-toast';
  toast.innerHTML = `❄️ ${esc(d.from.name)} le tiró una bola de nieve a ${esc(d.to.name)}`;
  layer.append(toast);
  if (!MINI && !window.gamePaused) Sound.splat();
  setTimeout(() => toast.remove(), 2300);
});
let pendingRematch = null;
function showRematchNote(d) {
  const el = $('rematchNote');
  if (!el || !d) return;
  el.hidden = false;
  el.textContent = `🔥 ${d.count}/${d.total} piden revancha (${d.by?.name || 'Alguien'})${d.ready ? ' — ¡ALLÁ VAMOS!' : ''}`;
}
socket.on('rematch', d => {
  pendingRematch = d;
  showRematchNote(d);
  if (!MINI && !window.gamePaused) d?.ready ? Sound.gold() : Sound.pop();
});
function burstConfetti() {
  const layer = $('reactLayer'); if (!layer || MINI) return;
  const cols = ['#ffd166', '#e23a4a', '#1fa85f', '#58c4ff', '#ff7eb6', '#ffffff'];
  for (let i = 0; i < 40; i++) {
    const c = document.createElement('div');
    c.className = 'confetti';
    c.style.left = `${Math.random() * 100}%`;
    c.style.background = cols[i % cols.length];
    c.style.setProperty('--dx', `${Math.round((Math.random() - 0.5) * 240)}px`);
    c.style.setProperty('--r', `${Math.round((Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 540))}deg`);
    c.style.setProperty('--d', `${(1.9 + Math.random() * 1.3).toFixed(2)}s`);
    c.style.animationDelay = `${(Math.random() * 0.45).toFixed(2)}s`;
    layer.append(c);
    setTimeout(() => c.remove(), 3800);
  }
}
function renderVotes(l) {
  const bar = $('voteBar'); if (!bar) return;
  const tally = new Map();
  const byId = new Map(l.players.map(p => [p.id, p]));
  for (const [pid, gid] of Object.entries(l.votes || {})) {
    const p = byId.get(pid); if (!p) continue;
    if (!tally.has(gid)) tally.set(gid, []);
    tally.get(gid).push(p);
  }
  document.querySelectorAll('.gcard').forEach(card => {
    const vs = tally.get(card.dataset.id) || [];
    card.classList.toggle('voted', vs.length > 0);
    let b = card.querySelector('.vbadge');
    if (vs.length) {
      if (!b) { b = document.createElement('div'); b.className = 'vbadge'; card.append(b); }
      b.textContent = `🗳️ ${vs.length}`;
      b.title = `Votado por: ${vs.map(p => p.name).join(', ')}`;
    } else if (b) b.remove();
  });
  const ranked = [...tally.entries()].sort((a, b) => {
    const diff = b[1].length - a[1].length;
    if (diff) return diff;
    const ga = games.find(x => x.id === a[0]), gb = games.find(x => x.id === b[0]);
    return (gb && !missing(gb) ? 1 : 0) - (ga && !missing(ga) ? 1 : 0);
  });
  if (!ranked.length || l.playing) { bar.hidden = true; return; }
  const [topId, voters] = ranked[0];
  const g = games.find(x => x.id === topId);
  if (!g) { bar.hidden = true; return; }
  const tied = ranked.filter(([, vs]) => vs.length === voters.length).map(([id]) => games.find(x => x.id === id)).filter(x => x && !missing(x));
  const no = missing(g);
  bar.hidden = false;
  if (tied.length > 1) {
    bar.innerHTML = `<span>🗳️ Empate (${voters.length} ${voters.length === 1 ? 'voto' : 'votos'}): <b>${tied.map(x => `${esc(x.emoji || '')} ${esc(x.name)}`).join(' vs ')}</b></span><button type="button" class="btn" id="playVoted">🎰 Desempatar</button>`;
    if ($('playVoted')) $('playVoted').onclick = () => spinRoulette(tied, '🎰 ¡Desempate de votaciones!');
    return;
  }
  bar.innerHTML = `<span>🗳️ Más votado: <b>${esc(g.emoji || '')} ${esc(g.name)}</b> (${voters.length} ${voters.length === 1 ? 'voto' : 'votos'})</span><div class="v-avs">${voters.slice(0, 6).map(p => avatarImg(p)).join('')}</div><button type="button" class="btn" id="playVoted"${no ? ' disabled' : ''}>${no ? esc(no) : '▶ Jugar'}</button>`;
  if ($('playVoted')) $('playVoted').onclick = () => {
    const o = optionsOf(g, lastOpts[g.id], bothTeams());
    remember(g.id, o);
    socket.emit('host:start', g.id, o);
  };
}

// ---------- Sala ----------
let drawn = '', lobby = null, games = [], wasAllReady = false;
function renderLobby(l) {
  const humans = new Set(l.players.filter(p => !p.bot).map(p => p.id));
  if (knownHumans && !l.playing && [...humans].some(id => !knownHumans.has(id))) Sound.join();
  knownHumans = humans;
  QrPop.people(l.players);
  lobby = l; if (l.games) games = l.games;
  if (l.favs) favs = l.favs;
  if (MINI) { if (!l.playing) { leaveGame(); if (party) partyLobby(); } return sendPanel(); }
  // Durante una partida en curso el lobby está oculto: evita reconstruir el DOM de 26 tarjetas a mitad de 60 FPS.
  if (l.playing && Stage.view) { lobbyDirty = true; return sendPanel(); }
  lobbyDirty = false;
  $('count').textContent = l.players.length;
  const onlineHumans = l.players.filter(p => !p.bot && p.connected);
  const readyCount = onlineHumans.filter(p => p.ready).length;
  const allReady = onlineHumans.length > 0 && readyCount === onlineHumans.length;
  const rp = $('readyPill');
  if (rp) {
    rp.hidden = !onlineHumans.length || readyCount === 0 || l.playing;
    rp.classList.toggle('all', allReady);
    rp.textContent = allReady ? `✅ ¡Todos listos! (${readyCount}/${onlineHumans.length})` : `✅ ${readyCount}/${onlineHumans.length} listos`;
  }
  if (allReady && !wasAllReady && !l.playing) Sound.good();
  wasAllReady = allReady;
  $('score').textContent = `${l.score[0]} – ${l.score[1]}`;
  const cam = $('camBadge');
  cam.textContent = l.qrLan ? '🏠 QR del wifi de casa' : l.publicUrl ? '🌐 Internet (4G/5G) + WiFi · HTTPS' : l.secure ? '📸 Cámara y volante listos' : '⚠️ Sin HTTPS (sin cámara)';
  const qm = $('qrMode');
  qm.hidden = l.qrLan == null; qm.dataset.lan = l.qrLan ? 1 : '';
  qm.textContent = l.qrLan ? '🌐 Cambiar a QR de internet' : '🏠 Cambiar a QR del wifi';
  qm.title = l.qrLan ? 'Para quien juega con datos móviles' : 'Va directo, con menos retardo. Solo para móviles conectados al wifi de casa';
  cam.className = `badge ${l.publicUrl || l.secure ? 'ok' : 'warn'}`;
  [0, 1].forEach(t => {
    const list = l.players.filter(p => p.team === t);
    $('c' + t).textContent = list.length ? `(${list.length})` : '';
    const box = $('team' + t);
    box.closest('.team')?.classList.toggle('many', list.length > 4);
    if (!list.length) { box.innerHTML = '<span class="none">Nadie todavía</span>'; return; }
    box.querySelector('.none')?.remove();
    const keep = new Set(list.map(p => p.id));
    box.querySelectorAll('.chip').forEach(el => { if (!keep.has(el.dataset.id)) el.remove(); });
    list.forEach((p, idx) => {
      let el = box.querySelector(`.chip[data-id="${p.id}"]`);
      const sig = `${p.name}|${p.look}|${p.color}|${p.ready ? 1 : 0}|${p.streak || 0}|${p.id === l.boss ? 1 : 0}|${p.id === l.fixed ? 1 : 0}|${p.bot ? 1 : 0}`;
      if (!el) {
        el = document.createElement('span');
        el.className = 'chip';
        el.dataset.id = p.id;
        el.title = 'Clic para cambiar de equipo';
        el.onclick = e => { if (e.target.closest('.kick,.crown')) return; socket.emit('host:move', p.id); };
      }
      if (el.dataset.sig !== sig) {
        const oldDot = el.querySelector('i');
        const dotCls = oldDot ? oldDot.className : '', dotTitle = oldDot ? oldDot.title : '';
        el.dataset.sig = sig;
        el.innerHTML = `${avatarImg(p)}${esc(p.name)}${p.ready ? '<span class="rdy-ok" title="Listo">✓</span>' : ''}${p.streak >= 2 ? `<b class="stk" title="Racha de victorias">🔥${p.streak}</b>` : ''}${p.id === l.boss ? '<u title="Puede elegir juego desde su móvil">📱</u>' : ''}${p.bot ? '' : `<i></i><button class="crown${p.id === l.fixed ? ' on' : ''}" type="button" aria-pressed="${p.id === l.fixed}" aria-label="Mando fijo para ${esc(p.name)}" title="${p.id === l.fixed ? 'Su móvil manda siempre. Clic para quitarlo' : 'Que su móvil mande siempre, aunque entre el último'}">👑</button>`}<button class="kick" type="button" data-kick="${p.id}" aria-label="Sacar a ${esc(p.name)}" title="Sacar de la sala">×</button>`;
        if (dotCls) { const nd = el.querySelector('i'); if (nd) { nd.className = dotCls; nd.title = dotTitle; } }
        if (el.querySelector('.crown')) el.querySelector('.crown').onclick = e => { e.stopPropagation(); socket.emit('host:boss', p.id); };
        el.querySelector('.kick').onclick = e => { e.stopPropagation(); socket.emit('host:kick', p.id); };
      }
      el.classList.toggle('off', !p.connected);
      el.classList.toggle('rdy', !!p.ready);
      if (box.children[idx] !== el) box.insertBefore(el, box.children[idx] || null);
    });
  });
  if (l.favs) favs = l.favs;
  showPings(); buildGames(games);
  $('party').disabled = l.players.length < 2; $('tune').disabled = !l.players.some(p => !p.bot); $('reset').hidden = !(l.score[0] || l.score[1]);
  for (const g of games) {
    const el = document.querySelector(`.game[data-id="${g.id}"]`), no = missing(g);
    if (el) { el.disabled = !!no; el.querySelector('em').textContent = no; }
  }
  applyFilter();
  renderVotes(l);
  if (!l.playing) { leaveGame(); if (party) partyLobby(); }
  sendPanel();
}

// Por qué no se puede jugar ahora a un juego ('' = sí se puede).
function missing(g) {
  const n = lobby.players.length;
  return n < g.minPlayers ? `Faltan jugadores: mínimo ${g.minPlayers}` : g.maxPlayers && n > g.maxPlayers ? `Máximo ${g.maxPlayers} jugadores` : '';
}
const bothTeams = () => [0, 1].every(t => lobby.players.some(p => p.team === t));

// ---------- Favoritos y filtros de categoría ----------
let favs = [], catFilter = 'all';
const REAL_GAMES = ['duendes', 'karts', 'bandeja-de-nieve', 'caza-el-color', 'sopla-el-regalo', 'agita-la-zambomba', 'estatua-de-hielo', 'camarero-navideno'];
const ACTION_GAMES = ['karts', 'bolas-de-nieve', 'papa-noel', 'carrera-de-renos', 'apaga-la-llama', 'serpientes'];
const PARTY_GAMES = ['polilla', 'impostor', 'quien', 'que-soy', 'quiz', 'adivina-la-cancion', 'dibuja', 'stop'];
const CLASSICS = ['bingo', 'serpientes', 'flota', 'stop', 'domino', 'oca', 'parchis', 'ahorcado'];
function inCategory(id, cat) {
  if (cat === 'all') return true;
  if (cat === 'playable') { const g = games.find(x => x.id === id); return !!g && !!lobby && !missing(g); }
  if (cat === 'fav') return favs.includes(id);
  if (cat === 'real') return REAL_GAMES.includes(id);
  if (cat === 'action') return ACTION_GAMES.includes(id);
  if (cat === 'party') return PARTY_GAMES.includes(id);
  if (cat === 'classic') return CLASSICS.includes(id);
  return true;
}
const CAT_LABELS = { all: '🎄 Todos', playable: '✅ Jugables', fav: '⭐ Favoritos', real: '📱 Mundo real', action: '⚡ Acción', party: '🎭 Fiesta', classic: '🎲 Clásicos' };
function applyFilter() {
  const box = $('games'); if (!box) return;
  let visible = 0;
  box.querySelectorAll('.gcard').forEach(el => {
    const show = inCategory(el.dataset.id, catFilter);
    el.hidden = !show;
    if (show) visible++;
  });
  box.querySelector('.g-empty')?.remove();
  if (!visible && games.length) {
    const emp = document.createElement('div');
    emp.className = 'g-empty';
    emp.innerHTML = catFilter === 'fav'
      ? `<b>Todavía no hay favoritos</b><span>Pulsa ☆ en cualquier juego para fijarlo arriba del todo.</span><button type="button" class="btn" id="empAll">Ver todos los juegos</button>`
      : catFilter === 'playable'
        ? `<b>Ningún juego jugable con ${lobby?.players.length || 0} jugadores</b><span>Escanead el QR o añade bots de prueba para empezar ya.</span><div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center"><button type="button" class="btn" id="empBots">🤖 Añadir bots</button><button type="button" class="btn ghost" id="empAll">Ver todos</button></div>`
        : `<b>No hay juegos en este filtro</b><button type="button" class="btn" id="empAll">Ver todos</button>`;
    box.append(emp);
    if ($('empAll')) $('empAll').onclick = () => { catFilter = 'all'; applyFilter(); };
    if ($('empBots')) $('empBots').onclick = () => socket.emit('host:bots');
  }
  $('gFilters')?.querySelectorAll('button[data-cat]').forEach(b => {
    const c = b.dataset.cat;
    const count = games.filter(g => inCategory(g.id, c)).length;
    b.textContent = `${CAT_LABELS[c] || c} (${count})`;
    b.setAttribute('aria-pressed', c === catFilter);
  });
}
$('gFilters')?.querySelectorAll('button[data-cat]').forEach(b => { b.onclick = () => { catFilter = b.dataset.cat; applyFilter(); }; });
let rlTimer = 0, rlPool = [];
function closeRoulette() { clearTimeout(rlTimer); rlTimer = 0; if ($('rouletteBox')) $('rouletteBox').style.display = 'none'; }
function spinRoulette(pool, heading = '🎰 ¡Girando la ruleta!') {
  if (!pool?.length || !$('rouletteBox')) return;
  clearTimeout(rlTimer); rlPool = pool;
  $('rlTitle').textContent = heading;
  $('rlDesc').textContent = '¿Cuál tocará ahora?…';
  $('rlStage').classList.remove('win');
  $('rlPlay').hidden = $('rlAgain').hidden = $('rlOpts').hidden = true;
  $('rouletteBox').style.display = 'flex';
  const target = pool[Math.random() * pool.length | 0];
  const steps = pool.length === 1 ? 1 : 16 + (Math.random() * 6 | 0);
  let i = 0;
  const showPick = g => {
    $('rlName').textContent = `${g.emoji || '🎮'} ${g.name}`;
    const img = $('rlImg');
    img.style.display = '';
    img.onerror = () => { img.style.display = 'none'; };
    img.src = `/img/cover-${g.id}.jpg`;
  };
  const step = () => {
    if ($('rouletteBox').style.display !== 'flex') return;
    if (i >= steps) {
      showPick(target);
      $('rlTitle').textContent = '🎉 ¡Ha tocado!';
      $('rlDesc').textContent = target.description || '';
      $('rlStage').classList.add('win');
      Sound.gold();
      Sound.say(`¡Ha tocado ${target.name}!`, { priority: true });
      $('rlPlay').hidden = $('rlOpts').hidden = false;
      $('rlAgain').hidden = pool.length < 2;
      $('rlPlay').onclick = () => {
        const o = optionsOf(target, lastOpts[target.id], bothTeams());
        remember(target.id, o); closeRoulette(); socket.emit('host:start', target.id, o);
      };
      $('rlOpts').onclick = () => { closeRoulette(); showHelp(target); };
      $('rlAgain').onclick = () => spinRoulette(rlPool, heading);
      $('rlPlay').focus({ preventScroll: true });
      return;
    }
    showPick(pool[i % pool.length]);
    Sound.flip();
    const q = i / steps;
    i++;
    rlTimer = setTimeout(step, 52 + Math.round(q * q * 220));
  };
  step();
}
if ($('rlClose')) $('rlClose').onclick = closeRoulette;
if ($('pickRnd')) $('pickRnd').onclick = () => {
  const pool = games.filter(g => !missing(g) && inCategory(g.id, catFilter));
  const list = pool.length ? pool : games.filter(g => !missing(g));
  if (!list.length) return;
  spinRoulette(list);
};
function sortGames() {
  const box = $('games'), focus = document.activeElement;
  byFavorite(games, favs).forEach((g, i) => {
    const el = box.querySelector(`.gcard[data-id="${g.id}"]`), on = favs.includes(g.id), star = el.querySelector('.fav');
    if (box.children[i] !== el) box.insertBefore(el, box.children[i]);
    star.setAttribute('aria-pressed', on); star.title = star.ariaLabel = on ? `Quitar ${g.name} de favoritos` : `Poner ${g.name} en favoritos`; star.textContent = on ? '★' : '☆';
  });
  applyFilter();
  if (box.contains(focus)) focus.focus();
}
socket.on('favs', list => { favs = list; if (drawn) sortGames(); sendPanel(); });

// ---------- Ranking ----------
let rank = { tonight: [], general: [] }, rankTab = 'general', sure = 0;
const medal = n => `<u class="m${n}">${n}</u>`;
function showRanking(r) {
  rank = r;
  $('topRank').innerHTML = r.general.slice(0, 3).map(e => `<span>${medal(e.place)}${avatarImg(e)}${esc(e.name)} <b>${e.points}</b></span>`).join('');
  if ($('rankBox').style.display === 'flex') drawRank();
}
function awardsHtml(list) {
  if (!list?.length) return '';
  return `<div class="awards-grid">${list.map(a => `<div class="award-card">${avatarImg(a)}<div><small>${esc(a.icon)} ${esc(a.title)}</small><b>${esc(a.name)}</b><span>${esc(a.detail)}</span></div></div>`).join('')}</div>`;
}
function drawRank() {
  const list = rank[rankTab];
  document.querySelectorAll('#rankTabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === rankTab));
  const awards = rankTab === 'tonight' ? awardsHtml(rank.awards) : '';
  $('rankList').innerHTML = awards + (list.length ? `<table><thead><tr><th></th><th>Jugador</th><th>Puntos</th><th>Partidas</th><th>Victorias</th><th></th></tr></thead><tbody>${list.map(e => `<tr><td>${medal(e.place)}</td><td>${avatarImg(e)}${esc(e.name)}</td><td><b>${e.points}</b></td><td>${e.games}</td><td>${e.wins}</td><td><button data-k="${esc(e.key)}" aria-label="Quitar a ${esc(e.name)} del ranking">Quitar</button></td></tr>`).join('')}</tbody></table>` : `<p>${rankTab === 'general' ? 'Todavía no hay nadie.' : 'Esta noche aún no habéis jugado.'} Cada partida reparte puntos según el puesto: 10 para quien mejor lo haga, 8, 6, 5… y 3 más si gana tu equipo. Hacen falta al menos dos personas: contra bots no puntúa.</p>`);
  $('rankList').querySelectorAll('button').forEach(b => { b.onclick = () => { if (b.dataset.sure) return socket.emit('ranking:remove', b.dataset.k); b.dataset.sure = 1; b.textContent = '¿Seguro?'; }; });
  $('rankClear').hidden = !rank.general.length; $('rankClear').textContent = 'Borrar todo el ranking'; sure = 0;
}
document.querySelectorAll('#rankTabs button').forEach(b => { b.onclick = () => { rankTab = b.dataset.t; drawRank(); }; });
$('rankOpen').onclick = () => { $('rankBox').style.display = 'flex'; drawRank(); $('rankBack').focus(); };
$('rankClear').onclick = () => { if (!sure) { sure = 1; $('rankClear').textContent = 'Se borra para siempre. ¿Seguro?'; } else socket.emit('ranking:clear'); };

// Punto de color con la calidad de la conexión de cada móvil.
let pings = [];
function showPings() {
  for (const [id, ms] of pings) {
    const dot = document.querySelector(`.chip[data-id="${id}"] i`); if (!dot) continue;
    dot.className = ms < 45 ? 'ok' : ms < 120 ? 'meh' : 'bad'; dot.title = `${ms} ms`;
  }
}
socket.on('pings', list => { pings = list; showPings(); });

function buildGames(games) { // una sola vez: las miniaturas salen del propio juego
  const key = games.map(g => g.id).join();
  if (key === drawn) return sortGames();
  drawn = key;
  $('games').innerHTML = games.map((g, idx) => {
    const mode = g.id === 'duendes' || g.id === 'caza-el-color' ? '<b class="tag ar">📸<small> Cámara</small></b>'
      : g.id === 'sopla-el-regalo' ? '<b class="tag ar">🎤<small> Micrófono</small></b>'
      : g.id === 'adivina-la-cancion' ? '<b class="tag ar">🎵<small> Karaoke</small></b>'
      : ['karts', 'bandeja-de-nieve', 'agita-la-zambomba', 'estatua-de-hielo', 'camarero-navideno'].includes(g.id) ? '<b class="tag ar">📱<small> Sensor</small></b>' : '';
    const range = `<b class="tag">${g.minPlayers}${g.maxPlayers ? '–' + g.maxPlayers : '+'} jug.</b>`;
    return `<div class="gcard" data-id="${g.id}"><button class="game" data-id="${g.id}"><canvas style="display:none"></canvas><img class="cover" decoding="async"${idx >= 8 ? ' loading="lazy"' : ''} src="/img/cover-${g.id}.jpg" alt=""><div class="tags">${mode}${range}</div><span><b>${esc(g.name)}</b><i>${esc(g.description)}</i><em></em></span></button><button class="fav" type="button"></button></div>`;
  }).join('');
  sortGames();
  games.forEach(g => {
    const el = document.querySelector(`.game[data-id="${g.id}"]`), img = el.querySelector('img.cover'), c = el.querySelector('canvas');
    el.onclick = () => showHelp(g); el.parentNode.querySelector('.fav').onclick = () => socket.emit('host:fav', g.id);
    img.onload = () => { img.classList.add('on'); c.style.display = 'none'; };
    img.onerror = () => { img.remove(); c.style.display = ''; drawThumb(g.id, c); };
    if (img.complete) (img.naturalWidth ? img.onload : img.onerror)();
  });
}

function drawThumb(id, canvas) {
  // Se compone para la forma real de la tarjeta, sobre un ancho de diseño fijo.
  const box = canvas.getBoundingClientRect(), W = 900, H = W * clamp((box.height || 600) / (box.width || 900), 0.5, 1.4);
  const k = Math.max(1, (box.width || 900) * (devicePixelRatio || 1) / W);
  canvas.width = W * k; canvas.height = H * k;
  const x = canvas.getContext('2d', { alpha: false }); x.scale(k, k);
  if (id === 'apaga-la-llama') {
    const f = new Fireplace(0); f.resize(W, H * 1.25, k);
    for (let i = 0; i < 90; i++) f.step(16);
    x.translate(0, -H * 0.2); f.draw(x);
  } else if (id === 'bolas-de-nieve' || id === 'papa-noel') { // un fotograma de la propia partida
    const View = VIEWS[id], s = View.demo(), v = new View();
    const bottom = id === 'papa-noel' ? '#a999cf' : '#9fb0dd', h = H * (id === 'papa-noel' ? 0.86 : 0.74);
    x.fillStyle = bottom; x.fillRect(0, 0, W, H); v.bare = true; v.resize(W, h, k); v.start(s); (s.balls || []).forEach(b => v.balls.set(b.n, b)); for (const p of v.people.values()) p.lift = p.up || p.frozenUntil ? 1 : 0;
    v.frame(x, 0);
  } else if (id === 'polilla') {
    const g = x.createRadialGradient(W / 2, H * 0.36, 40, W / 2, H * 0.4, W * 0.7); g.addColorStop(0, '#2d8a5f'); g.addColorStop(1, '#0b3324'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    const w = Math.min(250, H * 0.36), cards = [{ k: 'num', v: 3 }, { k: 'mosquito', v: 4 }, { k: 'polilla', v: 1 }, { k: 'arana', v: 2 }, { k: 'num', v: 5 }];
    cards.forEach((c, i) => { const a = (i - 2) * 0.24; x.save(); x.translate(W / 2, H * 0.36 + w * 2.1); x.rotate(a); x.shadowColor = 'rgba(0,0,0,.4)'; x.shadowBlur = 24; x.drawImage(cardSprite(c, w, k), -w / 2, -w * 2.1 - w * CARD_H * 0.5 - (i === 2 ? 30 : 0), w, w * CARD_H); x.restore(); });
  } else if (id === 'impostor') {
    const g = x.createRadialGradient(W / 2, H * 0.4, 30, W / 2, H * 0.4, W * 0.7); g.addColorStop(0, '#7a2342'); g.addColorStop(1, '#1b0816'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    const s = Math.min(150, H * 0.2), y = H * 0.5; x.fillStyle = 'rgba(255,230,160,.2)'; path(x, [[W / 2 - 60, 0], [W / 2 - 220, H], [W / 2 + 220, H], [W / 2 + 60, 0]], true); x.fill();
    [[-2, 1], [2, 5], [-1, 2], [1, 4], [0, 3]].forEach(([o, look]) => { x.save(); x.translate(W / 2 + o * s * 1.22, y + Math.abs(o) * 12); const z = s * (o ? 0.5 : 0.72); x.scale(z, z); if (o) x.globalAlpha = 0.95; drawHead(x, look); if (!o) { x.fillStyle = '#120a18'; x.beginPath(); x.roundRect(-0.85, -0.42, 1.95, 0.62, 0.3); x.fill(); for (const q of [-1, 1]) { oval(x, 0.12 + q * 0.36, -0.1, 0.2, 0.15, '#fff'); dot(x, 0.18 + q * 0.36, -0.1, 0.09, '#120a18'); } } x.restore(); });
  } else if (id === 'quien') {
    x.fillStyle = '#1b3f7d'; x.fillRect(0, 0, W, H); const face = (o, c) => ({ hair: c, skin: c % 3, coat: c, ...o }), list = [face({ glasses: 1, long: 1 }, 2), face({ beard: 1, hat: 2 }, 3), face({ bald: 1, rednose: 1 }, 1), face({ curly: 1, freckles: 1, teeth: 1 }, 3), face({ hat: 1, moustache: 1, blue: 1 }, 4), face({ long: 1, curly: 1, scarf: 1 }, 0), face({ glasses: 1, beard: 1 }, 4), face({ earrings: 1, teeth: 1, blue: 1 }, 1)];
    const w = W / 4.4, h = w * 1.16; for (let i = 0; i < 12; i++) { const px = W * 0.02 + (i % 4) * W * 0.245, py = H * 0.03 + (i / 4 | 0) * h * 1.1, off = i === 2 || i === 5; x.save(); x.translate(px, py); x.fillStyle = off ? '#10264f' : '#ffd166'; x.beginPath(); x.roundRect(-6, -6, w + 12, h + 12, 20); x.fill(); if (!off) { x.beginPath(); x.roundRect(0, 0, w, h, 14); x.clip(); x.scale(w / 100, w / 100); drawFace(x, list[i % 8]); } x.restore(); }
  } else if (id === 'duendes') { // el salón visto por la cámara de un móvil
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#43301f'); g.addColorStop(0.62, '#7d5734'); g.addColorStop(0.62, '#3b2415'); g.addColorStop(1, '#241409'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    drawXmasTree(x, W * 0.14, H * 0.66, H * 0.6, 4); x.fillStyle = '#5a2f52'; x.beginPath(); x.roundRect(W * 0.62, H * 0.4, W * 0.46, H * 0.26, 30); x.fill(); x.fillStyle = '#77406c'; x.beginPath(); x.roundRect(W * 0.66, H * 0.5, W * 0.4, H * 0.14, 20); x.fill();
    const pw = Math.min(W * 0.42, H * 0.62), ph = H * 0.7, px = W * 0.5 - pw / 2; x.save(); x.translate(W / 2, H * 0.38); x.rotate(-0.06); x.translate(-W / 2, -H * 0.38); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 40; x.fillStyle = '#0c0a14'; x.beginPath(); x.roundRect(px, H * 0.03, pw, ph, 40); x.fill(); x.shadowBlur = 0; x.beginPath(); x.roundRect(px + 14, H * 0.03 + 14, pw - 28, ph - 28, 28); x.clip(); const s = x.createLinearGradient(0, 0, 0, H * 0.7); s.addColorStop(0, '#e6b878'); s.addColorStop(0.6, '#b07a42'); s.addColorStop(0.6, '#6e4423'); s.addColorStop(1, '#4b2c14'); x.fillStyle = s; x.fillRect(px, 0, pw, H);
    x.translate(W / 2, H * 0.62); const z = ph * 0.31; x.scale(z, z); oval(x, 0, 0, 0.7, 0.14, 'rgba(0,0,0,.35)'); drawBuddy(x, { look: 0, color: 5, team: 1 }, { kind: 'cheer' }); x.restore();
    x.strokeStyle = '#fff'; x.lineWidth = 7; x.beginPath(); x.arc(W / 2, H * 0.36, pw * 0.3, 0, TAU); x.stroke(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; x.beginPath(); x.moveTo(W / 2 + Math.cos(a) * pw * 0.25, H * 0.36 + Math.sin(a) * pw * 0.25); x.lineTo(W / 2 + Math.cos(a) * pw * 0.36, H * 0.36 + Math.sin(a) * pw * 0.36); x.stroke(); }
  } else if (id === 'quiz') {
    const g = x.createRadialGradient(W / 2, H * 0.3, 20, W / 2, H * 0.4, W * 0.7); g.addColorStop(0, '#5b3fa6'); g.addColorStop(1, '#170f3c'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    const r = seeded(7); for (let i = 0; i < 60; i++) stamp(x, SNOW_SPRITE, r() * W, r() * H, 2 + r() * 5);
    x.save(); x.translate(W * 0.5, H * 0.36); x.rotate(-0.08); x.shadowColor = 'rgba(255,209,102,.6)'; x.shadowBlur = 50; x.fillStyle = '#ffd166'; x.font = `900 ${H * 0.62}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', 0, 0); x.restore();
    [[0.17, 0.2, -0.12], [0.83, 0.2, 0.1], [0.2, 0.52, 0.08], [0.8, 0.52, -0.1]].forEach(([a, b, q], i) => { x.save(); x.translate(W * a, H * b); x.rotate(q); x.fillStyle = OPTIONS[i].color; x.beginPath(); x.roundRect(-105, -52, 210, 104, 24); x.fill(); x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 4; x.stroke(); x.translate(-38, -38); x.scale(76 / 24, 76 / 24); x.fillStyle = '#fff'; for (const d of OPTIONS[i].icon.matchAll(/ d="([^"]+)"/g)) x.fill(new Path2D(d[1])); x.restore(); });
  } else if (id === 'dibuja') {
    const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#1d6b8f'); g.addColorStop(1, '#0c2c52'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    const s = H * 0.98; x.save(); x.translate(W * 0.5, H * 0.44); x.rotate(-0.05); x.fillStyle = 'rgba(0,0,0,.3)'; x.fillRect(-s * 0.62 + 10, -s / 2 + 12, s * 1.24, s); x.fillStyle = '#fff'; x.fillRect(-s * 0.62, -s / 2, s * 1.24, s); x.translate(-s / 2, -s / 2 - s * 0.06); x.scale(s / 1000, s / 1000);
    const ring = (cx, cy, r) => Array.from({ length: 41 }, (_, i) => [cx + Math.cos(i / 40 * TAU) * r, cy + Math.sin(i / 40 * TAU) * r]).flat();
    for (const [c, w, pts] of [[0, 1, ring(500, 590, 150)], [0, 1, ring(500, 345, 100)], [0, 1, [460, 320, 462, 324]], [0, 1, [540, 320, 542, 324]], [6, 1, [500, 350, 590, 368, 500, 380]], [1, 2, [405, 440, 500, 470, 595, 440]], [5, 1, [360, 560, 230, 470]], [3, 1, [860, 250, 780, 420, 830, 420, 740, 600, 980, 600, 890, 420, 940, 420, 860, 250]], [4, 1, ring(150, 250, 60)]]) inkLine(x, c, w, pts);
    x.restore(); drawPencil(x, W * 0.33, H * 0.47, H * 0.36, '#e23a4a');
  } else if (id === 'carrera-de-renos') {
    const c = LANES[1], m = 82, gy = H * 0.64;
    drawSky(x, W, gy, c.sky); drawRidge(x, W, gy + 10, 190, c.far[0], c.far[1], 31); drawRidge(x, W, gy + 10, 90, c.near[0], c.near[1], 47);
    const r = seeded(60); for (let j = 0; j < 22; j++) drawPine(x, r() * W, gy + 12, 70 + r() * 90, ...c.pine);
    const g = x.createLinearGradient(0, gy, 0, H); g.addColorStop(0, c.snow[0]); g.addColorStop(1, c.snow[1]); x.fillStyle = g; x.fillRect(0, gy, W, H);
    const put = (px, py, draw) => { x.save(); x.translate(px, py); x.scale(m, m); draw(); x.restore(); };
    put(200, gy + 40, () => drawSleigh(x, 0));
    put(715, gy + 40, () => drawObstacle(x, 1));
    put(465, gy + 40, () => drawReindeer(x, { color: runnerColor(1), number: 2, run: 0.5 }));
    put(720, gy - 95, () => drawReindeer(x, { color: runnerColor(0), number: 1, red: true, air: 0.45 }));
  } else if (id === 'domino') {
    const g = x.createRadialGradient(W / 2, H * 0.4, 30, W / 2, H * 0.4, W * 0.7); g.addColorStop(0, '#1f7a4e'); g.addColorStop(1, '#092e1e'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    drawDominoTile(x, 6, 6, W * 0.5, H * 0.36, 150, 260, true, true);
    drawDominoTile(x, 4, 6, W * 0.25, H * 0.36, 220, 118, false, false);
    drawDominoTile(x, 6, 3, W * 0.75, H * 0.36, 220, 118, false, false);
  } else if (id === 'oca') {
    const g = x.createRadialGradient(W / 2, H * 0.4, 40, W / 2, H * 0.4, W * 0.7); g.addColorStop(0, '#2c6b53'); g.addColorStop(1, '#0d2236'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    const cols = ['#f7c948', '#f6ebd2', '#4ea8de', '#e6d3ad', '#f7c948', '#d9384a'];
    for (let i = 0; i < 6; i++) {
      x.fillStyle = cols[i]; x.strokeStyle = '#6b4d2b'; x.lineWidth = 6;
      x.beginPath(); x.roundRect(70 + i * 128, H * 0.14 + (i % 2) * 38, 114, 140, 18); x.fill(); x.stroke();
    }
    x.font = '120px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('🪿', W * 0.35, H * 0.36);
    drawDie(x, W * 0.68, H * 0.38, 145, 5);
  } else if (id === 'parchis') {
    x.fillStyle = '#142347'; x.fillRect(0, 0, W, H);
    const S = Math.min(W * 0.62, H * 0.78), bx = (W - S) / 2, by = H * 0.04;
    const cols = ['#e23a4a', '#2b7de9', '#24a862', '#f4c430'];
    [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([cx, cy], i) => {
      x.fillStyle = cols[i]; x.fillRect(bx + cx * S / 2, by + cy * S / 2, S / 2, S / 2);
      dot(x, bx + (cx + 0.5) * S / 2, by + (cy + 0.5) * S / 2, S * 0.14, 'rgba(255,255,255,.85)');
    });
    x.fillStyle = '#fff9eb'; x.fillRect(bx + S * 0.4, by, S * 0.2, S); x.fillRect(bx, by + S * 0.4, S, S * 0.2);
    drawDie(x, W * 0.5, by + S / 2, S * 0.26, 6);
  } else if (id === 'ahorcado') {
    const g = x.createRadialGradient(W / 2, H * 0.35, 40, W / 2, H * 0.4, W * 0.7); g.addColorStop(0, '#3e2d78'); g.addColorStop(1, '#11102e'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.strokeStyle = '#c88d55'; x.lineWidth = 14; x.lineCap = 'round';
    x.beginPath(); x.moveTo(150, H * 0.66); x.lineTo(340, H * 0.66); x.moveTo(205, H * 0.66); x.lineTo(205, H * 0.12); x.lineTo(320, H * 0.12); x.lineTo(320, H * 0.2); x.stroke();
    x.strokeStyle = '#fff'; x.lineWidth = 10; x.beginPath(); x.arc(320, H * 0.26, 32, 0, TAU); x.moveTo(320, H * 0.32); x.lineTo(320, H * 0.48); x.moveTo(320, H * 0.36); x.lineTo(282, H * 0.43); x.moveTo(320, H * 0.36); x.lineTo(358, H * 0.43); x.stroke();
    outlined(x, 'N A _ I D A D', W * 0.66, H * 0.38, 66, '#ffd166');
  } else {
    const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#1e3568'); g.addColorStop(1, '#0b1634'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    const meta = games.find(q => q.id === id); if (meta?.emoji) { x.font = `${H * 0.46}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(meta.emoji, W / 2, H * 0.38); }
  }
}

$('shuffle').onclick = () => socket.emit('host:shuffle');
$('bots').onclick = () => socket.emit('host:bots');
$('clearbots').onclick = () => socket.emit('host:clearbots');
$('qrMode').onclick = () => socket.emit('host:qrmode', !$('qrMode').dataset.lan);
$('copyUrl').onclick = async () => {
  if (!roomUrl) return;
  try { await navigator.clipboard.writeText(roomUrl); } catch { const i = document.createElement('input'); i.value = roomUrl; document.body.appendChild(i); i.select(); document.execCommand('copy'); i.remove(); }
  $('copyUrl').textContent = '¡Copiado!'; setTimeout(() => { $('copyUrl').textContent = 'Copiar'; }, 1600);
};
const trackLabel = () => {
  if (Sound.muted || Sound.musicOff) return '🔇 Música silenciada';
  if (Sound.trackUrl) {
    const name = decodeURIComponent(Sound.trackUrl.split('/').pop().replace(/\.[^.]+$/, '')).replace(/[-_]+/g, ' ');
    return `🎵 Sonando: ${name}`;
  }
  return Sound.synthActive ? '🎹 Sonando: melodía navideña' : '';
};
const updateAudioUI = () => {
  $('mute').textContent = Sound.muted ? '🔇 Sonido: no' : '🔊 Sonido: sí';
  $('musicBtn').textContent = Sound.musicOff ? '🎵 Música: no' : '🎵 Música: sí';
  if ($('voiceBtn')) $('voiceBtn').textContent = Sound.voiceOff ? '🗣️ Voz: no' : '🗣️ Voz: sí';
  if ($('pauseMute')) $('pauseMute').textContent = Sound.muted ? '🔇 Sonido: no' : '🔊 Sonido: sí';
  if ($('pauseMusic')) $('pauseMusic').textContent = Sound.musicOff ? '🎵 Música: no' : '🎵 Música: sí';
  if ($('pauseVoice')) $('pauseVoice').textContent = Sound.voiceOff ? '🗣️ Voz: no' : '🗣️ Voz: sí';
  if ($('trackNow')) $('trackNow').textContent = trackLabel();
  // Se quita un poco después: si desapareciera en mitad del primer clic, los botones se moverían y el clic se perdería.
  if (Sound.isLocked()) $('audioHint').hidden = false; else setTimeout(() => { $('audioHint').hidden = !Sound.isLocked(); }, 600);
  Stage.view?.onMute?.(Sound.muted);
};
Sound.onState = updateAudioUI;
$('mute').onclick = () => { Sound.unlock(); Sound.toggle(); updateAudioUI(); };
$('musicBtn').onclick = () => { Sound.unlock(); Sound.toggleMusic(); updateAudioUI(); };
if ($('voiceBtn')) $('voiceBtn').onclick = () => { Sound.unlock(); Sound.toggleVoice(); updateAudioUI(); };
if ($('pauseMute')) $('pauseMute').onclick = () => $('mute').click();
if ($('pauseMusic')) $('pauseMusic').onclick = () => $('musicBtn').click();
if ($('pauseVoice')) $('pauseVoice').onclick = () => $('voiceBtn')?.click();
function openAudioBox() {
  if (!$('audioBox')) return;
  Sound.unlock();
  const sfx = Math.round(Sound.sfxVol * 100), bgm = Math.round(Sound.bgmLevel * 100), vox = Math.round(Sound.voiceVol * 100);
  $('volSfx').value = sfx; $('valSfx').textContent = `${sfx}%`;
  $('volBgm').value = bgm; $('valBgm').textContent = `${bgm}%`;
  $('volVoice').value = vox; $('valVoice').textContent = `${vox}%`;
  const voices = Sound.listSpanishVoices();
  const sel = $('voiceSel');
  sel.innerHTML = `<option value="">Automática (${esc(voices[0]?.name || 'español')})</option>` + voices.map(v => `<option value="${esc(v.name)}">${esc(v.name)} (${esc(v.lang)})</option>`).join('');
  sel.value = Sound.voiceName || '';
  if ($('trackNow')) $('trackNow').textContent = trackLabel();
  $('audioBox').style.display = 'flex';
  $('audioBack').focus();
}
if ($('audioOpen')) $('audioOpen').onclick = openAudioBox;
if ($('volSfx')) $('volSfx').oninput = e => { const v = e.target.value / 100; if (v > 0 && Sound.muted) Sound.toggle(); Sound.setSfxVol(v); $('valSfx').textContent = `${e.target.value}%`; updateAudioUI(); };
if ($('volBgm')) $('volBgm').oninput = e => { const v = e.target.value / 100; if (v > 0 && Sound.muted) Sound.toggle(); if (v > 0 && Sound.musicOff) Sound.toggleMusic(); Sound.setBgmLevel(v); $('valBgm').textContent = `${e.target.value}%`; updateAudioUI(); };
if ($('volVoice')) $('volVoice').oninput = e => { const v = e.target.value / 100; if (v > 0 && Sound.muted) Sound.toggle(); if (v > 0 && Sound.voiceOff) Sound.toggleVoice(); Sound.setVoiceVol(v); $('valVoice').textContent = `${e.target.value}%`; updateAudioUI(); };
if ($('voiceSel')) $('voiceSel').onchange = e => { Sound.unlock(); if (Sound.muted) Sound.toggle(); if (Sound.voiceOff) Sound.toggleVoice(); Sound.setVoice(e.target.value); updateAudioUI(); Sound.say('¡Hola! Soy la voz de Party Navidad', { priority: true }); };
if ($('voiceTest')) $('voiceTest').onclick = () => { Sound.unlock(); if (Sound.muted) Sound.toggle(); if (Sound.voiceOff) Sound.toggleVoice(); updateAudioUI(); Sound.say('¡Veinticinco! ¡Navidad! ¡Bienvenidos a Party Navidad!', { priority: true }); };
if ($('trackNext')) $('trackNext').onclick = () => { Sound.unlock(); if (Sound.muted) Sound.toggle(); if (Sound.musicOff) Sound.toggleMusic(); Sound.nextTrack(); Sound.pop(); setTimeout(updateAudioUI, 180); };
$('audioHint').onclick = () => { Sound.unlock(); Sound.join(); updateAudioUI(); };
updateAudioUI();
$('reset').onclick = () => socket.emit('host:reset');
$('tune').onclick = () => { $('lagNote').textContent = displayLag ? `Ajuste actual: ${displayLag} ms.` : ''; $('tuneBox').style.display = 'flex'; $('tuneGo').focus(); };
$('tuneGo').onclick = () => { closeHelp(); socket.emit('host:start', 'calibrar'); };
$('tuneOff').onclick = () => { setDisplayLag(0); closeHelp(); };
$('full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
// Vídeo que explica cómo se juega. Se carga solo al abrirlo, y calla la música mientras tanto.
$('filmOpen').onclick = () => {
  $('filmBox').innerHTML = '<video src="/tutorial.mp4" controls autoplay playsinline></video><button class="btn big" type="button">Cerrar</button>'; $('filmBox').style.display = 'flex'; Sound.music(false);
  const v = $('filmBox').firstChild; v.onended = closeFilm; $('filmBox').lastChild.onclick = closeFilm; v.play().catch(() => {});
};
function closeFilm() { if (!$('filmBox').firstChild) return; $('filmBox').firstChild.pause(); $('filmBox').innerHTML = ''; $('filmBox').style.display = 'none'; if (!Stage.view) Sound.music('lobby'); }
let kbdHideTimer = 0;
const anyModalOpen = () => [$('help'), $('tuneBox'), $('rankBox'), $('audioBox'), $('rouletteBox'), $('quitBox'), $('partyBox')].some(d => d && d.style.display === 'flex') || !!$('filmBox')?.firstChild;
function showKbdHint() {
  const h = $('kbdHint'); if (!h || MINI || Stage.view) return;
  h.hidden = false;
  clearTimeout(kbdHideTimer);
  kbdHideTimer = setTimeout(() => { if (h) h.hidden = true; }, 6500);
}
function moveGridFocus(key) {
  const cards = [...document.querySelectorAll('.gcard:not([hidden]) .game:not(:disabled)')];
  if (!cards.length) { $('bots')?.focus(); return; }
  const idx = cards.indexOf(document.activeElement);
  if (idx < 0) { cards[0].focus(); cards[0].scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
  const allVisible = [...document.querySelectorAll('.gcard:not([hidden])')];
  const r0 = allVisible[0].getBoundingClientRect();
  let cols = 1;
  while (cols < allVisible.length && Math.abs(allVisible[cols].getBoundingClientRect().top - r0.top) < 12) cols++;
  let next = idx;
  if (key === 'ArrowRight') next = Math.min(cards.length - 1, idx + 1);
  else if (key === 'ArrowLeft') next = Math.max(0, idx - 1);
  else if (key === 'ArrowDown') next = Math.min(cards.length - 1, idx + cols);
  else if (key === 'ArrowUp') next = Math.max(0, idx - cols);
  cards[next].focus();
  cards[next].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
const CAT_KEYS = ['all', 'playable', 'fav', 'real', 'action', 'party', 'classic'];
addEventListener('pointerdown', () => { if (!window.gamePaused) Sound.unlock(); });
addEventListener('keydown', e => {
  if (!window.gamePaused) Sound.unlock();
  if (e.key === 'Escape') {
    if ($('filmBox').firstChild) return closeFilm();
    if ([$('help'), $('tuneBox'), $('rankBox'), $('audioBox'), $('rouletteBox')].some(d => d && d.style.display === 'flex')) { closeRoulette(); closeHelp(); return; }
    if ($('quitBox').style.display === 'flex') { $('quitBox').style.display = 'none'; return; }
    if (window.gamePaused) { socket.emit('host:pause', false); return; }
    if (Stage.view) { askQuit(); return; }
    if (party) { $('pPause')?.click(); return; }
    if ($('partyBox').style.display === 'flex') { $('partyBox').style.display = 'none'; sendPanel(); }
    return;
  }
  if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
  if (!e.ctrlKey && !e.metaKey && !e.altKey) {
    const k = e.key.toLowerCase();
    if (k === 'p' && Stage.view && $('pauseTv')?.style.display !== 'none' && $('quitBox').style.display !== 'flex') { e.preventDefault(); socket.emit('host:pause', !window.gamePaused); return; }
    if (k === 'm') { e.preventDefault(); $('musicBtn')?.click(); return; }
    if (k === 'v') { e.preventDefault(); $('voiceBtn')?.click(); return; }
    if (k === 'f' && !Stage.view && !anyModalOpen()) { e.preventDefault(); $('full')?.click(); return; }
    if (!Stage.view && !anyModalOpen()) {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) { e.preventDefault(); showKbdHint(); moveGridFocus(e.key); return; }
      if (k === 'r') { e.preventDefault(); showKbdHint(); $('pickRnd')?.click(); return; }
      if (k >= '1' && k <= '7') { const c = CAT_KEYS[Number(k) - 1]; if (c) { e.preventDefault(); showKbdHint(); catFilter = c; applyFilter(); return; } }
    }
  }
});
for (const id of ['help', 'tuneBox', 'rankBox', 'audioBox', 'rouletteBox', 'quitBox', 'partyBox']) {
  const m = $(id);
  if (m) m.addEventListener('click', e => {
    if (e.target !== m) return;
    if (id === 'rouletteBox') closeRoulette();
    else if (id === 'quitBox') m.style.display = 'none';
    else if (id === 'partyBox') { if (!party) { m.style.display = 'none'; sendPanel(); } }
    else closeHelp();
  });
}

function showHelp(g) {
  $('helpTitle').textContent = g.name;
  const now = optionsOf(g, lastOpts[g.id], bothTeams());
  drawOptions($('choices'), g, now, bothTeams(), o => { $('helpList').innerHTML = gameRules(g, o.mode).map(t => `<li>${esc(t)}</li>`).join(''); });
  $('help').style.display = 'flex';
  if ($('helpMid')) $('helpMid').scrollTop = 0;
  $('helpGo').onclick = () => { remember(g.id, now); closeHelp(); socket.emit('host:start', g.id, now); };
  $('helpGo').focus({ preventScroll: true });
}
// Lo elegido en cada juego se recuerda para la próxima vez.
const lastOpts = store.get('opts') || {};
const remember = (id, o) => { lastOpts[id] = { ...o }; store.set('opts', lastOpts); };
function closeHelp() { closeRoulette(); $('help').style.display = $('tuneBox').style.display = $('rankBox').style.display = 'none'; if ($('audioBox')) $('audioBox').style.display = 'none'; }
$('helpBack').onclick = $('tuneBack').onclick = $('rankBack').onclick = closeHelp;
if ($('audioBack')) $('audioBack').onclick = closeHelp;

// ---------- Modo fiesta: varios juegos seguidos. Gana quien más puntos de ranking junte ----------
let party = null, partyTimer = 0;
const PARTY_WAIT = 12, partyOff = new Set(); // segundos entre juegos; juegos descartados
let partyMode = 'auto', partySize = 'normal'; // cómo se juega: 'auto' (lo habitual de cada juego), 'solo', 'equipos' o 'mix' (un juego de cada); y partidas más cortas o más largas
const PARTY_MODES = { auto: '🎁 Lo habitual', solo: MODE_NAMES.solo, equipos: MODE_NAMES.equipos, mix: '🔀 Alternando' }, PARTY_SIZES = { corta: '⚡ Cortas', normal: '🎄 Normales', larga: '⏳ Largas' };
const board = (points, skipTop = 0) => {
  const list = [...points.values()].sort((a, b) => b.points - a.points), top = list[0]?.points || 0;
  const shown = list.slice(skipTop, 12);
  return shown.length ? `<div class="podium">${shown.map(e => `<span>${medal(list.findIndex(o => o.points === e.points) + 1)}${avatarImg(e)}${esc(e.name)}${top && e.points === top ? ' 👑' : ''}<b>${e.points}</b></span>`).join('')}</div>` : '';
};
function podiumStageHtml(entries, valOf, unit = ' pts') {
  if (!entries || entries.length < 2) return '';
  const top3 = entries.slice(0, 3);
  const placeOf = e => e.place ?? (entries.findIndex(o => valOf(o) === valOf(e)) + 1);
  const slots = [top3[1] ? { e: top3[1], col: 2 } : null, { e: top3[0], col: 1 }, top3[2] ? { e: top3[2], col: 3 } : null];
  return `<div class="podium-stage">${slots.filter(Boolean).map(({ e, col }) => {
    const pl = placeOf(e); // con empate, los dos cajones miden lo mismo
    return `<div class="step p${pl} c${col}"><div class="who">${pl === 1 ? '<em>👑</em>' : ''}${avatarImg(e)}<b>${esc(e.name)}</b><strong>${valOf(e)}${unit}</strong></div><div class="blk">${pl}</div></div>`;
  }).join('')}</div>`;
}
const partyStage = points => podiumStageHtml([...points.values()].sort((a, b) => b.points - a.points), e => e.points, ' pts');
// La fiesta se guarda en la pestaña: si la tele se recarga, sigue por donde iba.
let partyRoom = '';
function saveParty() {
  if (MINI) return void socket.emit('host:party', party && JSON.stringify({ ...party, points: [...party.points], mode: partyMode, size: partySize }));
  store.set('party', party && { ...party, points: [...party.points], room: partyRoom, mode: partyMode, size: partySize });
}
function restoreParty(room) {
  partyRoom = room; const s = store.get('party');
  if (!s || s.room !== room || !Array.isArray(s.queue)) return;
  partyMode = s.mode || 'auto'; partySize = s.size || 'normal'; party = { queue: s.queue, total: s.total, points: new Map(s.points), flip: s.flip, now: '' };
}
function startParty(ids, mode, size) {
  if (mode) partyMode = mode; if (size) partySize = size;
  const queue = [...ids].sort(() => Math.random() - 0.5);
  party = { queue, total: queue.length, points: new Map(), flip: Math.random() < 0.5, now: '' }; nextInParty();
}
const PRESETS = {
  3: can => [...can].sort(() => Math.random() - 0.5).slice(0, 3), 5: can => [...can].sort(() => Math.random() - 0.5).slice(0, 5),
  fav: can => can.filter(g => favs.includes(g.id)), real: can => can.filter(g => REAL_GAMES.includes(g.id)), classic: can => can.filter(g => CLASSICS.includes(g.id)), nocam: can => can.filter(g => g.id !== 'duendes' && g.id !== 'caza-el-color'), all: can => can,
};
$('party').onclick = () => {
  const can = byFavorite(games, favs).filter(g => !missing(g)), chosen = () => can.filter(g => !partyOff.has(g.id));
  $('partyBox').style.display = 'flex';
  $('partyCard').innerHTML = `<h1>Modo fiesta</h1><p>Se juegan seguidos, en orden aleatorio. Gana quien más puntos junte. Quitad los que no os apetezcan.</p><div class="pmode" id="pMode"><span>Modo:</span>${Object.entries(PARTY_MODES).map(([k, n]) => `<button type="button" data-m="${k}">${n}</button>`).join('')}</div><div class="pmode" id="pSize"><span>Partidas:</span>${Object.entries(PARTY_SIZES).map(([k, n]) => `<button type="button" data-m="${k}">${n}</button>`).join('')}</div><div class="presets"><button type="button" data-pre="fav">⭐ Favoritos</button><button type="button" data-pre="real">📱 Mundo real</button><button type="button" data-pre="3">⚡ Rápida (3)</button><button type="button" data-pre="5">🎄 Normal (5)</button><button type="button" data-pre="classic">🎲 Clásicos</button><button type="button" data-pre="nocam">🚫 Sin cámara</button><button type="button" data-pre="all">✨ Todos</button></div><div id="partyPick">${can.map(g => `<button data-g="${g.id}">${esc(g.name)}</button>`).join('')}</div><div class="actions"><button class="btn big" id="pBegin"></button><button class="btn big ghost" id="pBack">Volver</button></div>`;
  const mark = () => { $('partyPick').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', !partyOff.has(b.dataset.g))); const n = chosen().length; $('pBegin').disabled = !n; $('pBegin').textContent = `Empezar con ${n} ${n === 1 ? 'juego' : 'juegos'}`; };
  $('partyCard').querySelectorAll('.presets button').forEach(b => {
    b.onclick = () => {
      const keep = new Set(PRESETS[b.dataset.pre](can)); partyOff.clear();
      can.forEach(g => { if (!keep.has(g)) partyOff.add(g.id); });
      mark();
    };
  });
  $('partyPick').querySelectorAll('button').forEach(b => { b.onclick = () => { partyOff.has(b.dataset.g) ? partyOff.delete(b.dataset.g) : partyOff.add(b.dataset.g); mark(); }; }); mark();
  const modeNow = () => [['pMode', partyMode], ['pSize', partySize]].forEach(([id, v]) => $(id).querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === v))); modeNow();
  $('pMode').querySelectorAll('button').forEach(b => { b.onclick = () => { partyMode = b.dataset.m; modeNow(); }; });
  $('pSize').querySelectorAll('button').forEach(b => { b.onclick = () => { partySize = b.dataset.m; modeNow(); }; });
  $('pBack').onclick = () => { $('partyBox').style.display = 'none'; };
  $('pBegin').onclick = () => startParty(chosen().map(g => g.id));
  $('pBegin').focus();
};
// La sala cambia a menudo entre juego y juego (alguien bloquea el móvil, cambia de personaje…). La cuenta
// atrás sigue como estaba: solo se busca otro juego si a este ya no se puede jugar.
function partyLobby() {
  if (Date.now() - (party.startedAt || 0) < 3000) return; // ya se ha pedido empezar: está al llegar
  const g = games.find(q => q.id === party.now);
  if (!g || party.queue[0] !== party.now || missing(g)) nextInParty();
}
function nextInParty() {
  clearInterval(partyTimer);
  // Si alguien se ha ido y a un juego ya no se puede jugar, se salta.
  while (party.queue.length) { const q = games.find(x => x.id === party.queue[0]); if (q && !missing(q)) break; party.queue.shift(); }
  const g = games.find(q => q.id === party.queue[0]), n = party.total - party.queue.length + 1, table = board(party.points);
  $('partyBox').style.display = 'flex';
  if (!g) {
    const all = [...party.points.values()], top = Math.max(0, ...all.map(e => e.points)), best = all.filter(e => e.points === top);
    const finTitle = best.length === 1 ? `¡${best[0].name} gana la fiesta!` : best.length ? '¡Empate en la fiesta!' : 'Fin de la fiesta';
    const stageHtml = partyStage(party.points), restTable = board(party.points, stageHtml ? 3 : 0);
    $('partyCard').innerHTML = `<h1>${esc(finTitle)}</h1>${stageHtml}${awardsHtml(rank.awards)}${restTable}<div class="actions"><button class="btn big" id="pEnd">Volver a la sala</button></div>`;
    partyEnd = { best: best.map(e => e.name), table: [...party.points].map(([id, e]) => [id, e.points]), list: all.sort((a, b) => b.points - a.points).slice(0, 12).map(e => [e.name, e.points]) };
    Sound.partyWin(); burstConfetti(); Sound.say(finTitle, { priority: true }); party = null; saveParty(); if (MINI) $('partyBox').style.display = 'none'; $('pEnd').onclick = () => { $('partyBox').style.display = 'none'; sendPanel(); }; $('pEnd').focus(); sendPanel(); return;
  }
  const mode = !bothTeams() ? 'solo' : partyMode === 'mix' ? (party.flip ? 'solo' : 'equipos') : partyMode === 'auto' ? g.mode : partyMode;
  let left = PARTY_WAIT, paused = false; party.now = g.id; saveParty();
  $('partyCard').innerHTML = `<p class="pnum">Modo fiesta · Juego ${n} de ${party.total}</p><h1>${esc(g.name)}<small class="pm">${MODE_NAMES[mode]}</small></h1>${table}<ul>${gameRules(g, mode).map(t => `<li>${esc(t)}</li>`).join('')}</ul><div class="actions"><button class="btn big" id="pGo"></button><button class="btn big ghost" id="pPause">Pausar</button><button class="btn big ghost" id="pSkip">Saltar</button><button class="btn big ghost" id="pQr">📲 QR</button><button class="btn big ghost" id="pStop">Terminar</button></div>`;
  const label = () => { $('pGo').textContent = paused ? 'Empezar ahora' : `Empezar (${left})`; $('pPause').textContent = paused ? 'Seguir cuenta' : 'Pausar'; }; label();
  const go = () => { clearInterval(partyTimer); $('partyBox').style.display = 'none'; party.queue.shift(); party.now = ''; party.startedAt = Date.now(); party.flip = !party.flip; saveParty(); socket.emit('host:start', g.id, partyOptions(g, mode, partySize)); };
  $('pGo').onclick = go; fitParty();
  $('pQr').onclick = () => { if (!paused) $('pPause').click(); QrPop.show(); };
  $('pPause').onclick = () => { paused = !paused; party.paused = paused; label(); sendPanel(); };
  party.paused = false; sendPanel();
  $('pSkip').onclick = () => { party.queue.shift(); nextInParty(); }; $('pStop').onclick = stopParty; $('pGo').focus();
  partyTimer = setInterval(() => { if (paused) return; if (--left <= 0) go(); else label(); }, 1000);
}
// Entre juego y juego las reglas se leen desde el sofá: la letra es grande y solo baja si no cabe con los botones.
function fitParty() {
  const c = $('partyCard'); let k = 1; c.style.setProperty('--fit', k);
  while (k > 0.55 && c.scrollHeight > c.clientHeight + 1) c.style.setProperty('--fit', (k -= 0.05).toFixed(2));
}
addEventListener('resize', () => { if ($('partyBox').style.display === 'flex' && $('pGo')) fitParty(); });
function stopParty() { clearInterval(partyTimer); party = null; saveParty(); $('partyBox').style.display = 'none'; if (Stage.view) socket.emit('host:stop'); sendPanel(); }

// ---------- Mando a distancia: quien manda en la sala elige desde su móvil ----------
let panelSent = '', partyEnd = null; // cómo acabó la última fiesta, para verlo también en los móviles
function sendPanel() {
  if (!lobby || !isMiniHost) return;
  const g = party && games.find(q => q.id === party.now);
  const panel = lobby.playing || Stage.view ? { view: 'game', inParty: !!party, gameId: currentGameId }
    : g ? { view: 'next', inParty: true, name: g.name, emoji: g.emoji, table: [...party.points].map(([id, e]) => [id, e.points]), n: party.total - party.queue.length + 1, total: party.total, paused: !!party.paused }
    : { view: 'lobby', inParty: false, end: partyEnd, bots: lobby.players.filter(p => p.bot).length, noTv: !!lobby.noTv, party: lobby.players.length > 1, both: bothTeams(), favs, games: byFavorite(games, favs).map(q => ({ id: q.id, name: q.name, why: missing(q), choiceLabel: q.choiceLabel, choices: q.choices, mode: q.mode, time: q.time, rounds: q.rounds, last: lastOpts[q.id] })) };
  const text = JSON.stringify(panel); if (text === panelSent) return;
  panelSent = text; socket.emit('host:panel', panel);
}
socket.on('host:refused', () => { if (party) { party.startedAt = 0; partyLobby(); } });
socket.on('remote', d => {
  if (d.do === 'qr') return void QrPop.show();
  if (d.do === 'quit' && lobby?.noTv) return void socket.emit('host:stop');
  if (d.do === 'begin' && lobby?.noTv && lobby.playing) return void socket.emit('host:input', { type: 'begin' });
  if (!lobby || (lobby.playing && !isGameOver)) return;
  if (party) { const b = { go: 'pGo', pause: 'pPause', skip: 'pSkip', stop: 'pStop' }[d.do]; if (b && party.now) $(b).click(); return; }
  if (d.do === 'rematch' && (isGameOver || !lobby?.playing)) return void socket.emit('host:rematch');
  if (d.do === 'random' && (isGameOver || !lobby?.playing)) return void socket.emit('host:random');
  if (d.do === 'fav') return void socket.emit('host:fav', d.game);
  if (d.do === 'play') {
    const g = games.find(q => q.id === d.game); if (!g || missing(g)) return;
    const o = optionsOf(g, d.opts || {}, bothTeams()); remember(g.id, o);
    closeHelp(); $('partyBox').style.display = 'none';
    if (isGameOver) socket.emit('host:stop');
    socket.emit('host:start', g.id, o);
  } else if (['bots', 'nobots', 'shuffle', 'move', 'kick'].includes(d.do)) {
    if (isGameOver) socket.emit('host:stop');
    if (d.do === 'bots') socket.emit('host:bots');
    else if (d.do === 'nobots') socket.emit('host:clearbots');
    else if (d.do === 'shuffle') socket.emit('host:shuffle');
    else if (d.do === 'move' && typeof d.id === 'string') socket.emit('host:move', d.id);
    else if (d.do === 'kick' && typeof d.id === 'string') socket.emit('host:kick', d.id);
  } else if (d.do === 'party' && Object.hasOwn(PRESETS, d.size)) {
    const list = PRESETS[d.size](games.filter(q => !missing(q))); if (!list.length) return;
    closeHelp();
    if (isGameOver) socket.emit('host:stop');
    startParty(list.map(q => q.id), Object.hasOwn(PARTY_MODES, d.mode) ? d.mode : 'auto', Object.hasOwn(PARTY_SIZES, d.len) ? d.len : 'normal');
  }
});

// Que la pantalla no se apague a media fiesta (en la nube o en otro ordenador no hay quien la mantenga despierta).
let wake = null;
async function stayAwake() { if (MINI || wake || document.hidden || !navigator.wakeLock) return; try { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } catch {} }
addEventListener('visibilitychange', stayAwake); stayAwake();

// ---------- Partida ----------
let cancelCountdown = () => {}, overTimer = null, pauseTick = 0, pauseStart = 0, isGameOver = false, currentGameId = '', lastAnnouncedId = '', lastAnnouncedAt = 0;
const clearOver = () => { if (overTimer) { overTimer(); overTimer = null; } };
const stopPauseClock = () => { clearInterval(pauseTick); pauseTick = 0; if ($('pauseClock')) $('pauseClock').textContent = ''; };
const fmtPause = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `En pausa ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
$('qrClose').onclick = () => QrPop.hide();
addEventListener('keydown', e => { if (e.key.toLowerCase() === 'q' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.repeat && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) $('qrPop').hidden ? QrPop.show() : QrPop.hide(); });
function applyPause(paused, by, shift = 0, silent = false, elapsed = 0) {
  if (paused) QrPop.hide();
  if (paused && !silent) QrPop.note('');
  Clock.setPaused(paused, shift, silent);
  Stage.paused = paused;
  if (!paused) Stage.wake();
  Sound.setPaused(paused, silent);
  Stage.view?.onPause?.(paused);
  document.getAnimations().forEach(a => { try { if (paused) { if (a.playState === 'running') { a._p = true; a.pause(); } } else if (a._p) { a._p = false; a.play(); } } catch {} });
  const box = $('pauseBox'); if (!box) return;
  if (paused && by) {
    $('pauseBy').innerHTML = `${by.id === 'tv' ? '📺' : avatarImg(by)}<small>por:</small><span>${esc(by.name)}</span>`;
    pauseStart = Date.now() - Math.max(0, elapsed || 0);
    clearInterval(pauseTick);
    const showT = () => { if ($('pauseClock')) $('pauseClock').textContent = fmtPause(Date.now() - pauseStart); };
    showT(); pauseTick = setInterval(showT, 1000);
    if ($('pauseSkip')) $('pauseSkip').hidden = !party;
    updateAudioUI();
    box.style.display = 'flex';
    if (!MINI) {
      $('pauseResume')?.focus();
      if (!silent) Sound.say(`Juego pausado por ${by.name}`, { priority: true, force: true });
    }
  } else {
    stopPauseClock();
    box.style.display = 'none';
  }
}
socket.on('game:pause', d => {
  if (!d.paused && d.ending) {
    stopPauseClock();
    if ($('pauseBox')) $('pauseBox').style.display = 'none';
    Clock.setPaused(false, d.shift || 0, true); Stage.paused = false; Stage.wake(); Sound.setPaused(false, true);
    document.getAnimations().forEach(a => { try { if (a._p) { a._p = false; a.play(); } } catch {} });
    return;
  }
  applyPause(!!d.paused, d.by, d.shift || 0, !!d.silent, d.elapsed || 0);
});
if ($('pauseTv')) $('pauseTv').onclick = () => socket.emit('host:pause', true);
if ($('pauseResume')) $('pauseResume').onclick = () => socket.emit('host:pause', false);
if ($('pauseSkip')) $('pauseSkip').onclick = () => { if (party) socket.emit('host:stop'); };
if ($('pauseQuit')) $('pauseQuit').onclick = () => askQuit();

function leaveGame() {
  cancelCountdown(); clearOver(); Stage.close(); Sound.setVideoMute(false); Sound.hush();
  isGameOver = false; currentGameId = ''; lastAnnouncedId = ''; pendingRematch = null;
  $('reactLayer')?.querySelectorAll('.confetti').forEach(n => n.remove());
  if (window.gamePaused) applyPause(false, null, 0, true);
  Stage.paused = false;
  if ($('pauseBox')) $('pauseBox').style.display = 'none';
  $('quitBox').style.display = 'none';
  if (Sound.currentTheme !== 'lobby') Sound.music('lobby');
  if (document.body.classList.contains('in-game')) curtain();
  overlay(''); $('lobby').style.display = 'grid'; $('game').style.display = 'none';
  document.body.classList.remove('in-game');
  if (lobbyDirty && lobby && !lobby.playing) renderLobby(lobby);
}
// Telón de invierno que se abre al entrar y al salir de un juego.
function curtain() {
  if (MINI || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  $('curtain')?.remove();
  const c = document.createElement('div'); c.id = 'curtain'; c.setAttribute('aria-hidden', 'true');
  c.innerHTML = '<i></i><i></i>' + Array.from({ length: 14 }, (_, k) => `<u style="left:${(k * 37 + 9) % 100}%;top:${(k * 53 + 11) % 90}%;--s:${3 + k % 4 * 1.6}vh;--d:${(k % 5) * 45}ms">❄</u>`).join('');
  document.body.append(c); setTimeout(() => c.remove(), 1100);
}
function overlay(html) { $('overlay').innerHTML = html; $('overlay').style.display = html ? 'flex' : 'none'; }

socket.on('game:start', s => {
  const View = VIEWS[s.id];
  if (!View) return;
  cancelCountdown(); clearOver(); Sound.hush();
  isGameOver = false; currentGameId = s.id; pendingRematch = null;
  $('reactLayer')?.querySelectorAll('.confetti').forEach(n => n.remove());
  const restorePaused = s.paused || null;
  if (window.gamePaused && !restorePaused) applyPause(false, null, 0, true);
  if (!restorePaused) { Stage.paused = false; if ($('pauseBox')) $('pauseBox').style.display = 'none'; }
  clearInterval(partyTimer); if (party) party.startedAt = 0; partyEnd = null;
  closeHelp(); overlay(''); $('partyBox').style.display = 'none';
  if ($('kbdHint')) $('kbdHint').hidden = true;
  if ($('pauseTv')) $('pauseTv').style.display = s.id === 'calibrar' ? 'none' : '';
  $('lobby').style.display = 'none'; $('game').style.display = 'block';
  document.body.classList.add('in-game'); curtain();
  const view = new View();
  Stage.open(view); closeFilm(); view.start(s);
  if (restorePaused) {
    applyPause(true, restorePaused.by, 0, true, restorePaused.elapsed || 0);
  } else {
    if (Sound.currentTheme !== MUSIC[s.id]) Sound.music(MUSIC[s.id]);
    if (s.id !== 'calibrar') {
      const meta = games.find(g => g.id === s.id);
      const repeated = s.id === lastAnnouncedId && Date.now() - lastAnnouncedAt < 60000;
      if (meta?.name && !repeated) { lastAnnouncedId = s.id; lastAnnouncedAt = Date.now(); Sound.say(meta.name, { rate: 1.04 }); }
    }
  }
  if (s.phase !== 'countdown') return;
  cancelCountdown = countdown(s.startAt,
    n => { overlay(`<span class="cd" style="--c:${['#ffd166', '#57e38d', '#ffd166', '#ff6b7a'][n] || '#8ce0ff'}"><i></i><b>${n}</b></span>`); Sound.tick(); },
    () => { const txt = GO_TEXT[s.id] || '¡Ya!'; overlay(`<span class="pop go${txt.length > 10 ? ' long' : ''}">${txt}</span>`); Sound.go(); if (s.id !== 'calibrar' && txt) Sound.say(txt, { rate: 1.1, pitch: 1.08, priority: true }); clearOver(); overTimer = afterGameMs(600, () => { overTimer = null; overlay(''); }); });
});
socket.on('game:state', s => Stage.view?.state(s));
socket.on('game:event', e => Stage.view?.event(e));
socket.on('game:over', s => {
  cancelCountdown();
  if (!Stage.view) return;
  isGameOver = !s.partial;
  lastAnnouncedId = '';
  if ($('pauseTv')) $('pauseTv').style.display = 'none';
  if (window.gamePaused) applyPause(false, null, 0, true);
  Stage.paused = false;
  if ($('pauseBox')) $('pauseBox').style.display = 'none';
  // Si el final de un juego falla al dibujarse, el resultado tiene que salir igual.
  try { Stage.view.over(s); } catch (e) { setTimeout(() => { throw e; }); }
  Sound.music(false);
  if ('lag' in s) return; // ajuste de la tele: lleva su propio cartel
  if (party && !s.partial) { for (const e of s.podium) { const o = party.points.get(e.id) || { points: 0 }; party.points.set(e.id, { name: e.name, look: e.look, color: e.color, points: o.points + e.points }); } saveParty(); }
  clearOver();
  overTimer = afterGameMs(1100, () => {
    overTimer = null;
    Sound.win();
    burstConfetti();
    const champs = s.podium.filter(e => (s.free ? e.won : false)), names = champs.map(e => esc(e.name)).join(' y '), rawNames = champs.map(e => e.name).join(' y '), all = s.podium.length > 1 && champs.length === s.podium.length;
    const title = s.free ? (champs.length && !all ? (champs.length > 1 ? `¡Empate: ${names}!` : `¡Gana ${names}!`) : '¡Empate!') : s.winner === null ? '¡Empate!' : `¡Gana el equipo ${TEAM[s.winner].name}!`;
    const sayTitle = s.free ? (champs.length && !all ? (champs.length > 1 ? `¡Empate: ${rawNames}!` : `¡Gana ${rawNames}!`) : '¡Empate!') : s.winner === null ? '¡Empate!' : `¡Gana el equipo ${TEAM[s.winner].name}!`;
    let awardTag = '', sayAward = '';
    if (!s.partial) {
      if (!s.free && Array.isArray(s.sides) && s.sides.length === 2) {
        const hi = Math.max(s.sides[0], s.sides[1]), lo = Math.min(s.sides[0], s.sides[1]);
        if (s.winner === null) { awardTag = '🤝 ¡Empate de infarto!'; sayAward = '¡Empate de infarto!'; }
        else if (hi > lo && hi >= 20 && hi - lo <= Math.max(5, hi * 0.08)) { awardTag = '⚡ ¡Victoria por los pelos!'; sayAward = '¡Victoria por los pelos!'; }
        else if (hi >= 40 && hi >= lo * 1.8) { awardTag = '💥 ¡Paliza navideña!'; sayAward = '¡Paliza navideña!'; }
      } else if (s.podium.length >= 2) {
        const a = s.podium[0].pts, b = s.podium[1].pts;
        if (champs.length > 1) { awardTag = '🤝 ¡Empate de infarto!'; sayAward = '¡Empate de infarto!'; }
        else if (currentGameId !== 'karts' && a >= 25 && a > b && a - b <= Math.max(5, a * 0.08)) { awardTag = '⚡ ¡Victoria por los pelos!'; sayAward = '¡Victoria por los pelos!'; }
        else if (currentGameId !== 'karts' && a >= 40 && a >= b * 1.8) { awardTag = '💥 ¡Paliza navideña!'; sayAward = '¡Paliza navideña!'; }
      }
    }
    Sound.say(sayAward ? `${sayTitle} ${sayAward}` : sayTitle, { rate: 1.02, pitch: 1.08, priority: true });
    const showStage = !s.partial && s.free && s.podium.length >= 2;
    const stageHtml = showStage ? podiumStageHtml(s.podium, e => e.pts, '') : '';
    const restList = (showStage ? s.podium.slice(3, 16) : s.podium.slice(0, 16));
    const listHtml = restList.length ? `<div class="podium ${restList.length > (showStage ? 3 : 8) ? 'many' : ''}">${restList.map(e => `<span class="${e.team === undefined ? '' : 'in' + e.team}">${medal(e.place)}${avatarImg(e)}<i>${esc(e.name)}</i><b>${s.partial ? e.total : e.pts}</b>${s.partial ? (e.pts && e.pts !== e.total ? `<small>+${e.pts}</small>` : '') : s.counts ? `<small>+${e.points} 🏅</small>` : ''}</span>`).join('')}</div>` : '';
    const acts = !s.partial && !party && !MINI
      ? `<div class="result-acts"><button class="btn" id="tvRematch" type="button">🔁 ¡Revancha ya!</button><button class="btn ghost" id="tvRandom" type="button">🎲 Otro juego</button><button class="btn ghost" id="tvLobby" type="button">🏠 Volver a la sala</button></div><div id="rematchNote" hidden></div>`
      : '';
    const barDur = s.partial ? '6.4s' : '9.9s';
    overlay(`<div class="result rise-in${showStage && restList.length ? (restList.length > 6 ? ' tight full' : ' tight') : ''}" style="--c:${s.winner === null ? 'var(--gold)' : TEAM[s.winner].main}"><h1 class="${title.length > 26 ? 'long' : ''}">${title}</h1>${awardTag ? `<div class="award-pill">${awardTag}</div>` : ''}${matchText(s) ? `<p class="match">${matchText(s)}</p>` : ''}${s.note && !(s.match && !s.partial) ? `<p>${s.plainNote ? '' : 'Lo mejor: '}${esc(s.note)}</p>` : ''}${sidesHtml(s)}${stageHtml}${listHtml}<small>${s.partial ? 'Puntos de cada persona hasta ahora. Enseguida, la siguiente.' : s.counts ? 'Puntos de cada persona en este juego. Con 🏅, lo que suma al ranking general.' : 'Puntos de cada persona. No suman al ranking general: hacen falta dos personas.'}</small>${acts}<div class="res-bar" aria-hidden="true"><i style="--dur:${barDur}"></i></div></div>`);
    if (pendingRematch) showRematchNote(pendingRematch);
    if ($('tvRematch')) { $('tvRematch').onclick = () => { $('tvRematch').disabled = true; socket.emit('host:rematch'); }; $('tvRematch').focus({ preventScroll: true }); }
    if ($('tvRandom')) $('tvRandom').onclick = () => { $('tvRandom').disabled = true; socket.emit('host:random'); };
    if ($('tvLobby')) $('tvLobby').onclick = () => { $('tvLobby').disabled = true; socket.emit('host:stop'); };
  });
});
$('exit').onclick = askQuit;
// Un clic sin querer no debe acabar con la partida, y menos con la fiesta entera.
function askQuit() {
  $('quitText').textContent = party ? 'Podéis pasar al juego siguiente o terminar la fiesta aquí.' : 'La partida se quedará a medias y no dará puntos.';
  $('quitSkip').hidden = !party; $('quitGo').textContent = party ? 'Terminar la fiesta' : 'Salir del juego';
  $('quitBox').style.display = 'flex'; $('quitBack').focus();
}
$('quitBack').onclick = () => { $('quitBox').style.display = 'none'; };
$('quitSkip').onclick = () => { $('quitBox').style.display = 'none'; socket.emit('host:stop'); };
$('quitGo').onclick = () => { $('quitBox').style.display = 'none'; if (party) stopParty(); else socket.emit('host:stop'); };

// ---------- Fondo ----------
let resizeTimer = 0;
function drawBackground() { const c = $('scene'), bg = $('sceneBg'); if (!c || c.style.display === 'none' || bg?.classList.contains('on')) return; c.width = innerWidth; c.height = innerHeight; drawWinterScene(c); }
window.drawBackground = drawBackground;
addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { drawBackground(); Stage.resize(); }, 120); });
// Solo pinta el lienzo de respaldo si host-bg.jpg falla o tarda más de 220 ms (evita bloquear el arranque).
if (!MINI) setTimeout(() => { if (!$('sceneBg')?.classList.contains('on')) drawBackground(); }, 220);

socket.connect();
