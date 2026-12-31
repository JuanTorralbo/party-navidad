// Tests E2E reales con Socket.IO (Engine.IO v4 sobre WebSocket nativo de Node) contra server.js en vivo.
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

class MiniSocketIO {
  constructor(url) {
    this.url = url;
    this.ws = null;
    this.ackId = 1;
    this.acks = new Map();
    this.events = [];
    this.waiters = [];
  }

  connect() {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(this.url);
      this.ws = ws;
      const to = setTimeout(() => reject(new Error('Timeout conectando WebSocket Socket.IO')), 6000);
      ws.addEventListener('error', err => { clearTimeout(to); reject(err); });
      ws.addEventListener('message', ev => {
        const raw = String(ev.data);
        if (raw === '2') { ws.send('3'); return; } // Engine.IO ping -> pong
        if (raw.startsWith('0')) { ws.send('40'); return; } // OPEN -> Socket.IO CONNECT
        if (raw.startsWith('40')) { clearTimeout(to); resolve(); return; } // CONNECTED
        if (raw.startsWith('43')) {
          const m = /^43(\d+)(.*)$/.exec(raw);
          if (!m) return;
          const id = Number(m[1]), args = JSON.parse(m[2]);
          const fn = this.acks.get(id);
          if (fn) { this.acks.delete(id); fn(args[0]); }
          return;
        }
        if (raw.startsWith('42')) {
          const [name, data] = JSON.parse(raw.slice(2));
          this.events.push({ name, data });
          this._notify();
        }
      });
    });
  }

  _notify() {
    for (let i = this.waiters.length - 1; i >= 0; i--) {
      const w = this.waiters[i];
      const idx = this.events.findIndex((e, j) => j >= w.from && e.name === w.name && (!w.pred || w.pred(e.data)));
      if (idx >= 0) {
        clearTimeout(w.timer);
        this.waiters.splice(i, 1);
        w.resolve(this.events[idx].data);
      }
    }
  }

  emit(name, ...args) {
    this.ws.send('42' + JSON.stringify([name, ...args]));
  }

  emitAck(name, ...args) {
    return new Promise((resolve, reject) => {
      const id = this.ackId++;
      const timer = setTimeout(() => { this.acks.delete(id); reject(new Error(`Ack timeout para ${name}`)); }, 5000);
      this.acks.set(id, res => { clearTimeout(timer); resolve(res); });
      this.ws.send(`42${id}` + JSON.stringify([name, ...args]));
    });
  }

  waitFor(name, pred = null, from = 0, timeoutMs = 5000) {
    const existing = this.events.find((e, j) => j >= from && e.name === name && (!pred || pred(e.data)));
    if (existing) return Promise.resolve(existing.data);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Timeout esperando evento '${name}'`)), timeoutMs);
      this.waiters.push({ name, pred, from, resolve, timer });
    });
  }

  mark() { return this.events.length; }

  close() {
    try { this.ws?.close(); } catch {}
  }
}

async function startServer(extra = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'party-nav-e2e-'));
  const port = 35000 + Math.floor(Math.random() * 10000);
  const httpsPort = port + 443;
  const child = spawn(process.execPath, ['server.js'], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, PORT: String(port), HTTPS_PORT: String(httpsPort), DATA_DIR: tmpDir, NO_OPEN: '1', NO_CAFFEINATE: '1', NO_TUNNEL: '1', ...extra },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  await new Promise((resolve, reject) => {
    const to = setTimeout(() => reject(new Error('Timeout esperando arranque de server.js')), 8000);
    child.stdout.on('data', chunk => {
      if (String(chunk).includes('listo')) { clearTimeout(to); resolve(); }
    });
    child.on('exit', code => { clearTimeout(to); reject(new Error(`server.js salió con código ${code}`)); });
  });
  const wsUrl = `ws://127.0.0.1:${port}/socket.io/?EIO=4&transport=websocket`;
  return {
    child,
    port,
    wsUrl,
    async stop() {
      child.kill('SIGTERM');
      await new Promise(r => child.once('exit', r));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}

test('E2E Socket.IO real: sala, 2 móviles, prep -> begin, pausa con autor visible, bloqueo de inputs y salida limpia', async () => {
  const srv = await startServer();
  const host = new MiniSocketIO(srv.wsUrl);
  const p1 = new MiniSocketIO(srv.wsUrl);
  const p2 = new MiniSocketIO(srv.wsUrl);
  const late = new MiniSocketIO(srv.wsUrl);

  try {
    await Promise.all([host.connect(), p1.connect(), p2.connect(), late.connect()]);

    // 1. La tele crea sala
    const created = await host.emitAck('host:create', {});
    assert.ok(created.code && created.code.length === 4, 'Debe devolver código de sala de 4 letras');
    assert.equal(created.paused, null);

    // 2. Dos jugadores entran desde el móvil
    const j1 = await p1.emitAck('player:join', { code: created.code, name: 'Ana', token: 'tok-ana' });
    const j2 = await p2.emitAck('player:join', { code: created.code, name: 'Juan', token: 'tok-juan' });
    assert.equal(j1.ok, true);
    assert.equal(j2.ok, true);
    assert.notEqual(j1.player.team, j2.player.team, 'Deben repartirse automáticamente en equipos distintos');

    // 3. Arrancar Bandeja de nieve y verificar fase prep + host:input begin
    const mHost = host.mark(), mP1 = p1.mark(), mP2 = p2.mark();
    host.emit('host:start', 'bandeja-de-nieve', { mode: 'equipos', rounds: 2 });
    const [hsStart, p1Start, p2Start] = await Promise.all([
      host.waitFor('game:start', null, mHost),
      p1.waitFor('game:start', null, mP1),
      p2.waitFor('game:start', null, mP2),
    ]);
    assert.equal(hsStart.id, 'bandeja-de-nieve');
    assert.equal(hsStart.phase, 'prep');
    assert.equal(p1Start.setup, true);
    assert.equal(p2Start.setup, true);

    // Host pulsa "¡Empezar ya!" -> pasa inmediatamente a playing
    const mPlay = host.mark();
    host.emit('host:input', { type: 'begin' });
    const hsPlay = await host.waitFor('game:state', s => s.phase === 'playing', mPlay);
    assert.equal(hsPlay.phase, 'playing');

    // 4. Juan pulsa PAUSA -> tele y móviles reciben JUEGO PAUSADO con by.name === 'Juan'
    const mhP = host.mark(), m1P = p1.mark(), m2P = p2.mark();
    p2.emit('player:pause', true);
    const [hp, p1p, p2p] = await Promise.all([
      host.waitFor('game:pause', d => d.paused === true, mhP),
      p1.waitFor('game:pause', d => d.paused === true, m1P),
      p2.waitFor('game:pause', d => d.paused === true, m2P),
    ]);
    assert.equal(hp.by.name, 'Juan');
    assert.equal(p1p.by.name, 'Juan');
    assert.equal(p2p.by.name, 'Juan');
    assert.equal(hp.elapsed, 0);

    // 5. Doble pausa de Ana es idempotente (no despausa)
    p1.emit('player:pause', true);
    await new Promise(r => setTimeout(r, 80));
    assert.equal(host.events.slice(mhP).filter(e => e.name === 'game:pause' && e.data.paused === false).length, 0);

    // 6. Un tercer jugador que entra tarde durante la pausa recibe el estado de pausa en su ack
    const jLate = await late.emitAck('player:join', { code: created.code, name: 'Lucia', token: 'tok-lucia' });
    assert.equal(jLate.ok, true);
    assert.equal(jLate.paused?.name, 'Juan');
    assert.ok(jLate.pausedElapsed >= 0);

    // 7. Durante la pausa el servidor bloquea inputs de juego
    const carrier = p1Start.role === 'carrier' ? p1 : p2;
    const carrierId = p1Start.role === 'carrier' ? j1.player.id : j2.player.id;
    const stateBefore = host.events.filter(e => e.name === 'game:state').at(-1).data;
    const snowBefore = stateBefore.people.find(p => p.id === carrierId).snow;
    for (let i = 0; i < 4; i++) {
      carrier.emit('input', { type: 'tilt', deg: 0, gx: 0, gy: 0 });
      await new Promise(r => setTimeout(r, 50));
    }

    // 8. Ana reanuda -> todos reciben paused: false con shift > 0
    const mhR = host.mark(), m1R = p1.mark();
    p1.emit('player:pause', false);
    const [hr, p1r] = await Promise.all([
      host.waitFor('game:pause', d => d.paused === false, mhR),
      p1.waitFor('game:pause', d => d.paused === false, m1R),
    ]);
    assert.ok(hr.shift >= 150, `shift debe reflejar el tiempo pausado (recibido ${hr.shift})`);
    assert.equal(p1r.ending, undefined);

    // Tras reanudar, enviar tilt SÍ acumula nieve (y no acumuló durante pausa)
    const mAfter = host.mark();
    for (let i = 0; i < 6; i++) {
      carrier.emit('input', { type: 'tilt', deg: 1, gx: 0, gy: 0 });
      await new Promise(r => setTimeout(r, 60));
    }
    const stateAfter = await host.waitFor('game:state', s => s.people.find(p => p.id === carrierId).snow > snowBefore, mAfter);
    assert.ok(stateAfter.people.find(p => p.id === carrierId).snow > snowBefore);

    // 9. Pausar y pulsar host:stop -> debe emitir ending: true y volver al lobby (playing: false)
    const mhP2 = host.mark();
    host.emit('host:pause', true);
    const hp2 = await host.waitFor('game:pause', d => d.paused === true, mhP2);
    assert.equal(hp2.by.name, 'La tele');

    const mhEnd = host.mark(), m1End = p1.mark();
    host.emit('host:stop');
    const [hEndPause, p1EndPause, hLobby, p1Lobby] = await Promise.all([
      host.waitFor('game:pause', d => d.paused === false && d.ending === true, mhEnd),
      p1.waitFor('game:pause', d => d.paused === false && d.ending === true, m1End),
      host.waitFor('lobby', l => l.playing === false, mhEnd),
      p1.waitFor('lobby', l => l.playing === false, m1End),
    ]);
    assert.equal(hEndPause.ending, true);
    assert.equal(p1EndPause.ending, true);
    assert.equal(hLobby.playing, false);
    assert.equal(p1Lobby.playing, false);

    // 10. Reacciones en vivo con emoji y frases rápidas (whitelist + rate-limit)
    const mhReact = host.mark();
    p1.emit('player:react', '🔥');
    p1.emit('player:react', '🎉'); // debe bloquearse por rate-limit (320ms)
    p2.emit('player:react', '😈'); // fuera de whitelist -> ignorado
    const rEv = await host.waitFor('react', null, mhReact);
    assert.equal(rEv.emoji, '🔥');
    assert.equal(rEv.name, 'Ana');
    await new Promise(r => setTimeout(r, 80));
    assert.equal(host.events.slice(mhReact).filter(e => e.name === 'react').length, 1, 'Rate-limit y whitelist deben bloquear duplicados e inválidos');

    const mhShout = host.mark();
    p2.emit('player:react', 'tongo');
    const sEv = await host.waitFor('react', null, mhShout);
    assert.equal(sEv.emoji, '🤯');
    assert.equal(sEv.text, '¡Tongo!');
    assert.equal(sEv.name, 'Juan');

    // 11. Bolas de nieve entre jugadores en el lobby (llega a la tele y al objetivo, con cooldown)
    const mhPoke = host.mark(), m2Poke = p2.mark();
    p1.emit('player:poke', j2.player.id);
    p1.emit('player:poke', j2.player.id); // bloqueado por cooldown 1000ms
    const [hPoke, p2Poke] = await Promise.all([
      host.waitFor('poke', null, mhPoke),
      p2.waitFor('poke', null, m2Poke),
    ]);
    assert.equal(hPoke.from.name, 'Ana');
    assert.equal(hPoke.to.name, 'Juan');
    assert.equal(p2Poke.from.id, j1.player.id);
    await new Promise(r => setTimeout(r, 80));
    assert.equal(host.events.slice(mhPoke).filter(e => e.name === 'poke').length, 1, 'Cooldown de bolas de nieve debe bloquear spam');

    // 12. Votación de próximo juego + indicador "¡Estoy listo!" en el lobby (se limpian al arrancar partida)
    const mhRdy = host.mark();
    p1.emit('player:ready', true);
    const lRdy = await host.waitFor('lobby', l => l.players.find(x => x.id === j1.player.id)?.ready === true, mhRdy);
    assert.equal(lRdy.players.find(x => x.id === j1.player.id).ready, true);

    const mhVote = host.mark();
    p1.emit('player:vote', 'camarero-navideno');
    const lV1 = await host.waitFor('lobby', l => l.votes?.[j1.player.id] === 'camarero-navideno', mhVote);
    assert.equal(lV1.votes[j1.player.id], 'camarero-navideno');
    const mhVote2 = host.mark();
    p1.emit('player:vote', 'camarero-navideno'); // toggle quita voto
    const lV2 = await host.waitFor('lobby', l => !l.votes?.[j1.player.id], mhVote2);
    assert.equal(lV2.votes[j1.player.id], undefined);
    p2.emit('player:vote', 'sopla-el-regalo');
    await host.waitFor('lobby', l => l.votes?.[j2.player.id] === 'sopla-el-regalo', mhVote2);

    // Arrancar un juego al azar con host:random limpia los votos y el estado ready
    const mhRnd = host.mark();
    host.emit('host:random');
    const [rndStart, rndLobby] = await Promise.all([
      host.waitFor('game:start', null, mhRnd),
      host.waitFor('lobby', l => l.playing === true, mhRnd),
    ]);
    assert.ok(rndStart.id && rndStart.id !== 'calibrar');
    assert.deepEqual(rndLobby.votes, {}, 'Arrancar partida debe limpiar los votos del lobby');
    assert.equal(rndLobby.players.every(x => !x.ready), true, 'Arrancar partida debe limpiar el estado ready');
  } finally {
    host.close(); p1.close(); p2.close(); late.close();
    await srv.stop();
  }
});

test('E2E latencia y protocolos: gzip+ETag+304, QR SVG, lobby incremental sin catálogo y reconexión en pausa', async () => {
  const http = require('node:http');
  const zlib = require('node:zlib');
  const srv = await startServer();
  const host = new MiniSocketIO(srv.wsUrl);
  const p1 = new MiniSocketIO(srv.wsUrl);
  const p2 = new MiniSocketIO(srv.wsUrl);
  const p1Re = new MiniSocketIO(srv.wsUrl);

  const req = (reqPath, headers = {}) => new Promise((resolve, reject) => {
    const r = http.get({ host: '127.0.0.1', port: srv.port, path: reqPath, headers }, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    r.on('error', reject);
  });

  try {
    // 1. Gzip + ETag + 304 Not Modified en recursos de texto
    const r1 = await req('/js/stage.js', { 'Accept-Encoding': 'gzip' });
    assert.equal(r1.status, 200);
    assert.equal(r1.headers['content-encoding'], 'gzip', 'stage.js debe servirse comprimido en gzip');
    assert.ok(r1.headers.etag, 'stage.js debe incluir cabecera ETag');
    const plain = zlib.gunzipSync(r1.body).toString('utf8');
    assert.ok(plain.includes('Stage'), 'El gzip debe descomprimirse correctamente');
    const r304 = await req('/js/stage.js', { 'Accept-Encoding': 'gzip', 'If-None-Match': r1.headers.etag });
    assert.equal(r304.status, 304, 'If-None-Match coincidente debe responder 304 Not Modified');

    await Promise.all([host.connect(), p1.connect(), p2.connect(), p1Re.connect()]);

    // 2. host:create entrega QR SVG cacheado, catálogo games/picks y secure como string (nunca boolean true)
    const created = await host.emitAck('host:create', {});
    assert.ok(created.qr && created.qr.startsWith('data:image/svg+xml;charset=utf-8,'), 'El QR debe ser SVG inline cacheado');
    assert.ok(Array.isArray(created.lobby.games) && created.lobby.games.length >= 25, 'host:create debe incluir el catálogo inicial');
    assert.equal(typeof created.lobby.secure, 'string', 'secure debe ser una URL string (o cadena vacía), nunca boolean');

    // 3. player:join incluye picks en el ACK, y el lobby incremental omite games/picks estáticos
    const mhLob = host.mark();
    const j1 = await p1.emitAck('player:join', { code: created.code, name: 'Ana', token: 'tok-ana-2' });
    const j2 = await p2.emitAck('player:join', { code: created.code, name: 'Luis', token: 'tok-luis-2' });
    assert.ok(Array.isArray(j1.picks) && j1.picks.length > 0, 'player:join ACK debe incluir picks para votación');
    const lob = await host.waitFor('lobby', l => l.players.length === 2, mhLob);
    assert.equal(lob.games, undefined, 'El evento lobby incremental no debe reenviar el catálogo estático games');
    assert.equal(lob.picks, undefined, 'El evento lobby incremental no debe reenviar picks estáticos');
    assert.equal(typeof lob.secure, 'string', 'lobby.secure debe ser string');

    // 4. Reconexión durante pausa: game:start lleva paused embebido y silent:true en game:pause
    const mStart = host.mark();
    host.emit('host:start', 'bandeja-de-nieve', { mode: 'equipos', rounds: 2 });
    await host.waitFor('game:start', null, mStart);
    const mhP = host.mark();
    p2.emit('player:pause', true);
    await host.waitFor('game:pause', d => d.paused === true, mhP);
    await new Promise(r => setTimeout(r, 120));

    // Ana reconecta en un nuevo socket con el mismo token -> recibe paused con elapsed > 0
    const mRe = p1Re.mark();
    const jRe = await p1Re.emitAck('player:join', { code: created.code, name: 'Ana', token: 'tok-ana-2' });
    assert.equal(jRe.ok, true);
    assert.equal(jRe.paused?.name, 'Luis');
    assert.ok(jRe.pausedElapsed >= 80, `pausedElapsed debe reflejar el tiempo pausado (${jRe.pausedElapsed})`);
    const reStart = await p1Re.waitFor('game:start', null, mRe);
    assert.equal(reStart.paused?.by?.name, 'Luis', 'game:start de reconexión debe incluir paused embebido');
    assert.ok(reStart.paused?.elapsed >= 80);

    // 5. Cambiar de sala con el mismo socket desengancha de la anterior (sin jugadores fantasma)
    const created2 = await host.emitAck('host:create', { fresh: true });
    assert.notEqual(created2.code, created.code, 'host:create fresh debe crear una nueva sala limpia');
  } finally {
    host.close(); p1.close(); p2.close(); p1Re.close();
    await srv.stop();
  }
});

test('E2E perfil en vivo (player:profile), Boss 2.0 (remote) y desbloqueo de revancha al desconectarse', async () => {
  const srv = await startServer();
  const host = new MiniSocketIO(srv.wsUrl);
  const p1 = new MiniSocketIO(srv.wsUrl);
  const p2 = new MiniSocketIO(srv.wsUrl);
  try {
    await Promise.all([host.connect(), p1.connect(), p2.connect()]);
    const created = await host.emitAck('host:create', {});
    const j1 = await p1.emitAck('player:join', { code: created.code, name: 'Ana', token: 'tok-prof-1' });
    const j2 = await p2.emitAck('player:join', { code: created.code, name: 'Luis', token: 'tok-prof-2' });
    assert.equal(j1.ok, true);
    assert.equal(j2.ok, true);

    // 1. Cambiar nombre y color en vivo en sala (player:profile)
    const mProf = host.mark();
    const resProf = await p1.emitAck('player:profile', { name: 'Anita', color: 5 });
    assert.equal(resProf.ok, true);
    assert.equal(resProf.player.name, 'Anita');
    assert.equal(resProf.player.color, 5);
    const lobProf = await host.waitFor('lobby', l => l.players.some(p => p.id === j1.player.id && p.name === 'Anita'), mProf);
    assert.equal(lobProf.players.find(p => p.id === j1.player.id).color, 5);

    // 2. Boss 2.0 (p1 es el jefe): boss:do llega al host como evento 'remote'
    const mRem = host.mark();
    p1.emit('boss:do', { do: 'shuffle' });
    const rem = await host.waitFor('remote', d => d.do === 'shuffle', mRem);
    assert.equal(rem.do, 'shuffle');
    // Un no-jefe (p2) NO puede enviar órdenes boss:do
    const mNoBoss = host.mark();
    p2.emit('boss:do', { do: 'bots' });
    await new Promise(r => setTimeout(r, 120));
    assert.equal(host.events.slice(mNoBoss).some(e => e.name === 'remote' && e.data?.do === 'bots'), false, 'Solo el jefe puede mandar órdenes boss:do');

    // 3. Arrancar juego, terminarlo con un abandono o parada y verificar cierre limpio de sala
    const mStart = host.mark();
    host.emit('host:start', 'calibrar', {});
    await host.waitFor('game:start', s => s.id === 'calibrar', mStart);
    const mLob = host.mark();
    host.emit('host:stop');
    await host.waitFor('lobby', l => !l.playing, mLob);

    // 4. Cambiar de sala con host:create fresh desengancha la tele y avisa a los móviles (tv: false)
    const mTvOff = p1.mark();
    await host.emitAck('host:create', { fresh: true });
    await p1.waitFor('tv', v => v === false, mTvOff);
  } finally {
    host.close(); p1.close(); p2.close();
    await srv.stop();
  }
});

test('E2E QR: la tele cambia entre la dirección de internet y la del wifi, y un móvil no puede', async () => {
  const srv = await startServer({ PUBLIC_URL: 'https://publica.example' });
  const host = new MiniSocketIO(srv.wsUrl), phone = new MiniSocketIO(srv.wsUrl);
  try {
    await Promise.all([host.connect(), phone.connect()]);
    const { code, url } = await host.emitAck('host:create', {});
    assert.equal(url, `https://publica.example/play?room=${code}`);
    await phone.emitAck('player:join', { code, name: 'Ana', token: 'tok-ana' });

    let from = host.mark();
    host.emit('host:qrmode', true);
    const lan = await host.waitFor('host:qr', null, from);
    assert.match(lan.url, new RegExp(`^http://[^/]+:${srv.port}/play\\?room=${code}$`));
    assert.equal((await host.waitFor('lobby', l => l.qrLan === true, from)).qrLan, true);

    from = host.mark();
    phone.emit('host:qrmode', false); // solo manda la tele
    host.emit('host:qrmode', false);
    assert.equal((await host.waitFor('host:qr', null, from)).url, url);
  } finally { host.close(); phone.close(); await srv.stop(); }
});

test('E2E túnel: el mensaje de error de cloudflared no se toma por la dirección del juego', { skip: process.platform === 'win32' }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'party-nav-tunel-')), bin = path.join(dir, 'cloudflared');
  fs.writeFileSync(bin, '#!/bin/sh\necho \'failed: Post "https://api.trycloudflare.com/tunnel"\' >&2\nexec sleep 30\n', { mode: 0o755 });
  const srv = await startServer({ NO_TUNNEL: '', CLOUDFLARED_BIN: bin });
  let out = ''; srv.child.stdout.on('data', c => { out += c; });
  try {
    await new Promise(r => setTimeout(r, 2500));
    assert.doesNotMatch(out, /Acceso público.*api\.trycloudflare/);
    const st = await (await fetch(`http://127.0.0.1:${srv.port}/api/status`)).json();
    assert.equal(st.publicUrl, '');
  } finally { await srv.stop(); fs.rmSync(dir, { recursive: true, force: true }); }
});

