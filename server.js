// Servidor principal: sirve la pantalla (host) y los mandos (móviles) y gestiona salas.
const express = require('express');
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { randomUUID } = require('crypto');
const QRCode = require('qrcode');
const { Server } = require('socket.io');
const games = require('./games');
const ranking = require('./ranking');
const certificate = require('./secure');
const { now, noteLag } = require('./games/util');
const favorites = require('./favorites');

const PORT = +process.env.PORT || 3000;
const HTTPS_PORT = +process.env.HTTPS_PORT || PORT + 443;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data'); // ranking y certificado
const PLAYER_GRACE_MS = 25000; // un móvil bloqueado conserva su sitio este tiempo
const PATIENT_MS = 120000;     // más en los juegos por turnos o preguntas: ahí no estorba y puede volver
const MOVING_MS = 120000;      // más si está pasando a la página con cámara (hay que aceptar un aviso)
const HOST_GRACE_MS = 30000;   // y la sala sobrevive a una recarga de la tele
const HOST_AWAY_MS = 600000;   // con gente dentro, también a que la tele se quede un rato sin conexión
const ROOMS_MAX_AGE = 1800000; // tras reiniciar el programa se recuperan las salas de la última media hora
const MAX_PLAYERS = 24;        // límite razonable para una sala doméstica
const LOOKS = 6, COLORS = 12;  // personajes y colores disponibles (se dibujan en public/js/art.js)
const VERSION = require('./package.json').version;

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  perMessageDeflate: false, // comprimir mensajes tan pequeños solo añade espera
  pingInterval: 5000,       // detecta antes los móviles que se han ido
  pingTimeout: 7000,
});

app.use(express.static(__dirname + '/public', { setHeaders: (res, p) => { if (!/\.(jpg|png|webp|mp3|ogg|wav|m4a)$/i.test(p)) res.setHeader('Cache-Control', 'no-cache'); } }));
app.get('/', (_, res) => res.sendFile(__dirname + '/public/host.html'));
app.get('/play', (_, res) => res.sendFile(__dirname + '/public/controller.html'));

// Todas las IPs de la WiFi de casa, evitando las de VPN, Docker y máquinas virtuales.
function lanIPs() {
  const virtual = /^(utun|tun|tap|bridge|docker|veth|vmnet|vbox|vEthernet|llw|awdl|anpi|br-)/i;
  const rank = ip => ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ? 2 : 3;
  const found = Object.entries(os.networkInterfaces())
    .flatMap(([name, list]) => list.map(i => ({ name, ...i })))
    .filter(i => i.family === 'IPv4' && !i.internal)
    .sort((a, b) => virtual.test(a.name) - virtual.test(b.name) || rank(a.address) - rank(b.address));
  return found.length ? [...new Set(found.map(i => i.address))] : ['localhost'];
}
const ALL_IPS = lanIPs();
const IP = ALL_IPS[0];
// En la nube la dirección pública la pone el servicio: aquí se reconocen las de GitHub Codespaces y Render.
// En cualquier otro sitio basta con PUBLIC_URL=https://…
const E = process.env;
const CLOUD_URL = E.CODESPACE_NAME ? `https://${E.CODESPACE_NAME}-${PORT}.${E.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN || 'app.github.dev'}` : E.RENDER_EXTERNAL_URL || '';
const BASE_URL = (E.PUBLIC_URL || CLOUD_URL || `http://${IP}:${PORT}`).replace(/\/+$/, '');
const CERT_HOST = (() => { try { return new URL(BASE_URL).hostname || IP; } catch { return IP; } })();
const general = ranking.open(DATA_DIR), favs = favorites.open(DATA_DIR);

// La misma página por HTTPS, solo para quien vaya a usar la cámara. Si algo falla, se juega sin ella.
// SECURE_URL permite usar un túnel HTTPS de confianza SOLO para la cámara AR, manteniendo el resto en WiFi local (0 ms de lag extra).
let secureUrl = process.env.SECURE_URL ? process.env.SECURE_URL.replace(/\/+$/, '') : (BASE_URL.startsWith('https:') ? BASE_URL : null);
const cert = secureUrl ? null : certificate(DATA_DIR, [CERT_HOST, ...ALL_IPS]);
if (cert) {
  const secure = https.createServer(cert, app);
  secure.on('error', e => { secureUrl = null; console.error('Sin HTTPS:', e.code || e.message); });
  secure.listen(HTTPS_PORT, () => { secureUrl = `https://${CERT_HOST}:${HTTPS_PORT}`; });
  io.attach(secure);
}

