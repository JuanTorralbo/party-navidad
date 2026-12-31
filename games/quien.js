// ¿QUIÉN ES QUIÉN?: cada equipo busca a un personaje secreto distinto en el mismo tablero de 24. En cada
// ronda los dos equipos votan a la vez una pregunta de sí o no (o se arriesgan con un nombre) y el
// tablero baja solo las caras que ya no pueden ser. El tablero se inventa en cada partida.
const { now, pick, shuffle, roster, createMatch, createAway, plural, byTeams } = require('./util');

const SIZE = 24, REVEAL_MS = 6000, MAX_ROUNDS = 14;
const NAMES = 'Alma Bruno Carla Dani Elsa Fabio Greta Hugo Irene Jaime Kira Leo Marta Nico Olga Pablo Quima Rocío Saúl Tania Unai Vera Walter Xenia Yago Zoe Abel Berta Ciro Diana Emma Félix Gala Iker Julia Lola Mario Noa Óscar Rita Sonia Tomás'.split(' ');
const HAIR = ['negro', 'castaño', 'rubio', 'pelirrojo', 'blanco'];

// Cada pregunta mira un rasgo de la cara (las dibuja public/js/faces.js).
const QUESTIONS = [
  ...HAIR.map((h, i) => ({ id: 'pelo' + i, group: 'Pelo', text: `¿Tiene el pelo ${h}?`, test: f => !f.bald && f.hair === i })),
  { id: 'calvo', group: 'Pelo', text: '¿Es calvo o calva?', test: f => f.bald },
  { id: 'largo', group: 'Pelo', text: '¿Tiene el pelo largo?', test: f => f.long },
  { id: 'rizado', group: 'Pelo', text: '¿Tiene el pelo rizado?', test: f => f.curly },
  { id: 'gafas', group: 'Cara', text: '¿Lleva gafas?', test: f => f.glasses },
  { id: 'barba', group: 'Cara', text: '¿Tiene barba?', test: f => f.beard },
  { id: 'bigote', group: 'Cara', text: '¿Tiene bigote?', test: f => f.moustache },
  { id: 'ojos', group: 'Cara', text: '¿Tiene los ojos azules?', test: f => f.blue },
  { id: 'pecas', group: 'Cara', text: '¿Tiene pecas?', test: f => f.freckles },
  { id: 'dientes', group: 'Cara', text: '¿Enseña los dientes?', test: f => f.teeth },
  { id: 'nariz', group: 'Cara', text: '¿Tiene la nariz roja?', test: f => f.rednose },
  { id: 'gorro', group: 'Lleva', text: '¿Lleva gorro?', test: f => f.hat > 0 },
  { id: 'noel', group: 'Lleva', text: '¿Lleva gorro de Papá Noel?', test: f => f.hat === 1 },
  { id: 'pendientes', group: 'Lleva', text: '¿Lleva pendientes?', test: f => f.earrings },
  { id: 'bufanda', group: 'Lleva', text: '¿Lleva bufanda?', test: f => f.scarf },
];

const meta = {
  id: 'quien', name: '¿Quién es quién?', emoji: '🧐', minPlayers: 2, patient: true, mode: 'equipos',
  time: { label: 'Tiempo para preguntar', def: 25, list: [[15, '15 s'], [25, '25 s'], [40, '40 s'], [60, '1 min']], short: 'Cada pregunta' }, rounds: { label: '¿Cuántas partidas?', def: 1, list: [1, 2, 3, 5, 7, 10], series: true },
  description: 'Descubrid al personaje secreto a base de preguntas de sí o no.',
  instructions: [
    '🧐 Cada equipo busca a su personaje secreto entre los 24 del tablero.',
    '🗳️ En cada ronda votáis una pregunta en el móvil. Sale la más votada.',
    '🙅 Las caras que ya no pueden ser se bajan solas.',
    '🎯 Si creéis saberlo, arriesgaos con un nombre. Si falláis, perdéis la ronda siguiente.',
    '🏆 Gana quien lo encuentre antes. Si lo encontráis a la vez, hay empate.',
  ],
  rules: { solo: [
    '🧐 Cada cual busca a su propio personaje secreto entre los mismos 24.',
    '🗳️ En cada ronda, elige una pregunta en tu móvil. La respuesta te sale a ti.',
    '🙅 Las caras que ya no pueden ser desaparecen solas.',
    '🎯 Si crees saberlo, arriésgate con un nombre. Si fallas, pierdes la ronda siguiente.',
    '🏆 Gana quien lo encuentre antes. En la tele se ve cuántas caras le quedan a cada uno.',
  ] },
};

