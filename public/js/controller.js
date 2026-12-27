// Mando del móvil: entrar, sala de espera y partida. Los mandos de cada juego están en pads.js.

// Al pasar a la página segura (juego de la cámara), los datos pueden llegar por ?room=...&handoff=...
// (sobrevive al aviso de certificado de Safari en iPhone) o tras la almohadilla (#) como respaldo.
const searchParams = new URLSearchParams(location.search);
let pendingHandoff = searchParams.get('handoff') || '';
const queryRoom = (searchParams.get('room') || '').toUpperCase();
if (location.hash.length > 1) {
  const q = new URLSearchParams(location.hash.slice(1));
  if (q.get('token') && q.get('room')) { for (const k of ['room', 'token']) sessionStorage.setItem(k, q.get(k)); for (const k of ['name', 'look']) if (q.get(k)) localStorage.setItem(k, q.get(k)); }
}
if (pendingHandoff || location.hash.length > 1) history.replaceState(null, '', location.pathname);

// Identifica a este móvil para recuperar su sitio si se bloquea o recarga.
let token = sessionStorage.getItem('token') || Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(36)).join('');
sessionStorage.setItem('token', token);

const show = id => { document.querySelectorAll('section').forEach(s => s.classList.toggle('on', s.id === id)); Mini.layout(); };
const showing = id => $(id).classList.contains('on');
let me = null, pad = null, live = false, cancelCountdown = () => {};

// Mantiene la pantalla encendida mientras estás en una sala (y se reactiva si vuelves a la pestaña).
let wakeWanted = false, wakeLock = null;
async function keepAwake(on) {
  wakeWanted = on;
  if (!('wakeLock' in navigator)) return;
  if (!on) { wakeLock?.release?.().catch(() => {}); wakeLock = null; return; }
  if (wakeLock || document.hidden) return;
  try { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } catch {}
}

// Pulso visual instantáneo (en iPhone no existe navigator.vibrate).
let pulseTimer = 0;
function pulse(color = '#ffd166', ms = 180) {
  const el = $('pulse'); if (!el) return;
  clearTimeout(pulseTimer); el.style.setProperty('--p', color); el.classList.add('on');
  pulseTimer = setTimeout(() => el.classList.remove('on'), ms);
}

// Lo que se haya escrito mientras la página terminaba de cargar no se borra.
$('room').value = (queryRoom || $('room').value || sessionStorage.getItem('room') || '').toUpperCase();
$('name').value = $('name').value || localStorage.getItem('name') || '';

// ---------- Personaje ----------
let lookDrawn = '';
function drawLooks() {
  const key = `${me.color}|${me.look}|${me.team}`; if (key === lookDrawn) return;
  lookDrawn = key;
  $('looks').innerHTML = LOOKS.map((n, i) => `<button data-i="${i}" aria-label="${n}" aria-pressed="${i === me.look}">${avatarImg({ look: i, color: me.color }, 'av')}</button>`).join('');
  $('looks').querySelectorAll('button').forEach(b => { b.onclick = () => { localStorage.setItem('look', b.dataset.i); socket.emit('player:look', +b.dataset.i); }; });
}