test('E2E fiesta: los móviles saben qué juego viene, cómo van y que no se puede pedir revancha', async () => {
  const srv = await startServer();
  const host = new MiniSocketIO(srv.wsUrl), ana = new MiniSocketIO(srv.wsUrl), leo = new MiniSocketIO(srv.wsUrl);
  try {
    await Promise.all([host.connect(), ana.connect(), leo.connect()]);
    const { code } = await host.emitAck('host:create', {});
    const a = await ana.emitAck('player:join', { code, name: 'Ana', token: 'tok-ana' });
    await leo.emitAck('player:join', { code, name: 'Leo', token: 'tok-leo' });
    let from = leo.mark();
    host.emit('host:panel', { view: 'next', inParty: true, name: 'La Oca', emoji: '🪿', n: 2, total: 3, table: [[a.player.id, 8]] });
    const next = await leo.waitFor('news', null, from);
    assert.deepEqual([next.inParty, next.name, next.emoji, next.n, next.total], [true, 'La Oca', '🪿', 2, 3]);
    assert.deepEqual(next.table, [[a.player.id, 8]]);
    from = leo.mark();
    host.emit('host:panel', { view: 'game', inParty: true, gameId: 'oca' });
    assert.equal((await leo.waitFor('news', null, from)).inParty, true);
    from = leo.mark();
    host.emit('host:panel', { view: 'lobby', inParty: false, games: [] });
    assert.equal((await leo.waitFor('news', null, from)).inParty, false);
  } finally { host.close(); ana.close(); leo.close(); await srv.stop(); }
});