app.get('/api/status', (_, res) => res.json({ ok: true, version: VERSION, rooms: rooms.size, secure: !!secureUrl }));

// Descubre automáticamente canciones reales (.mp3/.ogg/.wav/.m4a) en public/audio/.
// Los nombres race/party/rush/festive/lobby se asignan a cada tema; cualquier otro archivo se rota como música propia.
const AUDIO_DIR = path.join(__dirname, 'public', 'audio');
const AUDIO_EXT = /\.(mp3|ogg|wav|m4a)$/i;
const THEME_NAMES = new Set(['race', 'party', 'rush', 'festive', 'lobby']);
app.get('/api/music', (_, res) => {
  const themes = {}, custom = [];
  try {
    for (const file of fs.readdirSync(AUDIO_DIR).sort()) {
      if (!AUDIO_EXT.test(file) || file.startsWith('.')) continue;
      const base = file.replace(AUDIO_EXT, '').toLowerCase();
      const url = `/audio/${encodeURIComponent(file)}`;
      if (THEME_NAMES.has(base)) themes[base] = url;
      else custom.push(url);
    }
  } catch {}
  res.json({ themes, custom });
});

// code -> { code, token, hostId, players: Map<id, player>, game, score, tonight }
// player = { id, token, socketId, name, team, look, color, connected, bot, lag, ping }
// `id` es público; `token` es secreto y sirve para recuperar el sitio al reconectar.
const rooms = new Map();
// Pases de un solo uso para saltar de HTTP a HTTPS (cámara en iPhone) sin perder el sitio aunque Safari borre #hash.
const handoffs = new Map(); // ticket -> { code, playerId, expiresAt }
const cleanName = raw => String(raw || '').replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14);
const newCode = () => {
  let c;
  do c = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random() * 24 | 0]).join('');
  while (rooms.has(c));
  return c;
};

function lobbyState(room) {
  return {
    code: room.code,
    players: [...room.players.values()].map(p => ({ id: p.id, name: p.name, team: p.team, look: p.look, color: p.color, bot: !!p.bot, connected: p.connected })),
    games: games.list(), favs: favs.list(),
    playing: !!room.game,
    score: room.score,
    secure: !!secureUrl,
    boss: bossOf(room), noTv: !!room.noTv,
  };
}
// Los móviles no necesitan la lista de juegos (es casi todo el peso): con doce personas entrando a la vez se nota.
function pushLobby(room) {
  const full = lobbyState(room), { games: _, ...light } = full;
  io.to(room.hostId).emit('lobby', full);
  io.to([room.code, minis(room)]).except(room.hostId).emit('lobby', light);
}
// Los móviles que enseñan la imagen de la tele escuchan en este canal lo mismo que ella.
const minis = room => `${room.code}|mini`;
// Sala sin tele: uno de esos móviles hace de tele (lleva el modo fiesta y arranca los juegos). Si se va, otro.
function miniHost(room, not = '') {
  if (!room.noTv || room.hostOn) return;
  const next = [...(io.sockets.adapter.rooms.get(minis(room)) || [])].find(id => id !== not);
  if (!next) return;
  clearTimeout(room.timer); room.hostId = next; room.hostOn = true;
  io.to(next).emit('mini:host', { lobby: lobbyState(room), party: room.party || null });
  io.to(room.code).emit('tv', true);
}
const teamSizes = room => [0, 1].map(t => [...room.players.values()].filter(p => p.team === t).length);
// Manda en la tele desde su móvil quien lleve más tiempo en la sala.
const bossOf = room => [...room.players.values()].find(p => !p.bot && p.connected)?.id || null;
const smallestTeam = room => { const [a, b] = teamSizes(room); return a <= b ? 0 : 1; };