// ---------- Entrar y volver a entrar ----------
function join(again) {
  const code = $('room').value.trim().toUpperCase(), handoff = pendingHandoff;
  const name = $('name').value.trim(); $('joinBtn').textContent = 'Entrar';
  if (!code) return void ($('err').textContent = 'Escribe el código que sale en la tele');
  if (!name && !handoff) return void ($('err').textContent = 'Escribe tu nombre');
  $('err').textContent = ''; if (!again) $('joinBtn').textContent = 'Entrando…'; // con mala conexión, que se vea que ha hecho caso
  if (name) localStorage.setItem('name', name);
  const recovery = localStorage.getItem('party_rec_' + code) || '', savedLook = localStorage.getItem('look');
  socket.emit('player:join', { code, name, token, recovery, handoff, look: savedLook === null ? null : +savedLook }, res => {
    $('joinBtn').textContent = 'Entrar';
    if (res.error) { pendingHandoff = ''; me = null; sessionStorage.removeItem('room'); keepAwake(false); Mini.leave(); show('join'); $('err').textContent = again ? 'La sala se cerró' : res.error; return; }
    pendingHandoff = '';
    if (res.token) { token = res.token; sessionStorage.setItem('token', token); localStorage.setItem('party_rec_' + code, token); }
    sessionStorage.setItem('room', code);
    me = res.player; news = res.news || null; room = { ...room, noTv: !!res.noTv, playing: res.playing };
    $('name').value = me.name; localStorage.setItem('name', me.name);
    keepAwake(true);
    boss = false; // en cuanto llegue la sala se vuelve a pedir lo que enseña la tele
    $('hello').textContent = `¡Hola, ${me.name}!`; drawLooks();
    waitText(); Mini.enter(code, !!res.noTv);
    tvNote(res.tv !== false || res.noTv); if (!showing('play') || !res.playing) show('wait');
  });
}
$('joinBtn').onclick = () => join(false);
// Sala sin tele: la crea este móvil y entra en ella; los demás, con su código o su QR.
$('soloBtn').onclick = () => {
  if (!$('name').value.trim()) return void ($('err').textContent = 'Escribe tu nombre');
  $('soloBtn').disabled = true; setTimeout(() => { $('soloBtn').disabled = false; }, 3000);
  socket.emit('phone:create', r => { $('soloBtn').disabled = false; $('room').value = r.code; join(false); });
};
$('name').onkeydown = $('room').onkeydown = e => { if (e.key === 'Enter') join(false); };
socket.on('connect', () => { $('lost').style.display = 'none'; if (me || pendingHandoff || sessionStorage.getItem('room')) join(true); });
socket.on('disconnect', () => { if (me) { $('lost').textContent = 'Reconectando…'; $('lost').style.display = 'block'; } });

$('tm0').onclick = () => socket.emit('player:team', 0);
$('tm1').onclick = () => socket.emit('player:team', 1);
setInterval(() => { if (showing('wait') && Clock.rtt !== null) $('ping').textContent = `Conexión: ${Math.max(1, Math.round(Clock.rtt))} ms${Clock.rtt > 120 ? ' · WiFi floja: acércate al router' : ''}`; }, 1000);

socket.on('lobby', l => {
  const p = me && l.players.find(x => x.id === me.id);
  if (!p) return;
  Object.assign(me, { team: p.team, look: p.look, color: p.color }); drawLooks();
  room = { code: l.code, noTv: l.noTv, playing: l.playing, boss: l.players.find(x => x.id === l.boss)?.name || '' }; $('inviteBtn').hidden = !l.noTv; $('inviteBtn').textContent = `Sala ${l.code} · Invitar`;
  setBoss(l.boss === me.id);
  $('tm0').classList.toggle('sel', p.team === 0); $('tm1').classList.toggle('sel', p.team === 1);
  if (!l.playing) {
    waitText();
    if (!showing('wait')) { stopPad(); show('wait'); }
  }
});
socket.on('room:closed', () => { me = null; Mini.leave(); setBoss(false); tvNote(true); sessionStorage.removeItem('room'); keepAwake(false); stopPad(); show('join'); $('err').textContent = 'La sala se cerró'; });
socket.on('player:kicked', () => { me = null; Mini.leave(); setBoss(false); sessionStorage.removeItem('room'); keepAwake(false); stopPad(); show('join'); $('err').textContent = 'Te han sacado de la sala'; });

