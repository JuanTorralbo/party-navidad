// BINGO de 90 bolas (2 a 16 jugadores), cada cual para sí o por equipos. Cada persona tiene su cartón en
// el móvil, tacha los números que salen y canta. Hay tres premios: línea, doble línea y bingo.
const { now, shuffle, roster, createMatch, coalesce, leader, plural, byTeams, teamTotals } = require('./util');

const FAST_FROM = 12; // las primeras bolas salen más despacio
const ROLL_MS = 700;    // lo que rueda la bola en la tele antes de enseñar el número (a la vez en todos)
const CLAIM_MS = 900;   // si dos cantan casi a la vez, el premio es de los dos: que no decida la WiFi
const SHOW_MS = 3600;   // pausa para celebrar cada premio
const LAST_MS = 12000;  // con las 90 fuera, lo que se espera a que alguien cante
const PRIZES = [{ id: 'linea', name: 'Línea', rows: 1, points: 20 }, { id: 'doble', name: 'Doble línea', rows: 2, points: 30 }, { id: 'bingo', name: 'Bingo', rows: 3, points: 100 }];

const meta = {
  id: 'bingo', name: 'Bingo', emoji: '🎱', minPlayers: 2, patient: true, maxPlayers: 16, free: true, mode: 'solo',
  time: { label: 'Tiempo entre bola y bola', def: 3, list: [[2, '2 s'], [3, '3 s'], [4, '4 s'], [6, '6 s']], short: 'Cada bola' }, rounds: { label: '¿Cuántas partidas?', def: 1, list: [1, 2, 3, 5, 7, 10], series: true },
  description: 'Cada uno con su cartón en el móvil. ¡Línea y bingo!',
  instructions: [
    '🎟️ Tienes un cartón de 15 números en tu móvil.',
    '🔢 Cuando salga una bola tuya, tócala para tacharla. Si se te pasa, puedes tacharla después.',
    '📣 ¿Fila completa? Pulsa «¡LÍNEA!» antes que nadie. Luego se juega la doble línea y el BINGO.',
    '🤝 Si dos cantáis a la vez, el premio es para los dos.',
    '🏆 Línea: 20 puntos. Doble línea: 30. Bingo: 100, y se acaba la partida.',
  ],
};

// Cartón clásico: 3 filas de 5 números, de decenas distintas dentro de cada fila, y todas las decenas usadas.
function newCard() {
  for (;;) {
    const cols = [0, 1, 2].map(() => shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, 5).sort((a, b) => a - b));
    if (new Set(cols.flat()).size < 9) continue;
    const rows = [[], [], []];
    for (let c = 0; c < 9; c++) {
      const who = [0, 1, 2].filter(r => cols[r].includes(c)), from = c ? c * 10 : 1, to = c === 8 ? 90 : c * 10 + 9;
      const nums = shuffle(Array.from({ length: to - from + 1 }, (_, i) => from + i)).slice(0, who.length).sort((a, b) => a - b);
      who.forEach((r, i) => rows[r].push(nums[i]));
    }
    return rows;
  }
}

