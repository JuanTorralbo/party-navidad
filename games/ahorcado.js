// EL AHORCADO (2 a 16 jugadores, individual o por equipos): varias rondas adivinando palabras en español.
// Las letras se piden por turnos, pero la palabra entera la puede intentar cualquiera en cualquier
// momento desde su móvil: así nadie se queda mirando. Seis letras falladas acaban la ronda.
const { now, clamp, shuffle, roster, createMatch, createAway, plural, byTeams } = require('./util');
const PACKS = require('./ahorcado-palabras');

const REVEAL_MS = 3800, MAX_MISSES = 6;
const WRONG_MS = 7000, WRONG_COST = 100; // resolver mal: puntos que se pierden y rato sin poder volver a intentarlo
const LETTERS = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'.split('');
const BOT_FREQ = 'EAOSRNLIDCTUMPBGVYQHFZJÑXKW'.split('');

// «Pingüino» y «PINGUINO» son lo mismo. Conserva la longitud: cada letra sigue en su sitio.
const plain = s => String(s || '').normalize('NFC').toUpperCase()
  .replace(/[ÁÀÄÂ]/g, 'A').replace(/[ÉÈËÊ]/g, 'E').replace(/[ÍÌÏÎ]/g, 'I').replace(/[ÓÒÖÔ]/g, 'O').replace(/[ÚÙÜÛ]/g, 'U');
const norm = s => plain(s).replace(/[^A-ZÑ ]/g, '').replace(/\s+/g, ' ').trim();

const meta = {
  id: 'ahorcado', name: 'El Ahorcado', emoji: '🪢', minPlayers: 2, patient: true, maxPlayers: 16, free: true, dots: true, mode: 'solo',
  time: { label: 'Tiempo por turno', def: 11, list: [[7, '7 s'], [11, '11 s'], [20, '20 s'], [30, '30 s']], short: 'Turno' }, rounds: { label: '¿Cuántas palabras?', def: 5, list: [1, 3, 5, 8, 12, 20], short: 'Palabras' },
  description: 'Adivina la palabra letra a letra, o resuélvela antes que nadie.',
  choiceLabel: 'Temática',
  choices: [{ id: 'mezcla', name: '🎲 Mezcla' }, ...Object.entries(PACKS).map(([id, p]) => ({ id, name: p.name }))],
  instructions: [
    '🔤 En tu turno, toca una letra en tu móvil para descubrirla en la pantalla.',
    '💡 ¿Ya sabes la palabra? Escríbela en «Resolver» cuando quieras, aunque no sea tu turno.',
    '🪢 Cada letra fallada dibuja una parte del ahorcado: con 6 fallos se acaba la ronda.',
    '⚠️ Si resuelves mal pierdes 100 puntos y tienes que esperar 7 segundos.',
    '🏆 Gana quien más puntos sume al acabar todas las palabras.',
  ],
};

