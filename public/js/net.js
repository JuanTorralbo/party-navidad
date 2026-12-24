// Conexión compartida por la tele y los mandos: WebSocket directo + reloj sincronizado.
// Se conecta al final de host.js / controller.js, cuando ya hay quien escuche: si no, en una carga
// lenta el aviso de conexión podía llegar antes y perderse.
const MINI = new URLSearchParams(location.search).get('mini') || '', MINI_ME = new URLSearchParams(location.search).get('me'); // la pantalla grande, metida en un móvil
const socket = io({
  autoConnect: false,
  transports: ['websocket', 'polling'], tryAllTransports: true, // sin pasar antes por polling
  reconnectionDelay: 250, reconnectionDelayMax: 1500, timeout: 5000,
});

// Clock.now() da la hora del servidor. Se queda con la muestra de menor ida y vuelta de los últimos
// segundos, que es la que menos error tiene.
const Clock = {
  offset: 0, rtt: null, last: null, synced: false, samples: [], timer: 0,
  now() { return performance.now() + this.offset; },
  sample() {
    if (!socket.connected) return;
    const sent = performance.now();
    socket.volatile.emit('clock', this.synced ? sent + this.offset : null, this.last, server => {
      const back = performance.now(), rtt = back - sent;
      this.last = rtt;
      this.samples.push({ rtt, offset: server + rtt / 2 - back, at: back });
      while (this.samples.length > 8 && back - this.samples[0].at > 12000) this.samples.shift();
      const best = this.samples.reduce((a, b) => (b.rtt < a.rtt ? b : a));
      this.offset = best.offset; this.rtt = this.rtt === null ? rtt : this.rtt * 0.7 + rtt * 0.3; this.synced = true;
    });
  },
  // Durante la partida el móvil habla 10 veces por segundo: así su WiFi no entra en ahorro de energía,
  // que es lo que más retraso mete en una red doméstica.
  pace(ms) { clearInterval(this.timer); this.timer = setInterval(() => this.sample(), ms); this.sample(); },
};
socket.on('connect', () => {
  Clock.samples = []; Clock.synced = false;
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
