// EL IMPOSTOR: todos reciben la misma palabra menos el impostor, que solo sabe la categoría. Por turnos
// se dice una pista en voz alta (se puede escribir para que quede en la tele), se debate y se vota.
// Si pillan al impostor, aún puede ganar puntos acertando la palabra. Cada cual juega para sí.
const { now, pick, shuffle, roster, createMatch, plural, byTeams } = require('./util');
const { check } = require('./dibuja');
const PACKS = require('./impostor-palabras');

const TWO_FROM = 7;   // con 7 o más personas hay dos impostores
const LOOK_MS = 18000, LAST_MS = 25000, REVEAL_MS = 6800, SCORE_MS = 8000;
const voteTime = n => 45000 + n * 2500;
const POINTS = { vote: 100, all: 100, escape: 300, guess: 150 };
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

const meta = {
  id: 'impostor', name: 'El impostor', emoji: '🕵️', minPlayers: 3, patient: true, maxPlayers: 16, free: true, dots: true, mode: 'solo',
  time: { label: 'Tiempo para cada pista', def: 25, list: [[15, '15 s'], [25, '25 s'], [40, '40 s'], [60, '1 min']], short: 'Pista' }, rounds: { label: '¿Cuántas rondas?', def: 3, list: [1, 2, 3, 5, 7, 10], short: 'Rondas' },
  description: 'Todos saben la palabra menos uno. Descubridlo por sus pistas.',
  instructions: [
    '🤫 Mira tu móvil sin que nadie lo vea: ahí está la palabra secreta. Al impostor no le sale.',
    '🗣️ Por turnos, decid en voz alta una pista de una o dos palabras. Ni muy clara ni muy rara.',
    '🕵️ Si eres el impostor, disimula: solo sabes la categoría.',
    '🗳️ Debatid y votad en el móvil quién miente. Con 7 o más personas hay dos impostores.',
    '🎯 Si pillan al impostor, aún puede llevarse puntos adivinando la palabra.',
  ],
  choiceLabel: 'Elige categoría',
  choices: [{ id: 'mezcla', name: 'Mezcla de todo' }, ...Object.entries(PACKS).map(([id, p]) => ({ id, name: p.name }))],
};

