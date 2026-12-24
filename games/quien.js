// ¿QUIÉN ES QUIÉN?: cada equipo busca a un personaje secreto distinto en el mismo tablero de 24. En cada
// ronda los dos equipos votan a la vez una pregunta de sí o no (o se arriesgan con un nombre) y el
// tablero baja solo las caras que ya no pueden ser. El tablero se inventa en cada partida.
const { now, pick, shuffle, roster, createMatch, createAway, plural } = require('./util');

const SIZE = 24, VOTE_MS = 25000, REVEAL_MS = 6000, MAX_ROUNDS = 14;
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
  id: 'quien', name: '¿Quién es quién?', emoji: '🧐', minPlayers: 2, patient: true,
  description: 'Descubrid al personaje secreto a base de preguntas de sí o no.',
  instructions: [
    '🧐 Cada equipo busca a su personaje secreto entre los 24 del tablero.',
    '🗳️ En cada ronda votáis una pregunta en el móvil. Sale la más votada.',
    '🙅 Las caras que ya no pueden ser se bajan solas.',
    '🎯 Si creéis saberlo, arriesgaos con un nombre. Si falláis, perdéis la ronda siguiente.',
    '🏆 Gana quien lo encuentre antes. Si lo encontráis a la vez, hay empate.',
  ],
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

