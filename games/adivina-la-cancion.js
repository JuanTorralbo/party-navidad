// ADIVINA LA CANCIÓN: primero suena solo el karaoke (instrumental sin voz) y luego entra la versión con letra.
// Acertar en fase 1 (solo karaoke) da mucha más puntuación. Al revelar se destapa el videoclip original en la tele.
const { now, shuffle, clamp, stampOf, graceOf, roster, createMatch, mean, leader, plural, byTeams } = require('./util');
const PACKS = require('./adivina-la-cancion-temas');

const REVEAL_MS = 7200;
const LOAD_MS = 1400;
const ES_PACKS = ['oro_es', 'pop_90_2000', 'actual_es', 'verbena_latino'];

const meta = {
  id: 'adivina-la-cancion',
  name: 'Adivina la Canción',
  emoji: '🎤',
  minPlayers: 2,
  patient: true,
  mode: 'equipos',
  time: {
    label: 'Tiempo por fase',
    def: 12,
    list: [[8, '8 s + 8 s'], [12, '12 s + 12 s'], [16, '16 s + 16 s'], [22, '22 s + 22 s']],
    short: 'Karaoke + Letra',
  },
  rounds: {
    label: '¿Cuántas canciones?',
    def: 8,
    list: [4, 6, 8, 12, 16, 20, 30],
    short: 'Canciones',
  },
  description: 'Primero suena solo el karaoke sin voz y luego entra la letra. ¡Temazos en español para toda la familia!',
  instructions: [
    '🎹 Fase 1 (Solo karaoke): suena la base sin voz. ¡Acertar aquí da hasta 1.400 puntos!',
    '🎤 Fase 2 (Con letra): si aún dudas, espera a que entre la voz original (puntuación normal).',
    '⏭ ¿Nadie la saca en karaoke? Pulsa «Pedir letra» para saltar antes a la voz.',
    '✂️ Comodín 50:50 y 🎲 ×2 Doble o nada (1 por partida). ⭐ La última canción vale doble.',
  ],
  choiceLabel: 'Elige estilo musical',
  choices: [
    { id: 'mezcla', name: '🇪🇸 Toda la familia (20–70 años)' },
    { id: 'todo', name: '🎵 Mezcla total (+ Internacional)' },
    ...Object.entries(PACKS).map(([id, p]) => ({ id, name: p.name })),
  ],
};

function makeOptions(song, packSongs, allSongs) {
  const samePack = shuffle(packSongs.filter(s => s.title !== song.title));
  const picked = [];
  const usedArtists = new Set([song.artist.toLowerCase()]);
  const usedTitles = new Set([song.title.toLowerCase()]);

  const tryAdd = (pool, allowSameArtist) => {
    for (const cand of pool) {
      if (picked.length >= 3) break;
      const tKey = cand.title.toLowerCase();
      const aKey = cand.artist.toLowerCase();
      if (usedTitles.has(tKey)) continue;
      if (!allowSameArtist && usedArtists.has(aKey)) continue;
      usedTitles.add(tKey);
      usedArtists.add(aKey);
      picked.push({ title: cand.title, artist: cand.artist });
    }
  };

  tryAdd(samePack, false);
  tryAdd(samePack, true);
  if (picked.length < 3) tryAdd(shuffle(allSongs), false);
  if (picked.length < 3) tryAdd(shuffle(allSongs), true);

  const options = shuffle([{ title: song.title, artist: song.artist }, ...picked.slice(0, 3)]);
  const correct = options.findIndex(o => o.title === song.title && o.artist === song.artist);
  return { options, correct };
}

