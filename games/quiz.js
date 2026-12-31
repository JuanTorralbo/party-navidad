// QUIZ: preguntas en la tele, respuestas en el móvil. Puntúa acertar y hacerlo rápido, contando la
// hora a la que se pulsó (no la de llegada). La nota del equipo es la MEDIA de sus jugadores.
const { now, pick, shuffle, stampOf, graceOf, roster, createMatch, mean, leader, plural, byTeams } = require('./util');
const PACKS = require('./quiz-preguntas');

const REVEAL_MS = 5500;

const ES_MIX = ['youtube_es', 'espana', 'tv_es', 'refranes', 'musica_es', 'pueblos_fiestas', 'espana_cotidiana'];

const meta = {
  id: 'quiz', name: 'Quiz', emoji: '🎓', minPlayers: 2, patient: true, mode: 'equipos',
  time: { label: 'Tiempo para contestar', def: 14, list: [[8, '8 s'], [14, '14 s'], [20, '20 s'], [30, '30 s']], short: 'Cada pregunta' }, rounds: { label: '¿Cuántas preguntas?', def: 8, list: [4, 8, 12, 16, 20, 30, 50], short: 'Preguntas' },
  description: 'Preguntas contrarreloj. Elige tema y demostrad quién sabe más.',
  instructions: [
    '📺 La pregunta sale en la tele y las respuestas, en tu móvil.',
    '⚡ Acertar rápido da más puntos, y encadenar aciertos suma racha.',
    '✂️ Comodín 50:50 (1 por partida): quita dos respuestas malas.',
    '🎲 Comodín ×2 Doble o nada (1 por partida): dobla tus puntos si aciertas, pero resta 250 si fallas.',
    '✌️ La última pregunta vale el doble.',
  ],
  choiceLabel: 'Elige tema',
  choices: [
    { id: 'mezcla', name: 'Mezcla de todo' },
    { id: 'solo_es', name: '🇪🇸 Especial España' },
    ...Object.entries(PACKS).map(([id, p]) => ({ id, name: p.name })),
  ],
};

// Elige preguntas que no hayan salido ya en esta sala mientras queden nuevas (sin desperdiciar las últimas sin usar).
function choose(room, packId, ROUNDS) {
  const used = (room.usedQuestions ||= new Set());
  const ids = packId === 'mezcla' ? Object.keys(PACKS) : packId === 'solo_es' ? ES_MIX.filter(k => Object.hasOwn(PACKS, k)) : [packId];
  const all = ids.flatMap(p => PACKS[p].items.map(item => ({ pack: p, item })));
  const fresh = all.filter(q => !used.has(q.item[0]));
  let pool;
  if (fresh.length >= ROUNDS) {
    pool = fresh;
  } else {
    // Primero usamos todas las no vistas; solo rellenamos el hueco con recicladas tras limpiar historial del pack.
    const freshSet = new Set(fresh.map(q => q.item[0]));
    all.forEach(q => used.delete(q.item[0]));
    const recycled = shuffle(all.filter(q => !freshSet.has(q.item[0]))).slice(0, Math.max(0, ROUNDS - fresh.length));
    pool = [...fresh, ...recycled];
  }
  // En la mezcla, una de cada tema antes de repetir tema.
  const deck = shuffle(pool), seen = {}, rank = new Map(deck.map(q => [q, (seen[q.pack] = (seen[q.pack] || 0) + 1)]));
  return deck.sort((a, b) => rank.get(a) - rank.get(b)).slice(0, ROUNDS).map(({ pack, item }) => {
    used.add(item[0]);
    const { name: topic, ask } = PACKS[pack];
    if (typeof item[1] === 'boolean') return { topic, text: item[0], big: '', options: ['Verdadero', 'Falso'], correct: item[1] ? 0 : 1, fact: item[2] || '', vf: true, video: null };
    const options = shuffle(item[1]);
    return { topic, text: ask || item[0], big: ask ? item[0] : '', options, correct: options.indexOf(item[1][0]), fact: item[2] || '', video: item[3] || null };
  });
}

