// Pantalla grande: sala, selector de juego, modo fiesta y partida.
// Cada juego es una vista con: resize(W,H,k), start(s), state(s), event(e), over(s), frame(ctx,dt).
const VIEWS = { 'karts': KartView, 'polilla': MothView, 'impostor': ImpostorView, 'quien': WhoView, 'duendes': ElfView, 'quiz': QuizView, 'bolas-de-nieve': SnowballView, 'papa-noel': SantaView, 'carrera-de-renos': RaceView, 'dibuja': DrawView, 'apaga-la-llama': FlameView, 'domino': DominoView, 'oca': OcaView, 'parchis': ParchisView, 'ahorcado': HangmanView, 'bingo': BingoView, 'serpientes': SnakeView, 'flota': FleetView, 'stop': StopView, 'calibrar': CalibrateView };
const GO_TEXT = { 'karts': '¡Gas!', 'polilla': '¡Haced trampas!', 'impostor': '¡Al móvil!', 'quien': '¡Preguntad!', 'duendes': '¡A cazar!', 'quiz': '¡Vamos!', 'bolas-de-nieve': '¡Fuego!', 'papa-noel': '¡Adelante!', 'carrera-de-renos': '¡A correr!', 'dibuja': '¡A dibujar!', 'apaga-la-llama': '¡TOCA!', 'domino': '¡Al dominó!', 'oca': '¡A tirar!', 'parchis': '¡A jugar!', 'ahorcado': '¡A adivinar!', 'bingo': '¡Suerte!', 'serpientes': '¡A comer!', 'flota': '¡Al ataque!', 'stop': '¡Atentos!', 'calibrar': 'Mira el anillo' };
const MUSIC = { 'karts': 'race', 'polilla': 'lobby', 'impostor': 'lobby', 'quien': 'lobby', 'quiz': 'lobby', 'carrera-de-renos': 'race', 'bolas-de-nieve': 'party', 'duendes': 'party', 'apaga-la-llama': 'rush', 'dibuja': 'festive', 'domino': 'festive', 'oca': 'party', 'parchis': 'festive', 'ahorcado': 'festive', 'bingo': 'festive', 'serpientes': 'rush', 'flota': 'party', 'stop': 'lobby' };

