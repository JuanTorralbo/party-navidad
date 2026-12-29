// AJUSTAR LA TELE (no sale en el selector): la tele marca un ritmo y alguien lo sigue con el móvil.
// La diferencia entre el golpe exacto y el toque es lo que tarda la tele en enseñar la imagen; la
// tele la usa después para dibujar el futuro y que todo se vea a tiempo.
const { now, stampOf, createMatch, clamp } = require('./util');

const BEATS = 14, EVERY_MS = 750, SKIP = 3, NEEDED = 6;

const meta = {
  id: 'calibrar', name: 'Ajustar la tele', emoji: '🎯', minPlayers: 1, solo: true, hidden: true,
  description: 'Mide el retraso de la tele.',
  instructions: ['👀 Mira la tele, no el móvil.', '🎯 Toca justo cuando el anillo se cierre sobre la estrella.'],
};

function create(room, io) {
  const m = createMatch(io), taps = [], seen = new Set();
  const beats = Array.from({ length: BEATS }, (_, i) => m.startAt + (i + 1) * EVERY_MS);
  const state = () => ({ id: meta.id, startAt: m.startAt, phase: m.phase, beats, taps: taps.length });
  io.toHost('game:start', state());
  io.toPlayers('game:start', { id: meta.id, startAt: m.startAt, instructions: meta.instructions });
  m.after(m.startAt - now(), () => { m.phase = 'playing'; });
  m.after(beats.at(-1) + 600 - now(), () => {
    const good = taps.filter(t => t.beat >= SKIP).map(t => t.off).sort((a, b) => a - b);
    const lag = good.length >= NEEDED ? Math.round(clamp(good[good.length >> 1], 0, 250)) : null;
    m.phase = 'finished';
    io._onFinish?.();
    io.toHost('game:over', { lag }); io.toPlayers('game:over', { won: null, title: lag === null ? 'Pocos toques' : '¡Listo!', note: lag === null ? 'Repetidlo tocando en cada golpe' : `Retraso de la tele: ${lag} ms` });
    m.after(3500, () => { m.stop(); io.end(null); });
  });
  return {
    input(id, data) {
      if (m.phase !== 'playing' || data?.type !== 'tap') return;
      const t = stampOf(room.players.get(id), data.t), beat = clamp(Math.round((t - 60 - beats[0]) / EVERY_MS), 0, BEATS - 1), off = t - beats[beat];
      const key = `${id}:${beat}`;
      if (Math.abs(off) > 350 || seen.has(key)) return;
      seen.add(key);
      taps.push({ beat, off });
      io.toHost('game:event', { type: 'tap', t });
    },
    hostState: state,
    playerState: () => (m.phase === 'finished' ? null : { id: meta.id, startAt: m.startAt, instructions: meta.instructions }),
    leave() {},
    stop: m.stop,
  };
}

module.exports = { meta, create };
