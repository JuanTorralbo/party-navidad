// Servidor principal: sirve la pantalla (host) y los mandos (móviles) y gestiona salas.
const express = require('express');
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');
const zlib = require('zlib');
const { randomUUID } = require('crypto');
const QRCode = require('qrcode');
const { Server } = require('socket.io');
const games = require('./games');
const ranking = require('./ranking');
const certificate = require('./secure');
const { now, noteLag, createClock, withClock } = require('./games/util');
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
const MAX_ROOMS = 30;          // límite de salas simultáneas en memoria
const MAX_HANDOFFS = 200;      // límite de pases HTTP -> HTTPS activos
const LOOKS = 6, COLORS = 12;  // personajes y colores disponibles (se dibujan en public/js/art.js)
const VERSION = require('./package.json').version;
const VOLATILE_EVENTS = new Set(['snap', 'look', 'looks', 'wheels']);
const PLAYER_VOLATILE_EVENTS = new Set(['cup', 'snow']);
const CAM_GAMES = new Set(['duendes', 'caza-el-color']);
const REACTS = new Set(['🎉', '😂', '🔥', '❄️', '👏', '🎅']);
const SHOUTS = {
  revancha: { emoji: '😏', text: '¡Revancha ya!' },
  facil: { emoji: '😎', text: '¡Fácil!' },
  tongo: { emoji: '🤯', text: '¡Tongo!' },
  suerte: { emoji: '🍀', text: '¡Pura suerte!' },
};

const app = express();
app.set('trust proxy', 1);
const server = http.createServer(app);
server.keepAliveTimeout = 65000;
server.headersTimeout = 66000;
server.on('connection', sock => { try { sock.setNoDelay(true); } catch {} });
const io = new Server(server, {
  perMessageDeflate: false, // comprimir mensajes tan pequeños solo añade espera
  pingInterval: 6000,       // detecta antes los móviles que se han ido, tolerando 4G/5G
  pingTimeout: 12000,
});

// Compresión gzip + ETag en memoria + bundles JS concatenados inmutables (asíncrono, sin bloquear ticks).
// Reduce la carga en tele de 31 peticiones a 4 y en móvil de 19 a 4, sin depender de ningún bundler externo.
const PUBLIC_DIR = path.join(__dirname, 'public');
const TEXT_MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
const gzCache = new Map();
const bundleCache = new Map(); // 'host' | 'controller' -> { hash, raw, gz, htmlRaw, htmlGz, checkedAt }
const gzipAsync = buf => new Promise((resolve, reject) => zlib.gzip(buf, { level: 6 }, (e, out) => (e ? reject(e) : resolve(out))));
const { createHash } = require('crypto');

async function getAppBundle(kind) {
  const nowMs = Date.now();
  const cached = bundleCache.get(kind);
  if (cached && nowMs - cached.checkedAt < 2000) return cached;
  const htmlPath = path.join(PUBLIC_DIR, kind === 'host' ? 'host.html' : 'controller.html');
  const cssPath = path.join(PUBLIC_DIR, 'css', 'common.css');
  const [htmlStat, cssStat] = await Promise.all([fs.promises.stat(htmlPath), fs.promises.stat(cssPath)]);
  const htmlSrc = cached && cached.htmlMtime === htmlStat.mtimeMs && cached.htmlSize === htmlStat.size
    ? cached.htmlSrc : await fs.promises.readFile(htmlPath, 'utf8');
  const scriptRe = /<script\s+src="(\/js\/[^"?]+)(?:\?[^"]*)?"><\/script>/g;
  const files = [...htmlSrc.matchAll(scriptRe)].map(m => path.join(PUBLIC_DIR, m[1]));
  const stats = await Promise.all(files.map(f => fs.promises.stat(f)));
  const sig = [VERSION, htmlStat.mtimeMs, htmlStat.size, cssStat.mtimeMs, cssStat.size, ...stats.map(s => `${s.mtimeMs}:${s.size}`)].join('|');
  if (cached && cached.sig === sig) { cached.checkedAt = nowMs; return cached; }

  const parts = await Promise.all(files.map(f => fs.promises.readFile(f, 'utf8')));
  const jsBuf = Buffer.from(parts.join('\n;\n'), 'utf8');
  const hash = createHash('sha1').update(sig).digest('hex').slice(0, 10);
  const cssVer = createHash('sha1').update(`${cssStat.mtimeMs}:${cssStat.size}`).digest('hex').slice(0, 8);
  let replaced = false;
  const rewrittenHtml = htmlSrc
    .replace('href="/css/common.css"', `href="/css/common.css?v=${cssVer}"`)
    .replace(/<script\s+src="\/socket\.io\/socket\.io\.min\.js"><\/script>/, '<script defer src="/socket.io/socket.io.min.js"></script>')
    .replace(scriptRe, () => {
      if (replaced) return '';
      replaced = true;
      return `<script defer src="/bundle/${kind}.js?v=${hash}"></script>`;
    });
  const htmlRaw = Buffer.from(rewrittenHtml, 'utf8');
  const [gz, htmlGz] = await Promise.all([gzipAsync(jsBuf), gzipAsync(htmlRaw)]);
  const entry = { sig, hash, etag: `W/"b-${hash}"`, raw: jsBuf, gz, htmlSrc, htmlMtime: htmlStat.mtimeMs, htmlSize: htmlStat.size, htmlRaw, htmlGz, checkedAt: nowMs };
  bundleCache.set(kind, entry);
  return entry;
}

async function sendCompressed(req, res, absPath, cacheControl) {
  const ext = path.extname(absPath).toLowerCase(), mime = TEXT_MIME[ext];
  if (!mime) return false;
  const nowMs = Date.now();
  let entry = gzCache.get(absPath);
  if (!entry || nowMs - entry.checkedAt > 2000) {
    let st;
    try { st = await fs.promises.stat(absPath); if (!st.isFile()) return false; } catch { return false; }
    if (!entry || entry.mtimeMs !== st.mtimeMs || entry.size !== st.size) {
      const raw = await fs.promises.readFile(absPath);
      const gz = raw.length >= 512 ? await gzipAsync(raw) : null;
      entry = { mtimeMs: st.mtimeMs, size: st.size, etag: `W/"${st.size}-${Math.trunc(st.mtimeMs)}"`, raw, gz, checkedAt: nowMs };
      if (gzCache.size > 120) gzCache.clear();
      gzCache.set(absPath, entry);
    } else {
      entry.checkedAt = nowMs;
    }
  }
  const effectiveCC = cacheControl === 'no-cache' && req.query?.v ? 'public, max-age=31536000, immutable' : cacheControl;
  res.setHeader('Cache-Control', effectiveCC);
  res.setHeader('ETag', entry.etag);
  res.setHeader('Vary', 'Accept-Encoding');
  if (effectiveCC !== 'no-store' && req.headers['if-none-match'] === entry.etag) { res.status(304).end(); return true; }
  const wantsGzip = /\bgzip\b/i.test(req.headers['accept-encoding'] || '');
  res.setHeader('Content-Type', mime);
  if (wantsGzip && entry.gz) { res.setHeader('Content-Encoding', 'gzip'); res.send(entry.gz); }
  else res.send(entry.raw);
  return true;
}
app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  if (req.path === '/' || req.path === '/play') {
    const kind = req.path === '/' ? 'host' : 'controller';
    getAppBundle(kind).then(b => {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Vary', 'Accept-Encoding');
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      if (/\bgzip\b/i.test(req.headers['accept-encoding'] || '') && b.htmlGz) { res.setHeader('Content-Encoding', 'gzip'); res.send(b.htmlGz); }
      else res.send(b.htmlRaw);
    }).catch(() => next());
    return;
  }
  if (req.path === '/bundle/host.js' || req.path === '/bundle/controller.js') {
    const kind = req.path.includes('host') ? 'host' : 'controller';
    getAppBundle(kind).then(b => {
      const immutable = req.query?.v === b.hash;
      res.setHeader('Cache-Control', immutable ? 'public, max-age=31536000, immutable' : 'no-cache');
      res.setHeader('ETag', b.etag);
      res.setHeader('Vary', 'Accept-Encoding');
      if (req.headers['if-none-match'] === b.etag) { res.status(304).end(); return; }
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      if (/\bgzip\b/i.test(req.headers['accept-encoding'] || '') && b.gz) { res.setHeader('Content-Encoding', 'gzip'); res.send(b.gz); }
      else res.send(b.raw);
    }).catch(() => next());
    return;
  }
  let f = null;
  if (/\.(js|css|svg)$/i.test(req.path)) {
    const rel = path.normalize(req.path).replace(/^(\.\.[/\\])+/, '');
    const cand = path.join(PUBLIC_DIR, rel);
    if (cand.startsWith(PUBLIC_DIR)) f = cand;
  }
  if (!f) return next();
  sendCompressed(req, res, f, 'no-cache').then(ok => { if (!ok && !res.headersSent) next(); }).catch(() => { if (!res.headersSent) next(); });
});
app.use(express.static(PUBLIC_DIR, {
  setHeaders: (res, p) => {
    if (/\.(jpg|png|webp|mp3|ogg|wav|m4a)$/i.test(p)) res.setHeader('Cache-Control', 'public, max-age=604800');
    else res.setHeader('Cache-Control', 'no-cache');
  },
}));
app.get('/', (_, res) => { res.set('Cache-Control', 'no-store'); res.sendFile(__dirname + '/public/host.html'); });
app.get('/play', (_, res) => { res.set('Cache-Control', 'no-store'); res.sendFile(__dirname + '/public/controller.html'); });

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
const LOCAL_BASE_URL = `http://${IP}:${PORT}`;
let baseUrl = (E.PUBLIC_URL || CLOUD_URL || LOCAL_BASE_URL).replace(/\/+$/, '');
let isPublicUrl = !!(E.PUBLIC_URL || CLOUD_URL);
const CERT_HOST = (() => { try { return new URL(baseUrl).hostname || IP; } catch { return IP; } })();
const general = ranking.open(DATA_DIR), favs = favorites.open(DATA_DIR);
const Jefe = require('./jefe'), jefe = Jefe.open(DATA_DIR, ranking.keyOf);