// ---------- Conexión ----------
let roomUrl = '', knownHumans = null;
const store = { get(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch { return null; } }, set(k, v) { sessionStorage.setItem(k, JSON.stringify(v)); } };
socket.on('connect', () => {
  $('lost').style.display = 'none';
  if (MINI) return watch();
  socket.emit('host:create', { token: sessionStorage.getItem('hostToken'), last: localStorage.getItem('hostToken') }, res => {
    sessionStorage.setItem('hostToken', res.token); localStorage.setItem('hostToken', res.token); panelSent = '';
    if (!party) restoreParty(res.token);
    roomUrl = res.url;
    $('qr').src = res.qr; $('code').textContent = res.code; $('url').textContent = res.url.replace(/^https?:\/\//, '').split('?')[0];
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
  socket.on('mini:off', () => { party = null; clearInterval(partyTimer); });
}
let wasId = ''; // si hacía de tele y se le cortó, lo dice para que no se espere a la conexión vieja
function watch() {
  party = null; clearInterval(partyTimer); const was = wasId; wasId = socket.id;
  socket.emit('mini:watch', MINI, was, res => { if (res.lobby) renderLobby(res.lobby); });
}
socket.on('mini:host', d => { // le toca hacer de tele: sigue la fiesta por donde iba
  panelSent = ''; try { const s = JSON.parse(d.party); if (s) { partyMode = s.mode || 'auto'; partySize = s.size || 'normal'; party = { queue: s.queue, total: s.total, points: new Map(s.points), flip: s.flip, now: '' }; } } catch {}
  renderLobby(d.lobby);
});
socket.on('lobby', renderLobby);
socket.on('ranking', showRanking);

// ---------- Sala ----------
let drawn = '', lobby = null, games = [];
function renderLobby(l) {
  const humans = new Set(l.players.filter(p => !p.bot).map(p => p.id));
  if (knownHumans && !l.playing && [...humans].some(id => !knownHumans.has(id))) Sound.join();
  knownHumans = humans;
  lobby = l; games = l.games || games;
  if (MINI) { if (!l.playing) { leaveGame(); if (party) partyLobby(); } return sendPanel(); }
  $('count').textContent = l.players.length;
  $('score').textContent = `${l.score[0]} – ${l.score[1]}`;
  const cam = $('camBadge');
  cam.textContent = l.secure ? '📸 Cámara y volante listos' : '⚠️ Sin HTTPS (sin cámara)';
  cam.className = `badge ${l.secure ? 'ok' : 'warn'}`;
  [0, 1].forEach(t => {
    const list = l.players.filter(p => p.team === t);
    $('c' + t).textContent = list.length ? `(${list.length})` : '';
    const box = $('team' + t);
    box.innerHTML = list.map(p => `<span class="chip ${p.connected ? '' : 'off'}" data-id="${p.id}" title="Clic para cambiar de equipo">${avatarImg(p)}${esc(p.name)}${p.id === l.boss ? '<u title="Puede elegir juego desde su móvil">📱</u>' : ''}${p.bot ? '' : '<i></i>'}<button class="kick" type="button" data-kick="${p.id}" aria-label="Sacar a ${esc(p.name)}" title="Sacar de la sala">×</button></span>`).join('') || '<span class="none">Nadie todavía</span>';
    box.querySelectorAll('.chip').forEach(el => { el.onclick = e => { if (e.target.closest('.kick')) return; socket.emit('host:move', el.dataset.id); }; });
    box.querySelectorAll('.kick').forEach(btn => { btn.onclick = e => { e.stopPropagation(); socket.emit('host:kick', btn.dataset.kick); }; });
  });
  if (l.favs) favs = l.favs;
  showPings(); buildGames(l.games);
  $('party').disabled = l.players.length < 2; $('tune').disabled = !l.players.some(p => !p.bot); $('reset').hidden = !(l.score[0] || l.score[1]);
  for (const g of l.games) {
    const el = document.querySelector(`.game[data-id="${g.id}"]`), no = missing(g);
    el.disabled = !!no; el.querySelector('em').textContent = no;
  }
  if (!l.playing) { leaveGame(); if (party) partyLobby(); }
  sendPanel();
}

// Por qué no se puede jugar ahora a un juego ('' = sí se puede).
function missing(g) {
  const n = lobby.players.length;
  return n < g.minPlayers ? `Faltan jugadores: mínimo ${g.minPlayers}` : g.maxPlayers && n > g.maxPlayers ? `Máximo ${g.maxPlayers} jugadores` : '';
}
const bothTeams = () => [0, 1].every(t => lobby.players.some(p => p.team === t));

// ---------- Favoritos: salen los primeros, en la tele y en el móvil ----------
let favs = [];
function sortGames() {
  const box = $('games'), focus = document.activeElement;
  byFavorite(games, favs).forEach((g, i) => {
    const el = box.querySelector(`.gcard[data-id="${g.id}"]`), on = favs.includes(g.id), star = el.querySelector('.fav');
    if (box.children[i] !== el) box.insertBefore(el, box.children[i]);
    star.setAttribute('aria-pressed', on); star.title = star.ariaLabel = on ? `Quitar ${g.name} de favoritos` : `Poner ${g.name} en favoritos`; star.textContent = on ? '★' : '☆';
  });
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
function drawRank() {
  const list = rank[rankTab];
  document.querySelectorAll('#rankTabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === rankTab));
  $('rankList').innerHTML = list.length ? `<table><thead><tr><th></th><th>Jugador</th><th>Puntos</th><th>Partidas</th><th>Victorias</th><th></th></tr></thead><tbody>${list.map(e => `<tr><td>${medal(e.place)}</td><td>${avatarImg(e)}${esc(e.name)}</td><td><b>${e.points}</b></td><td>${e.games}</td><td>${e.wins}</td><td><button data-k="${esc(e.key)}" aria-label="Quitar a ${esc(e.name)} del ranking">Quitar</button></td></tr>`).join('')}</tbody></table>` : `<p>${rankTab === 'general' ? 'Todavía no hay nadie.' : 'Esta noche aún no habéis jugado.'} Cada partida reparte puntos según el puesto: 10 para quien mejor lo haga, 8, 6, 5… y 3 más si gana tu equipo. Hacen falta al menos dos personas: contra bots no puntúa.</p>`;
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
  $('games').innerHTML = games.map(g => {
    const mode = g.id === 'duendes' ? '<b class="tag ar">📸 AR</b>' : '';
    const range = `<b class="tag">${g.minPlayers}${g.maxPlayers ? '–' + g.maxPlayers : '+'} jug.</b>`;
    return `<div class="gcard" data-id="${g.id}"><button class="game" data-id="${g.id}"><canvas></canvas><img class="cover" src="/img/cover-${g.id}.jpg" alt="" onload="this.classList.add('on');this.previousElementSibling.style.display='none'" onerror="this.remove()"><div class="tags">${mode}${range}</div><span><b>${esc(g.name)}</b><i>${esc(g.description)}</i><em></em></span></button><button class="fav" type="button"></button></div>`;
  }).join('');
  sortGames();
  games.forEach(g => {
    const el = document.querySelector(`.game[data-id="${g.id}"]`);
    el.onclick = () => showHelp(g); el.parentNode.querySelector('.fav').onclick = () => socket.emit('host:fav', g.id);
    drawThumb(g.id, el.querySelector('canvas'));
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
  }
}

$('shuffle').onclick = () => socket.emit('host:shuffle');
$('bots').onclick = () => socket.emit('host:bots');
$('clearbots').onclick = () => socket.emit('host:clearbots');
$('copyUrl').onclick = async () => {
  if (!roomUrl) return;
  try { await navigator.clipboard.writeText(roomUrl); } catch { const i = document.createElement('input'); i.value = roomUrl; document.body.appendChild(i); i.select(); document.execCommand('copy'); i.remove(); }
  $('copyUrl').textContent = '¡Copiado!'; setTimeout(() => { $('copyUrl').textContent = 'Copiar'; }, 1600);
};
const updateAudioUI = () => {
  $('mute').textContent = Sound.muted ? '🔇 Sonido: no' : '🔊 Sonido: sí';
  $('musicBtn').textContent = Sound.musicOff ? '🎵 Música: no' : '🎵 Música: sí';
  $('audioHint').hidden = !Sound.isLocked();
};
Sound.onState = updateAudioUI;
$('mute').onclick = () => { Sound.unlock(); Sound.toggle(); updateAudioUI(); };
$('musicBtn').onclick = () => { Sound.unlock(); Sound.toggleMusic(); updateAudioUI(); };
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
addEventListener('pointerdown', () => Sound.unlock());
addEventListener('keydown', e => {
  Sound.unlock();
  if (e.key !== 'Escape') return;
  if ($('filmBox').firstChild) return closeFilm();
  if ([$('help'), $('tuneBox'), $('rankBox')].some(d => d.style.display === 'flex')) closeHelp(); else if ($('quitBox').style.display === 'flex') $('quitBox').style.display = 'none'; else if (Stage.view) askQuit(); else if (party) $('pPause').click(); else if ($('partyBox').style.display === 'flex') $('partyBox').style.display = 'none';
});

function showHelp(g) {
  $('helpTitle').textContent = g.name;
  const now = optionsOf(g, lastOpts[g.id], bothTeams());
  drawOptions($('choices'), g, now, bothTeams(), o => { $('helpList').innerHTML = gameRules(g, o.mode).map(t => `<li>${esc(t)}</li>`).join(''); });
  $('help').style.display = 'flex'; $('help').firstElementChild.scrollTop = 0;
  $('helpGo').onclick = () => { remember(g.id, now); closeHelp(); socket.emit('host:start', g.id, now); };
  $('helpGo').focus({ preventScroll: true });
}
// Lo elegido en cada juego se recuerda para la próxima vez.
const lastOpts = store.get('opts') || {};
const remember = (id, o) => { lastOpts[id] = { ...o }; store.set('opts', lastOpts); };
function closeHelp() { $('help').style.display = $('tuneBox').style.display = $('rankBox').style.display = 'none'; }
$('helpBack').onclick = $('tuneBack').onclick = $('rankBack').onclick = closeHelp;

// ---------- Modo fiesta: varios juegos seguidos. Gana quien más puntos de ranking junte ----------
let party = null, partyTimer = 0;
const PARTY_WAIT = 12, partyOff = new Set(); // segundos entre juegos; juegos descartados
let partyMode = 'auto', partySize = 'normal'; // cómo se juega: 'auto' (lo habitual de cada juego), 'solo', 'equipos' o 'mix' (un juego de cada); y partidas más cortas o más largas
const PARTY_MODES = { auto: '🎁 Lo habitual', solo: MODE_NAMES.solo, equipos: MODE_NAMES.equipos, mix: '🔀 Alternando' }, PARTY_SIZES = { corta: '⚡ Cortas', normal: '🎄 Normales', larga: '⏳ Largas' };
const CLASSICS = ['bingo', 'serpientes', 'flota', 'stop', 'domino', 'oca', 'parchis', 'ahorcado'];
const board = points => {
  const list = [...points.values()].sort((a, b) => b.points - a.points), top = list[0]?.points || 0;
  return list.length ? `<div class="podium">${list.slice(0, 12).map(e => `<span>${medal(list.findIndex(o => o.points === e.points) + 1)}${avatarImg(e)}${esc(e.name)}${top && e.points === top ? ' 👑' : ''}<b>${e.points}</b></span>`).join('')}</div>` : '';
};
const partyStage = points => {
  const list = [...points.values()].sort((a, b) => b.points - a.points);
  if (list.length < 2) return '';
  const slots = [list[1] ? { e: list[1], p: 2 } : null, { e: list[0], p: 1 }, list[2] ? { e: list[2], p: 3 } : null];
  return `<div class="podium-stage">${slots.map(s => s ? `<div class="step p${s.p}">${medal(s.p)}${avatarImg(s.e)}<b>${s.p === 1 ? '👑 ' : ''}${esc(s.e.name)}</b><strong>${s.e.points} pts</strong></div>` : '<div></div>').join('')}</div>`;
};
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
  fav: can => can.filter(g => favs.includes(g.id)), classic: can => can.filter(g => CLASSICS.includes(g.id)), nocam: can => can.filter(g => g.id !== 'duendes'), all: can => can,
};
$('party').onclick = () => {
  const can = byFavorite(games, favs).filter(g => !missing(g)), chosen = () => can.filter(g => !partyOff.has(g.id));
  $('partyBox').style.display = 'flex';
  $('partyCard').innerHTML = `<h1>Modo fiesta</h1><p>Se juegan seguidos, en orden aleatorio. Gana quien más puntos junte. Quitad los que no os apetezcan.</p><div class="pmode" id="pMode"><span>Modo:</span>${Object.entries(PARTY_MODES).map(([k, n]) => `<button type="button" data-m="${k}">${n}</button>`).join('')}</div><div class="pmode" id="pSize"><span>Partidas:</span>${Object.entries(PARTY_SIZES).map(([k, n]) => `<button type="button" data-m="${k}">${n}</button>`).join('')}</div><div class="presets"><button type="button" data-pre="fav">⭐ Favoritos</button><button type="button" data-pre="3">⚡ Rápida (3)</button><button type="button" data-pre="5">🎄 Normal (5)</button><button type="button" data-pre="classic">🎲 Clásicos</button><button type="button" data-pre="nocam">📱 Sin cámara</button><button type="button" data-pre="all">✨ Todos</button></div><div id="partyPick">${can.map(g => `<button data-g="${g.id}">${esc(g.name)}</button>`).join('')}</div><div class="actions"><button class="btn big" id="pBegin"></button><button class="btn big ghost" id="pBack">Volver</button></div>`;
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
  while (party.queue.length && missing(games.find(q => q.id === party.queue[0]))) party.queue.shift();
  const g = games.find(q => q.id === party.queue[0]), n = party.total - party.queue.length + 1, table = board(party.points);
  $('partyBox').style.display = 'flex';
  if (!g) {
    const all = [...party.points.values()], top = Math.max(0, ...all.map(e => e.points)), best = all.filter(e => e.points === top);
    $('partyCard').innerHTML = `<h1>${best.length === 1 ? `¡${esc(best[0].name)} gana la fiesta!` : best.length ? '¡Empate en la fiesta!' : 'Fin de la fiesta'}</h1>${partyStage(party.points)}${table}<div class="actions"><button class="btn big" id="pEnd">Volver a la sala</button></div>`;
    partyEnd = { best: best.map(e => e.name), list: all.sort((a, b) => b.points - a.points).slice(0, 12).map(e => [e.name, e.points]) };
    Sound.partyWin(); party = null; saveParty(); if (MINI) $('partyBox').style.display = 'none'; $('pEnd').onclick = () => { $('partyBox').style.display = 'none'; sendPanel(); }; $('pEnd').focus(); sendPanel(); return;
  }
  const mode = !bothTeams() ? 'solo' : partyMode === 'mix' ? (party.flip ? 'solo' : 'equipos') : partyMode === 'auto' ? g.mode : partyMode;
  let left = PARTY_WAIT, paused = false; party.now = g.id; saveParty();
  $('partyCard').innerHTML = `<p class="pnum">Modo fiesta · Juego ${n} de ${party.total}</p><h1>${esc(g.name)}<small class="pm">${MODE_NAMES[mode]}</small></h1>${table}<ul>${gameRules(g, mode).map(t => `<li>${esc(t)}</li>`).join('')}</ul><div class="actions"><button class="btn big" id="pGo"></button><button class="btn big ghost" id="pPause">Pausar</button><button class="btn big ghost" id="pSkip">Saltar</button><button class="btn big ghost" id="pStop">Terminar</button></div>`;
  const label = () => { $('pGo').textContent = paused ? 'Empezar ahora' : `Empezar (${left})`; $('pPause').textContent = paused ? 'Seguir cuenta' : 'Pausar'; }; label();
  const go = () => { clearInterval(partyTimer); $('partyBox').style.display = 'none'; party.queue.shift(); party.now = ''; party.startedAt = Date.now(); party.flip = !party.flip; saveParty(); socket.emit('host:start', g.id, partyOptions(g, mode, partySize)); };
  $('pGo').onclick = go;
  $('pPause').onclick = () => { paused = !paused; party.paused = paused; label(); sendPanel(); };
  party.paused = false; sendPanel();
  $('pSkip').onclick = () => { party.queue.shift(); nextInParty(); }; $('pStop').onclick = stopParty; $('pGo').focus();
  partyTimer = setInterval(() => { if (paused) return; if (--left <= 0) go(); else label(); }, 1000);
}
function stopParty() { clearInterval(partyTimer); party = null; saveParty(); $('partyBox').style.display = 'none'; if (Stage.view) socket.emit('host:stop'); sendPanel(); }

// ---------- Mando a distancia: quien manda en la sala elige desde su móvil ----------
let panelSent = '', partyEnd = null; // cómo acabó la última fiesta, para verlo también en los móviles
function sendPanel() {
  if (!lobby) return;
  const g = party && games.find(q => q.id === party.now);
  const panel = lobby.playing || Stage.view ? { view: 'game', party: !!party }
    : g ? { view: 'next', name: g.name, n: party.total - party.queue.length + 1, total: party.total, paused: !!party.paused }
    : { view: 'lobby', end: partyEnd, bots: lobby.players.filter(p => p.bot).length, noTv: !!lobby.noTv, party: lobby.players.length > 1, both: bothTeams(), favs, games: byFavorite(games, favs).map(q => ({ id: q.id, name: q.name, why: missing(q), choiceLabel: q.choiceLabel, choices: q.choices, mode: q.mode, time: q.time, rounds: q.rounds, last: lastOpts[q.id] })) };
  const text = JSON.stringify(panel); if (text === panelSent) return;
  panelSent = text; socket.emit('host:panel', panel);
}
socket.on('host:refused', () => { if (party) { party.startedAt = 0; partyLobby(); } });
socket.on('remote', d => {
  if (d.do === 'quit' && lobby?.noTv) return void socket.emit('host:stop');
  if (!lobby || lobby.playing) return;
  if (party) { const b = { go: 'pGo', pause: 'pPause', skip: 'pSkip', stop: 'pStop' }[d.do]; if (b && party.now) $(b).click(); return; }
  if (d.do === 'fav') return void socket.emit('host:fav', d.game);
  if (d.do === 'play') {
    const g = games.find(q => q.id === d.game); if (!g || missing(g)) return;
    const o = optionsOf(g, d.opts || {}, bothTeams()); remember(g.id, o);
    closeHelp(); $('partyBox').style.display = 'none'; socket.emit('host:start', g.id, o);
  } else if (d.do === 'bots') socket.emit('host:bots');
  else if (d.do === 'nobots') socket.emit('host:clearbots');
  else if (d.do === 'party' && Object.hasOwn(PRESETS, d.size)) {
    const list = PRESETS[d.size](games.filter(q => !missing(q))); if (!list.length) return;
    closeHelp(); startParty(list.map(q => q.id), Object.hasOwn(PARTY_MODES, d.mode) ? d.mode : 'auto', Object.hasOwn(PARTY_SIZES, d.len) ? d.len : 'normal');
  }
});

// Que la pantalla no se apague a media fiesta (en la nube o en otro ordenador no hay quien la mantenga despierta).
let wake = null;
async function stayAwake() { if (MINI || wake || document.hidden || !navigator.wakeLock) return; try { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } catch {} }
addEventListener('visibilitychange', stayAwake); stayAwake();

// ---------- Partida ----------
let cancelCountdown = () => {}, overTimer = 0;
function leaveGame() {
  cancelCountdown(); clearTimeout(overTimer); Stage.close(); $('quitBox').style.display = 'none';
  if (Sound.currentTheme !== 'lobby') Sound.music('lobby');
  overlay(''); $('lobby').style.display = 'grid'; $('game').style.display = 'none';
}
function overlay(html) { $('overlay').innerHTML = html; $('overlay').style.display = html ? 'flex' : 'none'; }

socket.on('game:start', s => {
  const View = VIEWS[s.id];
  if (!View) return;
  clearInterval(partyTimer); if (party) party.startedAt = 0; partyEnd = null;
  cancelCountdown(); clearTimeout(overTimer); closeHelp(); overlay(''); $('partyBox').style.display = 'none';
  $('lobby').style.display = 'none'; $('game').style.display = 'block';
  const view = new View();
  Stage.open(view); closeFilm(); view.start(s);
  if (Sound.currentTheme !== MUSIC[s.id]) Sound.music(MUSIC[s.id]);
  if (s.phase !== 'countdown') return;
  cancelCountdown = countdown(s.startAt,
    n => { overlay(`<span class="pop">${n}</span>`); Sound.tick(); },
    () => { overlay(`<span class="pop">${GO_TEXT[s.id]}</span>`); Sound.go(); overTimer = setTimeout(() => overlay(''), 600); });
});
socket.on('game:state', s => Stage.view?.state(s));
socket.on('game:event', e => Stage.view?.event(e));
socket.on('game:over', s => {
  if (!Stage.view) return;
  Stage.view.over(s); Sound.music(false);
  if ('lag' in s) return; // ajuste de la tele: lleva su propio cartel
  if (party && !s.partial) for (const e of s.podium) { const o = party.points.get(e.id) || { points: 0 }; party.points.set(e.id, { name: e.name, look: e.look, color: e.color, points: o.points + e.points }); saveParty(); }
  clearTimeout(overTimer);
  overTimer = setTimeout(() => {
    Sound.win();
    const champs = s.podium.filter(e => (s.free ? e.won : false)), names = champs.map(e => esc(e.name)).join(' y '), all = s.podium.length > 1 && champs.length === s.podium.length;
    const title = s.free ? (champs.length && !all ? (champs.length > 1 ? `¡Empate: ${names}!` : `¡Gana ${names}!`) : '¡Empate!') : s.winner === null ? '¡Empate!' : `¡Gana el equipo ${TEAM[s.winner].name}!`;
    overlay(`<div class="result pop" style="--c:${s.winner === null ? 'var(--gold)' : TEAM[s.winner].main}"><h1 class="${title.length > 26 ? 'long' : ''}">${title}</h1>${matchText(s) ? `<p class="match">${matchText(s)}</p>` : ''}${s.note && !(s.match && !s.partial) ? `<p>${s.plainNote ? '' : 'Lo mejor: '}${esc(s.note)}</p>` : ''}${sidesHtml(s)}<div class="podium ${s.podium.length > 8 ? 'many' : ''}">${s.podium.slice(0, 16).map(e => `<span class="${e.team === undefined ? '' : 'in' + e.team}">${medal(e.place)}${avatarImg(e)}<i>${esc(e.name)}</i><b>${s.partial ? e.total : e.pts}</b>${s.partial ? (e.pts && e.pts !== e.total ? `<small>+${e.pts}</small>` : '') : s.counts ? `<small>+${e.points} 🏅</small>` : ''}</span>`).join('')}</div><small>${s.partial ? 'Puntos de cada persona hasta ahora. Enseguida, la siguiente.' : s.counts ? 'Puntos de cada persona en este juego. Con 🏅, lo que suma al ranking general.' : 'Puntos de cada persona. No suman al ranking general: hacen falta dos personas.'}</small></div>`);
  }, 1100);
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
function drawBackground() { const c = $('scene'); if (!c || c.style.display === 'none') return; c.width = innerWidth; c.height = innerHeight; drawWinterScene(c); }
addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { drawBackground(); Stage.resize(); }, 120); });
drawBackground();

socket.connect();
