// STOP o Tutti Frutti (2 a 16 jugadores), cada cual para sí o por equipos. Sale una letra y todo el mundo
// escribe a la vez en su móvil. Luego se repasan las respuestas en la tele y entre todos se tachan las que no valen.
const { now, shuffle, pick, roster, createMatch, createAway, coalesce, leader, plural, byTeams, teamTotals } = require('./util');
const WORDS = require('./stop-palabras');

const SPIN_MS = 2600, LAST_MS = 7000; // al decir «Stop», lo que les queda a los demás
const REVIEW_MS = 8000, EACH_MS = 700, EMPTY_MS = 2400, SOON_MS = 900, TALLY_MS = 3200, TABLE_MS = 6000, MAX_LEN = 24;
const LETTERS = 'AABCCDEFGHJLLMMNOPPRSSTTV'.split('');
const CATS = [['🙋', 'Nombre'], ['🐾', 'Animal'], ['🍽️', 'Comida o bebida'], ['🌍', 'Ciudad o país'], ['🛋️', 'Cosa de casa'], ['🧑‍🚒', 'Profesión']];

const meta = {
  id: 'stop', name: 'Stop', emoji: '✋', minPlayers: 2, patient: true, maxPlayers: 16, free: true, mode: 'solo',
  time: { label: 'Tiempo para escribir', def: 60, list: [[30, '30 s'], [45, '45 s'], [60, '1 min'], [90, '1 min y medio'], [120, '2 min'], [180, '3 min']] }, rounds: { label: '¿Cuántas letras?', def: 3, list: [1, 2, 3, 5, 7, 10], short: 'Letras' },
  description: 'Una letra, cinco casillas y mucha prisa. El tutti frutti de siempre.',
  instructions: [
    '🔤 Sale una letra. Escribe en tu móvil un nombre, un animal, una comida… que empiecen por ella.',
    '✋ ¿Lo tienes todo? Pulsa «¡STOP!» y a los demás les quedarán 7 segundos.',
    '👀 Después se repasan todas las respuestas. En tu móvil puedes tachar las que no valgan.',
    '⭐ 10 puntos si nadie más la ha puesto, 5 si está repetida y 20 si solo tú tienes respuesta.',
  ],
};

const plain = s => String(s || '').normalize('NFD').replace(/n\u0303/gi, 'Ñ').replace(/[\u0300-\u036f]/g, '').toUpperCase();
const clean = s => String(s || '').replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trimStart().slice(0, MAX_LEN);
// Para comparar: sin tildes, signos ni artículo delante. «Los polvorones» y «Polvorones» son lo mismo.
const norm = s => plain(s).replace(/[^A-ZÑ0-9 ]/g, '').replace(/\s+/g, ' ').trim().replace(/^(EL|LA|LOS|LAS|UN|UNA) (?=\S)/, '').replace(/\s+/g, '');
const starts = (s, ch) => { const a = norm(s), b = plain(s).replace(/[^A-ZÑ]/g, ''); return a.length > 1 && b.length > 1 && (a[0] === ch || b[0] === ch); };

