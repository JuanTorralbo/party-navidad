// ¿QUÉ SOY YO?: cada turno una persona tiene una tarjeta secreta que todos ven en su móvil menos ella.
// El adivinador hace preguntas en voz alta al salón; los demás responden al instante con SÍ / NO / A VECES /
// 🔥 ¡CALIENTE! desde su móvil. Puede pedir hasta 3 pistas, escribir su respuesta o acertarla en voz alta.
const { now, clamp, pick, shuffle, roster, createMatch, mean, leader, plural, byTeams } = require('./util');
const { check } = require('./dibuja');
const PACKS = require('./que-soy-tarjetas');

const REVEAL_MS = 5600;
const CLUE_CD_MS = 2800; // evita quemar 2 pistas por doble toque accidental
const ANS_CD_MS = 320;
const MAX_CLUES = 3;
const VALID_ANS = new Set(['yes', 'no', 'maybe', 'hot']);

const meta = {
  id: 'que-soy', name: '¿Qué soy yo?', emoji: '🏷️', minPlayers: 2, maxPlayers: 16, patient: true, mode: 'solo', dots: true,
  time: { label: 'Tiempo por turno', def: 60, list: [[45, '45 s'], [60, '1 min'], [90, '1 min y medio'], [120, '2 min']], short: 'Turno' },
  rounds: { label: '¿Cuántos turnos?', def: 0, list: [[0, 'Según cuántos seáis'], [4, '4 turnos'], [6, '6 turnos'], [8, '8 turnos'], [12, '12 turnos']], short: 'Turnos' },
  description: 'Todos ven qué eres menos tú. Pregunta al salón y adivina tu tarjeta secreta.',
  instructions: [
    '🏷️ Cada turno una persona tiene una tarjeta secreta: todos la ven en su móvil menos ella.',
    '🗣️ Quien adivina hace preguntas en voz alta al salón («¿Soy un animal?», «¿Soy comida?»…).',
    '✅ Los demás responden al instante desde su móvil: SÍ, NO, A VECES o 🔥 ¡CALIENTE!',
    '💡 Si te atascas, puedes pedir hasta 3 pistas (cada pista resta algo de bono).',
    '🎯 Acierta escribiéndolo en tu móvil o dilo en voz alta para que el salón lo confirme.',
  ],
  choiceLabel: 'Elige categoría',
  choices: [{ id: 'mezcla', name: 'Mezcla de todo' }, ...Object.entries(PACKS).map(([id, p]) => ({ id, name: p.name }))],
};