// La misma página por HTTPS, solo para quien vaya a usar la cámara. Si algo falla, se juega sin ella.
// SECURE_URL permite usar un túnel HTTPS de confianza SOLO para la cámara AR, manteniendo el resto en WiFi local (0 ms de lag extra).
let secureUrl = process.env.SECURE_URL ? process.env.SECURE_URL.replace(/\/+$/, '') : (baseUrl.startsWith('https:') ? baseUrl : null);
const cert = secureUrl ? null : certificate(DATA_DIR, [CERT_HOST, ...ALL_IPS]);
if (cert) {
  const secure = https.createServer(cert, app);
  secure.keepAliveTimeout = 65000;
  secure.headersTimeout = 66000;
  secure.on('connection', sock => { try { sock.setNoDelay(true); } catch {} });
  secure.on('error', e => { if (!isPublicUrl) secureUrl = null; console.error('Sin HTTPS:', e.code || e.message); });
  secure.listen(HTTPS_PORT, () => {
    io.attach(secure);
    if (!isPublicUrl) secureUrl = `https://${CERT_HOST}:${HTTPS_PORT}`;
    console.log(`   Cámara AR (HTTPS automático):  https://${CERT_HOST}:${HTTPS_PORT}/play`);
    for (const r of rooms.values()) pushLobby(r);
  });
}

app.get('/api/status', (_, res) => res.json({ ok: true, version: VERSION, rooms: rooms.size, secure: !!secureUrl, publicUrl: isPublicUrl ? baseUrl : '' }));