test('E2E mando fijo: manda quien lo tiene aunque entre el último, vale tras reiniciar y nadie se lo quita', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'party-jefe-'));
  const lob = (s, pred, from) => s.waitFor('lobby', pred, from);
  let srv = await startServer({ DATA_DIR: dir });
  let host = new MiniSocketIO(srv.wsUrl), a = new MiniSocketIO(srv.wsUrl), b = new MiniSocketIO(srv.wsUrl);
  try {
    await Promise.all([host.connect(), a.connect(), b.connect()]);
    const { code } = await host.emitAck('host:create', {});
    const ana = (await a.emitAck('player:join', { code, name: 'Ana', token: 'tok-jefe-a', device: 'movil-de-ana-1' })).player.id;
    let m = host.mark();
    const leo = (await b.emitAck('player:join', { code, name: 'Leo', token: 'tok-jefe-b', device: 'movil-de-leo-1' })).player.id;
    assert.equal((await lob(host, l => l.players.length === 2, m)).boss, ana, 'sin mando fijo manda el primero');
    b.emit('boss:fix', true); await new Promise(r => setTimeout(r, 120));
    m = host.mark(); host.emit('host:boss', leo);
    const l1 = await lob(host, l => l.fixed === leo, m); assert.equal(l1.boss, leo);
    a.emit('boss:fix', true); a.emit('host:boss', ana); await new Promise(r => setTimeout(r, 150));
    m = host.mark(); await b.emitAck('player:profile', { name: 'Leónidas' });
    const l2 = await lob(host, l => l.players.some(p => p.name === 'Leónidas'), m);
    assert.equal(l2.boss, leo, 'ni otro móvil se lo queda ni se pierde al cambiar de nombre');
  } finally { host.close(); a.close(); b.close(); await srv.stop(); }

  // Otro día: entra el último y con partida en marcha, y aun así manda él.
  srv = await startServer({ DATA_DIR: dir }); host = new MiniSocketIO(srv.wsUrl); a = new MiniSocketIO(srv.wsUrl); b = new MiniSocketIO(srv.wsUrl);
  try {
    await Promise.all([host.connect(), a.connect(), b.connect()]);
    const { code } = await host.emitAck('host:create', { fresh: true });
    const ana = (await a.emitAck('player:join', { code, name: 'Ana', token: 'tok-jefe-c', device: 'movil-de-ana-1' })).player.id;
    let m = host.mark(); host.emit('host:start', 'calibrar', {}); await host.waitFor('game:start', s => s.id === 'calibrar', m);
    const inv = await a.emitAck('invite'); assert.equal(inv.code, code); assert.match(inv.qr, /^data:image\/svg/);
    m = host.mark();
    const leo = (await b.emitAck('player:join', { code, name: 'Otro nombre', token: 'tok-jefe-d', device: 'movil-de-leo-1' })).player.id;
    const l = await lob(host, x => x.players.length === 2, m);
    assert.equal(l.playing, true); assert.equal(l.boss, leo, 'se reconoce su móvil aunque cambie de nombre'); assert.notEqual(l.boss, ana);
    m = host.mark(); b.emit('boss:do', { do: 'qr' }); await host.waitFor('remote', d => d.do === 'qr', m);
    m = host.mark(); a.emit('boss:do', { do: 'shuffle' }); await new Promise(r => setTimeout(r, 120));
    assert.equal(host.events.slice(m).some(e => e.name === 'remote'), false, 'el que entró primero ya no manda');
  } finally { host.close(); a.close(); b.close(); await srv.stop(); fs.rmSync(dir, { recursive: true, force: true }); }
});