function create(room, io, opts = {}) {
  const m = createMatch(io), teams = byTeams(room, opts);
  const TURN_MS = (opts.time || 60) * 1000;
  const packIds = Object.hasOwn(PACKS, opts?.choice) ? [opts.choice] : Object.keys(PACKS);
  const people = new Map(roster(room).map(p => [p.id, {
    ...p, points: 0, gained: 0, solved: 0, helped: 0, lastAnsAt: 0, turnHelped: false,
  }]));
  const list = () => [...people.values()];
  const sides = () => [0, 1].map(t => list().filter(p => p.team === t));
  const scores = () => teams && [0, 1].map(t => Math.round(mean(list().filter(p => p.team === t).map(p => p.points))));

  // Cola de turnos: todos adivinan el mismo número de veces; por equipos se alternan rojo y verde.
  const queues = teams ? sides().map(s => shuffle(s.map(p => p.id))) : [shuffle(list().map(p => p.id))];
  const n0 = people.size;
  const totalTurns = opts.rounds || Math.max(n0, n0 <= 2 ? 4 : n0 <= 3 ? 6 : Math.min(12, n0));
  const firstTeam = Math.random() < 0.5 ? 0 : 1;
  const used = (room.usedWhoAmI ||= new Set());

  let round = -1, guesserId = null, packId = '', card = null;
  let cluesShown = 0, lastClueAt = 0, startsAt = 0, endsAt = 0;
  let answers = [], attempts = [], confirms = new Set(), outcome = null;
  let roundTimers = [];
  const clearTimers = () => { roundTimers.forEach(t => m.cancel(t)); roundTimers = []; };
  const later = (ms, fn) => { const t = m.after(ms, fn); roundTimers.push(t); return t; };

  const onlineOtherHumans = () => list().filter(p => p.id !== guesserId && !p.bot && room.players.get(p.id)?.connected !== false);
  const needConfirms = () => Math.max(1, Math.ceil(onlineOtherHumans().length / 2));

  function pickCard() {
    const pid = pick(packIds);
    const all = PACKS[pid].cards;
    let fresh = all.filter(c => !used.has(c.word));
    if (!fresh.length) { all.forEach(c => used.delete(c.word)); fresh = all; }
    const chosen = pick(fresh);
    used.add(chosen.word);
    return { pid, chosen };
  }

  function hostState(done = m.phase === 'finished') {
    const rev = m.phase === 'reveal' || done;
    return {
      id: meta.id, startAt: m.startAt, phase: done ? 'finished' : m.phase,
      round, total: totalTurns, guesser: guesserId,
      category: packId ? PACKS[packId].name : '', categoryEmoji: packId ? PACKS[packId].emoji : '🏷️',
      clues: card ? card.clues.slice(0, cluesShown) : [],
      cluesLeft: card ? Math.max(0, Math.min(MAX_CLUES, card.clues.length) - cluesShown) : 0,
      card: rev && card ? { word: card.word, emoji: card.emoji } : null, // ¡NUNCA se filtra antes de revelar!
      answers: answers.slice(-10),
      attempts: attempts.slice(-6),
      confirms: confirms.size, needConfirms: needConfirms(),
      outcome, startsAt, endsAt, totalMs: TURN_MS,
      scores: scores(), teams,
      people: list().map(({ id, name, look, color, team, points, gained, solved }) => ({ id, name, look, color, team, points, gained, solved })),
    };
  }

  function forPlayer(p) {
    const isGuesser = p.id === guesserId;
    const rev = m.phase === 'reveal' || m.phase === 'finished';
    const showSecret = !!card && (!isGuesser || rev);
    return {
      type: 'state', phase: m.phase, round, total: totalTurns,
      guesser: guesserId, guesserName: people.get(guesserId)?.name || '',
      isGuesser, category: packId ? PACKS[packId].name : '',
      clues: card ? card.clues.slice(0, cluesShown) : [],
      cluesLeft: card ? Math.max(0, Math.min(MAX_CLUES, card.clues.length) - cluesShown) : 0,
      card: showSecret ? { word: card.word, emoji: card.emoji } : null,
      answers: answers.slice(-8),
      attempts: attempts.slice(-5),
      confirmed: confirms.has(p.id), confirms: confirms.size, needConfirms: needConfirms(),
      outcome, startsAt, endsAt, totalMs: TURN_MS,
      points: p.points, gained: p.gained,
    };
  }

  const sync = () => {
    io.toHost('game:state', hostState());
    for (const p of list()) io.toPlayer(p.id, 'game:event', forPlayer(p));
  };

  io.toHost('game:start', hostState());
  io.toPlayers('game:start', { id: meta.id, startAt: m.startAt, instructions: meta.instructions });
  m.after(m.startAt - now(), nextTurn);

  function pickNextGuesser() {
    const q = queues[(firstTeam + round) % queues.length].filter(id => people.has(id));
    if (!q.length) return null;
    let id = q.shift(); q.push(id);
    // Salta desconectados si hay alguien conectado en esa cola
    for (let k = 0; k < q.length && !people.get(id)?.bot && room.players.get(id)?.connected === false; k++) {
      id = q.shift(); q.push(id);
    }
    queues[(firstTeam + round) % queues.length] = q;
    return id;
  }

  function nextTurn() {
    clearTimers();
    if (++round >= totalTurns) return finish();
    guesserId = pickNextGuesser();
    if (!guesserId) return finish();
    const { pid, chosen } = pickCard();
    packId = pid; card = chosen;
    cluesShown = 0; lastClueAt = 0; answers = []; attempts = []; confirms = new Set(); outcome = null;
    for (const p of list()) { p.gained = 0; p.turnHelped = false; }
    startsAt = now(); endsAt = startsAt + TURN_MS;
    m.phase = 'turn';
    sync();
    later(TURN_MS, () => reveal('timeout'));

    const g = people.get(guesserId);
    if (g?.bot) scheduleBotGuesser(g);
  }

  function scheduleBotGuesser(bot) {
    const myRound = round;
    const wrongPool = PACKS[packId].cards.filter(c => c.word !== card.word);
    // El bot pide 1-2 pistas, prueba 1-2 opciones de la misma categoría y tiene ~70% de acierto
    later(Math.min(TURN_MS * 0.22, 7000 + Math.random() * 4000), () => {
      if (m.phase === 'turn' && round === myRound && guesserId === bot.id) askClue(bot);
    });
    later(Math.min(TURN_MS * 0.42, 13000 + Math.random() * 6000), () => {
      if (m.phase === 'turn' && round === myRound && guesserId === bot.id && wrongPool.length) {
        submitGuess(bot, pick(wrongPool).word);
      }
    });
    later(Math.min(TURN_MS * 0.62, 20000 + Math.random() * 6000), () => {
      if (m.phase === 'turn' && round === myRound && guesserId === bot.id) askClue(bot);
    });
    if (Math.random() < 0.72) {
      later(Math.min(TURN_MS * 0.82, 27000 + Math.random() * 8000), () => {
        if (m.phase === 'turn' && round === myRound && guesserId === bot.id) submitGuess(bot, card.word);
      });
    }
  }

  function botAudienceReact(v) {
    const bots = list().filter(p => p.bot && p.id !== guesserId);
    if (!bots.length) return;
    const b = pick(bots);
    later(450 + Math.random() * 650, () => {
      if (m.phase === 'turn' && people.has(b.id) && b.id !== guesserId) answerFromAudience(b, v);
    });
  }

  function askClue(p) {
    if (m.phase !== 'turn' || p.id !== guesserId || !card) return;
    const t = now();
    if (cluesShown >= Math.min(MAX_CLUES, card.clues.length)) return;
    if (!p.bot && t - lastClueAt < CLUE_CD_MS) return;
    lastClueAt = t;
    cluesShown++;
    const text = card.clues[cluesShown - 1];
    io.toHost('game:event', { type: 'clue', n: cluesShown, text });
    io.toPlayers('game:event', { type: 'clue', n: cluesShown, text });
    sync();
  }

  function answerFromAudience(p, v) {
    if (m.phase !== 'turn' || p.id === guesserId || !VALID_ANS.has(v)) return;
    const t = now();
    if (!p.bot && t - p.lastAnsAt < ANS_CD_MS) return;
    p.lastAnsAt = t;
    p.turnHelped = true;
    const item = { id: p.id, name: p.name, look: p.look, color: p.color, v, at: t };
    answers.push(item);
    if (answers.length > 16) answers.shift();
    io.toHost('game:event', { type: 'ans', item });
    if (guesserId) io.toPlayer(guesserId, 'game:event', { type: 'ans', item });
  }

  function toggleConfirm(p) {
    if (m.phase !== 'turn' || p.id === guesserId) return;
    if (confirms.has(p.id)) confirms.delete(p.id); else { confirms.add(p.id); p.turnHelped = true; }
    if (confirms.size >= needConfirms()) return solved(people.get(guesserId), 'voice', card.word);
    sync();
  }

  function submitGuess(p, raw) {
    if (m.phase !== 'turn' || p.id !== guesserId || !card) return;
    const said = String(raw || '').trim().slice(0, 36);
    if (!said) return;
    const accepted = [card.word, ...(card.aliases || [])];
    const verdict = check(said, accepted);
    if (verdict === 'yes') return solved(p, 'text', said);
    const close = verdict === 'close';
    const entry = { text: said, close, at: now() };
    attempts.push(entry);
    if (attempts.length > 10) attempts.shift();
    io.toHost('game:event', { type: 'attempt', ...entry });
    io.toPlayer(p.id, 'game:event', { type: 'attempt', ...entry });
    if (close) botAudienceReact('hot');
    else if (Math.random() < 0.65) botAudienceReact('no');
  }

  function solved(g, how, said = '') {
    if (m.phase !== 'turn' || !g) return;
    clearTimers();
    const k = clamp((endsAt - now()) / TURN_MS, 0, 1);
    const gain = Math.max(200, Math.round(400 + 450 * k - cluesShown * 90));
    g.points += gain; g.gained = gain; g.solved++;
    for (const o of list()) {
      if (o.id !== g.id && o.turnHelped && (!teams || o.team === g.team)) {
        o.points += 60; o.gained = 60; o.helped++;
      }
    }
    outcome = { won: true, how, by: g.id, name: g.name, said: said || card.word, gained: gain, clues: cluesShown };
    m.phase = 'reveal'; startsAt = now(); endsAt = startsAt + REVEAL_MS;
    io.toHost('game:event', { type: 'solved', ...outcome, card: { word: card.word, emoji: card.emoji } });
    sync();
    later(REVEAL_MS, nextTurn);
  }

  function reveal(how) {
    if (m.phase !== 'turn') return;
    clearTimers();
    const g = people.get(guesserId);
    outcome = { won: false, how, by: guesserId, name: g?.name || '', gained: 0, clues: cluesShown };
    m.phase = 'reveal'; startsAt = now(); endsAt = startsAt + REVEAL_MS;
    io.toHost('game:event', { type: 'miss', ...outcome, card: { word: card.word, emoji: card.emoji } });
    sync();
    later(REVEAL_MS, nextTurn);
  }

  function finish(winOverride) {
    if (m.phase === 'finished') return;
    clearTimers();
    const best = [...list()].sort((a, b) => b.points - a.points)[0];
    const winner = winOverride !== undefined ? winOverride : (teams ? leader(scores()) : null);
    m.finish(winner, {
      teams, sides: scores(), host: hostState(true), people,
      scoreOf: p => p.points,
      note: best?.solved ? `${best.name} acertó ${plural(best.solved, 'tarjeta', 'tarjetas')}` : '',
      noteFor: id => { const p = people.get(id); return `${plural(p.solved, 'acierto', 'aciertos')}, ${p.points} puntos`; },
    });
  }

  return {
    input(id, data) {
      const p = people.get(id);
      if (!p || !data || m.phase !== 'turn') return;
      if (data.type === 'clue') askClue(p);
      else if (data.type === 'ans') answerFromAudience(p, data.v);
      else if (data.type === 'confirm') toggleConfirm(p);
      else if (data.type === 'guess') submitGuess(p, data.text);
      else if (data.type === 'pass' && id === guesserId) reveal('pass');
    },
    hostState: () => hostState(),
    playerState: id => (people.has(id) && m.phase !== 'finished'
      ? { id: meta.id, startAt: m.startAt, instructions: meta.instructions, current: round >= 0 ? forPlayer(people.get(id)) : null }
      : null),
    offline(id) {
      if (m.phase !== 'turn') return;
      confirms.delete(id);
      if (id !== guesserId && confirms.size >= needConfirms()) {
        return solved(people.get(guesserId), 'voice', card.word);
      }
      sync();
    },
    leave(id) {
      const p = people.get(id);
      if (!p || m.phase === 'finished') return;
      const wasGuesser = id === guesserId;
      people.delete(id);
      confirms.delete(id);
      const teamEmpty = teams && [0, 1].some(t => !list().some(o => o.team === t));
      if (people.size < 2 || teamEmpty) {
        if (round < 0 || m.phase === 'countdown') { clearTimers(); m.stop(); io.end(null); return; }
        return finish(teamEmpty ? (list()[0]?.team ?? null) : null);
      }
      if (round < 0 || m.phase === 'countdown') return io.toHost('game:state', hostState());
      if (wasGuesser && m.phase === 'turn') { round--; return nextTurn(); }
      if (m.phase === 'turn' && confirms.size >= needConfirms()) return solved(people.get(guesserId), 'voice', card.word);
      sync();
    },
    stop() { clearTimers(); m.stop(); },
  };
}

module.exports = { meta, create };