// Descubre automáticamente canciones reales (.mp3/.ogg/.wav/.m4a) en public/audio/.
// Los nombres race/party/rush/festive/lobby se asignan a cada tema; cualquier otro archivo se rota como música propia.
const AUDIO_DIR = path.join(__dirname, 'public', 'audio');
const AUDIO_EXT = /\.(mp3|ogg|wav|m4a)$/i;
const THEME_NAMES = new Set(['race', 'party', 'rush', 'festive', 'lobby']);
let musicCache = null, musicCacheAt = 0;
app.get('/api/music', async (_, res) => {
  const t = Date.now();
  if (musicCache && t - musicCacheAt < 10000) return res.json(musicCache);
  const themes = {}, custom = [];
  try {
    const files = (await fs.promises.readdir(AUDIO_DIR)).sort();
    for (const file of files) {
      if (!AUDIO_EXT.test(file) || file.startsWith('.')) continue;
      const base = file.replace(AUDIO_EXT, '').toLowerCase();
      const url = `/audio/${encodeURIComponent(file)}`;
      if (THEME_NAMES.has(base)) themes[base] = url;
      else custom.push(url);
    }
  } catch {}
  musicCache = { themes, custom }; musicCacheAt = t;
  res.json(musicCache);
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

const VOTE_PICKS = games.list().filter(g => !g.hidden).map(g => ({ id: g.id, name: g.name, emoji: g.emoji, min: g.minPlayers, max: g.maxPlayers || 99 }));

function lobbyState(room, { includeGames = false, includePicks = false } = {}) {
  return {
    code: room.code,
    players: [...room.players.values()].map(p => ({ id: p.id, name: p.name, team: p.team, look: p.look, color: p.color, bot: !!p.bot, connected: p.connected, streak: p.streak || 0, ready: !!p.lobbyReady })),
    ...(includeGames ? { games: games.list() } : {}),
    favs: favs.list(),
    votes: Object.fromEntries(room.votes || []),
    ...(includePicks && !room.game ? { picks: VOTE_PICKS } : {}),
    playing: !!room.game,
    score: room.score,
    secure: secureUrl || '',
    publicUrl: isPublicUrl ? baseUrl : '',
    qrLan: isPublicUrl && !CLOUD_URL ? !!room.qrLan : null, // null: solo hay una dirección y no se puede elegir
    boss: bossOf(room), fixed: jefeOf(room)?.id || '', fixedName: jefe.name(), noTv: !!room.noTv,
  };
}
// Los catálogos estáticos (games y picks) se envían una sola vez al entrar; las actualizaciones de sala van ligeras.
function pushLobby(room) {
  roomsDirty = true;
  const light = lobbyState(room);
  const hostSock = room.hostOn && room.hostId ? io.sockets.sockets.get(room.hostId) : null;
  if (hostSock) hostSock.emit('lobby', light);
  io.to([room.code, minis(room)]).except(room.hostId || '').emit('lobby', light);
}
async function qrOf(room) {
  // En casa, el QR del wifi va directo al ordenador: sin la ida y vuelta por internet.
  const url = `${room.qrLan && !CLOUD_URL ? LOCAL_BASE_URL : baseUrl}/play?room=${room.code}`;
  if (room.qr && room.qrUrl === url) return { url, qr: room.qr };
  let qr = '';
  try {
    const svg = await QRCode.toString(url, { type: 'svg', margin: 1 });
    qr = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  } catch (e) { console.error('QR error:', e.message); }
  room.qr = qr; room.qrUrl = url;
  return { url, qr };
}
async function refreshPublicQr() {
  for (const r of rooms.values()) {
    const { url, qr } = await qrOf(r);
    if (r.hostOn && r.hostId) io.to(r.hostId).emit('host:qr', { url, qr });
    pushLobby(r);
  }
}
// Los móviles que enseñan la imagen de la tele escuchan en este canal lo mismo que ella.
const minis = room => `${room.code}|mini`;
// Sala sin tele: uno de esos móviles hace de tele (lleva el modo fiesta y arranca los juegos). Si se va, otro.
function miniHost(room, not = '') {
  if (!room.noTv || room.hostOn) return;
  const next = [...(io.sockets.adapter.rooms.get(minis(room)) || [])].find(id => id !== not);
  if (!next) return;
  clearTimeout(room.timer); room.hostId = next; room.hostOn = true;
  io.to(next).emit('mini:host', { lobby: lobbyState(room, { includeGames: true }), party: room.party || null });
  io.to(room.code).emit('tv', true);
}
const teamSizes = room => [0, 1].map(t => [...room.players.values()].filter(p => p.team === t).length);
// Manda en la tele desde su móvil quien tenga el mando fijo (aunque entre el último) y, si no está, quien lleve más tiempo en la sala.
const jefeOf = room => jefe.find(room.players.values());
const bossOf = room => jefeOf(room)?.id || [...room.players.values()].find(p => !p.bot && p.connected)?.id || null;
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
function noteSocial(room, p, key, inc = 1) {
  if (!room || !p || p.bot) return;
  room.social ||= new Map();
  let s = room.social.get(p.id);
  if (!s) { s = { id: p.id, name: p.name, look: p.look, color: p.color, pokesSent: 0, pokesGot: 0, reacts: 0, bestStreak: 0 }; room.social.set(p.id, s); }
  s.name = p.name; s.look = p.look; s.color = p.color;
  if (key === 'bestStreak') s.bestStreak = Math.max(s.bestStreak, inc);
  else s[key] = (s[key] || 0) + inc;
}
function nightAwards(room) {
  const list = [...(room.social?.values() || [])];
  const awards = [];
  const top = (field, min) => list.filter(x => (x[field] || 0) >= min).sort((a, b) => b[field] - a[field])[0];
  const bestRank = ranking.standings(room.tonight)[0];
  if (bestRank?.points > 0) awards.push({ icon: '👑', title: 'Líder de la noche', name: bestRank.name, look: bestRank.look, color: bestRank.color, detail: `${bestRank.points} pts` });
  const stk = top('bestStreak', 2);
  if (stk) awards.push({ icon: '🔥', title: 'Imparable', name: stk.name, look: stk.look, color: stk.color, detail: `Racha de ${stk.bestStreak}` });
  const snp = top('pokesSent', 2);
  if (snp) awards.push({ icon: '❄️', title: 'Francotirador', name: snp.name, look: snp.look, color: snp.color, detail: `${snp.pokesSent} bolas` });
  const tgt = top('pokesGot', 2);
  if (tgt) awards.push({ icon: '🎯', title: 'Diana favorita', name: tgt.name, look: tgt.look, color: tgt.color, detail: `${tgt.pokesGot} impactos` });
  const soul = top('reacts', 3);
  if (soul) awards.push({ icon: '📣', title: 'Alma de la fiesta', name: soul.name, look: soul.look, color: soul.color, detail: `${soul.reacts} reacciones` });
  return awards;
}
const rankingState = room => ({ tonight: ranking.standings(room.tonight), general: general.list(), awards: nightAwards(room) });
const pushRanking = room => {
  if (!room.hostOn || !room.hostId) return;
  const st = rankingState(room);
  room._awardsJson = JSON.stringify(st.awards);
  io.to(room.hostId).emit('ranking', st);
};
function pushAwardsIfChanged(room) {
  if (!room.hostOn || !room.hostId) return;
  const nextJson = JSON.stringify(nightAwards(room));
  if (nextJson !== room._awardsJson) pushRanking(room);
}

// Cierra una partida: reparte puntos por puesto y los suma al ranking. Con una sola persona no cuenta,
// o bastaría con jugar contra bots para ir primero.
function award(room, results, teams) {
  const podium = ranking.rate(results, teams), people = podium.filter(r => !r.bot), counts = people.length > 1;
  if (counts) {
    people.forEach(r => {
      ranking.add(room.tonight, r);
      const rp = room.players.get(r.id);
      if (rp) {
        rp.streak = r.won ? (rp.streak || 0) + 1 : 0;
        if (rp.streak >= 2) noteSocial(room, rp, 'bestStreak', rp.streak);
      }
    });
    general.add(people); pushRanking(room);
    const order = general.list(); for (const r of people) r.general = order.find(e => e.key === ranking.keyOf(r.name))?.place;
  }
  return { podium, counts };
}
function setTeam(room, p, team) { p.team = team; p.color = freeColor(room, team, p); }

function hostGone(room) {
  clearTimeout(room.timer);
  room.timer = setTimeout(() => closeRoom(room), [...room.players.values()].some(p => !p.bot) ? HOST_AWAY_MS : HOST_GRACE_MS);
}

function clearGrace(p) {
  clearTimeout(p.timer);
  p.timer = null; p.graceUntil = 0; p.graceLeft = 0;
}

function resumeGraceTimers(room) {
  const nowMs = Date.now();
  for (const p of room.players.values()) {
    if (!p.connected && !p.bot && !p.timer && p.graceLeft > 0) {
      const left = p.graceLeft;
      p.graceLeft = 0;
      p.graceUntil = nowMs + left;
      p.timer = setTimeout(() => { clearGrace(p); removePlayer(room, p.id); }, left);
    }
  }
}

const canPause = room => Boolean(room?.game && !room.game.hidden && !room.gameOver && !room.roundOver && room.gameId !== 'calibrar');

function recheckRematch(room, by = null) {
  if (!room?.gameOver || !room.lastGame || !room.rematch?.size || room.gameId === 'calibrar') return;
  const humans = [...room.players.values()].filter(x => !x.bot && x.connected);
  if (!humans.length) return;
  const total = humans.length;
  const count = humans.filter(x => room.rematch.has(x.id)).length;
  if (!count) return;
  const ready = count >= total;
  io.to([room.code, minis(room)]).emit('rematch', { count, total, by, ready });
  if (ready && !room.rematchTimer) {
    room.rematchTimer = setTimeout(() => {
      room.rematchTimer = null;
      if (!room.gameOver || !room.lastGame) return;
      stopRoomGameSilent(room);
      if (!startRoomGame(room, room.lastGame.id, room.lastGame.opts)) pushLobby(room);
    }, 1100);
  }
}

function removePlayer(room, id) {
  const p = room.players.get(id);
  if (p) clearGrace(p);
  room._offlineWhilePaused?.delete(id);
  room.votes?.delete(id);
  room.rematch?.delete(id);
  if (!room.players.delete(id)) return;
  if (room.game) withClock(room.clock, () => room.game.leave?.(id));
  recheckRematch(room);
  pushLobby(room);
}

function setRoomPaused(room, on, by = null) {
  if (!room || !room.game) return;
  if (on) {
    if (room.paused) return;
    withClock(room.clock, () => room.game?.pause?.(true));
    room.paused = { by, at: Date.now() };
    room.clock.pause();
    room._matches?.forEach(m => m.setPaused(true));
    const nowMs = Date.now();
    for (const p of room.players.values()) {
      if (p.timer) {
        p.graceLeft = Math.max(1, (p.graceUntil || nowMs) - nowMs);
        clearTimeout(p.timer); p.timer = null; p.graceUntil = 0;
      }
    }
    io.to([room.code, minis(room)]).emit('game:pause', { paused: true, by, elapsed: 0 });
  } else {
    if (!room.paused) return;
    room.paused = null;
    const shift = room.clock.resume();
    io.to([room.code, minis(room)]).emit('game:pause', { paused: false, shift });
    room._matches?.forEach(m => m.setPaused(false));
    withClock(room.clock, () => room.game?.pause?.(false));
    resumeGraceTimers(room);
    if (room._offlineWhilePaused?.size) {
      const ids = [...room._offlineWhilePaused];
      room._offlineWhilePaused.clear();
      for (const id of ids) {
        if (!room.game) break;
        const p = room.players.get(id);
        if (p && !p.connected) withClock(room.clock, () => room.game?.offline?.(id));
      }
    }
  }
}

// Al empezar un juego de reflejos, a quien ya estaba sin conexión se le espera poco: si no, frenaría a su equipo.
function waitFor(room, p) {
  clearGrace(p);
  const ms = p.moving ? MOVING_MS : room.game?.patient ? PATIENT_MS : PLAYER_GRACE_MS;
  if (room.paused) {
    p.graceLeft = ms;
    return;
  }
  p.graceUntil = Date.now() + ms;
  p.timer = setTimeout(() => { clearGrace(p); removePlayer(room, p.id); }, ms);
}

function clearRematchTimer(room) {
  if (room?.rematchTimer) { clearTimeout(room.rematchTimer); room.rematchTimer = null; }
}

function stopRoomGameSilent(room) {
  clearRematchTimer(room);
  if (!room?.game) return;
  withClock(room.clock, () => room.game.stop());
  const wasPaused = !!room.paused;
  const shift = room.clock.paused ? room.clock.resume() : 0;
  room.game = null; room.gameId = null; room._matches = null;
  room.paused = null; room.gameOver = false; room.roundOver = false;
  room.rematch?.clear();
  room._offlineWhilePaused?.clear();
  if (wasPaused) io.to([room.code, minis(room)]).emit('game:pause', { paused: false, shift, ending: true });
  resumeGraceTimers(room);
}

function startRoomGame(room, gameId, opts) {
  const Game = games.get(gameId);
  if (!room || room.game || !Game) return false;
  const { minPlayers, maxPlayers = Infinity } = Game.meta;
  if (room.players.size < minPlayers || room.players.size > maxPlayers) return false;
  clearRematchTimer(room);
  let game = null;
  const cleanOpts = opts && typeof opts === 'object' ? { ...opts } : {};
  room.paused = null; room.gameOver = false; room.roundOver = false; room.gameId = Game.meta.id;
  room.lastGame = Game.meta.hidden ? room.lastGame : { id: Game.meta.id, opts: cleanOpts };
  room.votes?.clear();
  for (const pl of room.players.values()) pl.lobbyReady = false;
  room.rematch = new Set();
  room._offlineWhilePaused = new Set();
  if (room.clock.paused) room.clock.resume();
  room._matches = new Set();
  game = withClock(room.clock, () => games.start(Game, room, {
    _matches: room._matches,
    _onStart: () => { room.gameOver = false; room.roundOver = false; room.rematch?.clear(); clearRematchTimer(room); },
    _onFinish: (final = true) => { room.roundOver = true; if (final) room.gameOver = true; room.rematch = new Set(); if (room.paused) setRoomPaused(room, false); },
    toHost: (ev, d) => {
      const miniRoom = io.sockets.adapter.rooms.get(minis(room));
      const hasMinis = !!(miniRoom && (miniRoom.size > 1 || (miniRoom.size === 1 && !miniRoom.has(room.hostId))));
      const isVol = ev === 'game:event' && VOLATILE_EVENTS.has(d?.type);
      const hostSock = room.hostOn && room.hostId ? io.sockets.sockets.get(room.hostId) : null;
      if (!hasMinis) {
        if (!hostSock) return;
        if (isVol) hostSock.volatile.emit(ev, d);
        else hostSock.emit(ev, d);
        return;
      }
      if (isVol) {
        const targets = hostSock ? [room.hostId, minis(room)] : minis(room);
        io.to(targets).volatile.emit(ev, d);
        return;
      }
      if (hostSock) hostSock.emit(ev, d);
      const miniCh = io.to(minis(room)).except(room.hostId || '');
      if (ev === 'game:state') miniCh.volatile.emit(ev, d);
      else miniCh.emit(ev, d);
    },
    toPlayers: (ev, d) => io.to(room.code).except(room.hostId || '').emit(ev, d),
    toPlayer: (id, ev, d) => {
      const s = room.players.get(id)?.socketId;
      if (!s) return;
      const sock = io.sockets.sockets.get(s);
      if (!sock) return;
      if (ev === 'game:event' && PLAYER_VOLATILE_EVENTS.has(d?.type)) sock.volatile.emit(ev, d);
      else sock.emit(ev, d);
    },
    award: (results, teams) => award(room, results, teams),
    secureUrl: () => secureUrl,
    end: winner => {
      if (room.game !== game) return;
      clearRematchTimer(room);
      const wasPaused = !!room.paused;
      const shift = room.clock.paused ? room.clock.resume() : 0;
      room.paused = null; room.gameOver = false; room.roundOver = false;
      room.rematch?.clear();
      room._offlineWhilePaused?.clear();
      if (wasPaused) io.to([room.code, minis(room)]).emit('game:pause', { paused: false, shift, ending: true });
      resumeGraceTimers(room);
      if (winner === 0 || winner === 1) room.score[winner]++;
      room.game = null; room.gameId = null; room._matches = null;
      pushLobby(room);
    },
  }, cleanOpts));
  game.patient = !!Game.meta.patient;
  game.hidden = !!Game.meta.hidden;
  room.game = game;
  for (const p of room.players.values()) if (!p.bot && !p.connected) waitFor(room, p);
  pushLobby(room);
  return true;
}

function closeRoom(room) {
  clearTimeout(room.timer);
  clearRematchTimer(room);
  if (room.game) withClock(room.clock, () => room.game.stop());
  room.game = null; room.gameId = null; room._matches = null;
  room.paused = null; room.gameOver = false;
  room._offlineWhilePaused?.clear();
  if (room.clock.paused) room.clock.resume();
  room.players.forEach(p => clearGrace(p));
  for (const [k, v] of handoffs) if (v.code === room.code) handoffs.delete(k);
  io.to([room.code, minis(room)]).emit('room:closed');
  rooms.delete(room.code);
  roomsDirty = true;
}

// Limpia pases caducados para no acumular basura.
setInterval(() => {
  const t = Date.now();
  for (const [k, v] of handoffs) if (v.expiresAt <= t) handoffs.delete(k);
}, 30000);

io.on('connection', socket => {
  const myRoom = () => rooms.get(socket.data.code);
  const hostRoom = () => { const r = myRoom(); return r && r.hostId === socket.id ? r : null; };
  const me = () => { const p = myRoom()?.players.get(socket.data.playerId); return p && p.socketId === socket.id ? p : null; };
  const detachSocket = () => {
    const oldRoom = myRoom();
    if (!oldRoom) return;
    if (oldRoom.hostId === socket.id) {
      oldRoom.hostOn = false; hostGone(oldRoom); miniHost(oldRoom, socket.id);
      if (!oldRoom.hostOn && !oldRoom.noTv) io.to(oldRoom.code).emit('tv', false);
    } else if (socket.data.role === 'player') {
      const p = me();
      if (p && p.socketId === socket.id) {
        p.connected = false;
        waitFor(oldRoom, p);
        if (oldRoom.game) {
          if (oldRoom.paused) (oldRoom._offlineWhilePaused ||= new Set()).add(p.id);
          else withClock(oldRoom.clock, () => oldRoom.game.offline?.(p.id));
        }
        recheckRematch(oldRoom);
        pushLobby(oldRoom);
      }
    }
    socket.leave(oldRoom.code);
    socket.leave(minis(oldRoom));
    socket.data = {};
  };

  // Reloj: el cliente mide ida y vuelta y deduce la hora del servidor. De paso manda la hora a la que
  // escribe (para saber cuánto tardan en llegar sus toques) y su última ida y vuelta.
  socket.on('clock', (sentAt, rtt, cb) => {
    if (typeof cb !== 'function') return;
    const room = myRoom();
    cb(room ? room.clock.now() : now());
    const p = me();
    if (!p || room?.paused) return;
    withClock(room?.clock, () => noteLag(p, sentAt));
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
      if (rooms.size >= MAX_ROOMS) return cb({ error: 'Hay demasiadas salas abiertas ahora mismo' });
      room = { code: newCode(), token: randomUUID(), clock: createClock(), paused: null, gameOver: false, roundOver: false, gameId: null, players: new Map(), game: null, score: [0, 0], tonight: new Map() };
      rooms.set(room.code, room);
    }
    if (socket.data.code && socket.data.code !== room.code) detachSocket();
    clearTimeout(room.timer);
    if (room.hostId && room.hostId !== socket.id) {
      const prevHost = io.sockets.sockets.get(room.hostId);
      if (prevHost) { prevHost.leave(room.code); prevHost.data = {}; }
    }
    room.hostId = socket.id; room.hostOn = true;
    socket.join(room.code);
    socket.data = { role: 'host', code: room.code };
    const { url, qr } = await qrOf(room);
    if (!socket.connected || !rooms.has(room.code) || room.hostId !== socket.id) return;
    const pausedInfo = room.paused ? { by: room.paused.by, elapsed: Date.now() - room.paused.at } : null;
    cb({ code: room.code, token: room.token, url, qr, lobby: lobbyState(room, { includeGames: true }), ranking: rankingState(room), serverNow: room.clock.now(), paused: pausedInfo?.by || null, pausedElapsed: pausedInfo?.elapsed || 0 });
    socket.to(room.code).emit('tv', true);
    if (room.game) {
      const st = withClock(room.clock, () => room.game.hostState());
      socket.emit('game:start', pausedInfo ? { ...st, paused: pausedInfo } : st); // la tele se recargó a media partida
      if (pausedInfo) socket.emit('game:pause', { paused: true, by: pausedInfo.by, elapsed: pausedInfo.elapsed, silent: true });
    }
  });

  // ---------- JUGAR SOLO CON LOS MÓVILES ----------
  // Una sala sin tele, creada desde un móvil. Quien la crea entra después como cualquiera, con su código.
  socket.on('phone:create', cb => {
    if (typeof cb !== 'function' || myRoom()) return;
    if (rooms.size >= MAX_ROOMS) return cb({ error: 'Hay demasiadas salas abiertas ahora mismo' });
    const room = { code: newCode(), token: randomUUID(), clock: createClock(), paused: null, gameOver: false, roundOver: false, gameId: null, noTv: true, hostId: '', hostOn: false, players: new Map(), game: null, score: [0, 0], tonight: new Map() };
    rooms.set(room.code, room); hostGone(room); cb({ code: room.code });
  });
  // El código QR y la dirección, para invitar desde el móvil.
  socket.on('invite', async cb => {
    const room = myRoom(); if (!room || !me() || typeof cb !== 'function') return;
    const { url, qr } = await qrOf(room);
    if (!socket.connected) return;
    cb({ code: room.code, url, qr });
  });
  // La imagen de la tele dentro del móvil: solo mira, salvo que la sala no tenga tele y le toque hacer de ella.
  socket.on('mini:watch', (code, was, cb) => {
    if (typeof was === 'function') [was, cb] = ['', was];
    const room = typeof code === 'string' ? rooms.get(code) : null;
    if (typeof cb !== 'function' || myRoom()) return;
    if (!room) return cb({ error: true });
    socket.data = { role: 'mini', code: room.code }; socket.join(minis(room));
    if (room.noTv && was && room.hostId === was) room.hostOn = false; // la conexión de antes se quedó muda
    const pausedInfo = room.paused ? { by: room.paused.by, elapsed: Date.now() - room.paused.at } : null;
    cb({ lobby: lobbyState(room, { includeGames: true }), serverNow: room.clock.now(), paused: pausedInfo?.by || null, pausedElapsed: pausedInfo?.elapsed || 0 }); miniHost(room, was);
    if (room.game) {
      const st = withClock(room.clock, () => room.game.hostState());
      socket.emit('game:start', pausedInfo ? { ...st, paused: pausedInfo } : st);
      if (pausedInfo) socket.emit('game:pause', { paused: true, by: pausedInfo.by, elapsed: pausedInfo.elapsed, silent: true });
    }
  });
  // Ha bloqueado el móvil: que haga de tele otro que esté despierto.
  socket.on('mini:away', () => {
    const room = hostRoom(); if (!room?.noTv) return;
    room.hostOn = false; miniHost(room, socket.id); if (room.hostOn) socket.emit('mini:off'); else room.hostOn = true;
  });
  socket.on('host:party', text => { const room = hostRoom(); if (room?.noTv && (text === null || (typeof text === 'string' && text.length < 20000))) room.party = text; });

  socket.on('host:start', (gameId, opts) => {
    const room = hostRoom();
    if (!room || room.game || !games.get(gameId)) return;
    if (!startRoomGame(room, gameId, opts)) socket.emit('host:refused');
  });

  // Revancha inmediata o siguiente juego al azar desde la pantalla de resultados
  socket.on('host:rematch', () => {
    const room = hostRoom();
    if (!room?.lastGame) return;
    if (room.game && !room.gameOver) return;
    stopRoomGameSilent(room);
    if (!startRoomGame(room, room.lastGame.id, room.lastGame.opts)) pushLobby(room);
  });
  socket.on('host:random', () => {
    const room = hostRoom();
    if (!room) return;
    if (room.game && !room.gameOver) return;
    const n = room.players.size;
    const all = games.list().filter(g => !g.hidden && n >= g.minPlayers && n <= (g.maxPlayers || Infinity));
    const usable = secureUrl ? all : all.filter(g => !CAM_GAMES.has(g.id));
    const pool = usable.length ? usable : all;
    if (!pool.length) return;
    const diff = pool.filter(g => g.id !== room.lastGame?.id);
    const chosen = (diff.length ? diff : pool)[Math.random() * (diff.length ? diff.length : pool.length) | 0];
    stopRoomGameSilent(room);
    if (!startRoomGame(room, chosen.id, {})) pushLobby(room);
  });

  // Juegos favoritos: salen los primeros. Se guardan en el servidor, así que valen para la tele y para los móviles.
  socket.on('host:fav', id => {
    const room = hostRoom();
    if (!room || !games.get(id) || !favs.toggle(id)) return;
    const list = favs.list();
    for (const r of rooms.values()) {
      if (r.hostOn && r.hostId) io.to(r.hostId).emit('favs', list);
      io.to(minis(r)).except(r.hostId || '').emit('favs', list);
    }
  });

  socket.on('host:stop', () => {
    const room = hostRoom();
    if (room?.game) {
      stopRoomGameSilent(room);
      pushLobby(room);
    }
  });
  socket.on('host:pause', want => {
    const room = hostRoom();
    if (!room?.game) return;
    const next = typeof want === 'boolean' ? want : !room.paused;
    if (next && !canPause(room)) return;
    if (next === !!room.paused) return;
    setRoomPaused(room, next, { id: 'tv', name: 'La tele', look: 0, color: 0 });
  });
  socket.on('player:pause', want => {
    const room = myRoom(), p = me();
    if (!room?.game || !p) return;
    const next = typeof want === 'boolean' ? want : !room.paused;
    if (next && !canPause(room)) return;
    if (next === !!room.paused) return;
    const t = Date.now();
    if (next && t - (room._lastPauseOn || 0) < 1200) return;
    if (next) room._lastPauseOn = t;
    setRoomPaused(room, next, { id: p.id, name: p.name, look: p.look, color: p.color });
  });

  // La tele cuenta qué se puede hacer ahora y quien manda lo ve en su móvil, para no tener que ir hasta el ratón.
  socket.on('host:panel', panel => {
    const room = hostRoom();
    if (!room || !panel || typeof panel !== 'object') return;
    room.partyActive = panel.view === 'party' || !!panel.inParty;
    if (panel.view === 'lobby' && panel.games) room.lastLobbyPanel = panel;
    room.panel = panel.view === 'game' && room.lastLobbyPanel ? { ...panel, lobbyGames: room.lastLobbyPanel.games, lobbyFavs: room.lastLobbyPanel.favs, lobbyPlayers: room.lastLobbyPanel.players, lobbyParty: room.lastLobbyPanel.party } : panel;
    const s = room.players.get(bossOf(room))?.socketId; if (s) io.to(s).emit('panel', room.panel);
    // A los demás, solo por dónde va la fiesta (solo si cambió).
    const { view, name, emoji, n, total, end } = panel, inParty = !!panel.inParty;
    const table = Array.isArray(panel.table) ? panel.table.slice(0, 32) : undefined;
    const nextNews = { view, name, emoji, n, total, end, inParty, table }, nextJson = JSON.stringify(nextNews);
    if (nextJson !== room._newsJson) { room._newsJson = nextJson; room.news = nextNews; io.to(room.code).except(room.hostId || '').emit('news', room.news); }
  });
  // Mando fijo: lo da la tele a quien sea, o se lo queda quien manda si aún no es de nadie.
  const setJefe = p => { if (p) jefe.set(p); else jefe.clear(); for (const r of rooms.values()) pushLobby(r); };
  socket.on('host:boss', id => {
    const room = hostRoom(), p = room && typeof id === 'string' ? room.players.get(id) : null;
    if (p && !p.bot) setJefe(jefeOf(room) === p ? null : p);
  });
  socket.on('boss:fix', on => {
    const room = myRoom(), p = me(); if (!p) return;
    if (jefeOf(room) === p ? !on : on && !jefe.name() && bossOf(room) === p.id) setJefe(on ? p : null);
  });
  socket.on('boss:panel', cb => { const room = myRoom(), p = me(); if (typeof cb === 'function') cb(p && bossOf(room) === p.id ? room.panel || null : null); });
  socket.on('boss:do', d => { const room = myRoom(), p = me(); if (p && d && typeof d === 'object' && bossOf(room) === p.id) io.to(room.hostId).emit('remote', d); });

  socket.on('host:input', data => { const room = hostRoom(); if (data && room?.game && !room.paused) withClock(room.clock, () => room.game.hostInput?.(data)); });

  socket.on('ranking:remove', key => { const room = hostRoom(); if (!room || typeof key !== 'string') return; general.remove(key); room.tonight.delete(key); pushRanking(room); });
  socket.on('ranking:clear', () => { const room = hostRoom(); if (!room) return; general.clear(); room.tonight.clear(); pushRanking(room); });

  // Modo prueba: añade 2 bots (uno por equipo). Cada juego decide cómo juegan.
  socket.on('host:bots', () => {
    const room = hostRoom();
    if (!room || room.game || room.players.size >= MAX_PLAYERS) return;
    for (const team of [0, 1]) {
      if (room.players.size >= MAX_PLAYERS) break;
      const id = 'bot-' + randomUUID().slice(0, 8);
      const taken = new Set([...room.players.values()].map(p => p.name));
      let n = 1; while (taken.has(`Bot ${n}`)) n++;
      room.players.set(id, { id, name: `Bot ${n}`, team, look: spareLook(room), color: freeColor(room, team), bot: true, connected: true });
    }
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

  // La tele elige si su QR lleva a internet (datos móviles) o directo al wifi de casa.
  socket.on('host:qrmode', async lan => {
    const room = hostRoom();
    if (!room || !isPublicUrl || CLOUD_URL) return;
    room.qrLan = !!lan;
    socket.emit('host:qr', await qrOf(room));
    pushLobby(room);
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
    clearGrace(p);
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
    const wantedName = cleanName(data.name), device = Jefe.hash(data.device);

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
    const same = player; // el pase o la pestaña demuestran que es la misma persona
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
    if (device && same && jefeOf(room) === same) jefe.learn(device); // el mismo móvil en otra dirección (https, internet…)
    if (device) player.device = device;
    clearGrace(player);
    room._offlineWhilePaused?.delete(player.id);
    if (socket.data.code && (socket.data.code !== room.code || socket.data.playerId !== player.id)) detachSocket();
    if (player.socketId && player.socketId !== socket.id) {
      const oldSock = io.sockets.sockets.get(player.socketId);
      if (oldSock) { oldSock.leave(room.code); oldSock.data = {}; }
    }
    player.socketId = socket.id;
    player.connected = true; player.moving = false;
    socket.join(room.code);
    socket.data = { role: 'player', code: room.code, playerId: player.id };
    const pausedInfo = room.paused ? { by: room.paused.by, elapsed: Date.now() - room.paused.at } : null;
    cb({ ok: true, player: { id: player.id, name: player.name, team: player.team, look: player.look, color: player.color }, token: player.token, playing: !!room.game, tv: !!room.hostOn, noTv: !!room.noTv, news: room.news, picks: VOTE_PICKS, serverNow: room.clock.now(), paused: pausedInfo?.by || null, pausedElapsed: pausedInfo?.elapsed || 0 });
    const resume = room.game ? withClock(room.clock, () => room.game.playerState(player.id)) : null;
    if (resume) {
      socket.emit('game:start', pausedInfo ? { ...resume, paused: pausedInfo } : resume);
      if (pausedInfo) socket.emit('game:pause', { paused: true, by: pausedInfo.by, elapsed: pausedInfo.elapsed, silent: true });
    }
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
    const soc = room.social?.get(p.id); if (soc) soc.look = look;
    pushLobby(room);
  });

  // Editar nombre o color desde la sala de espera sin salir de la partida.
  socket.on('player:profile', (data, cb) => {
    const room = myRoom(), p = me();
    const reply = res => { if (typeof cb === 'function') cb(res); };
    if (!room || !p || room.game || !data || typeof data !== 'object') return reply({ error: 'No disponible ahora' });
    let changed = false;
    if (typeof data.name === 'string') {
      const wanted = cleanName(data.name);
      if (wanted && wanted !== p.name) {
        const oldKey = ranking.keyOf(p.name);
        const othersTaken = new Set([...room.players.values()].filter(o => o !== p).map(o => ranking.keyOf(o.name)));
        let next = wanted;
        for (let n = 2; othersTaken.has(ranking.keyOf(next)); n++) next = `${wanted.slice(0, 12)} ${n}`;
        const fixed = jefeOf(room) === p;
        p.name = next; if (fixed) jefe.rename(next);
        const newKey = ranking.keyOf(next);
        if (oldKey !== newKey && room.tonight.has(oldKey) && !room.tonight.has(newKey)) {
          const rec = room.tonight.get(oldKey);
          room.tonight.delete(oldKey);
          rec.key = newKey; rec.name = next;
          room.tonight.set(newKey, rec);
        }
        const soc = room.social?.get(p.id); if (soc) soc.name = next;
        changed = true;
      }
    }
    if (Number.isInteger(data.color) && data.color >= 0 && data.color < COLORS && data.color !== p.color) {
      p.color = data.color;
      const soc = room.social?.get(p.id); if (soc) soc.color = p.color;
      changed = true;
    }
    if (Number.isInteger(data.look) && data.look >= 0 && data.look < LOOKS && data.look !== p.look) {
      p.look = data.look;
      const soc = room.social?.get(p.id); if (soc) soc.look = p.look;
      changed = true;
    }
    if (changed) pushLobby(room);
    reply({ ok: true, player: { id: p.id, name: p.name, team: p.team, look: p.look, color: p.color } });
  });

  // Va a abrir la página segura para usar la cámara: se le guarda el sitio más rato y se le da un pase único.
  socket.on('player:moving', () => { const p = me(); if (p) p.moving = true; });
  socket.on('player:handoff', cb => {
    const room = myRoom(), p = me();
    if (typeof cb !== 'function') return;
    if (!room || !p) return cb({ error: 'Sin sesión' });
    p.moving = true;
    if (handoffs.size >= MAX_HANDOFFS) {
      const oldest = handoffs.keys().next().value;
      if (oldest) handoffs.delete(oldest);
    }
    const ticket = randomUUID().replace(/-/g, '');
    handoffs.set(ticket, { code: room.code, playerId: p.id, expiresAt: Date.now() + MOVING_MS });
    cb({ ok: true, ticket, code: room.code, name: p.name, look: p.look });
  });

  // Entrada genérica de mando -> se reenvía al juego activo
  socket.on('input', data => {
    const room = myRoom(), p = me();
    if (p && data && room?.game && !room.paused) withClock(room.clock, () => room.game.input(p.id, data));
  });

  // Reacciones rápidas y zascas navideños desde el móvil (sala de espera, espectadores y podio)
  socket.on('player:react', kind => {
    const room = myRoom(), p = me();
    if (!room || !p || typeof kind !== 'string') return;
    const shout = Object.hasOwn(SHOUTS, kind) ? SHOUTS[kind] : null;
    if (!shout && !REACTS.has(kind)) return;
    const t = Date.now();
    if (t - (p.lastReact || 0) < 320) return;
    p.lastReact = t;
    noteSocial(room, p, 'reacts', 1);
    const payload = shout
      ? { emoji: shout.emoji, text: shout.text, name: p.name, color: p.color, look: p.look }
      : { emoji: kind, name: p.name, color: p.color, look: p.look };
    io.to([room.hostId, minis(room)]).emit('react', payload);
    pushAwardsIfChanged(room);
  });

  // Indicador "¡Estoy listo!" desde el móvil en la sala de espera
  socket.on('player:ready', want => {
    const room = myRoom(), p = me();
    if (!room || !p || room.game) return;
    p.lobbyReady = typeof want === 'boolean' ? want : !p.lobbyReady;
    pushLobby(room);
  });

  // Votación democrática de próximo juego desde los móviles en el lobby
  socket.on('player:vote', gameId => {
    const room = myRoom(), p = me();
    if (!room || !p || room.game) return;
    room.votes ||= new Map();
    if (gameId === null || gameId === '') {
      if (!room.votes.delete(p.id)) return;
      return pushLobby(room);
    }
    if (typeof gameId !== 'string') return;
    const g = games.get(gameId);
    if (!g || g.meta.hidden) return;
    if (room.votes.get(p.id) === gameId) room.votes.delete(p.id);
    else room.votes.set(p.id, gameId);
    pushLobby(room);
  });

  // Petición colectiva de revancha al acabar una partida (si todos la piden, arranca sola)
  socket.on('player:rematch', () => {
    const room = myRoom(), p = me();
    if (!room || !p || !room.gameOver || !room.lastGame || room.gameId === 'calibrar' || room.partyActive) return;
    room.rematch ||= new Set();
    if (room.rematch.has(p.id)) return;
    room.rematch.add(p.id);
    recheckRematch(room, { id: p.id, name: p.name });
  });

  // Guerra amistosa de bolas de nieve en la sala de espera o resultados
  socket.on('player:poke', targetId => {
    const room = myRoom(), p = me();
    if (!room || !p || typeof targetId !== 'string' || targetId === p.id) return;
    if (room.game && !room.gameOver) return;
    const target = room.players.get(targetId);
    if (!target) return;
    const t = Date.now();
    if (t - (p.lastPoke || 0) < 1000) return;
    p.lastPoke = t;
    noteSocial(room, p, 'pokesSent', 1);
    noteSocial(room, target, 'pokesGot', 1);
    const ev = {
      from: { id: p.id, name: p.name, color: p.color, look: p.look },
      to: { id: target.id, name: target.name, color: target.color, look: target.look },
    };
    io.to([room.hostId, minis(room)]).emit('poke', ev);
    if (target.socketId) io.to(target.socketId).emit('poke', ev);
    pushAwardsIfChanged(room);
  });

  socket.on('disconnect', () => { detachSocket(); });
});

// ---------- Copia de las salas ----------
// Si el programa se reinicia (o se va la luz), la tele y los móviles vuelven solos a su sala, con sus nombres,
// equipos y puntos de la noche. Solo se pierde la partida que hubiera a medias.
const ROOMS_FILE = path.join(DATA_DIR, 'salas.json');
const MEMORY = ['usedQuestions', 'usedSecrets', 'usedWords', 'usedHang', 'usedStop', 'usedWhoAmI']; // lo que ya ha salido esta noche
let roomsText = '[]', roomsSaving = false, roomsDirty = false;
function snapshot() {
  return JSON.stringify([...rooms.values()].filter(r => [...r.players.values()].some(p => !p.bot)).map(r => ({
    code: r.code, token: r.token, noTv: r.noTv, party: r.party, score: r.score, tonight: [...r.tonight], memory: MEMORY.filter(k => r[k]).map(k => [k, [...r[k]]]),
    players: [...r.players.values()].map(({ id, token, name, team, look, color, bot }) => ({ id, token, name, team, look, color, bot: !!bot })),
  })));
}
function saveRooms(force) {
  if (!force && !roomsDirty) return;
  roomsDirty = false;
  const text = snapshot(); if (text === '[]' && roomsText === '[]') return;
  if (text === roomsText && !force && Date.now() - (saveRooms.at || 0) < 60000) return;
  roomsText = text; saveRooms.at = Date.now();
  const payload = `{"at":${Date.now()},"rooms":${text}}`;
  if (force) {
    try { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(ROOMS_FILE + '.tmp', payload, { mode: 0o600 }); fs.renameSync(ROOMS_FILE + '.tmp', ROOMS_FILE); } catch (e) { console.error('No se pudieron guardar las salas:', e.message); }
    return;
  }
  if (roomsSaving) return;
  roomsSaving = true;
  fs.promises.mkdir(DATA_DIR, { recursive: true })
    .then(() => fs.promises.writeFile(ROOMS_FILE + '.tmp', payload, { mode: 0o600 }))
    .then(() => fs.promises.rename(ROOMS_FILE + '.tmp', ROOMS_FILE))
    .catch(e => console.error('No se pudieron guardar las salas:', e.message))
    .finally(() => { roomsSaving = false; });
}
function restoreRooms() {
  try {
    const saved = JSON.parse(fs.readFileSync(ROOMS_FILE, 'utf8'));
    if (Date.now() - saved.at > ROOMS_MAX_AGE) return;
    const nowMs = Date.now();
    for (const r of saved.rooms) {
      const room = { code: r.code, token: r.token, clock: createClock(), paused: null, gameOver: false, roundOver: false, gameId: null, noTv: !!r.noTv, party: r.party, hostId: '', hostOn: false, players: new Map(), game: null, score: r.score, tonight: new Map(r.tonight) };
      for (const [k, list] of r.memory) if (MEMORY.includes(k)) room[k] = new Set(list);
      for (const p of r.players) { room.players.set(p.id, { ...p, connected: p.bot }); }
      rooms.set(room.code, room); hostGone(room);
      for (const p of room.players.values()) if (!p.bot) {
        p.graceUntil = nowMs + PATIENT_MS;
        p.timer = setTimeout(() => { clearGrace(p); removePlayer(room, p.id); }, PATIENT_MS);
      }
    }
    roomsText = snapshot();
  } catch (e) { if (e.code !== 'ENOENT') console.error('No se pudieron recuperar las salas:', e.message); }
}
restoreRooms();
setInterval(saveRooms, 5000);

// La tele enseña en la sala la conexión de cada móvil.
setInterval(() => {
  for (const room of rooms.values()) {
    if (room.game || !room.hostOn || !room.hostId) continue;
    const list = [...room.players.values()].filter(p => !p.bot && p.ping != null).map(p => [p.id, p.ping]);
    if (list.length) io.to(room.hostId).emit('pings', list);
  }
}, 2000);

// Un fallo en un juego no debe echar a toda la sala: se anota y siempre queda el botón «Salir».
process.on('uncaughtException', e => console.error(new Date().toLocaleTimeString(), e));
process.on('unhandledRejection', e => console.error(new Date().toLocaleTimeString(), e));
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `El puerto ${PORT} ya está en uso.` : e); process.exit(1); });

