// LA POLILLA TRAMPOSA: adaptación para 3-12 personas del juego de cartas en el que hay que hacer trampas.
// Por turnos se echa una carta un número mayor o menor que la del montón. Las polillas no se pueden
// jugar: solo se quitan de encima colándolas a escondidas. La chinche guardiana vigila la tele, donde
// se ve caer la carta, y acusa. Gana quien se queda sin cartas o con las menos malas.
// Aquí manda el servidor: cada móvil solo recibe su mano y la tele, cuántas cartas tiene cada cual.
const { now, pick, shuffle, stampOf, graceOf, roster, createMatch, createAway, plural, byTeams } = require('./util');

const SEVEN = 7;                    // a partir de aquí: dos montones, dos turnos y dos chinches
const TURN_MS = 12000, TURN_FAST_MS = 9000;
const SLIP_MS = 2600;               // lo que tarda en caer una carta colada: es cuando se puede pillar
const SLIP_GAP_MS = 2500;           // entre una trampa (o amago) y la siguiente
const FALSE_MS = 2500;              // tras acusar mal, la chinche descansa
const MOSQUITO_MS = 4500, ROACH_MS = 4500, SPIDER_MS = 9000;
const PENALTY = { num: 1, hormiga: 5, cucaracha: 5, mosquito: 5, arana: 5, polilla: 10 };
const DECK = { num: 8, hormiga: 1, cucaracha: 1, mosquito: 1, arana: 1, polilla: 1.6 }; // copias de cada número

const meta = {
  id: 'polilla', name: 'La polilla tramposa', emoji: '🦋', minPlayers: 3, patient: true, maxPlayers: 16, free: true, dots: true, mode: 'solo',
  time: { label: 'Duración máxima', def: 5, list: [[3, '3 min'], [5, '5 min'], [8, '8 min'], [12, '12 min']], short: 'Como mucho' }, rounds: { label: '¿Cuántas partidas?', def: 1, list: [1, 2, 3, 5, 7, 10], series: true },
  description: 'Cartas para 3 a 16 tramposos: quédate sin ellas sin que te pillen.',
  instructions: [
    '🃏 En tu turno, juega una carta con un número más o uno menos que la del montón. Del 5 se pasa al 1.',
    '🦋 Las polillas no se pueden jugar. Solo te libras de ellas haciendo trampas.',
    '🤫 Para colar una carta, deslízala hacia abajo. En la tele se verá cómo cae. Con «Amago» solo lo finges. La última no se puede colar.',
    '🔍 La chinche no puede hacer trampas: vigila la tele y acusa desde el móvil. Si acierta, el tramposo pasa a ser la chinche.',
    '🐜 Hormiga: todos roban una. 🕷️ Araña: regalas una carta. 🦟 Mosquito: el último en dar la palmada roba dos. 🪳 Cucaracha: quien tenga ese número puede soltarlo ya.',
  ],
};

const next1 = v => v % 5 + 1, prev1 = v => (v + 3) % 5 + 1;
const fits = (card, top) => card.k !== 'polilla' && (card.v === next1(top.v) || card.v === prev1(top.v));

function makeDeck(players) {
  const times = Math.max(1, Math.ceil(players / 4)), deck = [];
  let n = 0;
  for (const [k, copies] of Object.entries(DECK)) for (let i = 0, total = Math.round(copies * 5 * times); i < total; i++) deck.push({ n: n++, k, v: i % 5 + 1 });
  return shuffle(deck);
}