function create(room, io, opts = {}) {
  const ROUNDS = opts.rounds || 3, CLUE_MS = (opts.time || 25) * 1000, teams = byTeams(room, opts);
  const m = createMatch(io), packs = Object.hasOwn(PACKS, opts?.choice) ? [opts.choice] : Object.keys(PACKS);
  const people = new Map(shuffle(roster(room)).map(p => [p.id, { ...p, points: 0, gained: 0, spy: 0, caughtSpies: 0, fooled: 0 }]));
  const list = () => [...people.values()];
  // Quien pasa una ronda entera sin tocar el móvil deja de frenar a los demás hasta que lo toque.
  const here = p => p.bot || (!asleep.has(p.id) && !!room.players.get(p.id)?.connected);
  const connected = id => { const o = people.get(id); return !!o && (o.bot || !!room.players.get(id)?.connected); };
  const used = (room.usedSecrets ||= new Set());
  let round = -1, pack = '', word = null, spies = new Set(), order = [], turn = 0, awake = new Set(), asleep = new Set(), laps = 1, clues = [], seen = new Set(), votes = new Map(), until = 0, timer = null, result = null, finals = new Map(), botTimers = [];
  const clearBots = () => { botTimers.forEach(t => m.cancel(t)); botTimers = []; };

  const tallies = () => { const n = new Map(); for (const v of votes.values()) v.forEach(id => n.set(id, (n.get(id) || 0) + 1)); return n; };
  const hostState = () => {
    const s = { id: meta.id, startAt: m.startAt, phase: m.phase, round, total: ROUNDS, until, category: pack && PACKS[pack].name, spies: spies.size,
      people: list().map(({ id, name, look, color, team, points, gained }) => ({ id, name, look, color, team, points, gained })), clues, seen: [...seen], voted: [...votes.keys()], turn: m.phase === 'clues' ? order[turn] : null };
    // Quién es y la palabra solo viajan a la tele cuando toca enseñarlos.
    if (['reveal', 'last', 'score'].includes(m.phase)) Object.assign(s, { caught: result.caught, out: result.out, tallies: [...tallies()], waiting: [...result.caught].filter(id => people.has(id) && !finals.has(id)) });
    if (m.phase === 'score') Object.assign(s, { word: word.word, spyIds: [...spies], finals: [...finals].map(([id, f]) => ({ id, ...f })) });
    return s;
  };
  const forPlayer = p => {
    const s = { type: 'state', phase: m.phase, round, total: ROUNDS, until, spies: spies.size, category: pack && PACKS[pack].name, spy: spies.has(p.id), word: word && !spies.has(p.id) ? word.word : null, points: p.points, gained: p.gained, myVotes: votes.get(p.id) || [],
      others: list().filter(o => o !== p).map(({ id, name, look, color }) => ({ id, name, look, color, clue: clues.filter(c => c.id === id).map(c => c.text).filter(Boolean).join(', ') })) };
    if (m.phase === 'clues') Object.assign(s, { turn: order[turn] === p.id, who: people.get(order[turn])?.name });
    if (m.phase === 'last') s.guessing = result.caught.includes(p.id) && !finals.has(p.id);
    if (m.phase === 'score') Object.assign(s, { word: word.word, spyNames: [...spies].map(id => people.get(id)?.name).filter(Boolean) });
    return s;
  };
  const sync = () => { io.toHost('game:state', hostState()); for (const p of list()) io.toPlayer(p.id, 'game:event', forPlayer(p)); };
  const enter = (phase, ms, next) => { clearBots(); m.cancel(timer); m.phase = phase; until = now() + ms; timer = m.after(ms, next); sync(); };

  io.toHost('game:start', hostState());
  io.toPlayers('game:start', { id: meta.id, startAt: m.startAt, instructions: meta.instructions });
  m.after(m.startAt - now(), next);

  function next() {
    if (++round >= ROUNDS) return end();
    pack = pick(packs);
    let fresh = PACKS[pack].words.filter(w => !used.has(w.word));
    if (!fresh.length) { PACKS[pack].words.forEach(w => used.delete(w.word)); fresh = PACKS[pack].words; }
    word = pick(fresh); used.add(word.word);
    // Le toca a quien menos veces haya sido impostor.
    const count = list().length >= TWO_FROM ? 2 : 1;
    spies = new Set(shuffle(list()).sort((a, b) => a.spy - b.spy).slice(0, count).map(p => p.id));
    spies.forEach(id => people.get(id).spy++);
    clues = []; seen = new Set(list().filter(p => p.bot).map(p => p.id)); votes = new Map(); finals = new Map(); result = null; turn = 0;
    for (const p of list()) p.gained = 0;
    laps = list().length <= 5 ? 2 : 1;
    const lap = shuffle(list().map(p => p.id));
    while (spies.size < lap.length && spies.has(lap[0])) lap.push(lap.shift()); // que no empiece el impostor, que no tendría nada a lo que agarrarse
    order = Array.from({ length: laps }, () => lap).flat();
    enter('secret', LOOK_MS, () => speak());
    checkSeen();
  }
  function checkSeen() {
    if (m.phase !== 'secret') return;
    const ready = list().every(o => seen.has(o.id) || !here(o));
    if (ready && until - now() > 2500) { m.cancel(timer); until = now() + 2500; timer = m.after(2500, speak); sync(); }
  }
  function look(p) {
    if (m.phase !== 'secret' || seen.has(p.id)) return;
    seen.add(p.id); io.toHost('game:state', hostState());
    checkSeen();
  }

  function speak() {
    while (turn < order.length && !people.has(order[turn])) turn++;
    if (turn >= order.length) return startVote();
    const p = people.get(order[turn]);
    enter('clues', here(p) ? CLUE_MS : 3000, () => clue(p, ''));
    if (p.bot) botTimers.push(m.after(1800 + Math.random() * 2200, () => order[turn] === p.id && clue(p, botClue(p))));
  }
  function clue(p, text) {
    if (m.phase !== 'clues' || !p || order[turn] !== p.id) return;
    const said = String(text || '').trim().slice(0, 24);
    const nSaid = norm(said), nWord = norm(word.word);
    const leaks = said && !spies.has(p.id) && (check(said, [word.word]) === 'yes' || (nWord.length >= 4 && ` ${nSaid} `.includes(` ${nWord} `)));
    if (leaks) return io.toPlayer(p.id, 'game:event', { type: 'nope', text: 'No puedes decir la palabra secreta' });
    clues.push({ id: p.id, text: said }); turn++;
    speak();
  }
  function botClue(p) {
    const mine = spies.has(p.id) ? pick(PACKS[pack].words.filter(w => w !== word)).clues : word.clues, said = new Set(clues.map(c => c.text));
    return pick(mine.filter(c => !said.has(c))) || 'eso mismo';
  }

  function botVote(p) {
    if (m.phase !== 'vote' || votes.has(p.id) || !people.has(p.id)) return;
    const others = list().filter(o => o !== p).map(o => o.id);
    if (spies.has(p.id)) {
      const nonSpies = others.filter(id => !spies.has(id));
      return vote(p, shuffle(nonSpies.length >= spies.size ? nonSpies : others).slice(0, spies.size));
    }
    const weak = others.filter(id => clues.some(c => c.id === id && (!c.text || c.text === 'eso mismo')));
    const hunch = others.filter(id => spies.has(id));
    const picks = [...(Math.random() < 0.65 ? weak : []), ...(Math.random() < 0.45 ? hunch : []), ...shuffle(others)];
    vote(p, shuffle(picks.filter((id, i, all) => all.indexOf(id) === i).slice(0, spies.size)));
  }
  function startVote() {
    enter('vote', voteTime(list().length), reveal);
    for (const p of list()) if (p.bot) botTimers.push(m.after(2500 + Math.random() * 6500, () => botVote(p)));
  }
  function vote(p, ids) {
    if (m.phase !== 'vote' || !Array.isArray(ids)) return;
    const ok = [...new Set(ids.slice(0, 16))].filter(id => id !== p.id && people.has(id)).slice(0, spies.size);
    if (ok.length) votes.set(p.id, ok); else votes.delete(p.id);
    io.toHost('game:state', hostState());
    checkVotes();
  }
  // Cuando todos han votado quedan 3 s para cambiar de idea. Si solo faltan bots, votan enseguida.
  function checkVotes() {
    const need = Math.min(spies.size, list().length - 1);
    const humansLeft = list().some(p => !p.bot && (votes.get(p.id)?.length || 0) < need && here(p));
    if (!humansLeft) for (const p of list()) if (p.bot && !votes.has(p.id)) botTimers.push(m.after(250 + Math.random() * 450, () => botVote(p)));
    const missing = list().some(p => (votes.get(p.id)?.length || 0) < need && here(p));
    if (!missing && until - now() > 3000) { m.cancel(timer); until = now() + 3000; timer = m.after(3000, reveal); sync(); }
  }

  // Salen los más votados, tantos como impostores. Si hay empate por entrar, ninguno de los empatados sale.
  function reveal() {
    const n = tallies(), ranked = [...n].sort((a, b) => b[1] - a[1]), cut = ranked[spies.size]?.[1] || 0;
    const out = ranked.slice(0, spies.size).filter(r => r[1] > cut).map(r => r[0]);
    result = { out, caught: out.filter(id => spies.has(id)) };
    enter('reveal', REVEAL_MS, () => (result.caught.some(id => people.has(id)) ? last() : score()));
  }
  function last() {
    enter('last', LAST_MS, score);
    for (const id of result.caught) if (people.get(id)?.bot) botTimers.push(m.after(3000 + Math.random() * 3000, () => finalWord(people.get(id), Math.random() < 0.3 ? word.word : pick(PACKS[pack].words).word)));
  }
  function finalWord(p, text) {
    const said = String(text || '').trim().slice(0, 30);
    if (m.phase !== 'last' || !p || !said || !result.caught.includes(p.id) || finals.has(p.id)) return;
    finals.set(p.id, { text: said, ok: check(said, [word.word]) === 'yes' });
    if (result.caught.every(id => finals.has(id) || !connected(id))) score(); else sync();
  }
  function score() {
    asleep = new Set(list().filter(p => !p.bot && !awake.has(p.id)).map(p => p.id)); awake = new Set();
    const guessed = [...finals.values()].some(f => f.ok), all = [...spies].every(id => result.caught.includes(id));
    for (const p of list()) {
      if (spies.has(p.id)) {
        if (!result.caught.includes(p.id)) { p.gained = POINTS.escape; p.fooled++; } else if (finals.get(p.id)?.ok) p.gained = POINTS.guess;
      } else {
        const right = (votes.get(p.id) || []).filter(id => spies.has(id)).length;
        p.caughtSpies += right; p.gained = right * POINTS.vote + (all && !guessed ? POINTS.all : 0);
      }
      p.points += p.gained;
    }
    enter('score', SCORE_MS, next);
  }

  function end(winOverride) {
    clearBots();
    const fox = list().filter(p => p.fooled).sort((a, b) => b.fooled - a.fooled)[0], nose = list().sort((a, b) => b.caughtSpies - a.caughtSpies)[0];
    m.phase = 'done';
    m.finish(winOverride, { teams, people, scoreOf: p => p.points, host: hostState(), note: fox ? `${fox.name}, que engañó a todos` : nose?.caughtSpies ? `${nose.name}, con ${plural(nose.caughtSpies, 'impostor descubierto', 'impostores descubiertos')}` : '', noteFor: id => `${people.get(id).points} puntos` });
  }

  return {
    input(id, data) {
      const p = people.get(id);
      if (!p) return;
      awake.add(id); asleep.delete(id);
      if (data.type === 'seen') look(p);
      else if (data.type === 'clue') clue(p, data.text);
      else if (data.type === 'vote') vote(p, data.ids);
      else if (data.type === 'final') finalWord(p, data.text);
    },
    hostState,
    playerState(id) {
      if (!people.has(id) || ['finished', 'done'].includes(m.phase)) return null;
      if (m.phase === 'clues' && order[turn] === id && until - now() <= 3200) {
        const p = people.get(id);
        if (p && !p._rearmedClue) {
          p._rearmedClue = true;
          m.cancel(timer); until = now() + CLUE_MS;
          timer = m.after(CLUE_MS, () => clue(p, '')); sync();
        }
      }
      return { id: meta.id, startAt: m.startAt, instructions: meta.instructions, current: round >= 0 ? forPlayer(people.get(id)) : null };
    },
    offline(id) {
      checkSeen();
      if (m.phase === 'clues' && order[turn] === id && until - now() > 3000) {
        m.cancel(timer); const p = people.get(id); until = now() + 3000;
        timer = m.after(3000, () => clue(p, '')); sync();
      }
      if (m.phase === 'vote') checkVotes();
      if (m.phase === 'last' && result.caught.every(i => finals.has(i) || !connected(i))) score();
    },
    leave(id) {
      const p = people.get(id);
      if (!p || ['finished', 'done'].includes(m.phase)) return;
      const speaking = m.phase === 'clues' && order[turn] === id;
      people.delete(id); votes.delete(id);
      const wasSpy = spies.delete(id), cap = Math.max(1, spies.size);
      for (const [k, v] of votes) {
        const trimmed = v.filter(x => x !== id).slice(0, cap);
        if (trimmed.length) votes.set(k, trimmed); else votes.delete(k);
      }
      const teamEmpty = teams && [0, 1].some(t => !list().some(o => o.team === t));
      if (people.size < 3 || teamEmpty) {
        if (round < 0 || m.phase === 'countdown') { clearBots(); m.stop(); io.end(null); return; }
        return end(teamEmpty ? (list()[0]?.team ?? null) : undefined);
      }
      if (round < 0) return io.toHost('game:state', hostState());
      // Sin impostor no hay ronda: se pasa a la siguiente.
      if (wasSpy && !spies.size && m.phase !== 'score') { clearBots(); m.cancel(timer); round--; return next(); }
      if (speaking) speak(); else { sync(); if (m.phase === 'secret') checkSeen(); if (m.phase === 'vote') checkVotes(); if (m.phase === 'last' && result.caught.every(i => finals.has(i) || !connected(i))) score(); }
    },
    stop: m.stop,
  };
}

module.exports = { meta, create };