function create(room, io, opts = {}) {
  const teams = byTeams(room, opts), ANSWER_MS = (opts.time || 14) * 1000, ANSWER_VF_MS = ANSWER_MS * 0.65;
  const m = createMatch(io);
  const chosenPack = opts?.choice === 'solo_es' || Object.hasOwn(PACKS, opts?.choice) ? opts.choice : 'mezcla';
  const questions = choose(room, chosenPack, opts.rounds || 8);
  const people = new Map(roster(room).map(p => [p.id, { ...p, points: 0, streak: 0, right: 0, answer: null, gained: 0, half: true, dbl: true, bet: false, hide: [] }]));
  let round = -1, openAt = 0, closeAt = 0, revealTimer = null, lastFastest = null, lastAllRight = false, lastNoneRight = false;

  const list = () => [...people.values()];
  const scores = () => teams && [0, 1].map(t => Math.round(mean(list().filter(p => p.team === t).map(p => p.points))));
  const base = () => ({ id: meta.id, startAt: m.startAt, phase: m.phase, total: questions.length, scores: scores() });

  function hostState() {
    const q = questions[round], s = { ...base(), people: list().map(({ id, name, team, look, color, points, gained, streak, bet }) => ({ id, name, team, look, color, points, gained, streak, bet })) };
    if (!q) return s;
    const showVid = q.video && (q.video.mode !== 'reveal' || m.phase === 'reveal') ? q.video : null;
    Object.assign(s, {
      round, topic: q.topic, text: q.text, big: q.big, options: q.options, openAt, closeAt,
      double: round === questions.length - 1,
      answered: list().filter(p => p.answer).map(p => p.id),
      bets: list().filter(p => p.bet).map(p => p.id),
      video: showVid,
    });
    if (m.phase === 'reveal') Object.assign(s, {
      correct: q.correct, fact: q.fact,
      votes: q.options.map((_, i) => list().filter(p => p.answer?.i === i).map(p => p.id)),
      fastest: lastFastest, allRight: lastAllRight, noneRight: lastNoneRight,
    });
    return s;
  }
  const forPlayer = p => {
    const q = questions[round];
    return { type: 'question', round, total: questions.length, text: q.text, big: q.big, options: q.options, openAt, closeAt, half: p.half, dbl: p.dbl, bet: p.bet, hide: p.hide };
  };
  const push = () => io.toHost('game:state', hostState());

  const instr = opts.choice === 'vf' ? meta.instructions.filter(l => !l.includes('50:50')) : meta.instructions;
  io.toHost('game:start', hostState());
  io.toPlayers('game:start', { id: meta.id, startAt: m.startAt, instructions: instr });
  m.after(m.startAt - now(), next);

  function next() {
    if (++round >= questions.length) return end();
    const q = questions[round];
    for (const p of list()) { p.answer = null; p.gained = 0; p.bet = false; p.hide = []; }
    lastFastest = null; lastAllRight = false; lastNoneRight = false;
    const liveVid = !!(q.video && q.video.mode !== 'reveal');
    openAt = now() + (liveVid ? 1800 : Math.min(3600, 1300 + (q.text.length + q.big.length) * 24)); // tiempo para leerla
    closeAt = openAt + (q.vf ? ANSWER_VF_MS : liveVid ? ANSWER_MS + 4000 : ANSWER_MS);
    m.phase = 'question';
    push(); for (const p of list()) io.toPlayer(p.id, 'game:event', forPlayer(p));
    const r = round, span = Math.max(1200, closeAt - openAt);
    for (const p of list()) if (p.bot) m.after(openAt - now() + Math.min(span - 450, 700 + Math.random() * span * 0.65), () => {
      if (m.phase === 'question' && round === r && people.has(p.id)) {
        const rightProb = q.options.length === 2 ? 0.34 : 0.55; // misma precisión neta (~66%) en V/F y 4 opciones
        answer(p, Math.random() < rightProb ? q.correct : Math.random() * q.options.length | 0, now());
      }
    });
    revealTimer = m.after(closeAt - now() + Math.max(60, ...list().map(p => graceOf(room.players.get(p.id)))), reveal);
  }

  function answer(p, i, at) {
    const q = questions[round];
    if (m.phase !== 'question' || p.answer || !Number.isInteger(i) || i < 0 || i >= q.options.length || p.hide.includes(i) || at < openAt - 30 || at > closeAt) return;
    p.answer = { i, at };
    io.toHost('game:event', { type: 'answered', id: p.id });
    checkAll();
  }
  function half(p, at = now()) {
    const q = questions[round];
    if (m.phase !== 'question' || !p.half || p.answer || q.options.length < 4 || at < openAt - 250 || at > closeAt) return;
    p.half = false; p.hide = shuffle(q.options.map((_, i) => i).filter(i => i !== q.correct)).slice(0, 2);
    io.toPlayer(p.id, 'game:event', { type: 'half', hide: p.hide });
  }
  function bet(p, at = now()) {
    if (m.phase !== 'question' || !p.dbl || p.bet || p.answer || at < openAt - 250 || at > closeAt) return;
    p.dbl = false; p.bet = true;
    io.toPlayer(p.id, 'game:event', { type: 'bet', on: true });
    io.toHost('game:event', { type: 'bet', id: p.id });
  }
  function checkAll() {
    if (m.phase !== 'question' || now() < openAt - 30 || !list().some(p => p.answer)) return;
    const waiting = list().some(p => !p.answer && (p.missed || 0) < 2 && room.players.get(p.id)?.connected); // a quien lleva dos sin contestar no se le espera
    if (!waiting) { m.cancel(revealTimer); revealTimer = m.after(Math.max(500, openAt - now() + 500), reveal); }
  }

  function reveal() {
    const q = questions[round], times = round === questions.length - 1 ? 2 : 1;
    m.phase = 'reveal';
    let bestSpeed = null, rightCount = 0;
    for (const p of list()) {
      const ok = p.answer?.i === q.correct;
      p.missed = p.answer ? 0 : (p.missed || 0) + 1;
      p.streak = ok ? p.streak + 1 : 0;
      if (ok) {
        rightCount++;
        p.right++;
        const dt = Math.max(80, p.answer.at - openAt);
        if (!bestSpeed || dt < bestSpeed.ms) bestSpeed = { id: p.id, name: p.name, ms: Math.round(dt) };
        const speed = 1 - Math.max(0, p.answer.at - openAt) / (closeAt - openAt);
        const mult = times * (p.bet ? 2 : 1);
        p.gained = mult * Math.round(500 + 500 * speed + Math.min(200, (p.streak - 1) * 100));
        p.points += p.gained;
      } else if (p.bet) {
        const lost = Math.min(p.points, 250);
        p.points -= lost;
        p.gained = -lost;
      }
    }
    lastFastest = bestSpeed;
    lastAllRight = list().length >= 2 && rightCount === list().length;
    lastNoneRight = rightCount === 0 && list().some(p => p.answer);
    push();
    const order = list().sort((a, b) => b.points - a.points);
    for (const p of list()) io.toPlayer(p.id, 'game:event', {
      type: 'reveal', correct: q.correct, mine: p.answer?.i ?? null, gained: p.gained, points: p.points,
      streak: p.streak, bet: p.bet, fastest: lastFastest?.id === p.id,
      rank: order.findIndex(o => o.points === p.points) + 1, of: order.length,
    });
    m.after(REVEAL_MS + (q.video ? 2200 : q.fact ? 1500 : 0), next);
  }

  function end() {
    const best = list().sort((a, b) => b.points - a.points)[0];
    m.phase = 'done'; push();
    m.finish(teams ? leader(scores()) : null, { teams, sides: scores(), host: base(), people, scoreOf: p => p.points, note: best?.points ? `${best.name}, ${plural(best.right, 'acierto', 'aciertos')} y ${best.points} puntos` : '', noteFor: id => { const p = people.get(id); return `${plural(p.right, 'acierto', 'aciertos')}, ${p.points} puntos`; } });
  }

  return {
    input(id, data) {
      const p = people.get(id);
      if (p && data?.type === 'answer') answer(p, data.i, stampOf(room.players.get(id), data.t));
      else if (p && data?.type === 'half') half(p, data.t != null ? stampOf(room.players.get(id), data.t) : now());
      else if (p && data?.type === 'bet') bet(p, data.t != null ? stampOf(room.players.get(id), data.t) : now());
    },
    hostState,
    playerState: id => people.has(id) && !['finished', 'done'].includes(m.phase)
      ? { id: meta.id, startAt: m.startAt, instructions: instr, round, current: m.phase === 'question' && !people.get(id).answer ? forPlayer(people.get(id)) : null } : null,
    offline: checkAll,
    leave(id) {
      const p = people.get(id);
      if (!p || m.phase === 'finished' || m.phase === 'done') return;
      people.delete(id);
      if (teams ? [0, 1].some(t => !list().some(o => o.team === t)) : people.size < 2) {
        if (round < 0 || m.phase === 'countdown') { m.stop(); io.end(null); return; }
        return m.finish(teams ? 1 - p.team : null, { teams, sides: scores(), host: base(), people, scoreOf: p => p.points, noteFor: () => 'Los demás se han ido' });
      }
      push();
      checkAll();
    },
    stop: m.stop,
  };
}

module.exports = { meta, create };