function create(room, io, opts = {}) {
  const m = createMatch(io), away = createAway(room), teams = byTeams(room, opts), ROUNDS = opts.rounds || 3, WRITE_MS = (opts.time || 60) * 1000;
  const people = new Map(roster(room).map(p => [p.id, { ...p, points: 0, best: 0, gained: 0, answers: [], ok: false }]));
  const list = () => [...people.values()], humans = () => list().filter(p => !p.bot);
  const used = (room.usedStop ||= new Set());
  let step = 'countdown', round = 0, letter = '', cats = [], openAt = 0, stopFrom = 0, until = 0, from = 0, timer = null, caller = '', cat = 0, items = [];

  const scores = () => (teams ? teamTotals(list(), p => p.points) : null);
  const filled = p => cats.filter((_, k) => starts(p.answers[k], letter)).length;
  // Votos que hacen falta para tachar una respuesta: con mucha gente no basta con uno.
  const enough = () => { const n = humans().filter(p => !away.is(p)).length - 1; return n <= 1 ? 1 : Math.max(2, Math.ceil(n * 0.4)); };

  const common = () => ({ id: meta.id, phase: m.phase, startAt: m.startAt, teams, step, round, total: ROUNDS, letter, cats, openAt, stopFrom, from, until, caller, cat, ready: humans().filter(p => p.ok).length, humans: humans().filter(p => !away.is(p)).length });
  const itemOut = o => ({ id: o.id, text: o.text, state: o.state, pts: o.pts, votes: o.votes.size, need: enough() });
  const hostState = () => ({
    ...common(), scores: scores(), items: ['review', 'tally'].includes(step) ? items.map(itemOut) : [],
    people: list().map(p => ({ id: p.id, name: p.name, look: p.look, color: p.color, team: p.team, points: p.points, gained: p.gained, filled: step === 'write' ? filled(p) : 0, ok: p.ok })),
  });
  const forPlayer = p => ({
    ...common(), instructions: meta.instructions, points: p.points, gained: p.gained, answers: p.answers, ok: p.ok,
    // Lo mismo que se ve en la tele y en el mismo orden: se puede mirar a cualquiera de los dos sitios.
    items: ['review', 'tally'].includes(step) ? items.map(o => ({ ...itemOut(o), name: people.get(o.id)?.name || '', team: people.get(o.id)?.team, mine: o.id === p.id, bad: o.votes.has(p.id) })) : [],
    table: step === 'table' ? list().sort((a, b) => b.points - a.points).map(q => ({ name: q.name, look: q.look, color: q.color, team: q.team, points: q.points, gained: q.gained, mine: q === p })) : [], scores: scores(),
  });
  // Tele y móviles reciben siempre lo mismo y a la vez: votos, quién está listo y cuánto tiempo queda.
  const pushHost = coalesce(() => { io.toHost('game:state', hostState()); if (step !== 'write') for (const p of list()) if (!p.bot) io.toPlayer(p.id, 'game:event', { type: 'sync', ...forPlayer(p) }); }, 100);
  const syncAll = () => { pushHost.flush(); if (step === 'write') for (const p of list()) io.toPlayer(p.id, 'game:event', { type: 'sync', ...forPlayer(p) }); };

  io.toHost('game:start', hostState());
  for (const p of list()) io.toPlayer(p.id, 'game:start', forPlayer(p));
  m.after(m.startAt - now(), () => { m.phase = 'playing'; startRound(); });

  function startRound() {
    if (m.phase !== 'playing') return;
    if (LETTERS.every(c => used.has(c))) used.clear();
    letter = pick(LETTERS.filter(c => !used.has(c))); used.add(letter); round++; caller = ''; items = [];
    cats = [...CATS.slice(0, 4), CATS[4 + (round + 1) % 2]]; list().forEach(p => { p.answers = cats.map(() => ''); p.gained = 0; p.ok = false; });
    step = 'write'; openAt = from = now() + SPIN_MS; stopFrom = 0; until = openAt + WRITE_MS; syncAll();
    timer = m.after(until - now(), review);
    const r = round;
    for (const p of list()) if (p.bot) cats.forEach((c, k) => { const words = WORDS[letter]?.[CATS.indexOf(c)]; if (words && Math.random() < 0.85) m.after(SPIN_MS + 3000 + k * 4500 + Math.random() * 6000, () => { if (step === 'write' && round === r && people.has(p.id)) { p.answers[k] = pick(words); pushHost(); } }); });
  }
  function callStop(p) {
    if (step !== 'write' || caller || now() < openAt || filled(p) < cats.length) return;
    caller = p.name; stopFrom = now(); until = Math.min(until, stopFrom + LAST_MS); m.cancel(timer); timer = m.after(until - now() + 250, review); // el último suspiro de quien estaba escribiendo
    const e = { type: 'stop', name: p.name, from: stopFrom, stopFrom, until }; io.toHost('game:event', e); io.toPlayers('game:event', e);
  }

  // ---------- Repaso: una categoría cada vez ----------
  function judge() {
    const good = items.filter(o => o.state !== 'empty' && o.state !== 'wrong' && o.votes.size < enough());
    for (const o of items) {
      if (o.state === 'empty' || o.state === 'wrong') { o.pts = 0; continue; }
      if (!good.includes(o)) { o.state = 'bad'; o.pts = 0; continue; }
      const same = good.filter(q => q.key === o.key).length; o.state = same > 1 ? 'repeat' : good.length === 1 && items.length > 1 ? 'only' : 'unique'; o.pts = { repeat: 5, only: 20, unique: 10 }[o.state];
    }
  }
  const rejudge = () => { items.forEach(q => { if (q.state === 'bad') q.state = 'unique'; }); judge(); };
  function review() { if (m.phase !== 'playing') return; cat = -1; nextCat(); }
  function nextCat() {
    if (m.phase !== 'playing') return;
    if (++cat >= cats.length) return table();
    step = 'review'; list().forEach(p => { p.ok = p.bot; });
    items = list().map(p => { const text = clean(p.answers[cat]).trim(); return { id: p.id, text, key: norm(text), votes: new Set(), pts: 0, state: !text ? 'empty' : starts(text, letter) ? 'unique' : 'wrong' }; }).sort((a, b) => !a.text - !b.text);
    const n = items.filter(o => o.text).length, ms = !n ? EMPTY_MS : humans().every(p => p.ok || away.is(p)) ? 2500 : REVIEW_MS + EACH_MS * n;
    from = now(); until = from + ms; judge(); syncAll(); m.cancel(timer); timer = m.after(ms, () => { humans().filter(p => !p.ok && !items.some(o => o.votes.has(p.id))).forEach(p => { p.idle = (p.idle || 0) + 1; if (p.idle > 4) away.mark(p); }); tally(); });
  }
  function allOk() { if (step === 'review' && humans().every(p => p.ok || away.is(p))) { m.cancel(timer); const ms = Math.min(SOON_MS, Math.max(0, until - now())); const part = Math.max(0.05, (until - now()) / Math.max(1, until - from)); until = now() + ms; from = until - ms / part; timer = m.after(ms, tally); pushHost.flush(); } }
  function tally() {
    if (step !== 'review') return;
    judge(); m.cancel(timer); items.forEach(o => { const p = people.get(o.id); if (p) { p.points += o.pts; p.gained += o.pts; if (o.pts >= 10) p.best++; } });
    step = 'tally'; from = now(); until = from + TALLY_MS; syncAll(); timer = m.after(TALLY_MS, nextCat);
  }
  function table() { step = 'table'; from = now(); until = from + TABLE_MS; syncAll(); timer = m.after(TABLE_MS, () => (round >= ROUNDS ? finish() : startRound())); }

  function finish(winnerOverride) {
    if (m.phase === 'finished') return;
    pushHost.cancel();
    const top = [...list()].sort((a, b) => b.points - a.points)[0];
    const winner = winnerOverride !== undefined ? winnerOverride : (teams ? leader(scores()) : null);
    m.finish(winner, {
      free: !teams, host: { scores: scores() }, people, scoreOf: p => p.points, note: top?.points ? `${top.name}, con ${top.points} puntos` : '',
      noteFor: id => { const p = people.get(id); return `${p.points} puntos · ${plural(p.best, 'respuesta única', 'respuestas únicas')}`; },
    });
  }

  return {
    input(id, data) {
      const p = people.get(id); if (!p || m.phase !== 'playing') return;
      p.idle = 0; if (away.back(p)) pushHost();
      if (data.type === 'write' && step === 'write' && now() >= openAt - 100 && Number.isInteger(data.k) && data.k >= 0 && data.k < cats.length) { const was = filled(p); p.answers[data.k] = clean(data.text); if (filled(p) !== was) pushHost(); }
      else if (data.type === 'stop') callStop(p);
      else if (data.type === 'bad' && step === 'review') {
        const o = items.find(q => q.id === data.id); if (!o || o.id === id || !o.text || o.state === 'wrong') return;
        if (data.cat !== cat) return;
        p.ok = false;
        data.on ? o.votes.add(id) : o.votes.delete(id); rejudge(); pushHost();
      } else if (data.type === 'ok' && step === 'review' && data.cat === cat) {
        p.ok = data.on === false ? false : !p.ok;
        pushHost(); allOk();
      }
    },
    hostState,
    playerState: id => (people.has(id) && m.phase !== 'finished' ? forPlayer(people.get(id)) : null),
    offline() { if (step === 'review') { rejudge(); pushHost(); allOk(); } },
    leave(id) {
      if (!people.delete(id) || m.phase === 'finished') return;
      items = items.filter(o => o.id !== id);
      items.forEach(o => o.votes.delete(id));
      if (people.size < 2) return m.phase === 'playing' ? finish() : (pushHost.cancel(), m.stop(), io.end(null));
      if (teams && [0, 1].some(t => !list().some(o => o.team === t))) return m.phase === 'playing' ? finish(list()[0]?.team ?? null) : (pushHost.cancel(), m.stop(), io.end(null));
      if (step === 'review') {
        rejudge();
        if (!items.some(o => o.text) && until - now() > EMPTY_MS) { m.cancel(timer); from = now(); until = from + EMPTY_MS; timer = m.after(EMPTY_MS, tally); }
      }
      pushHost();
      if (step === 'review') allOk();
    },
    stop() { pushHost.cancel(); m.stop(); },
    test: { people, info: () => ({ step, round, letter, cat, items, cats }) }, // para las pruebas
  };
}

module.exports = { meta, create, norm, starts };