function choose(room, packId, ROUNDS) {
  const used = (room.usedSongs ||= new Set());
  const ids = packId === 'mezcla'
    ? ES_PACKS.filter(k => Object.hasOwn(PACKS, k))
    : packId === 'todo'
      ? Object.keys(PACKS)
      : [packId];
  const allPackSongs = ids.flatMap(p => PACKS[p].songs.map(song => ({ pack: p, song })));
  const globalSongs = Object.values(PACKS).flatMap(p => p.songs);
  const keyOf = s => `${s.title}::${s.artist}`;
  const fresh = allPackSongs.filter(x => !used.has(keyOf(x.song)));
  let pool;
  if (fresh.length >= ROUNDS) {
    pool = fresh;
  } else {
    const freshKeys = new Set(fresh.map(x => keyOf(x.song)));
    allPackSongs.forEach(x => used.delete(keyOf(x.song)));
    const recycled = shuffle(allPackSongs.filter(x => !freshKeys.has(keyOf(x.song)))).slice(0, Math.max(0, ROUNDS - fresh.length));
    pool = [...fresh, ...recycled];
  }
  const deck = shuffle(pool);
  const seen = {};
  const rank = new Map(deck.map(x => [x, (seen[x.pack] = (seen[x.pack] || 0) + 1)]));
  return deck
    .sort((a, b) => rank.get(a) - rank.get(b))
    .slice(0, ROUNDS)
    .map(({ pack, song }) => {
      used.add(keyOf(song));
      const { options, correct } = makeOptions(song, PACKS[pack].songs, globalSongs);
      return {
        pack,
        topic: PACKS[pack].name,
        title: song.title,
        artist: song.artist,
        year: song.year,
        fact: song.fact || '',
        karaoke: song.karaoke,
        vocal: song.vocal,
        options,
        correct,
      };
    });
}