// Un tablero equilibrado: cada rasgo lo tienen entre 4 y 12 personas y no hay dos caras iguales. Nadie
// junta barba y bigote, ni es calvo con gorro: en el dibujo no se distinguiría.
const key = f => QUESTIONS.map(q => +!!q.test(f)).join('');
function makeBoard() {
  const some = n => { const on = new Set(shuffle([...Array(SIZE).keys()]).slice(0, n)); return i => on.has(i); };
  const range = (a, b) => a + (Math.random() * (b - a + 1) | 0);
  for (;;) {
    const hair = shuffle(Array.from({ length: SIZE }, (_, i) => i % 5)), bald = some(4), long = some(10), curly = some(8), glasses = some(range(7, 9)), chin = shuffle([...Array(range(5, 7)).fill('barba'), ...Array(range(5, 6)).fill('bigote'), ...Array(SIZE).fill('')].slice(0, SIZE));
    const blue = some(range(8, 11)), freckles = some(range(5, 8)), teeth = some(range(9, 12)), rednose = some(range(4, 6)), hats = shuffle([...Array(5).fill(1), ...Array(5).fill(2), ...Array(SIZE - 10).fill(0)]), earrings = some(range(7, 9)), scarf = some(range(7, 10));
    const names = shuffle(NAMES).slice(0, SIZE).sort((a, b) => a.localeCompare(b, 'es'));
    const board = names.map((name, i) => ({ name, hair: hair[i], bald: bald(i), long: long(i) && !bald(i), curly: curly(i) && !bald(i), glasses: glasses(i), beard: chin[i] === 'barba', moustache: chin[i] === 'bigote', blue: blue(i), freckles: freckles(i), teeth: teeth(i), rednose: rednose(i), hat: bald(i) ? 0 : hats[i], earrings: earrings(i), scarf: scarf(i), skin: Math.random() * 5 | 0, coat: Math.random() * 8 | 0 }));
    if (new Set(board.map(key)).size === SIZE && board.filter(f => f.hat === 1).length > 2) return board;
  }
}

