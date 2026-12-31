// Conexión compartida por la tele y los mandos: WebSocket directo + reloj sincronizado.
// Se conecta al final de host.js / controller.js, cuando ya hay quien escuche: si no, en una carga
// lenta el aviso de conexión podía llegar antes y perderse.
const MINI = new URLSearchParams(location.search).get('mini') || '', MINI_ME = new URLSearchParams(location.search).get('me'); // la pantalla grande, metida en un móvil
const socket = io({
  autoConnect: false,
  transports: ['websocket'], // sin pasar antes por polling
  reconnectionDelay: 250, reconnectionDelayMax: 1500, timeout: 5000,
});
// El canal lento (polling) solo se prueba si el directo no entra varias veces seguidas, y desde ahí se sube
// al directo en cuanto se puede. Quedarse en él son miles de peticiones por minuto: en la nube, frena a toda la sala.
let misses = 0;
socket.on('connect_error', () => { socket.io.opts.transports = ++misses % 3 === 2 ? ['polling', 'websocket'] : ['websocket']; });
socket.on('connect', () => { misses = 0; socket.io.opts.transports = ['websocket']; });
const slowLink = () => socket.io.engine?.transport?.name === 'polling';

// Clock.now() da la hora del servidor. Se queda con la muestra de menor ida y vuelta de los últimos
// segundos, que es la que menos error tiene.
window.gamePaused = false;
const Clock = {
  offset: 0, rtt: null, last: null, synced: false, samples: [], timer: 0, burstTimers: [], every: 1000, back: 0, asked: 0, lastTx: 0, waiters: [], frozen: null, epoch: 0,
  now() { return this.frozen !== null ? this.frozen : performance.now() + this.offset; },
  clearBurst() { while (this.burstTimers.length) clearTimeout(this.burstTimers.pop()); },
  burst(n = 4, step = 65, jitter = 0) {
    this.clearBurst();
    const base = jitter ? Math.random() * jitter : 0;
    for (let i = 0; i < n; i++) this.burstTimers.push(setTimeout(() => this.sample(true), base + i * step));
  },
  snap(serverNow) {
    if (!Number.isFinite(serverNow)) return;
    this.epoch++;
    this.offset = serverNow - performance.now();
    this.samples = []; this.synced = true;
    if (this.frozen !== null) this.frozen = serverNow;
    this.burst(4, 65, 0);
  },
  setPaused(on, shift = 0, silent = false) {
    this.epoch++;
    if (on) {
      this.clearBurst();
      this.frozen = this.now();
      window.gamePaused = true;
      window.dispatchEvent(new CustomEvent('game:paused'));
    } else {
      if (this.frozen !== null) {
        this.offset = this.frozen - performance.now();
        this.samples = [];
        this.frozen = null;
      } else if (shift) {
        this.offset -= shift;
        this.samples = [];
      }
      window.gamePaused = false;
      if (!silent) window.dispatchEvent(new CustomEvent('game:resumed'));
      if (!silent) this.burst(3, 75, 55);
    }
  },
  clearWaiters() {
    while (this.waiters.length) this.waiters.pop().cancel();
  },
  whenSynced(fn) {
    if (this.synced || !socket.connected) return fn();
    let done = false;
    const go = () => { if (done) return; done = true; clearTimeout(t); fn(); };
    const t = setTimeout(go, 800);
    this.waiters.push({ go, cancel: () => { done = true; clearTimeout(t); } });
  },
  sample(force = false) {
    if (!socket.connected || (!force && document.hidden)) return;
    if (socket.io?.engine?.transport && socket.io.engine.transport.writable === false) return;
    const sent = performance.now();
    if (!force && (slowLink() || window.gamePaused) && sent - this.asked < 950) return;
    // Si el mando ya está enviando tráfico continuo (<90 ms), el WiFi sigue despierto: no hace falta inundar con 10 RPCs/s.
    if (!force && this.synced && this.samples.length >= 4 && sent - this.lastTx < 90 && sent - this.asked < 500) return;
    this.asked = sent;
    const ep = this.epoch;
    socket.volatile.emit('clock', this.synced ? sent + this.offset : null, this.last, server => {
      const back = performance.now(), rtt = back - sent;
      this.back = back; this.last = rtt;
      if (ep !== this.epoch) return;
      if (window.gamePaused) {
        if (this.frozen === null) this.frozen = server;
        this.synced = true;
        if (this.waiters.length) { const list = this.waiters.splice(0); list.forEach(w => w.go()); }
        return;
      }
      this.samples.push({ rtt, offset: server + rtt / 2 - back, at: back });
      while (this.samples.length > 4 && (this.samples.length > 32 || back - this.samples[0].at > 30000)) this.samples.shift();
      const best = [...this.samples].sort((a, b) => a.rtt - b.rtt).slice(0, Math.min(3, this.samples.length));
      const offsets = best.map(s => s.offset).sort((a, b) => a - b);
      const target = offsets[offsets.length >> 1];
      if (!this.synced || Math.abs(target - this.offset) > 60) this.offset = target;
      else this.offset += Math.max(-4, Math.min(4, target - this.offset)); // suaviza tirones por asimetría puntual de WiFi
      this.rtt = this.rtt === null ? rtt : this.rtt * 0.7 + rtt * 0.3; this.synced = true;
      if (this.waiters.length) { const list = this.waiters.splice(0); list.forEach(w => w.go()); }
    });
  },
  // Durante la partida el móvil habla 10 veces por segundo: así su WiFi no entra en ahorro de energía,
  // que es lo que más retraso mete en una red doméstica.
  pace(ms) { this.every = ms; clearInterval(this.timer); this.timer = setInterval(() => this.sample(), ms); this.sample(); },
};
// Una conexión puede quedarse muda sin cerrarse (al cambiar de WiFi a datos, por ejemplo) y el navegador tarda
// más de diez segundos en darse cuenta. Si nadie contesta en dos segundos de partida, se abre otra.
let lookedAt = 0;
setInterval(() => {
  const t = performance.now(), late = t - lookedAt > 800; lookedAt = t;
  if (!socket.connected || document.hidden || late || slowLink()) { Clock.back = t; return; }
  const eff = window.gamePaused ? 1000 : Clock.every;
  if (t - Clock.back > Math.max(4000, eff * 5)) { Clock.back = t; socket.io.engine?.close(); }
}, 250);
socket.on('disconnect', () => { Clock.clearBurst(); Clock.clearWaiters(); });
socket.on('connect', () => {
  Clock.clearBurst(); Clock.clearWaiters();
  Clock.epoch++;
  Clock.samples = []; Clock.synced = false; Clock.back = performance.now(); Clock.asked = 0;
  Clock.sample(true);
});
Clock.pace(1000);