// El color menos repetido, primero en su equipo y luego en la sala: así cada uno se reconoce en la tele.
function freeColor(room, team, me) {
  const others = [...room.players.values()].filter(p => p !== me);
  const cost = c => others.reduce((n, p) => n + (p.color === c ? (p.team === team ? 100 : 1) : 0), me?.color === c ? -0.5 : 0);
  return Array.from({ length: COLORS }, (_, c) => c).sort((a, b) => cost(a) - cost(b) || a - b)[0];
}
function spareLook(room) {
  const uses = Array(LOOKS).fill(0); room.players.forEach(p => uses[p.look]++);
  return uses.indexOf(Math.min(...uses));
}
// Dos personas no pueden llamarse igual: compartirían puntos en el ranking.
function freeName(room, name) {
  const taken = new Set([...room.players.values()].map(p => ranking.keyOf(p.name)));
  let free = name; for (let n = 2; taken.has(ranking.keyOf(free)); n++) free = `${name.slice(0, 12)} ${n}`;
  return free;
}
const rankingState = room => ({ tonight: ranking.standings(room.tonight), general: general.list() });
const pushRanking = room => io.to(room.hostId).emit('ranking', rankingState(room));

// Cierra una partida: reparte puntos por puesto y los suma al ranking. Con una sola persona no cuenta,
// o bastaría con jugar contra bots para ir primero.
function award(room, results, teams) {
  const podium = ranking.rate(results, teams), people = podium.filter(r => !r.bot), counts = people.length > 1;
  if (counts) {
    people.forEach(r => ranking.add(room.tonight, r)); general.add(people); pushRanking(room);
    const order = general.list(); for (const r of people) r.general = order.find(e => e.key === ranking.keyOf(r.name))?.place;
  }
  return { podium, counts };
}
function setTeam(room, p, team) { p.team = team; p.color = freeColor(room, team, p); }

function hostGone(room) {
  clearTimeout(room.timer);
  room.timer = setTimeout(() => closeRoom(room), [...room.players.values()].some(p => !p.bot) ? HOST_AWAY_MS : HOST_GRACE_MS);
}

function removePlayer(room, id) {
  if (!room.players.delete(id)) return;
  room.game?.leave?.(id);
  pushLobby(room);
}

// Al empezar un juego de reflejos, a quien ya estaba sin conexión se le espera poco: si no, frenaría a su equipo.
function waitFor(room, p) {
  clearTimeout(p.timer);
  const ms = p.moving ? MOVING_MS : room.game?.patient ? PATIENT_MS : PLAYER_GRACE_MS;
  p.timer = setTimeout(() => removePlayer(room, p.id), ms);
}

function closeRoom(room) {
  clearTimeout(room.timer);
  room.game?.stop();
  room.players.forEach(p => clearTimeout(p.timer));
  for (const [k, v] of handoffs) if (v.code === room.code) handoffs.delete(k);
  io.to(room.code).emit('room:closed');
  rooms.delete(room.code);
}

// Limpia pases caducados para no acumular basura.
setInterval(() => {
  const t = Date.now();
  for (const [k, v] of handoffs) if (v.expiresAt <= t) handoffs.delete(k);
}, 30000);