function create(room, io, opts = {}) {
  const m = createMatch(io), away = createAway(room), board = makeBoard(), teams = byTeams(room, opts), VOTE_MS = (opts.time || 25) * 1000;
  const people = new Map(roster(room).map((p, i) => [p.id, { ...p, side: teams ? p.team : i, points: 0, good: 0, found: 0 }])); // side: su equipo o, si va por su cuenta, solo esa persona
  const list = () => [...people.values()];
  const ALL = [...Array(teams ? 2 : people.size).keys()], mixed = shuffle([...Array(SIZE).keys()]), secrets = ALL.map(t => mixed[t % SIZE]);
  const sides = ALL.map(() => ({ left: new Set(board.keys()), asked: new Set(), skip: false, last: null, history: [] }));
  let round = -1, until = 0, from = 0, votes = new Map(), timer = null, botTimers = [], ending = false;

  // Solo las preguntas que aún descartan al menos una cara de las que siguen en pie (sin usar el secreto).
  const open = t => {
    const left = [...sides[t].left];
    return QUESTIONS.filter(q => {
      if (sides[t].asked.has(q.id)) return false;
      if (left.length <= 1) return false;
      const yes = left.filter(i => q.test(board[i])).length;
      return yes > 0 && yes < left.length;
    });
  };
  const voters = t => { const team = list().filter(p => p.side === t), humans = team.filter(p => !p.bot && !away.is(p)); return humans.length ? humans : team.filter(p => p.bot); };
  const voteText = v => (v.q ? QUESTIONS.find(q => q.id === v.q).text : `¿Es ${board[v.name].name}?`);
  const hostState = (withBoard = true) => ({
    id: meta.id, startAt: m.startAt, phase: m.phase, round, until, from, teams, ...(withBoard ? { board } : {}), voted: [...votes.keys()],
    people: list().map(({ id, name, look, color, team, side }) => ({ id, name, look, color, team, side })),
    // «boards» y no «sides»: al acabar, «sides» es el marcador de los equipos.
    boards: sides.map((s, t) => ({ left: [...s.left], skip: s.skip, last: s.last, secret: m.phase === 'finished' || s.last?.win ? secrets[t] : null })),
  });
  const forPlayer = p => {
    const s = sides[p.side];
    const mates = m.phase === 'vote' ? list().filter(o => o.side === p.side && o !== p && votes.has(o.id)).map(o => [o.name, voteText(votes.get(o.id))]) : [];
    return { type: 'state', phase: m.phase, round, until, from, solo: !teams, left: [...s.left], skip: s.skip, last: s.last, vote: votes.get(p.id) || null, questions: open(p.side).map(q => ({ id: q.id, group: q.group, text: q.text })), mates };
  };
  const sync = () => { io.toHost('game:state', hostState(false)); for (const p of list()) io.toPlayer(p.id, 'game:event', forPlayer(p)); };

  io.toHost('game:start', hostState());
  io.toPlayers('game:start', { id: meta.id, startAt: m.startAt, instructions: meta.instructions, board });
  m.after(m.startAt - now(), next);

  const active = () => ALL.filter(t => list().some(p => p.side === t));
  // Cómo de buena es una pregunta: 1 si parte las caras por la mitad, 0 si no descarta nada.
  const quality = (t, q) => { const left = [...sides[t].left], yes = left.filter(i => q.test(board[i])).length; return 4 * yes * (left.length - yes) / left.length ** 2; };

  function next() {
    if (++round >= MAX_ROUNDS) {
      const left = ALL.map(t => sides[t].left.size);
      return finish(!teams || left[0] === left[1] ? null : left[0] < left[1] ? 0 : 1);
    }
    const r = round;
    botTimers.forEach(t => m.cancel(t)); botTimers = [];
    m.phase = 'vote'; votes = new Map(); from = now();
    const nonSkipped = active().filter(t => !sides[t].skip);
    const allVoters = nonSkipped.flatMap(voters);
    const ms = !nonSkipped.length ? 1500 : !allVoters.length ? 2000 : VOTE_MS;
    until = from + ms;
    sync(); timer = m.after(ms, settle);
    if (nonSkipped.length) for (const t of ALL) for (const p of list()) if (p.bot && p.side === t && !sides[t].skip) botTimers.push(m.after(2500 + Math.random() * 7000, () => {
      if (m.phase !== 'vote' || round !== r || !people.has(p.id)) return;
      const left = [...sides[t].left], qs = open(t);
      if (left.length <= 1 || !qs.length || (left.length === 2 && Math.random() < 0.5)) return vote(p, { name: pick(left) });
      const ranked = qs.sort((a, b) => quality(t, b) - quality(t, a)); vote(p, { q: pick(ranked.slice(0, 6)).id });
    }));
  }
  function vote(p, v) {
    if (m.phase !== 'vote' || sides[p.side].skip) return;
    const ok = typeof v.q === 'string' && open(p.side).some(q => q.id === v.q) ? { q: v.q } : Number.isInteger(v.name) && sides[p.side].left.has(v.name) ? { name: v.name } : null;
    if (!ok) return;
    votes.delete(p.id); votes.set(p.id, ok);
    io.toHost('game:state', hostState(false));
    for (const o of list()) if (o.side === p.side && o !== p) io.toPlayer(o.id, 'game:event', { type: 'mate', name: p.name, text: voteText(ok) });
    checkAll();
  }
  function checkAll() { // con todos los votos quedan 2 s para cambiar de idea
    if (m.phase !== 'vote') return;
    const activeSides = active().filter(t => !sides[t].skip);
    const allVoters = activeSides.flatMap(voters);
    const done = !allVoters.length || allVoters.every(p => votes.has(p.id));
    if (done && until - now() > 2000) { m.cancel(timer); from = now(); until = from + 2000; timer = m.after(2000, settle); sync(); }
  }

  // Gana la opción más votada; si empatan, la que se votó antes. Los bots solo cuentan si nadie más vota.
  function decide(t) {
    const all = list().filter(p => p.side === t && votes.has(p.id)), human = all.filter(p => !p.bot);
    const group = human.length ? human : all, count = new Map();
    for (const p of group) {
      const v = votes.get(p.id);
      const k = v.q ? `q:${v.q}` : `n:${v.name}`;
      const cur = count.get(k);
      if (cur) cur.count++; else count.set(k, { v, count: 1 });
    }
    const best = [...count.values()].sort((a, b) => b.count - a.count)[0];
    return best && { ...best.v, count: best.count, of: group.length };
  }
  function settle() {
    if (m.phase !== 'vote') return;
    botTimers.forEach(t => m.cancel(t)); botTimers = [];
    for (const p of list()) if (!sides[p.side].skip && !votes.has(p.id)) away.mark(p); // no ha votado: a la próxima no se le espera
    m.cancel(timer); m.phase = 'reveal'; from = now(); until = from + REVEAL_MS;
    const wins = ALL.map(t => {
      const s = sides[t], secret = board[secrets[t]];
      if (s.skip) { s.skip = false; s.last = { skipped: true, down: [] }; return false; }
      const d = decide(t), before = [...s.left];
      if (!d) { s.last = { none: true, down: [] }; return false; }
      for (const p of list()) { const v = p.side === t && votes.get(p.id); if (v?.q) { const g = quality(t, QUESTIONS.find(q => q.id === v.q)); p.points += Math.round(g * 100); if (g > 0.8) p.good++; } else if (v && v.name === secrets[t]) p.points += 250; }
      if (d.name === secrets[t]) for (const p of list()) if (p.side === t) p.found = 1;
      if (d.q) {
        const q = QUESTIONS.find(o => o.id === d.q), yes = !!q.test(secret);
        s.asked.add(q.id); before.forEach(i => { if (!!q.test(board[i]) !== yes) s.left.delete(i); });
        s.last = { text: q.text, yes, down: before.filter(i => !s.left.has(i)), count: d.count, of: d.of };
        return false;
      }
      const win = d.name === secrets[t];
      if (win) before.forEach(i => { if (i !== d.name) s.left.delete(i); }); else { s.left.delete(d.name); s.skip = true; }
      s.last = { text: `¿Es ${board[d.name].name}?`, yes: win, win, guess: d.name, down: before.filter(i => !s.left.has(i)), count: d.count, of: d.of };
      return win;
    });
    sync();
    if (wins.some(Boolean)) {
      ending = true;
      const decided = !teams || (wins[0] && wins[1]) ? null : wins[0] ? 0 : 1;
      return void m.after(3200, () => finish(decided));
    }
    m.after(REVEAL_MS, next);
  }

  function finish(winner) {
    if (['finished', 'done'].includes(m.phase)) return;
    botTimers.forEach(t => m.cancel(t)); botTimers = [];
    m.phase = 'finished';
    const best = list().sort((a, b) => b.points - a.points)[0], end = hostState();
    m.phase = 'done';
    const near = t => (sides[t].last?.win ? 100 : Math.min(99, Math.round((SIZE - sides[t].left.size) / (SIZE - 1) * 100))); // quien lo encuentra gana, y cuantas menos caras le queden a uno, mejor
    m.finish(winner, { teams, sides: teams && [near(0), near(1)], unit: ' %', people, scoreOf: p => p.found * 1000 + (teams ? Math.min(999, p.points) : near(p.side) * 9 + Math.min(99, Math.round(p.points / 20))), host: end, note: best?.points ? `${best.name}, por sus preguntas` : '', noteFor: id => { const p = people.get(id); return `${teams ? 'Buscabais' : 'Buscabas'} a ${board[secrets[p.side]].name}. ${plural(p.good, 'pregunta muy buena', 'preguntas muy buenas')}`; } });
  }

  return {
    input(id, data) { const p = people.get(id); if (!p) return; away.back(p); if (data.type === 'vote') vote(p, data); },
    hostState,
    playerState: id => (people.has(id) && !['finished', 'done'].includes(m.phase) ? { id: meta.id, startAt: m.startAt, instructions: meta.instructions, board, current: round >= 0 ? forPlayer(people.get(id)) : null } : null),
    offline: checkAll,
    leave(id) {
      const p = people.get(id);
      if (!p || ending || ['finished', 'done'].includes(m.phase)) return;
      people.delete(id); votes.delete(id);
      if (teams ? !list().some(o => o.team === p.team) : people.size < 2) {
        if (round < 0 || m.phase === 'countdown') { botTimers.forEach(t => m.cancel(t)); botTimers = []; m.stop(); io.end(null); return; }
        return finish(teams ? 1 - p.team : null);
      }
      io.toHost('game:state', hostState(false));
      checkAll();
    },
    stop: m.stop,
  };
}

module.exports = { meta, create, makeBoard, QUESTIONS };