function create(room, io, opts = {}) {
  const m = createMatch(io), away = createAway(room), teams = byTeams(room, opts), ROUNDS = opts.rounds || 5, TURN_MS = (opts.time || 11) * 1000;
  const order = shuffle(roster(room)).slice(0, 16);
  const people = new Map(order.map(p => [p.id, { ...p, points: 0, solved: 0, hits: 0, blockedUntil: 0 }]));
  const list = () => [...people.values()];
  const pace = clamp(7 / order.length, 0.62, 1); // con mucha gente, los bots piensan menos

  const cats = Object.hasOwn(PACKS, opts.choice) ? [opts.choice] : Object.keys(PACKS);
  const used = (room.usedHang ||= new Set()); // no se repiten palabras en toda la noche
  let round = 0, word = '', shown = '', category = '', guessed = new Set(), misses = 0;
  let turnIdx = 0, turnUntil = 0, roundState = 'countdown', timer = null, banner = '', idle = 0;

  const current = () => list()[turnIdx % list().length];
  const masked = () => [...word].map((ch, i) => (ch === ' ' ? ' ' : guessed.has(ch) || roundState === 'reveal' ? shown[i] : '_')).join('');
  const hiddenCount = () => [...word].filter(ch => ch !== ' ' && !guessed.has(ch)).length;

  const common = (done = m.phase === 'finished') => ({
    id: meta.id, phase: done ? 'finished' : m.phase, startAt: m.startAt, round, total: ROUNDS, roundState, category,
    masked: masked(), guessed: [...guessed], wrong: [...guessed].filter(ch => !word.includes(ch)), misses, maxMisses: MAX_MISSES,
    turn: !done && roundState === 'playing' ? (current()?.id || null) : null, turnUntil: done ? 0 : turnUntil, turnMs: TURN_MS, banner,
  });
  const hostState = (done = m.phase === 'finished') => ({ ...common(done), people: list().map(p => ({ id: p.id, name: p.name, look: p.look, color: p.color, team: p.team, points: p.points, solved: p.solved, away: away.is(p) })) });
  const forPlayer = p => ({ ...common(), instructions: meta.instructions, turnName: current()?.name || '', points: p.points, blockedUntil: p.blockedUntil, away: away.is(p) });
  const pushAll = () => { io.toHost('game:state', hostState()); for (const p of list()) io.toPlayer(p.id, 'game:event', { type: 'sync', ...forPlayer(p) }); };

  io.toHost('game:start', hostState());
  for (const p of list()) io.toPlayer(p.id, 'game:start', forPlayer(p));
  m.after(m.startAt - now(), () => { m.phase = 'playing'; startRound(); });

  function pickWord() {
    const all = cats.flatMap(k => PACKS[k].words.map(w => ({ w, cat: PACKS[k].name })));
    let fresh = all.filter(o => !used.has(o.w));
    if (!fresh.length) { all.forEach(o => used.delete(o.w)); fresh = all; }
    const o = shuffle(fresh)[0]; used.add(o.w); return o;
  }
  function startRound() {
    if (m.phase !== 'playing') return;
    const o = pickWord();
    round++; shown = o.w.toUpperCase(); word = plain(o.w); category = o.cat;
    guessed = new Set(); misses = 0; idle = 0; roundState = 'playing';
    list().forEach(p => { p.blockedUntil = 0; });
    banner = `Ronda ${round} de ${ROUNDS} · ${category}`;
    startTurn(false);
  }

  function startTurn(advance = true) {
    if (m.phase !== 'playing' || roundState !== 'playing') return;
    if (advance) turnIdx = (turnIdx + 1) % list().length;
    // A quien no está se le salta, si queda alguien que sí.
    if (list().some(p => !away.is(p))) for (let k = 0; k < list().length && away.is(current()); k++) turnIdx = (turnIdx + 1) % list().length;
    if (!current()) return finish();
    arm(current()); pushAll();
  }
  function arm(p) {
    if (timer) m.cancel(timer);
    const ms = p.bot ? (950 + Math.random() * 600) * pace : away.wait(p, TURN_MS);
    turnUntil = now() + (p.bot ? TURN_MS : ms);
    timer = m.after(ms, () => {
      if (p.bot) return botPlay(p);
      away.mark(p); banner = `⏱️ Se acabó el tiempo de ${p.name}`;
      // Una vuelta y media sin que nadie diga nada: se enseña la palabra y a otra cosa.
      if (++idle >= Math.max(3, list().length * 1.5)) return endRound(`La palabra era «${shown}»`);
      startTurn(true);
    });
  }

  function botPlay(p) {
    if (m.phase !== 'playing' || roundState !== 'playing' || current()?.id !== p.id) return;
    // Si quedan pocas letras ocultas, el bot suele saberla.
    if (hiddenCount() <= 2 && Math.random() < 0.65) return solveWord(p, word);
    const ch = BOT_FREQ.find(c => !guessed.has(c) && Math.random() < 0.72) || LETTERS.find(c => !guessed.has(c));
    if (ch) guessLetter(p, ch);
  }

  function guessLetter(p, raw) {
    if (m.phase !== 'playing' || roundState !== 'playing' || current()?.id !== p.id) return;
    const ch = plain(raw).slice(0, 1);
    if (!LETTERS.includes(ch) || guessed.has(ch)) return;
    if (timer) m.cancel(timer);
    guessed.add(ch); idle = 0;
    const count = [...word].filter(c => c === ch).length;
    if (count > 0) {
      const gained = count * 100;
      p.points += gained; p.hits += count;
      banner = `✅ ${p.name} acierta la «${ch}» (+${gained})`;
      io.toHost('game:event', { type: 'hit', id: p.id, ch, gained });
      if (hiddenCount() === 0) { p.solved++; p.points += 150; return endRound(`🎉 ¡${p.name} completa «${shown}»!`); }
    } else {
      misses++;
      banner = `❌ ${p.name} falla con la «${ch}» (${misses}/${MAX_MISSES})`;
      io.toHost('game:event', { type: 'miss', id: p.id, ch, misses });
      if (misses >= MAX_MISSES) return endRound(`💀 ¡Ahorcado! La palabra era «${shown}»`);
    }
    startTurn(true);
  }

  // Vale en cualquier momento, sea o no su turno. Fallar no dibuja nada: solo le cuesta a quien falla.
  function solveWord(p, raw) {
    if (m.phase !== 'playing' || roundState !== 'playing' || now() < p.blockedUntil) return;
    const attempt = norm(raw);
    if (!attempt) return;
    idle = 0;
    if (attempt === norm(word)) {
      const bonus = 350 + hiddenCount() * 80;
      p.points += bonus; p.solved++;
      io.toHost('game:event', { type: 'solve', id: p.id, bonus });
      return endRound(`🏆 ¡${p.name} resuelve «${shown}»! (+${bonus})`);
    }
    p.points = Math.max(0, p.points - WRONG_COST); p.blockedUntil = now() + WRONG_MS;
    banner = `❌ ${p.name} dice «${attempt.slice(0, 28)}»… y no es (−${WRONG_COST})`;
    io.toHost('game:event', { type: 'wrong', id: p.id });
    pushAll();
  }

  function endRound(msg) {
    if (timer) m.cancel(timer);
    roundState = 'reveal'; banner = msg;
    pushAll();
    turnIdx = (turnIdx + 1) % list().length;
    timer = m.after(REVEAL_MS, () => (round >= ROUNDS ? finish() : startRound()));
  }

  function finish(winOverride) {
    if (m.phase === 'finished') return;
    if (timer) m.cancel(timer);
    roundState = 'reveal';
    const top = list().sort((a, b) => b.points - a.points)[0];
    m.finish(winOverride, {
      teams, host: hostState(true), people, scoreOf: p => p.points,
      note: top?.points ? `${top.name}, con ${top.points} puntos` : '',
      noteFor: id => { const p = people.get(id); return `${p.points} puntos · ${plural(p.solved, 'palabra resuelta', 'palabras resueltas')}`; },
    });
  }

  return {
    input(id, data) {
      const p = people.get(id);
      if (!p || m.phase !== 'playing') return;
      if (away.back(p)) { if (roundState === 'playing' && current() === p) arm(p); pushAll(); }
      if (data.type === 'letter') guessLetter(p, data.ch);
      else if (data.type === 'solve') solveWord(p, data.word);
    },
    hostState,
    offline(id) {
      if (m.phase !== 'playing') return;
      const p = people.get(id);
      if (!p) return;
      if (id === current()?.id && roundState === 'playing') arm(p);
      pushAll();
    },
    playerState(id) {
      const p = people.get(id);
      if (!p || m.phase === 'finished') return null;
      if (m.phase === 'playing' && id === current()?.id && roundState === 'playing' && !away.is(p) && turnUntil - now() <= 1500 && p._rearmedAt !== turnUntil) {
        arm(p); p._rearmedAt = turnUntil; pushAll();
      } else if (m.phase === 'playing') {
        io.toHost('game:state', hostState());
      }
      return forPlayer(p);
    },
    leave(id) {
      const idx = list().findIndex(p => p.id === id);
      if (idx < 0 || m.phase === 'finished') return;
      const curIdx = turnIdx % list().length;
      const wasCurrent = idx === curIdx;
      turnIdx = curIdx;
      people.delete(id);
      const teamEmpty = teams && [0, 1].some(t => !list().some(o => o.team === t));
      if (people.size < 2 || teamEmpty) {
        if (m.phase !== 'playing') { m.stop(); io.end(null); return; }
        return finish(teamEmpty ? (list()[0]?.team ?? null) : undefined);
      }
      if (idx < turnIdx) turnIdx--;
      turnIdx %= list().length;
      if (wasCurrent && m.phase === 'playing' && roundState === 'playing') startTurn(false); else pushAll();
    },
    stop() { m.stop(); },
  };
}

module.exports = { meta, create };