io.on('connection', socket => {
  const myRoom = () => rooms.get(socket.data.code);
  const hostRoom = () => { const r = myRoom(); return r && r.hostId === socket.id ? r : null; };
  const me = () => myRoom()?.players.get(socket.data.playerId);

  // Reloj: el cliente mide ida y vuelta y deduce la hora del servidor. De paso manda la hora a la que
  // escribe (para saber cuánto tardan en llegar sus toques) y su última ida y vuelta.
  socket.on('clock', (sentAt, rtt, cb) => {
    if (typeof cb !== 'function') return;
    cb(now());
    const p = me();
    if (!p) return;
    noteLag(p, sentAt);
    if (Number.isFinite(rtt)) p.ping = Math.round(Math.min(999, Math.max(0, rtt)));
  });

  // ---------- HOST (pantalla grande) ----------
  socket.on('host:create', async (opts, cb) => {
    if (typeof opts === 'function') [opts, cb] = [{}, opts];
    if (typeof cb !== 'function') return;
    const byToken = t => typeof t === 'string' && t ? [...rooms.values()].find(r => r.token === t) : null;
    let room = byToken(opts?.token);
    // Si se cerró la pestaña y se abre otra en la misma tele, sigue la misma sala (si nadie más la está enseñando).
    if (!room) { const last = byToken(opts?.last); if (last && !last.hostOn) room = last; }
    if (!room) {
      room = { code: newCode(), token: randomUUID(), players: new Map(), game: null, score: [0, 0], tonight: new Map() };
      rooms.set(room.code, room);
    }
    clearTimeout(room.timer);
    room.hostId = socket.id; room.hostOn = true;
    socket.join(room.code);
    socket.data = { role: 'host', code: room.code };
    const url = `${BASE_URL}/play?room=${room.code}`;
    const qr = await QRCode.toDataURL(url, { margin: 1, width: 720 });
    cb({ code: room.code, token: room.token, url, qr, lobby: lobbyState(room), ranking: rankingState(room) });
    socket.to(room.code).emit('tv', true);
    if (room.game) socket.emit('game:start', room.game.hostState()); // la tele se recargó a media partida
  });

  // ---------- JUGAR SOLO CON LOS MÓVILES ----------
  // Una sala sin tele, creada desde un móvil. Quien la crea entra después como cualquiera, con su código.
  socket.on('phone:create', cb => {
    if (typeof cb !== 'function' || myRoom()) return;
    const room = { code: newCode(), token: randomUUID(), noTv: true, hostId: '', hostOn: false, players: new Map(), game: null, score: [0, 0], tonight: new Map() };
    rooms.set(room.code, room); hostGone(room); cb({ code: room.code });
  });
  // El código QR y la dirección, para invitar desde el móvil.
  socket.on('invite', async cb => {
    const room = myRoom(); if (!room || !me() || typeof cb !== 'function') return;
    const url = `${BASE_URL}/play?room=${room.code}`; cb({ code: room.code, url, qr: await QRCode.toDataURL(url, { margin: 1, width: 720 }) });
  });
  // La imagen de la tele dentro del móvil: solo mira, salvo que la sala no tenga tele y le toque hacer de ella.
  socket.on('mini:watch', (code, was, cb) => {
    if (typeof was === 'function') [was, cb] = ['', was];
    const room = typeof code === 'string' ? rooms.get(code) : null;
    if (typeof cb !== 'function' || myRoom()) return;
    if (!room) return cb({ error: true });
    socket.data = { role: 'mini', code: room.code }; socket.join(minis(room));
    if (room.noTv && was && room.hostId === was) room.hostOn = false; // la conexión de antes se quedó muda
    cb({ lobby: lobbyState(room) }); miniHost(room, was);
    if (room.game) socket.emit('game:start', room.game.hostState());
  });
  // Ha bloqueado el móvil: que haga de tele otro que esté despierto.
  socket.on('mini:away', () => {
    const room = hostRoom(); if (!room?.noTv) return;
    room.hostOn = false; miniHost(room, socket.id); if (room.hostOn) socket.emit('mini:off'); else room.hostOn = true;
  });
  socket.on('host:party', text => { const room = hostRoom(); if (room?.noTv && (text === null || (typeof text === 'string' && text.length < 20000))) room.party = text; });

  socket.on('host:start', (gameId, opts) => {
    const room = hostRoom();
    const Game = games.get(gameId);
    if (!room || room.game || !Game) return;
    const refuse = () => socket.emit('host:refused'); // alguien se ha ido justo ahora: que la tele elija otra cosa
    const { minPlayers, maxPlayers = Infinity } = Game.meta;
    if (room.players.size < minPlayers || room.players.size > maxPlayers) return refuse(); // sin gente en los dos equipos se juega de forma individual
    let game = null;
    game = games.start(Game, room, {
      toHost: (ev, d) => io.to([room.hostId, minis(room)]).emit(ev, d),
      toPlayers: (ev, d) => io.to(room.code).except(room.hostId).emit(ev, d),
      toPlayer: (id, ev, d) => { const s = room.players.get(id)?.socketId; if (s) io.to(s).emit(ev, d); },
      award: (results, teams) => award(room, results, teams),
      secureUrl: () => secureUrl,
      end: winner => {
        if (room.game !== game) return;
        if (winner === 0 || winner === 1) room.score[winner]++;
        room.game = null;
        pushLobby(room);
      },
    }, opts && typeof opts === 'object' ? opts : {});
    game.patient = !!Game.meta.patient;
    room.game = game;
    for (const p of room.players.values()) if (!p.bot && !p.connected) waitFor(room, p);
    pushLobby(room);
  });

  // Juegos favoritos: salen los primeros. Se guardan en el servidor, así que valen para la tele y para los móviles.
  socket.on('host:fav', id => { const room = hostRoom(); if (!room || !games.get(id) || !favs.toggle(id)) return; for (const r of rooms.values()) io.to(r.hostId).emit('favs', favs.list()); });

  socket.on('host:stop', () => {
    const room = hostRoom();
    if (room?.game) { room.game.stop(); room.game = null; pushLobby(room); }
  });

  // La tele cuenta qué se puede hacer ahora y quien manda lo ve en su móvil, para no tener que ir hasta el ratón.
  socket.on('host:panel', panel => {
    const room = hostRoom();
    if (!room || !panel || typeof panel !== 'object') return;
    room.panel = panel;
    const s = room.players.get(bossOf(room))?.socketId; if (s) io.to(s).emit('panel', panel);
    // A los demás, solo por dónde va la fiesta.
    const { view, name, n, total, end } = panel; room.news = { view, name, n, total, end }; io.to(room.code).except(room.hostId).emit('news', room.news);
  });
  socket.on('boss:panel', cb => { const room = myRoom(), p = me(); if (typeof cb === 'function') cb(p && bossOf(room) === p.id ? room.panel || null : null); });
  socket.on('boss:do', d => { const room = myRoom(), p = me(); if (p && d && typeof d === 'object' && bossOf(room) === p.id) io.to(room.hostId).emit('remote', d); });

  socket.on('host:input', data => { const room = hostRoom(); if (data) room?.game?.hostInput?.(data); });

  socket.on('ranking:remove', key => { const room = hostRoom(); if (!room || typeof key !== 'string') return; general.remove(key); room.tonight.delete(key); pushRanking(room); });
  socket.on('ranking:clear', () => { const room = hostRoom(); if (!room) return; general.clear(); room.tonight.clear(); pushRanking(room); });

  // Modo prueba: añade 2 bots (uno por equipo). Cada juego decide cómo juegan.
  socket.on('host:bots', () => {
    const room = hostRoom();
    if (!room || room.game) return;
    [0, 1].forEach(team => {
      const id = 'bot-' + randomUUID().slice(0, 8);
      const taken = new Set([...room.players.values()].map(p => p.name));
      let n = 1; while (taken.has(`Bot ${n}`)) n++;
      room.players.set(id, { id, name: `Bot ${n}`, team, look: spareLook(room), color: freeColor(room, team), bot: true, connected: true });
    });
    pushLobby(room);
  });

  socket.on('host:clearbots', () => {
    const room = hostRoom();
    if (!room || room.game) return;
    for (const [id, p] of room.players) if (p.bot) room.players.delete(id);
    pushLobby(room);
  });

  socket.on('host:shuffle', () => {
    const room = hostRoom();
    if (!room || room.game) return;
    const ps = [...room.players.values()];
    for (let i = ps.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [ps[i], ps[j]] = [ps[j], ps[i]]; }
    ps.forEach((p, i) => { p.team = i % 2; p.color = -1; });
    ps.forEach(p => { p.color = freeColor(room, p.team, p); });
    pushLobby(room);
  });

  socket.on('host:reset', () => {
    const room = hostRoom();
    if (room) { room.score = [0, 0]; pushLobby(room); }
  });

  // Mover o sacar jugadores desde la tele (útil si alguien se dejó una pestaña abierta).
  socket.on('host:move', (id, team) => {
    const room = hostRoom();
    const p = room && !room.game && typeof id === 'string' ? room.players.get(id) : null;
    if (!p) return;
    setTeam(room, p, team === undefined ? 1 - p.team : (team ? 1 : 0));
    pushLobby(room);
  });

  socket.on('host:kick', id => {
    const room = hostRoom();
    const p = room && !room.game && typeof id === 'string' ? room.players.get(id) : null;
    if (!p) return;
    clearTimeout(p.timer);
    if (p.socketId) {
      const s = io.sockets.sockets.get(p.socketId);
      if (s) { s.emit('player:kicked'); s.leave(room.code); s.data = {}; }
    }
    removePlayer(room, id);
  });

  // ---------- JUGADOR (móvil) ----------
  socket.on('player:join', (data, cb) => {
    if (typeof cb !== 'function') return;
    const room = rooms.get(String(data?.code || '').trim().toUpperCase());
    if (!room) return cb({ error: 'Sala no encontrada' });
    const token = typeof data.token === 'string' ? data.token.slice(0, 64) : '';
    const recovery = typeof data.recovery === 'string' ? data.recovery.slice(0, 64) : '';
    const ticket = typeof data.handoff === 'string' ? data.handoff.slice(0, 64) : '';
    const wantedName = cleanName(data.name);

    let player = null;
    // 1) Pase de un solo uso desde HTTP -> HTTPS (cámara AR en iPhone/Android).
    if (ticket) {
      const h = handoffs.get(ticket);
      if (h && h.code === room.code && h.expiresAt > Date.now()) {
        handoffs.delete(ticket);
        player = room.players.get(h.playerId) || null;
        if (player && token) player.token = token;
      }
    }
    // 2) Misma pestaña recargando o reconectando.
    if (!player && token) player = [...room.players.values()].find(p => !p.bot && p.token === token) || null;
    // 3) Recuperación al cerrar Safari y volver a escanear el QR (solo si el hueco está desconectado, para no robar pestañas activas).
    if (!player && recovery) {
      const old = [...room.players.values()].find(p => !p.bot && !p.connected && p.token === recovery);
      if (old) { player = old; if (token) player.token = token; }
    }
    if (!player && wantedName) {
      const key = ranking.keyOf(wantedName);
      const old = [...room.players.values()].find(p => !p.bot && !p.connected && ranking.keyOf(p.name) === key);
      if (old) { player = old; if (token) player.token = token; }
    }
    if (!player) {
      if (room.players.size >= MAX_PLAYERS) return cb({ error: `La sala está llena (máximo ${MAX_PLAYERS})` });
      const name = freeName(room, wantedName || 'Jugador');
      const look = Number.isInteger(data.look) && data.look >= 0 && data.look < LOOKS ? data.look : spareLook(room);
      player = { id: randomUUID().slice(0, 8), token, name, look, color: -1 };
      setTeam(room, player, smallestTeam(room));
      room.players.set(player.id, player);
    }
    clearTimeout(player.timer);
    player.socketId = socket.id;
    player.connected = true; player.moving = false;
    socket.join(room.code);
    socket.data = { role: 'player', code: room.code, playerId: player.id };
    cb({ ok: true, player: { id: player.id, name: player.name, team: player.team, look: player.look, color: player.color }, token: player.token, playing: !!room.game, tv: !!room.hostOn, noTv: !!room.noTv, news: room.news });
    const resume = room.game?.playerState(player.id);
    if (resume) socket.emit('game:start', resume);
    pushLobby(room);
  });

  socket.on('player:team', team => {
    const room = myRoom(), p = me();
    if (!p || room.game) return;
    setTeam(room, p, team ? 1 : 0);
    pushLobby(room);
  });

  socket.on('player:look', look => {
    const room = myRoom(), p = me();
    if (!p || room.game || !Number.isInteger(look) || look < 0 || look >= LOOKS) return;
    p.look = look;
    pushLobby(room);
  });

  // Va a abrir la página segura para usar la cámara: se le guarda el sitio más rato y se le da un pase único.
  socket.on('player:moving', () => { const p = me(); if (p) p.moving = true; });
  socket.on('player:handoff', cb => {
    const room = myRoom(), p = me();
    if (typeof cb !== 'function') return;
    if (!room || !p) return cb({ error: 'Sin sesión' });
    p.moving = true;
    const ticket = randomUUID().replace(/-/g, '');
    handoffs.set(ticket, { code: room.code, playerId: p.id, expiresAt: Date.now() + MOVING_MS });
    cb({ ok: true, ticket, code: room.code, name: p.name, look: p.look });
  });

  // Entrada genérica de mando -> se reenvía al juego activo
  socket.on('input', data => {
    const p = me();
    if (p && data) myRoom().game?.input(p.id, data);
  });

  socket.on('disconnect', () => {
    const room = myRoom();
    if (!room) return;
    if (room.hostId === socket.id) {
      room.hostOn = false; hostGone(room); miniHost(room);
      if (!room.hostOn && !room.noTv) io.to(room.code).emit('tv', false);
      return;
    }
    if (socket.data.role !== 'player') return;
    const p = me();
    if (!p || p.socketId !== socket.id) return; // ya ha vuelto con otra conexión
    p.connected = false;
    waitFor(room, p);
    room.game?.offline?.(p.id); // por si solo se le esperaba a él
    pushLobby(room);
  });
});