function create(room, io, opts = {}) {
  const teams = byTeams(room, opts);
  const PHASE_MS = (opts.time || 12) * 1000;
  const m = createMatch(io);
  const chosenPack = opts?.choice === 'todo' || Object.hasOwn(PACKS, opts?.choice) ? opts.choice : 'mezcla';
  const songs = choose(room, chosenPack, opts.rounds || 8);
  const people = new Map(roster(room).map(p => [p.id, {
    ...p, points: 0, streak: 0, right: 0, karaokeRight: 0,
    answer: null, gained: 0, half: true, dbl: true, bet: false, hide: [], wantVocal: false,
  }]));

  let round = -1, openAt = 0, vocalAt = 0, closeAt = 0;
  let stageTimer = null, revealTimer = null;
  let lastFastest = null, lastAllRight = false, lastNoneRight = false, lastKaraokeCount = 0;

  const list = () => [...people.values()];
  const scores = () => teams && [0, 1].map(t => Math.round(mean(list().filter(p => p.team === t).map(p => p.points))));
  const base = () => ({ id: meta.id, startAt: m.startAt, phase: m.phase, total: songs.length, scores: scores() });

  function activeUndecided() {
    return list().filter(p => !p.answer && (p.missed || 0) < 2 && room.players.get(p.id)?.connected);
  }

  function hostState() {
    const q = songs[round];
    const s = {
      ...base(),
      people: list().map(({ id, name, team, look, color, points, gained, streak, bet, answer }) => ({
        id, name, team, look, color, points, gained, streak, bet,
        stage: answer?.stage || null,
      })),
    };
    if (!q) return s;
    const isKaraoke = m.phase === 'karaoke';
    const isVocal = m.phase === 'vocal';
    const isReveal = m.phase === 'reveal';
    const video = isKaraoke
      ? { id: q.karaoke.id, start: q.karaoke.start, mode: 'karaoke' }
      : { id: q.vocal.id, start: q.vocal.start, mode: isReveal ? 'reveal' : 'vocal' };
    Object.assign(s, {
      round,
      topic: q.topic,
      options: q.options,
      openAt,
      vocalAt,
      closeAt,
      phaseMs: PHASE_MS,
      double: round === songs.length - 1,
      answered: list().filter(p => p.answer).map(p => ({ id: p.id, stage: p.answer.stage })),
      bets: list().filter(p => p.bet).map(p => p.id),
      wantVocal: list().filter(p => !p.answer && p.wantVocal).map(p => p.id),
      undecidedCount: activeUndecided().length,
      video,
    });
    if (isVocal || isReveal) s.year = q.year;
    if (isReveal) Object.assign(s, {
      correct: q.correct,
      title: q.title,
      artist: q.artist,
      fact: q.fact,
      votes: q.options.map((_, i) => list().filter(p => p.answer?.i === i).map(p => p.id)),
      fastest: lastFastest,
      karaokeCount: lastKaraokeCount,
      allRight: lastAllRight,
      noneRight: lastNoneRight,
    });
    return s;
  }

  const forPlayer = p => {
    const q = songs[round];
    return {
      type: 'song',
      stage: m.phase,
      round,
      total: songs.length,
      topic: q.topic,
      options: q.options,
      openAt,
      vocalAt,
      closeAt,
      year: m.phase === 'vocal' ? q.year : null,
      double: round === songs.length - 1,
      half: p.half,
      dbl: p.dbl,
      bet: p.bet,
      hide: p.hide,
      wantVocal: p.wantVocal,
      mine: p.answer?.i ?? null,
      myStage: p.answer?.stage || null,
    };
  };

  const push = () => io.toHost('game:state', hostState());

  io.toHost('game:start', hostState());
  io.toPlayers('game:start', { id: meta.id, startAt: m.startAt, instructions: meta.instructions });
  m.after(m.startAt - now(), next);

  function scheduleBotsForVocal(r) {
    const q = songs[r];
    if (!q) return;
    const span = Math.max(1200, closeAt - vocalAt);
    for (const p of list()) {
      if (!p.bot || p.answer) continue;
      m.after(Math.min(span - 450, 800 + Math.random() * span * 0.65), () => {
        if (m.phase === 'vocal' && round === r && people.has(p.id) && !p.answer) {
          answer(p, Math.random() < 0.72 ? q.correct : (Math.random() * q.options.length | 0), now());
        }
      });
    }
  }

  function next() {
    if (++round >= songs.length) return end();
    m.cancel(stageTimer); stageTimer = null;
    m.cancel(revealTimer); revealTimer = null;
    for (const p of list()) { p.answer = null; p.gained = 0; p.bet = false; p.hide = []; p.wantVocal = false; }
    lastFastest = null; lastAllRight = false; lastNoneRight = false; lastKaraokeCount = 0;
    const t0 = now();
    openAt = t0 + LOAD_MS;
    vocalAt = openAt + PHASE_MS;
    closeAt = vocalAt + PHASE_MS;
    m.phase = 'karaoke';
    push();
    for (const p of list()) io.toPlayer(p.id, 'game:event', forPlayer(p));

    const r = round, q = songs[r];
    const spanK = Math.max(1200, vocalAt - openAt);
    for (const p of list()) {
      if (!p.bot) continue;
      if (Math.random() < 0.45) {
        m.after(openAt - now() + Math.min(spanK - 450, 1200 + Math.random() * spanK * 0.65), () => {
          if (m.phase === 'karaoke' && round === r && people.has(p.id) && !p.answer) {
            answer(p, Math.random() < 0.58 ? q.correct : (Math.random() * q.options.length | 0), now());
          }
        });
      }
    }
    stageTimer = m.after(vocalAt - now(), startVocal);
  }

  function startVocal() {
    if (m.phase !== 'karaoke') return;
    m.cancel(stageTimer); stageTimer = null;
    m.phase = 'vocal';
    vocalAt = now();
    closeAt = vocalAt + PHASE_MS;
    for (const p of list()) p.wantVocal = false;
    const q = songs[round];
    push();
    io.toPlayers('game:event', { type: 'vocal', round, vocalAt, closeAt, year: q.year });
    scheduleBotsForVocal(round);
    const grace = Math.max(60, ...list().map(p => graceOf(room.players.get(p.id))));
    revealTimer = m.after(closeAt - now() + grace, reveal);
  }

  function answer(p, i, at) {
    const q = songs[round];
    if ((m.phase !== 'karaoke' && m.phase !== 'vocal') || p.answer || !Number.isInteger(i) || i < 0 || i >= q.options.length || p.hide.includes(i) || at < openAt - 30 || at > closeAt) return;
    p.answer = { i, at, stage: m.phase };
    p.wantVocal = false;
    io.toHost('game:event', { type: 'answered', id: p.id, stage: m.phase });
    checkAll();
  }

  function half(p, at = now()) {
    const q = songs[round];
    if ((m.phase !== 'karaoke' && m.phase !== 'vocal') || !p.half || p.answer || q.options.length < 4 || at < openAt - 250 || at > closeAt) return;
    p.half = false;
    p.hide = shuffle(q.options.map((_, i) => i).filter(i => i !== q.correct)).slice(0, 2);
    io.toPlayer(p.id, 'game:event', { type: 'half', hide: p.hide });
  }

  function bet(p, at = now()) {
    if ((m.phase !== 'karaoke' && m.phase !== 'vocal') || !p.dbl || p.bet || p.answer || at < openAt - 250 || at > closeAt) return;
    p.dbl = false;
    p.bet = true;
    io.toPlayer(p.id, 'game:event', { type: 'bet', on: true });
    io.toHost('game:event', { type: 'bet', id: p.id });
  }

  function wantVocal(p, at = now()) {
    if (m.phase !== 'karaoke' || p.answer || p.wantVocal || at < openAt - 250) return;
    p.wantVocal = true;
    io.toPlayer(p.id, 'game:event', { type: 'wantVocal', on: true });
    const need = activeUndecided().filter(x => !x.bot);
    const votes = need.filter(x => x.wantVocal).length;
    io.toHost('game:event', { type: 'wantVocal', id: p.id, count: votes, needed: need.length });
    checkSkipToVocal();
  }

  function checkSkipToVocal() {
    if (m.phase !== 'karaoke' || now() < openAt - 30) return;
    const undecidedHumans = activeUndecided().filter(p => !p.bot);
    if (!undecidedHumans.length) return;
    if (undecidedHumans.every(p => p.wantVocal)) {
      m.cancel(stageTimer);
      stageTimer = m.after(420, startVocal);
    }
  }

  function checkAll() {
    if ((m.phase !== 'karaoke' && m.phase !== 'vocal') || now() < openAt - 30 || !list().some(p => p.answer)) return;
    const waiting = activeUndecided().length > 0;
    if (!waiting) {
      m.cancel(stageTimer); stageTimer = null;
      m.cancel(revealTimer);
      revealTimer = m.after(Math.max(500, openAt - now() + 500), reveal);
      return;
    }
    if (m.phase === 'karaoke') checkSkipToVocal();
  }

  function reveal() {
    if (m.phase !== 'karaoke' && m.phase !== 'vocal') return;
    m.cancel(stageTimer); stageTimer = null;
    m.cancel(revealTimer); revealTimer = null;
    const q = songs[round];
    const times = round === songs.length - 1 ? 2 : 1;
    m.phase = 'reveal';

    let bestSpeed = null, rightCount = 0, karaokeCount = 0;
    for (const p of list()) {
      const ok = p.answer?.i === q.correct;
      p.missed = p.answer ? 0 : (p.missed || 0) + 1;
      p.streak = ok ? p.streak + 1 : 0;
      if (ok) {
        rightCount++;
        p.right++;
        const inKaraoke = p.answer.stage === 'karaoke';
        if (inKaraoke) { p.karaokeRight++; karaokeCount++; }
        const dt = Math.max(80, p.answer.at - openAt);
        if (!bestSpeed || dt < bestSpeed.ms) {
          bestSpeed = { id: p.id, name: p.name, ms: Math.round(dt), stage: p.answer.stage };
        }
        let basePts;
        if (inKaraoke) {
          const speed = clamp(1 - Math.max(0, p.answer.at - openAt) / Math.max(1, vocalAt - openAt), 0, 1);
          basePts = Math.round(900 + 500 * speed + Math.min(200, (p.streak - 1) * 100));
        } else {
          const speed = clamp(1 - Math.max(0, p.answer.at - vocalAt) / Math.max(1, closeAt - vocalAt), 0, 1);
          basePts = Math.round(450 + 400 * speed + Math.min(150, (p.streak - 1) * 75));
        }
        const mult = times * (p.bet ? 2 : 1);
        p.gained = mult * basePts;
        p.points += p.gained;
      } else if (p.bet) {
        const lost = Math.min(p.points, 250);
        p.points -= lost;
        p.gained = -lost;
      }
    }

    lastFastest = bestSpeed;
    lastKaraokeCount = karaokeCount;
    lastAllRight = list().length >= 2 && rightCount === list().length;
    lastNoneRight = rightCount === 0 && list().some(p => p.answer);
    push();

    const order = list().sort((a, b) => b.points - a.points);
    for (const p of list()) {
      io.toPlayer(p.id, 'game:event', {
        type: 'reveal',
        correct: q.correct,
        title: q.title,
        artist: q.artist,
        year: q.year,
        mine: p.answer?.i ?? null,
        myStage: p.answer?.stage || null,
        gained: p.gained,
        points: p.points,
        streak: p.streak,
        bet: p.bet,
        fastest: lastFastest?.id === p.id,
        rank: order.findIndex(o => o.points === p.points) + 1,
        of: order.length,
      });
    }
    m.after(REVEAL_MS, next);
  }

  function end() {
    const best = list().sort((a, b) => b.points - a.points)[0];
    m.phase = 'done';
    push();
    const karaokeBit = best?.karaokeRight ? ` (${best.karaokeRight} en karaoke)` : '';
    m.finish(teams ? leader(scores()) : null, {
      teams,
      sides: scores(),
      host: base(),
      people,
      scoreOf: p => p.points,
      note: best?.points ? `${best.name}, ${plural(best.right, 'acierto', 'aciertos')}${karaokeBit} y ${best.points} puntos` : '',
      noteFor: id => {
        const p = people.get(id);
        const kBit = p.karaokeRight ? ` (${p.karaokeRight} en karaoke)` : '';
        return `${plural(p.right, 'acierto', 'aciertos')}${kBit}, ${p.points} puntos`;
      },
    });
  }

  return {
    input(id, data) {
      const p = people.get(id);
      if (!p) return;
      if (data?.type === 'answer') answer(p, data.i, stampOf(room.players.get(id), data.t));
      else if (data?.type === 'half') half(p, data.t != null ? stampOf(room.players.get(id), data.t) : now());
      else if (data?.type === 'bet') bet(p, data.t != null ? stampOf(room.players.get(id), data.t) : now());
      else if (data?.type === 'wantVocal') wantVocal(p, data.t != null ? stampOf(room.players.get(id), data.t) : now());
    },
    hostState,
    playerState: id => people.has(id) && !['finished', 'done'].includes(m.phase)
      ? {
        id: meta.id,
        startAt: m.startAt,
        instructions: meta.instructions,
        round,
        current: (m.phase === 'karaoke' || m.phase === 'vocal') ? forPlayer(people.get(id)) : null,
      }
      : null,
    offline: checkAll,
    leave(id) {
      const p = people.get(id);
      if (!p || m.phase === 'finished' || m.phase === 'done') return;
      people.delete(id);
      if (teams ? [0, 1].some(t => !list().some(o => o.team === t)) : people.size < 2) {
        if (round < 0 || m.phase === 'countdown') { m.stop(); io.end(null); return; }
        return m.finish(teams ? 1 - p.team : null, {
          teams, sides: scores(), host: base(), people,
          scoreOf: o => o.points, noteFor: () => 'Los demás se han ido',
        });
      }
      push();
      checkAll();
    },
    stop: m.stop,
  };
}

module.exports = { meta, create };