let tunnelProc = null, tunnelStopping = false, tunnelRetryTimer = null;
function findCloudflared() {
  if (E.CLOUDFLARED_BIN) return E.CLOUDFLARED_BIN;
  for (const p of ['/opt/homebrew/bin/cloudflared', '/usr/local/bin/cloudflared']) {
    if (fs.existsSync(p)) return p;
  }
  return 'cloudflared';
}
function stopPublicTunnel() {
  tunnelStopping = true;
  clearTimeout(tunnelRetryTimer); tunnelRetryTimer = null;
  if (tunnelProc) { try { tunnelProc.kill('SIGTERM'); } catch {} tunnelProc = null; }
}
function startPublicTunnel() {
  if (E.NO_TUNNEL === '1' || E.PUBLIC_URL || CLOUD_URL) return;
  tunnelStopping = false;
  const bin = findCloudflared();
  const child = require('child_process').spawn(
    bin,
    ['tunnel', '--url', `http://127.0.0.1:${PORT}`, '--no-autoupdate', '--protocol', 'http2'],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );
  tunnelProc = child;
  let announced = false;
  const publishWhenReady = async url => {
    const host = new URL(url).hostname;
    // Esperamos a que el registro DNS exista en Cloudflare (evita QR sin resolver los primeros 15–30 s).
    for (let i = 0; i < 40; i++) {
      if (tunnelProc !== child || tunnelStopping) return;
      try {
        const r = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=A`, {
          headers: { accept: 'application/dns-json' },
          signal: AbortSignal.timeout(4000),
        });
        const j = await r.json();
        if (j?.Status === 0 && Array.isArray(j.Answer) && j.Answer.length) break;
      } catch {}
      await new Promise(res => setTimeout(res, 2000));
    }
    if (tunnelProc !== child || tunnelStopping) return;
    baseUrl = url;
    secureUrl = url;
    isPublicUrl = true;
    console.log(`   🌐 Acceso público (4G/5G y WiFi): ${baseUrl}/play`);
    console.log(`   📱 Cualquier móvil puede escanear el QR sin conectarse al WiFi\n`);
    refreshPublicQr();
  };
  const scan = chunk => {
    if (announced) return;
    // «api.» solo sale en los mensajes de error de cloudflared: no es la dirección del juego.
    const m = String(chunk).match(/https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/i);
    if (!m) return;
    announced = true;
    publishWhenReady(m[0].replace(/\/+$/, ''));
  };
  child.stdout.on('data', scan);
  child.stderr.on('data', scan);
  child.on('error', () => {
    if (tunnelProc === child) tunnelProc = null;
  });
  child.on('exit', () => {
    if (tunnelProc === child) tunnelProc = null;
    if (tunnelStopping) return;
    // La dirección pública ha muerto: mientras llega otra, el QR vuelve a la del wifi en vez de llevar a ninguna parte.
    if (isPublicUrl) {
      baseUrl = LOCAL_BASE_URL; isPublicUrl = false;
      secureUrl = cert ? `https://${CERT_HOST}:${HTTPS_PORT}` : null;
      console.log('   ⚠️  El túnel se ha cortado: QR del wifi hasta que haya otra dirección pública');
      refreshPublicQr();
    }
    // Si el túnel se corta a mitad de noche, se relanza solo tras 5 s sin parar el servidor local.
    tunnelRetryTimer = setTimeout(startPublicTunnel, 5000);
  });
}