// ---------- Copia de las salas ----------
// Si el programa se reinicia (o se va la luz), la tele y los móviles vuelven solos a su sala, con sus nombres,
// equipos y puntos de la noche. Solo se pierde la partida que hubiera a medias.
const ROOMS_FILE = path.join(DATA_DIR, 'salas.json');
const MEMORY = ['usedQuestions', 'usedSecrets', 'usedWords', 'usedHang', 'usedStop']; // lo que ya ha salido esta noche
let roomsText = '[]';
function snapshot() {
  return JSON.stringify([...rooms.values()].filter(r => [...r.players.values()].some(p => !p.bot)).map(r => ({
    code: r.code, token: r.token, noTv: r.noTv, party: r.party, score: r.score, tonight: [...r.tonight], memory: MEMORY.filter(k => r[k]).map(k => [k, [...r[k]]]),
    players: [...r.players.values()].map(({ id, token, name, team, look, color, bot }) => ({ id, token, name, team, look, color, bot: !!bot })),
  })));
}
function saveRooms(force) {
  const text = snapshot(); if (text === '[]' && roomsText === '[]') return;
  if (text === roomsText && !force && Date.now() - saveRooms.at < 60000) return;
  roomsText = text; saveRooms.at = Date.now();
  try { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(ROOMS_FILE + '.tmp', JSON.stringify({ at: Date.now(), rooms: JSON.parse(text) }), { mode: 0o600 }); fs.renameSync(ROOMS_FILE + '.tmp', ROOMS_FILE); } catch (e) { console.error('No se pudieron guardar las salas:', e.message); }
}
function restoreRooms() {
  try {
    const saved = JSON.parse(fs.readFileSync(ROOMS_FILE, 'utf8'));
    if (Date.now() - saved.at > ROOMS_MAX_AGE) return;
    for (const r of saved.rooms) {
      const room = { code: r.code, token: r.token, noTv: !!r.noTv, party: r.party, hostId: '', hostOn: false, players: new Map(), game: null, score: r.score, tonight: new Map(r.tonight) };
      for (const [k, list] of r.memory) if (MEMORY.includes(k)) room[k] = new Set(list);
      for (const p of r.players) { room.players.set(p.id, { ...p, connected: p.bot }); }
      rooms.set(room.code, room); hostGone(room);
      for (const p of room.players.values()) if (!p.bot) p.timer = setTimeout(() => removePlayer(room, p.id), PATIENT_MS);
    }
  } catch (e) { if (e.code !== 'ENOENT') console.error('No se pudieron recuperar las salas:', e.message); }
}
restoreRooms();
setInterval(saveRooms, 5000);