// Lo que se lee mientras se espera: por dónde va la fiesta, quién la ha ganado o quién elige.
let news = null, room = {};
function waitText() {
  const e = news?.end;
  $('waitTxt').innerHTML = room.playing ? 'Hay una partida en marcha.<br>Entras en la siguiente.'
    : news?.view === 'next' ? (boss ? '' : `Juego ${news.n} de ${news.total}: <b>${esc(news.name)}</b><br>Empieza enseguida.`)
    : e?.list?.length ? `<b class="champ">🏆 ${e.best.length === 1 ? `¡${esc(e.best[0])} gana la fiesta!` : '¡Empate en la fiesta!'}</b><br>${e.list.slice(0, 6).map(([n, p], i) => `${i + 1}. ${esc(n)} ${p}`).join(' · ')}`
    : room.noTv ? (boss ? 'Cuando estéis todos, elige juego.' : `${esc(room.boss)} elige el juego.`)
    : 'Mira la pantalla grande.<br>El juego empezará pronto.';
}
socket.on('news', n => { news = n; if (me) waitText(); });
$('inviteBtn').onclick = () => socket.emit('invite', r => {
  $('boss').classList.add('on'); bossView = 'invitar'; $('bossTitle').textContent = 'Invitar'; $('bossBody').scrollTop = 0;
  $('bossBody').innerHTML = `<h3>Que lo escaneen con la cámara</h3><img class="qrbox" src="${r.qr}" alt="Código QR de la sala"><h3>O que escriban este código</h3><p class="bigcode">${esc(r.code)}</p><button class="btn big" id="sendUrl">Enviar enlace</button>`;
  $('sendUrl').onclick = async () => {
    try { if (navigator.share) return await navigator.share({ title: 'Party Navidad', text: '¡Juega con nosotros!', url: r.url }); await navigator.clipboard.writeText(r.url); $('sendUrl').textContent = '¡Copiado!'; }
    catch (err) { if (err.name !== 'AbortError') $('sendUrl').textContent = r.url.replace(/^https?:\/\//, ''); }
  };
});

// La tele se ha quedado sin conexión: la sala sigue abierta y conviene saberlo.
function tvNote(ok) { $('lost').textContent = ok ? 'Reconectando…' : 'La tele se ha desconectado. Esperad un momento…'; $('lost').style.display = ok ? 'none' : 'block'; }
socket.on('tv', ok => { if (me) tvNote(ok); });

// ---------- Elegir juego desde el móvil (solo quien lleva más tiempo en la sala) ----------
let boss = false, panel = null, bossView = '', bossMode = 'auto', bossLen = 'normal', bossSize = '5';
function setBoss(on) {
  if (on === boss) return;
  boss = on; if (!on) { panel = null; return drawBoss(); }
  socket.emit('boss:panel', p => { if (p) panel = p; drawBoss(); });
}
socket.on('panel', p => { boss = true; panel = p; drawBoss(); });
const act = d => { socket.emit('boss:do', d); buzz(15); };
function drawBoss() {
  const lob = boss && panel?.view === 'lobby', next = boss && panel?.view === 'next';
  $('bossBtn').hidden = !lob; $('bossNext').hidden = !next;
  if (me) waitText();
  if (!lob) { if (bossView !== 'invitar') closeBoss(); } else if ($('boss').classList.contains('on') && bossView === '') openBoss('');
  if (next) {
    $('bossNext').innerHTML = `<p>Juego ${panel.n} de ${panel.total}: ${esc(panel.name)}</p><div><button class="btn" data-do="go">Empezar ya</button><button class="btn ghost" data-do="pause">${panel.paused ? 'Seguir cuenta' : 'Pausar'}</button><button class="btn ghost" data-do="skip">Saltar</button><button class="btn ghost" data-do="stop">Terminar</button></div>`;
    $('bossNext').querySelectorAll('button').forEach(b => { b.onclick = () => { if (b.dataset.do === 'stop' && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = '¿Seguro?'; return; } act({ do: b.dataset.do }); }; });
  }
}
function closeBoss() { $('boss').classList.remove('on'); bossView = ''; }
// '' = lista de juegos, 'fiesta' = modo fiesta, id = opciones de un juego
function openBoss(view) {
  if (!panel?.games) return;
  const body = $('bossBody'), top = view === bossView ? body.scrollTop : 0; bossView = view; $('boss').classList.add('on');
  const g = panel.games.find(q => q.id === view);
  if (g) {
    const now = optionsOf(g, g.last, panel.both); $('bossTitle').textContent = g.name;
    body.innerHTML = `<img class="cover" src="/img/cover-${g.id}.jpg" alt="" onerror="this.remove()"><div id="bossOpts"></div><button class="btn big" id="bossGo">${room.noTv ? '¡A jugar!' : 'Empezar en la tele'}</button>`;
    drawOptions($('bossOpts'), g, now, panel.both);
    $('bossGo').onclick = () => { act({ do: 'play', game: g.id, opts: now }); closeBoss(); };
  } else if (view === 'fiesta') {
    let size = bossSize; $('bossTitle').textContent = 'Modo fiesta';
    body.innerHTML = `<h3>¿Cuántos juegos?</h3><div class="bo" id="bSize"><button data-c="fav">⭐ Los favoritos</button><button data-c="3">⚡ Rápida: 3 juegos</button><button data-c="5">🎄 Normal: 5 juegos</button><button data-c="classic">🎲 Los clásicos</button><button data-c="all">✨ Todos</button></div><h3>¿Cómo se juega?</h3><div class="bo two" id="bMode"><button data-c="auto">🎁 Lo habitual</button><button data-c="solo">👤 Individual</button><button data-c="equipos">👥 Por equipos</button><button data-c="mix">🔀 Alternando</button></div><h3>¿Partidas cortas o largas?</h3><div class="bo three" id="bLen"><button data-c="corta">⚡ Cortas</button><button data-c="normal">🎄 Normales</button><button data-c="larga">⏳ Largas</button></div><button class="btn big" id="bossGo">Empezar la fiesta</button>`;
    const mark = () => { for (const [id, now, set] of [['bSize', size, v => { size = bossSize = v; }], ['bMode', bossMode, v => { bossMode = v; }], ['bLen', bossLen, v => { bossLen = v; }]]) $(id).querySelectorAll('button').forEach(b => { b.setAttribute('aria-pressed', b.dataset.c === now); b.onclick = () => { set(b.dataset.c); mark(); }; }); }; mark();
    $('bossGo').onclick = () => { act({ do: 'party', size, mode: bossMode, len: bossLen }); closeBoss(); };
  } else {
    bossView = ''; $('bossTitle').textContent = 'Elegir juego';
    body.innerHTML = `<button class="bg fiesta" data-g="fiesta" ${panel.party ? '' : 'disabled'}><i>🎉</i><span>Modo fiesta<small>${panel.party ? 'Varios juegos seguidos' : 'Hacen falta dos personas'}</small></span></button>${panel.games.map(q => `<div class="bgr"><button class="bg" data-g="${q.id}" ${q.why ? 'disabled' : ''}><img src="/img/cover-${q.id}.jpg" alt="" loading="lazy" onerror="this.style.visibility='hidden'"><span>${esc(q.name)}${q.why ? `<small>${esc(q.why)}</small>` : ''}</span></button><button class="fav" data-f="${q.id}" aria-pressed="${panel.favs.includes(q.id)}" aria-label="${panel.favs.includes(q.id) ? 'Quitar de' : 'Poner en'} favoritos: ${esc(q.name)}">${panel.favs.includes(q.id) ? '★' : '☆'}</button></div>`).join('')}`;
    body.querySelectorAll('.fav').forEach(b => { b.onclick = () => act({ do: 'fav', game: b.dataset.f }); });
    body.querySelectorAll('.bg').forEach(b => { b.onclick = () => openBoss(b.dataset.g); });
    if (panel.noTv) { // sin tele no hay otro sitio donde pedir bots
      body.insertAdjacentHTML('beforeend', `<div class="botrow"><button class="btn ghost" data-do="bots">🤖 Añadir 2 bots</button>${panel.bots ? '<button class="btn ghost" data-do="nobots">Quitar bots</button>' : ''}</div>`);
      body.querySelectorAll('.botrow button').forEach(b => { b.onclick = () => act({ do: b.dataset.do }); });
    }
  }
  body.scrollTop = top;
}
$('bossBtn').onclick = () => openBoss('');
$('bossBack').onclick = () => (bossView && bossView !== 'invitar' ? openBoss('') : closeBoss());

// ---------- Partida ----------
function stopPad() {
  cancelCountdown(); padTimers.forEach(clearTimeout); padTimers = [];
  pad?.stop?.(); if (pad) pad.box = null;
  live = false; pad = null; Clock.pace(1000);
  $('custom').innerHTML = ''; $('custom').className = '';
  for (const ev of ['onpointerdown', 'onpointermove', 'onpointerup', 'onpointercancel']) $('custom')[ev] = null;
}
const refresh = () => { if (pad?.info) $('info').textContent = pad.info(); };

socket.on('game:start', d => {
  if (!me || !PADS[d.id]) return;
  if (d.setup && pad === PADS[d.id] && pad.box) { live = true; show('play'); return pad.resume(d); } // ha vuelto la conexión a mitad
  closeBoss(); stopPad(); pad = PADS[d.id]; Clock.pace(100); if (pad.turned) pad.turned = 0; if (Mini.game !== d.id) { Mini.game = d.id; Mini.hide = Mini.big = false; }
  // Primero, la cuenta atrás con las instrucciones; los paneles propios se montan al empezar.
  $('tap').className = pad.free || d.mode !== 'equipos' ? 'free' : 't' + me.team; $('tap').style.display = ''; $('icon').style.display = pad.panel ? 'none' : '';
  $('info').textContent = '';
  $('howto').innerHTML = d.instructions.map(t => `<li>${esc(t)}</li>`).join('');
  show('play'); pad.start(d); refresh();
  if (d.setup) { live = true; $('tap').style.display = 'none'; return pad.mount($('custom')); } // este lleva su propia cuenta atrás
  cancelCountdown = countdown(d.startAt, n => { $('tapTxt').textContent = n; }, () => {
    live = true; $('howto').innerHTML = '';
    if (pad.panel) { $('tap').style.display = 'none'; pad.mount($('custom')); } else { $('tapTxt').textContent = pad.done ? '¡LLEGASTE!' : (pad.until && Clock.now() < pad.until) ? '¡PILLADO!' : pad.go; refresh(); }
  });
});
socket.on('game:event', e => { if (pad?.event) { pad.event(e); refresh(); } });
socket.on('game:over', r => {
  document.activeElement?.blur(); if (r.partial && pad?.keep && pad.box) { pad.keep(); live = false; } else stopPad(); show('over'); // entre partida y partida, la cámara sigue encendida
  $('overTxt').textContent = r.title || (r.won === null ? '¡Empate!' : r.won ? '¡Habéis ganado!' : 'Esta vez no');
  $('overSub').textContent = r.note; if (r.won) { buzz([40, 40, 40, 40, 120]); pulse('#ffd166', 320); }
  $('overMatch').textContent = matchText(r); $('overWho').innerHTML = avatarImg(me); $('overPlace').textContent = `Puesto ${r.place} de ${r.of}`;
  $('overPts').innerHTML = `<small>Tu puntuación</small><b>${r.partial ? r.total : r.pts}</b>${r.partial && r.pts !== r.total ? `<small>+${r.pts} en esta partida</small>` : ''}`;
  $('overTeams').innerHTML = r.sides ? `<small>Por equipos · vas con el ${TEAM[r.team].name}</small>${sidesHtml(r)}` : '';
  $('overRank').innerHTML = r.partial ? 'Enseguida empieza la siguiente…' : r.points ? `<b>+${r.points}</b> para el ranking${r.general ? `. Vas en el puesto ${r.general}` : ''}` : '';
});

// El aviso sale en el mismo instante del contacto; lo visual va después.
let flashTimer = 0;
function flash(cls, ms) {
  clearTimeout(flashTimer);
  $('tap').classList.remove('hit', 'bad'); $('tap').classList.add(cls);
  flashTimer = setTimeout(() => $('tap').classList.remove(cls), ms);
}
function tap() {
  if (!live || !pad?.tap) return;
  pad.tap(); flash('hit', 70); refresh(); buzz(10);
}
const hold = on => { if (pad?.hold && (live || !on)) pad.press(on); };
$('tap').addEventListener('touchstart', e => { e.preventDefault(); hold(true); for (let i = 0; i < e.changedTouches.length; i++) tap(); }, { passive: false });
for (const ev of ['touchend', 'touchcancel']) $('tap').addEventListener(ev, e => { e.preventDefault(); if (!e.targetTouches.length) hold(false); }, { passive: false });
$('tap').addEventListener('mousedown', () => { hold(true); tap(); });
addEventListener('mouseup', () => hold(false));
addEventListener('visibilitychange', () => { if (document.hidden) hold(false); else if (wakeWanted) keepAwake(true); });
addEventListener('keydown', e => { if (e.code === 'Space' && !e.repeat && showing('play') && !pad?.panel) { e.preventDefault(); hold(true); tap(); } });
addEventListener('keyup', e => { if (e.code === 'Space') hold(false); });
addEventListener('contextmenu', e => e.preventDefault());

socket.connect();
if (window.early) join(false); // pulsó «Entrar» antes de que esto cargara