for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { stopPublicTunnel(); general.flush(); saveRooms(true); process.exit(0); });
process.on('exit', stopPublicTunnel);

// En un Mac, que no se duerma ni apague la pantalla a mitad de fiesta. Deja de actuar al cerrar el juego.
function stayAwake() {
  if (process.platform !== 'darwin' || process.env.NO_CAFFEINATE) return;
  require('child_process').spawn('caffeinate', ['-dis', '-w', String(process.pid)], { stdio: 'ignore' }).on('error', () => {}).unref();
}

server.listen(PORT, () => {
  stayAwake();
  console.log(`\n🎄 Party Navidad v${VERSION} listo`);
  console.log(`   Pantalla (abre en la tele/PC): ${CLOUD_URL ? baseUrl : `http://localhost:${PORT}`}`);
  console.log(`   Los móviles en WiFi local:     ${LOCAL_BASE_URL}/play`);
  if (isPublicUrl) console.log(`   🌐 Acceso público (4G/5G):     ${baseUrl}/play`);
  else if (E.NO_TUNNEL !== '1') console.log(`   🌐 Abriendo túnel público HTTPS (4G/5G + WiFi)…`);
  console.log('');
  startPublicTunnel();
  // Abre el navegador automáticamente (desactivar con NO_OPEN=1)
  if (!process.env.NO_OPEN && !CLOUD_URL) {
    const cmd = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'start ""' : 'xdg-open';
    require('child_process').exec(`${cmd} http://localhost:${PORT}`);
  }
});