function create(room, io, opts = {}) {
  const LIMIT_MS = (opts.time || 5) * 60000, teams = byTeams(room, opts);
  const m = createMatch(io), seats = shuffle(roster(room)), big = seats.length >= SEVEN;
  const handSize = seats.length <= 8 ? 8 : 7, turnMs = big ? TURN_FAST_MS : TURN_MS;
  const people = new Map(seats.map(p => [p.id, { ...p, hand: [], guard: false, slip: null, readyAt: 0, blockedUntil: 0, cheats: 0, caught: 0, catches: 0, misses: 0 }]));
  const list = () => [...people.values()];
  const deck = makeDeck(seats.length), used = [];
  const piles = [], turns = []; // turns: { id, until, timer, botTimer }, uno por montón
  let special = null;           // mosquito, cucaracha o araña en marcha
  let endAt = 0, waiting = false;

  // Repartir. El montón empieza siempre con un número normal.
  for (const p of list()) while (p.hand.length < handSize) p.hand.push(deck.pop());
  for (let i = 0; i < (big ? 2 : 1); i++) piles.push(deck.splice(deck.findIndex(c => c.k === 'num'), 1)[0]);
  shuffle(list()).slice(0, big ? 2 : 1).forEach(p => { p.guard = true; });

  // ---------- Lo que ve cada cual ----------
  const face = c => ({ n: c.n, k: c.k, v: c.v });
  const publicSpecial = () => special && { kind: special.kind, by: special.by, v: special.v, until: special.until, done: special.kind === 'mosquito' ? [...special.hits.keys()] : undefined };
  const hostState = () => ({
    id: meta.id, startAt: m.startAt, phase: m.phase, endAt, piles: piles.map(face), deck: deck.length, special: publicSpecial(), turnMs,
    turns: turns.map(t => ({ id: t.id, until: t.until })),
    people: list().map(p => ({ id: p.id, name: p.name, look: p.look, color: p.color, team: p.team, count: p.hand.length, guard: p.guard })),
  });
  const forPlayer = p => ({
    type: 'hand', hand: p.hand.map(face), guard: p.guard, piles: piles.map(face), special: publicSpecial(), mine: special?.by === p.id, endAt,
    turn: turns.find(t => t.id === p.id)?.until || 0, turnMs, readyAt: p.readyAt, blockedUntil: p.blockedUntil,
    slip: p.slip ? { until: p.slip.until, fake: p.slip.fake } : null,
    others: list().filter(o => o !== p).map(o => ({ id: o.id, name: o.name, look: o.look, color: o.color, count: o.hand.length, guard: o.guard })),
  });
  const push = () => io.toHost('game:state', hostState());
  const tell = p => { if (!p.bot) io.toPlayer(p.id, 'game:event', forPlayer(p)); };
  const sync = () => { push(); list().forEach(tell); }, away = createAway(room);
  const say = (type, extra = {}) => io.toHost('game:event', { type, ...extra });

  io.toHost('game:start', hostState());
  io.toPlayers('game:start', { id: meta.id, startAt: m.startAt, instructions: meta.instructions });
  m.after(m.startAt - now(), () => {
    m.phase = 'playing'; endAt = now() + LIMIT_MS;
    const ids = [...people.keys()];
    piles.forEach((_, i) => { turns.push({ id: null, until: 0, timer: null, botTimer: null }); startTurn(i, ids[Math.floor(i * ids.length / piles.length)]); });
    m.after(LIMIT_MS, finish);
    list().filter(p => p.bot).forEach(botLoop);
    sync();
  });

  // ---------- Cartas ----------
  function draw(p, n) {
    for (; n > 0; n--) {
      if (!deck.length) { if (!used.length) return; deck.push(...shuffle(used.splice(0))); }
      p.hand.push(deck.pop());
    }
  }
  const take = (p, n) => { const i = p.hand.findIndex(c => c.n === n); return i < 0 ? null : p.hand.splice(i, 1)[0]; };
  function place(i, card) { used.push(piles[i]); piles[i] = card; }

  // ---------- Turnos ----------
  function startTurn(i, id) {
    const t = turns[i]; m.cancel(t.timer); m.cancel(t.botTimer); t.botTimer = null;
    const p = people.get(id), ms = away.wait(p, turnMs); // a quien no está no se le espera
    Object.assign(t, { id, until: now() + ms });
    t.timer = m.after(ms + graceOf(room.players.get(id)), () => { away.mark(p); draw(p, 1); say('draw', { ids: [id], n: 1 }); pass(i); sync(); });
    if (p.bot) botTurn(p, i);
  }
  // Siguiente en la mesa que no esté jugando ya en el otro montón.
  function pass(i) {
    const ids = [...people.keys()], busy = new Set(turns.filter((_, j) => j !== i).map(t => t.id));
    let at = ids.indexOf(turns[i].id);
    do at = (at + 1) % ids.length; while (busy.has(ids[at]));
    startTurn(i, ids[at]);
  }
  // Mosquito, cucaracha y araña paran los relojes de turno.
  function freeze() { turns.forEach(t => { m.cancel(t.timer); m.cancel(t.botTimer); t.botTimer = null; }); }
  function resume() { special = null; turns.forEach((t, i) => startTurn(i, t.id)); sync(); }

  function play(p, n) {
    if (!Number.isInteger(n)) return;
    const i = turns.findIndex(t => t.id === p.id), card = p.hand.find(c => c.n === n);
    if (!card) return;
    if ((p.hand.length === 1 || (card.k === 'arana' && p.hand.length <= 2)) && p.slip && !p.slip.fake) return nope(p, 'Espera a que termine de caer tu carta');
    if (special?.kind === 'cucaracha' && card.v === special.v && card.k !== 'polilla') return roach(p, card);
    if (special || i < 0) return nope(p, special ? '' : 'Aún no es tu turno');
    // Se puede echar en cualquiera de los montones; si vale en los dos, en el del propio turno.
    const spot = [i, ...piles.keys()].find(j => fits(card, piles[j]));
    if (spot === undefined) return nope(p, card.k === 'polilla' ? 'Las polillas no se juegan: cuélala' : 'Esa no encaja');
    take(p, n); place(spot, card);
    say('play', { id: p.id, card: face(card), pile: spot });
    pass(i);
    if (card.k === 'hormiga') { const ids = list().filter(o => o !== p).map(o => { draw(o, 1); return o.id; }); say('hormiga', { id: p.id }); say('draw', { ids, n: 1 }); }
    if (!p.hand.length && card.k !== 'arana') return finish();
    if (card.k === 'mosquito') return mosquito(p);
    if (card.k === 'cucaracha') return startRoach(p, card);
    if (card.k === 'arana') return spider(p);
    sync();
  }
  const nope = (p, text) => { if (text) io.toPlayer(p.id, 'game:event', { type: 'nope', text }); };

  function pickUp(p) {
    const i = turns.findIndex(t => t.id === p.id);
    if (special || i < 0) return;
    draw(p, 1); say('draw', { ids: [p.id], n: 1 }); pass(i); sync();
  }

  // ---------- Cartas especiales ----------
  function mosquito(p) {
    freeze();
    const cur = special = { kind: 'mosquito', by: p.id, until: now() + MOSQUITO_MS, hits: new Map() };
    for (const o of list()) if (o.bot && o !== p) m.after(650 + Math.random() * 1500, () => { if (special === cur && people.has(o.id)) slap(o, now()); });
    special.timer = m.after(MOSQUITO_MS + 250, endMosquito);
    say('mosquito', { id: p.id }); sync();
  }
  function slap(p, at) {
    if (special?.kind !== 'mosquito' || p.id === special.by || special.hits.has(p.id) || at > special.until) return;
    special.hits.set(p.id, at); say('slap', { id: p.id });
    const left = list().filter(o => o.id !== special.by && !special.hits.has(o.id));
    // Cuando solo falta uno, se espera un momento por si su palmada viene de camino y fue antes.
    if (left.length <= 1 && !special.closing) { special.closing = true; m.cancel(special.timer); special.timer = m.after(Math.max(60, ...list().map(o => graceOf(room.players.get(o.id)))), endMosquito); }
  }
  function endMosquito() {
    const { by, hits } = special, missing = list().filter(o => o.id !== by && !hits.has(o.id));
    const last = missing.length ? missing : list().filter(o => hits.has(o.id)).sort((a, b) => hits.get(b.id) - hits.get(a.id)).slice(0, 1);
    last.forEach(o => draw(o, 2));
    say('late', { ids: last.map(o => o.id) }); say('draw', { ids: last.map(o => o.id), n: 2 });
    resume();
  }

  function startRoach(p, card) {
    freeze();
    const cur = special = { kind: 'cucaracha', by: p.id, v: card.v, pile: piles.indexOf(card), until: now() + ROACH_MS };
    special.timer = m.after(ROACH_MS + 150, resume);
    for (const o of list()) { const c = o.bot && o.hand.find(q => q.v === card.v && q.k !== 'polilla'); if (c) m.after(900 + Math.random() * 3200, () => { if (special === cur && people.has(o.id)) play(o, c.n); }); }
    say('cucaracha', { id: p.id, v: card.v }); sync();
  }
  function roach(p, card) { // la primera que llega se la queda; no dispara su efecto
    m.cancel(special.timer); take(p, card.n); place(special.pile, card);
    say('play', { id: p.id, card: face(card), pile: special.pile, fast: true });
    if (!p.hand.length) return finish();
    resume();
  }

  function spider(p) {
    if (!p.hand.some(c => c.k !== 'polilla')) { if (!p.hand.length) return finish(); return sync(); } // solo le quedan polillas
    const others = list().filter(o => o !== p);
    if (!others.length) return finish();
    freeze();
    special = { kind: 'arana', by: p.id, until: now() + SPIDER_MS };
    const any = () => {
      const target = pick(list().filter(o => o !== p));
      const gift = pick(p.hand.filter(c => c.k !== 'polilla'));
      if (target && gift) give(p, target.id, gift.n, true); else resume();
    };
    special.timer = m.after(p.bot ? 1600 : SPIDER_MS + 200, any);
    say('arana', { id: p.id }); sync();
  }
  function give(p, to, n, auto = false) {
    const o = people.get(to), card = p.hand.find(c => c.n === n);
    if (special?.kind !== 'arana' || special.by !== p.id || !o || o === p || !card || card.k === 'polilla') return;
    if (p.hand.length === 1 && p.slip && !p.slip.fake) return auto ? resume() : nope(p, 'Espera a que termine de caer tu carta');
    m.cancel(special.timer); o.hand.push(take(p, n));
    say('give', { from: p.id, to }); io.toPlayer(to, 'game:event', { type: 'gift', from: p.name, card: face(card) });
    if (!p.hand.length) return finish();
    resume();
  }

  // ---------- Trampas ----------
  // La carta cae poco a poco: si la chinche acusa mientras cae, vuelve a la mano. Un amago se ve casi
  // igual, pero la carta no se va. Nadie más que el tramposo sabe cuál de las dos cosas ha sido.
  function cheat(p, n, fake, at) {
    if (m.phase !== 'playing' || p.guard || p.slip || special || at < p.readyAt) return;
    const card = p.hand.find(c => c.n === n);
    if (!card) return;
    if (!fake && p.hand.length < 2) return nope(p, 'La última no se puede colar');
    if (fake && !p.hand.length) return;
    const slip = { at: now(), fake, card, until: now() + SLIP_MS };
    p.slip = slip; p.readyAt = slip.until + SLIP_GAP_MS;
    if (!fake) take(p, n);
    say('slip', { id: p.id, at: slip.at, until: slip.until, fake });
    io.toPlayer(p.id, 'game:event', { type: 'slipping', until: slip.until, fake });
    slip.timer = m.after(SLIP_MS + Math.max(0, ...list().filter(o => o.guard).map(o => graceOf(room.players.get(o.id)))), () => {
      p.slip = null;
      if (!fake) { used.push(card); p.cheats++; io.toPlayer(p.id, 'game:event', { type: 'away' }); }
      push(); tell(p);
    });
    tell(p);
  }
  function accuse(guard, id, at) {
    const p = people.get(id);
    if (m.phase !== 'playing' || special || !guard.guard || !p || p === guard || p.guard || at < guard.blockedUntil) return;
    const s = p.slip;
    if (s && !s.fake && at >= s.at && at <= s.until + 40) {
      m.cancel(s.timer); p.slip = null; p.caught++; guard.catches++;
      p.hand.push(s.card);
      // La chinche le regala una carta (la que más le pesa) y le pasa el puesto.
      if (guard.hand.length > 1) { const worst = [...guard.hand].sort((a, b) => PENALTY[b.k] - PENALTY[a.k])[0]; p.hand.push(take(guard, worst.n)); }
      guard.guard = false; p.guard = true; p.blockedUntil = now() + 1200; guard.readyAt = now() + 1500;
      say('caught', { id: p.id, by: guard.id, card: face(s.card) });
      io.toPlayer(p.id, 'game:event', { type: 'caught', by: guard.name }); io.toPlayer(guard.id, 'game:event', { type: 'catch', name: p.name });
      return sync();
    }
    guard.misses++; guard.blockedUntil = now() + FALSE_MS; draw(guard, 1);
    say('false', { id: p.id, by: guard.id }); say('draw', { ids: [guard.id], n: 1 });
    io.toPlayer(guard.id, 'game:event', { type: 'miss', name: p.name, until: guard.blockedUntil });
    push(); tell(guard);
  }

  // ---------- Bots ----------
  function botTurn(p, i) {
    const t = turns[i]; m.cancel(t.botTimer);
    t.botTimer = m.after(1300 + Math.random() * 2600, () => {
      t.botTimer = null;
      if (special || turns[i].id !== p.id || !people.has(p.id)) return;
      const c = shuffle(p.hand).sort((a, b) => PENALTY[b.k] - PENALTY[a.k]).find(q => piles.some(top => fits(q, top)));
      if (c) play(p, c.n); else pickUp(p);
    });
  }
  function botLoop(p) {
    const sly = () => m.after(2800 + Math.random() * 8200, () => {
      if (!people.has(p.id)) return;
      const worst = [...p.hand].sort((a, b) => PENALTY[b.k] - PENALTY[a.k])[0];
      if (worst && !p.guard && !special) cheat(p, worst.n, p.hand.length < 2 || Math.random() < 0.3, now());
      sly();
    });
    const watch = () => m.after(950 + Math.random() * 650, () => {
      if (!people.has(p.id)) return;
      if (p.guard && now() >= p.blockedUntil) {
        const o = list().find(q => q.slip && !q.guard && now() - q.slip.at > 450 && now() <= q.slip.until);
        if (o && Math.random() < (o.slip.fake ? 0.25 : 0.6)) accuse(p, o.id, now());
      }
      watch();
    });
    sly(); watch();
  }

  // ---------- Final ----------
  const penalty = p => p.hand.reduce((n, c) => n + PENALTY[c.k], 0);
  function finish(winOverride) {
    if (m.phase === 'finished') return;
    for (const p of list()) if (p.slip && !p.slip.fake) used.push(p.slip.card); // lo que estaba cayendo, caído está
    const cap = Math.max(100, ...list().map(penalty)) + 10;
    const scoreOf = p => Math.max(1, cap - penalty(p) + (p.hand.length ? 0 : 10));
    const order = list().sort((a, b) => scoreOf(b) - scoreOf(a)), best = order[0], sly = list().sort((a, b) => b.cheats - a.cheats)[0];
    const hands = Object.fromEntries(list().map(p => [p.id, p.hand.map(face)]));
    m.finish(winOverride, {
      teams, people, scoreOf, host: { ...hostState(), phase: 'finished', hands, penalties: Object.fromEntries(list().map(p => [p.id, penalty(p)])) },
      note: sly?.cheats ? `${sly.name} ha colado ${plural(sly.cheats, 'carta', 'cartas')}` : best.hand.length ? '' : `${best.name} se ha quedado sin cartas`,
      noteFor: id => { const p = people.get(id); return `${p.hand.length ? `Te quedan ${plural(p.hand.length, 'carta', 'cartas')}: ${penalty(p)} puntos en contra` : 'Te has quedado sin cartas'}. ${p.cheats ? `Has colado ${p.cheats}.` : ''}`; },
    });
  }

  return {
    input(id, data) {
      const p = people.get(id);
      if (!p || m.phase !== 'playing') return;
      if (away.back(p) && !special) { const i = turns.findIndex(t => t.id === id); if (i >= 0) { startTurn(i, id); sync(); } }
      const at = stampOf(room.players.get(id), data.t);
      if (data.type === 'play') play(p, data.n);
      else if (data.type === 'draw') pickUp(p);
      else if (data.type === 'cheat') cheat(p, data.n, !!data.fake, at);
      else if (data.type === 'slap') slap(p, at);
      else if (data.type === 'give') give(p, data.to, data.n);
      else if (data.type === 'accuse') accuse(p, data.id, at);
    },
    hostState,
    playerState(id) {
      const p = people.get(id);
      if (!p || m.phase === 'finished') return null;
      if (m.phase === 'playing' && !special && !away.is(p)) {
        const i = turns.findIndex(t => t.id === id && t.until - now() <= 1500 && !t.rearmed);
        if (i >= 0) { startTurn(i, id); turns[i].rearmed = true; sync(); }
      }
      return { id: meta.id, startAt: m.startAt, instructions: meta.instructions, current: m.phase === 'playing' ? forPlayer(p) : null };
    },
    offline(id) {
      if (m.phase !== 'playing') return;
      const p = people.get(id); if (!p) return;
      if (!special) {
        const i = turns.findIndex(t => t.id === id);
        if (i >= 0) { startTurn(i, id); sync(); }
      } else if (special.kind === 'arana' && special.by === id) {
        m.cancel(special.timer);
        special.timer = m.after(1100, () => {
          if (special?.kind !== 'arana' || special.by !== id || !people.has(id)) return;
          const target = pick(list().filter(o => o !== p)), gift = pick(p.hand.filter(c => c.k !== 'polilla'));
          if (target && gift) give(p, target.id, gift.n); else resume();
        });
      } else if (special.kind === 'mosquito' && !special.closing) {
        const onlineLeft = list().filter(o => o.id !== special.by && !special.hits.has(o.id) && (o.bot || room.players.get(o.id)?.connected));
        if (!onlineLeft.length) { m.cancel(special.timer); special.closing = true; special.timer = m.after(120, endMosquito); }
      }
    },
    leave(id) {
      const p = people.get(id);
      if (!p || m.phase === 'finished') return;
      if (p.slip) { m.cancel(p.slip.timer); if (!p.slip.fake) used.push(p.slip.card); p.slip = null; }
      const mine = turns.findIndex(t => t.id === id);
      const cancelSpecial = !!special && (special.by === id || special.kind === 'arana' && people.size <= 2);
      if (cancelSpecial) { m.cancel(special.timer); special = null; }
      if (mine >= 0 && people.size > 2) pass(mine);
      people.delete(id); used.push(...p.hand);
      const teamEmpty = teams && [0, 1].some(t => !list().some(o => o.team === t));
      if (people.size < 3 || teamEmpty) {
        if (m.phase !== 'playing') { m.stop(); io.end(null); return; }
        return finish(teamEmpty ? (list()[0]?.team ?? null) : undefined);
      }
      if (p.guard) { const cand = pick(list().filter(o => !o.guard)); if (cand) cand.guard = true; }
      if (m.phase === 'playing' && cancelSpecial) resume(); else if (m.phase === 'playing') sync(); else push();
    },
    stop: m.stop,
  };
}

module.exports = { meta, create, makeDeck, fits };