function create(room, io) {
  const m = createMatch(io), away = createAway(room), board = makeBoard();
  const people = new Map(roster(room).map(p => [p.id, { ...p, points: 0, good: 0 }]));
  const list = () => [...people.values()];
  const [s0, s1] = shuffle([...Array(SIZE).keys()]), secrets = [s0, s1];
  const sides = [0, 1].map(() => ({ left: new Set(board.keys()), asked: new Set(), skip: false, last: null, history: [] }));
  let round = -1, until = 0, votes = new Map(), timer = null;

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
  const voters = t => { const team = list().filter(p => p.team === t), humans = team.filter(p => !p.bot && !away.is(p)); return humans.length ? humans : team; };
  const hostState = () => ({
    id: meta.id, startAt: m.startAt, phase: m.phase, round, until, board, voted: [...votes.keys()],
    people: list().map(({ id, name, look, color, team }) => ({ id, name, look, color, team })),
    sides: sides.map((s, t) => ({ left: [...s.left], skip: s.skip, last: s.last, secret: m.phase === 'finished' || s.last?.win ? secrets[t] : null })),
  });
  const forPlayer = p => {
    const s = sides[p.team];
    return { type: 'state', phase: m.phase, round, until, left: [...s.left], skip: s.skip, last: s.last, vote: votes.get(p.id) || null, questions: open(p.team).map(q => ({ id: q.id, group: q.group, text: q.text })), mates: voters(p.team).length };
  };
  const sync = () => { io.toHost('game:state', hostState()); for (const p of list()) io.toPlayer(p.id, 'game:event', forPlayer(p)); };

  io.toHost('game:start', hostState());
  io.toPlayers('game:start', { id: meta.id, startAt: m.startAt, instructions: meta.instructions, board });
  m.after(m.startAt - now(), next);

  // Cómo de buena es una pregunta: 1 si parte las caras por la mitad, 0 si no descarta nada.
  const quality = (t, q) => { const left = [...sides[t].left], yes = left.filter(i => q.test(board[i])).length; return 4 * yes * (left.length - yes) / left.length ** 2; };

  function next() {
    if (++round >= MAX_ROUNDS) {
      const [a, b] = [sides[0].left.size, sides[1].left.size];
      return finish(a === b ? null : a < b ? 0 : 1);
    }
    m.phase = 'vote'; votes = new Map(); until = now() + VOTE_MS;
    sync(); timer = m.after(VOTE_MS, settle);
    for (const t of [0, 1]) for (const p of list()) if (p.bot && p.team === t && !sides[t].skip) m.after(2500 + Math.random() * 7000, () => {
      const left = [...sides[t].left], qs = open(t);
      if (left.length <= 1 || !qs.length || (left.length === 2 && Math.random() < 0.5)) return vote(p, { name: pick(left) });
      const ranked = qs.sort((a, b) => quality(t, b) - quality(t, a)); vote(p, { q: pick(ranked.slice(0, 6)).id });
    });
    if (sides[0].skip && sides[1].skip) { m.cancel(timer); timer = m.after(1500, settle); }
  }
  function vote(p, v) {
    if (m.phase !== 'vote' || sides[p.team].skip) return;
    const ok = typeof v.q === 'string' && open(p.team).some(q => q.id === v.q) ? { q: v.q } : Number.isInteger(v.name) && sides[p.team].left.has(v.name) ? { name: v.name } : null;
    if (!ok) return;
    votes.delete(p.id); votes.set(p.id, ok);
    io.toHost('game:state', hostState());
    for (const o of list()) if (o.team === p.team && o !== p) io.toPlayer(o.id, 'game:event', { type: 'mate', name: p.name, text: ok.q ? QUESTIONS.find(q => q.id === ok.q).text : `¿Es ${board[ok.name].name}?` });
    checkAll();
  }
  function checkAll() { // con todos los votos quedan 2 s para cambiar de idea
    const waiting = [0, 1].some(t => !sides[t].skip && voters(t).some(p => !votes.has(p.id)));
    if (m.phase === 'vote' && !waiting && until - now() > 2000) { m.cancel(timer); until = now() + 2000; timer = m.after(2000, settle); sync(); }
  }

  // Gana la opción más votada; si empatan, la que se votó antes. Los bots solo cuentan si nadie más vota.
  function decide(t) {
    const all = list().filter(p => p.team === t && votes.has(p.id)), human = all.filter(p => !p.bot), count = new Map();
    for (const [id, v] of votes) { if (!(human.length ? human : all).some(p => p.id === id)) continue; const k = JSON.stringify(v); count.set(k, (count.get(k) || 0) + 1); }
    const best = [...count].sort((a, b) => b[1] - a[1])[0];
    return best && { ...JSON.parse(best[0]), count: best[1], of: (human.length ? human : all).length };
  }
  function settle() {
    if (m.phase !== 'vote') return;
    for (const p of list()) if (!sides[p.team].skip && !votes.has(p.id)) away.mark(p); // no ha votado: a la próxima no se le espera
    m.cancel(timer); m.phase = 'reveal'; until = now() + REVEAL_MS;
    const wins = [0, 1].map(t => {
      const s = sides[t], secret = board[secrets[t]];
      if (s.skip) { s.skip = false; s.last = { skipped: true, down: [] }; return false; }
      const d = decide(t), before = [...s.left];
      if (!d) { s.last = { none: true, down: [] }; return false; }
      for (const p of list()) { const v = p.team === t && votes.get(p.id); if (v?.q) { const g = quality(t, QUESTIONS.find(q => q.id === v.q)); p.points += Math.round(g * 100); if (g > 0.8) p.good++; } else if (v && v.name === secrets[t]) p.points += 250; }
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
    if (wins[0] || wins[1]) return void m.after(3200, () => finish(wins[0] && wins[1] ? null : wins[0] ? 0 : 1));
    m.after(REVEAL_MS, next);
  }

  function finish(winner) {
    if (m.phase === 'finished') return;
    m.phase = 'finished';
    const best = list().sort((a, b) => b.points - a.points)[0], end = hostState();
    m.phase = 'done';
    m.finish(winner, { people, scoreOf: p => p.points, host: end, note: best?.points ? `${best.name}, por sus preguntas` : '', noteFor: id => { const p = people.get(id); return `Buscabais a ${board[secrets[p.team]].name}. ${plural(p.good, 'pregunta muy buena', 'preguntas muy buenas')}`; } });
  }

  return {
    input(id, data) { const p = people.get(id); if (!p) return; away.back(p); if (data.type === 'vote') vote(p, data); },
    hostState,
    playerState: id => (people.has(id) && !['finished', 'done'].includes(m.phase) ? { id: meta.id, startAt: m.startAt, instructions: meta.instructions, board, current: round >= 0 ? forPlayer(people.get(id)) : null } : null),
    offline: checkAll,
    leave(id) {
      const p = people.get(id);
      if (!p || ['finished', 'done'].includes(m.phase)) return;
      people.delete(id); votes.delete(id);
      if (!list().some(o => o.team === p.team)) return finish(1 - p.team);
      checkAll();
    },
    stop: m.stop,
  };
}

module.exports = { meta, create, makeBoard, QUESTIONS };