// La tele enseña en la sala la conexión de cada móvil.
setInterval(() => {
  for (const room of rooms.values()) if (!room.game) io.to(room.hostId).emit('pings', [...room.players.values()].filter(p => !p.bot && p.ping != null).map(p => [p.id, p.ping]));
}, 2000);

// Un fallo en un juego no debe echar a toda la sala: se anota y siempre queda el botón «Salir».
process.on('uncaughtException', e => console.error(new Date().toLocaleTimeString(), e));
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `El puerto ${PORT} ya está en uso.` : e); process.exit(1); });

for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { general.flush(); saveRooms(true); process.exit(0); });

// En un Mac, que no se duerma ni apague la pantalla a mitad de fiesta. Deja de actuar al cerrar el juego.
function stayAwake() {
  if (process.platform !== 'darwin' || process.env.NO_CAFFEINATE) return;
  require('child_process').spawn('caffeinate', ['-dis', '-w', String(process.pid)], { stdio: 'ignore' }).on('error', () => {}).unref();
}

server.listen(PORT, () => {
  stayAwake();
  console.log(`\n🎄 Party Navidad v${VERSION} listo`);
  console.log(`   Pantalla (abre en la tele/PC): ${CLOUD_URL ? BASE_URL : `http://localhost:${PORT}`}`);
  console.log(`   Los móviles se unen vía QR a:  ${BASE_URL}/play`);
  if (cert) console.log(`   Cámara AR (HTTPS automático):  https://${CERT_HOST}:${HTTPS_PORT}/play`);
  else if (secureUrl) console.log(`   Cámara AR (HTTPS confianza):   ${secureUrl}/play`);
  console.log('');
  // Abre el navegador automáticamente (desactivar con NO_OPEN=1)
  if (!process.env.NO_OPEN && !CLOUD_URL) {
    const cmd = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'start ""' : 'xdg-open';
    require('child_process').exec(`${cmd} http://localhost:${PORT}`);
  }
});