// Al volver de segundo plano no esperamos al reintento automático.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (socket.connected) Clock.sample(); else if (socket.active) socket.connect();
});

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Cuenta atrás local hasta `startAt` (hora del servidor): todos empiezan a la vez aunque a unos les
// llegue el aviso más tarde que a otros. Devuelve una función para cancelarla.
function countdown(startAt, onTick, onGo, clock = () => Clock.now()) {
  let timer, dead = false, lastN = -1;
  const next = () => {
    if (dead) return;
    const left = startAt - clock();
    if (left <= 4) return onGo();
    if (window.gamePaused) {
      const nP = Math.ceil(left / 1000);
      if (nP !== lastN) { lastN = nP; onTick(nP); }
      addEventListener('game:resumed', next, { once: true });
      return;
    }
    const n = Math.ceil(left / 1000);
    if (n !== lastN) { lastN = n; onTick(n); }
    timer = setTimeout(next, Math.max(4, left - (n - 1) * 1000));
  };
  next();
  return () => { dead = true; clearTimeout(timer); removeEventListener('game:resumed', next); };
}

// Temporizadores conscientes de pausa global:
// - atServerTime: espera hasta una hora concreta del reloj del servidor.
// - afterGameMs: espera `ms` de tiempo de juego (se detiene al pausar y retoma lo restante al reanudar).
function atServerTime(targetMs, fn, clock = () => Clock.now()) {
  let timer = 0, dead = false;
  const cleanup = () => {
    dead = true;
    clearTimeout(timer); timer = 0;
    removeEventListener('game:paused', onPause);
    removeEventListener('game:resumed', arm);
  };
  const onPause = () => {
    if (dead) return;
    clearTimeout(timer); timer = 0;
  };
  const arm = () => {
    if (dead || window.gamePaused) return;
    clearTimeout(timer); timer = 0;
    const left = Math.max(0, targetMs - clock());
    timer = setTimeout(() => {
      timer = 0;
      if (dead || window.gamePaused) return;
      if (targetMs - clock() > 20) arm();
      else { cleanup(); fn(); }
    }, left);
  };
  addEventListener('game:paused', onPause);
  addEventListener('game:resumed', arm);
  arm();
  return cleanup;
}

function afterGameMs(ms, fn) {
  let left = Math.max(0, ms), fireAt = 0, timer = 0, dead = false, armed = false;
  const cleanup = () => {
    dead = true; armed = false;
    clearTimeout(timer); timer = 0;
    removeEventListener('game:paused', onPause);
    removeEventListener('game:resumed', arm);
  };
  const onPause = () => {
    if (dead || !armed) return;
    armed = false;
    left = Math.max(0, fireAt - performance.now());
    clearTimeout(timer); timer = 0;
  };
  const arm = () => {
    if (dead || window.gamePaused || armed) return;
    armed = true;
    fireAt = performance.now() + left;
    timer = setTimeout(() => {
      timer = 0; armed = false;
      if (dead) return;
      if (window.gamePaused) { left = Math.max(0, fireAt - performance.now()); return; }
      cleanup();
      fn();
    }, left);
  };
  addEventListener('game:paused', onPause);
  addEventListener('game:resumed', arm);
  arm();
  return cleanup;
}