function create(room, io, opts = {}) {
  const m = createMatch(io), teams = byTeams(room, opts), BALL_MS = (opts.time || 3) * 1000, FAST_MS = Math.max(1700, BALL_MS * 0.75);
  const people = new Map(roster(room).map(p => [p.id, { ...p, card: newCard(), marks: new Set(), points: 0, won: [] }]));
  const list = () => [...people.values()];
  const order = shuffle(Array.from({ length: 90 }, (_, i) => i + 1)), balls = [], out = new Set();
  let stage = 0, showAt = 0, drawTimer = null, claims = null, winners = null, paused = false, pausedUntil = 0;

  const rowLeft = p => p.card.map(r => r.filter(n => !p.marks.has(n)).length);
  const rowsDone = p => rowLeft(p).filter(n => !n).length;
  const need = p => rowLeft(p).sort((a, b) => a - b).slice(0, (PRIZES[stage] || PRIZES[2]).rows).reduce((a, b) => a + b, 0); // cuántos le faltan para el premio en juego
  const scores = () => (teams ? teamTotals(list(), p => p.points) : null);

  const common = () => ({ id: meta.id, phase: m.phase, startAt: m.startAt, teams, balls, showAt, stage, prizes: PRIZES, winners, pausedUntil: paused ? pausedUntil : 0 });
  const hostState = () => ({ ...common(), scores: scores(), people: list().map(p => ({ id: p.id, name: p.name, look: p.look, color: p.color, team: p.team, bot: p.bot, points: p.points, need: need(p), dots: p.card.map(r => r.map(n => (p.marks.has(n) ? 1 : 0))) })) });
  const forPlayer = p => ({ ...common(), instructions: meta.instructions, card: p.card, marks: [...p.marks], points: p.points });
  const push = coalesce(() => io.toHost('game:state', hostState()), 120);

  io.toHost('game:start', hostState());
  for (const p of list()) io.toPlayer(p.id, 'game:start', forPlayer(p));
  m.after(m.startAt - now(), () => { m.phase = 'playing'; push(); draw(); });

  function draw() {
    if (m.phase !== 'playing' || paused) return;
    if (balls.length >= order.length) {
      for (const p of list()) if (p.bot && ready(p)) m.after(900 + Math.random() * 1700, () => claim(p));
      drawTimer = m.after(LAST_MS, finish);
      return;
    }
    const n = order[balls.length]; balls.push(n); out.add(n); showAt = now() + ROLL_MS;
    const e = { type: 'ball', n, i: balls.length, showAt };
    io.toHost('game:event', e); io.toPlayers('game:event', e);
    for (const p of list()) if (p.bot) m.after(ROLL_MS + 500 + Math.random() * 1100, () => { if (people.has(p.id)) { mark(p, n); if (ready(p)) m.after(900 + Math.random() * 1700, () => claim(p)); } });
    drawTimer = m.after(balls.length < FAST_FROM ? BALL_MS : FAST_MS, draw);
  }

  function mark(p, n) {
    if (m.phase !== 'playing' || !out.has(n) || p.marks.has(n) || !p.card.some(r => r.includes(n))) return;
    p.marks.add(n); push();
  }
  const ready = p => stage < PRIZES.length && rowsDone(p) >= PRIZES[stage].rows;

  // El primero que canta para el bombo; quien cante en el siguiente suspiro, comparte premio.
  function claim(p) {
    if (m.phase !== 'playing' || !people.has(p.id) || !ready(p) || claims?.includes(p) || (paused && !claims)) return;
    if (claims) { claims.push(p); return; }
    claims = [p]; paused = true; m.cancel(drawTimer);
    m.after(CLAIM_MS, award);
  }
  function award() {
    const prize = PRIZES[stage], who = claims.filter(p => people.has(p.id)); claims = null;
    if (!who.length) { paused = false; pausedUntil = 0; return draw(); }
    who.forEach(p => { p.points += prize.points; p.won.push(prize.name); });
    winners = { prize: prize.id, name: prize.name, points: prize.points, ids: who.map(p => p.id), names: who.map(p => p.name) };
    stage++;
    pausedUntil = now() + SHOW_MS;
    const e = { type: 'prize', ...winners, stage, pausedUntil };
    io.toHost('game:event', { ...e, scores: scores() });
    for (const p of list()) io.toPlayer(p.id, 'game:event', { ...e, mine: who.includes(p), total: p.points });
    push.flush();
    m.after(SHOW_MS, () => { winners = null; pausedUntil = 0; if (stage >= PRIZES.length) return finish(); paused = false; push(); draw(); });
  }

  function finish(winnerOverride) {
    push.cancel();
    const best = [...list()].sort((a, b) => b.points - a.points || b.marks.size - a.marks.size)[0];
    const winner = winnerOverride !== undefined ? winnerOverride : (teams ? leader(scores()) : null);
    m.finish(winner, {
      free: !teams, host: hostState(), people, scoreOf: p => p.points * 10 + p.marks.size, ptsOf: p => p.points,
      note: best?.points ? `${best.name}: ${best.won.join(', ').toLowerCase()}` : '',
      noteFor: id => { const p = people.get(id); return p.won.length ? `Has cantado: ${p.won.join(', ').toLowerCase()}` : `Tachaste ${plural(p.marks.size, 'número', 'números')} de 15`; },
    });
  }

  return {
    input(id, data) {
      const p = people.get(id); if (!p || m.phase !== 'playing') return;
      if (data.type === 'mark') mark(p, data.n);
      else if (data.type === 'claim') claim(p);
    },
    hostState,
    playerState: id => (people.has(id) && m.phase !== 'finished' ? forPlayer(people.get(id)) : null),
    leave(id) {
      if (!people.delete(id) || m.phase === 'finished') return;
      if (people.size < 2) return m.phase === 'playing' ? finish() : (push.cancel(), m.stop(), io.end(null));
      if (teams && [0, 1].some(t => !list().some(o => o.team === t))) return m.phase === 'playing' ? finish(list()[0]?.team ?? null) : (push.cancel(), m.stop(), io.end(null));
      push();
    },
    stop() { push.cancel(); m.stop(); },
    test: { people, balls, order }, // para las pruebas
  };
}

module.exports = { meta, create, newCard };
