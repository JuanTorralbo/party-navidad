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
const Clock = {
  offset: 0, rtt: null, last: null, synced: false, samples: [], timer: 0, every: 1000, back: 0, asked: 0,
  now() { return performance.now() + this.offset; },
  sample() {
    if (!socket.connected) return;
    const sent = performance.now(); if (slowLink() && sent - this.asked < 900) return; this.asked = sent;
    socket.volatile.emit('clock', this.synced ? sent + this.offset : null, this.last, server => {
      const back = performance.now(), rtt = back - sent;
      this.last = rtt; this.back = back;
      this.samples.push({ rtt, offset: server + rtt / 2 - back, at: back });
      while (this.samples.length > 8 && back - this.samples[0].at > 12000) this.samples.shift();
      const best = this.samples.reduce((a, b) => (b.rtt < a.rtt ? b : a));
      this.offset = best.offset; this.rtt = this.rtt === null ? rtt : this.rtt * 0.7 + rtt * 0.3; this.synced = true;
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
  if (t - Clock.back > Math.max(2000, Clock.every * 4)) { Clock.back = t; socket.io.engine?.close(); }
}, 250);
socket.on('connect', () => {
  Clock.samples = []; Clock.synced = false; Clock.back = performance.now();
  for (let i = 0; i < 6; i++) setTimeout(() => Clock.sample(), i * 60);
});
Clock.pace(1000);

// Al volver de segundo plano no esperamos al reintento automático.
addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (socket.connected) Clock.sample(); else if (socket.active) socket.connect();
});

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Cuenta atrás local hasta `startAt` (hora del servidor): todos empiezan a la vez aunque a unos les
// llegue el aviso más tarde que a otros. Devuelve una función para cancelarla.
function countdown(startAt, onTick, onGo, clock = () => Clock.now()) {
  let timer;
  const next = () => {
    const left = startAt - clock();
    if (left <= 4) return onGo();
    const n = Math.ceil(left / 1000);
    onTick(n);
    timer = setTimeout(next, Math.max(4, left - (n - 1) * 1000));
  };
  next();
  return () => clearTimeout(timer);
}
