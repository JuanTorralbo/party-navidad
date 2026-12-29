// DIBUJA Y ADIVINA: uno dibuja en el móvil y se ve trazo a trazo en la tele; los demás escriben qué
// es. Puntúan quien acierta (más cuanto antes) y quien dibuja. La nota del equipo es la media.
const { now, clamp, shuffle, roster, createMatch, mean, leader, plural, byTeams } = require('./util');
const WORDS = require('./dibuja-palabras');

const REVEAL_MS = 4500, READY_MS = 2500;
const START_MS = 20000; // si quien dibuja no ha hecho ni un trazo, se pasa al siguiente
const MIN_ROUNDS = 4, MAX_ROUNDS = 8, BIG = 8, BIG_ROUNDS = 6; // siendo muchos, menos dibujos (si no se elige otra cosa)
const MAX_POINTS = 12000; // límite de puntos por dibujo
const COLORS = 8, SIZES = 3;

const meta = {
  id: 'dibuja', name: 'Dibuja y adivina', emoji: '✏️', minPlayers: 2, patient: true, mode: 'equipos',
  time: { label: 'Tiempo por dibujo', def: 60, list: [[30, '30 s'], [45, '45 s'], [60, '1 min'], [90, '1 min y medio'], [120, '2 min']], short: 'Cada dibujo' }, rounds: { label: '¿Cuántos dibujos?', def: 0, list: [[0, 'Según cuántos seáis'], 2, 4, 6, 8, 12, 16], short: 'Dibujos' },
  description: 'Uno dibuja en su móvil, sale en la tele y los demás lo adivinan.',
  instructions: [
    '✏️ Por turnos, a uno le sale una palabra secreta y la dibuja en el móvil.',
    '📺 El dibujo aparece en la tele al momento.',
    '⌨️ Los demás escriben qué es. ¡Valen todos los intentos!',
    '⚡ Cuanto antes aciertes, más puntos. Quien dibuja también gana si lo adivinan.',
    '🔁 ¿No sabes dibujarla? Puedes cambiar la palabra una vez, antes de empezar.',
    '🤫 Prohibido escribir letras, hablar o hacer gestos.',
  ],
};

// «El Árbol!» y «arbol» son la misma respuesta.
const clean = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9 ]/g, ' ').replace(/\b(un|una|unos|unas|el|la|los|las|de|del)\b/g, ' ').replace(/\s+/g, ' ').trim();
const stem = s => s.replace(/ces\b/g, 'z').replace(/([a-z]{2,}[djlnry])es\b/g, '$1').replace(/s\b/g, '');
const sameWord = (a, b) => a === b || a.replace(/s$/, '') === b.replace(/s$/, '') || stem(a) === stem(b);
const samePhrase = (g, w) => { const A = g.split(' '), B = w.split(' '); return A.length === B.length && A.every((a, i) => sameWord(a, B[i])); };
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; }
  return row[b.length];
}
// 'yes' | 'close' | 'no'. Perdona una errata en palabras de 6 letras o más.
function check(guess, word) {
  const g = clean(guess);
  if (!g) return 'no';
  let best = 'no';
  for (const w of word.map(clean)) {
    const d = distance(g, w);
    if (d === 0 || samePhrase(g, w) || (w.length >= 6 && d === 1)) return 'yes';
    if (d <= 2 && w.length >= 5) best = 'close';
  }
  return best;
}

// Garabatos de los bots (coordenadas 0-1000), para equipos sin personas y para probar a solas.
const arc = (cx, cy, r, a = 0, b = Math.PI * 2, n = 30) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [cx + Math.cos(t) * r, cy + Math.sin(t) * r]; });
const DOODLES = {
  'estrella': [[4, Array.from({ length: 11 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 160 : 380; return [500 + Math.cos(a) * r, 520 + Math.sin(a) * r]; })]],
  'casa': [[0, [[250, 800], [250, 450], [750, 450], [750, 800], [250, 800]]], [1, [[200, 460], [500, 200], [800, 460]]], [5, [[440, 800], [440, 620], [560, 620], [560, 800]]], [2, [[310, 530], [390, 530], [390, 610], [310, 610], [310, 530]]]],
  'sol': [[4, arc(500, 500, 170)], ...Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return [4, [[500 + Math.cos(a) * 220, 500 + Math.sin(a) * 220], [500 + Math.cos(a) * 330, 500 + Math.sin(a) * 330]]]; })],
  'muñeco de nieve': [[0, arc(500, 680, 190)], [0, arc(500, 380, 120)], [0, [[455, 350], [460, 355]]], [0, [[540, 350], [545, 355]]], [6, [[500, 385], [580, 405], [500, 415]]], [5, [[320, 640], [180, 540]]], [5, [[680, 640], [820, 540]]]],
  'pez': [[2, arc(460, 500, 220, 0.35, Math.PI * 2 - 0.35)], [2, [[665, 425], [830, 330], [830, 670], [665, 575]]], [0, arc(360, 450, 14)]],
  'árbol de Navidad': [[3, [[500, 180], [350, 400], [430, 400], [290, 600], [400, 600], [230, 800], [770, 800], [600, 600], [710, 600], [570, 400], [650, 400], [500, 180]]], [5, [[460, 800], [460, 900], [540, 900], [540, 800]]], [4, arc(500, 160, 25)], [1, arc(420, 700, 22)], [1, arc(570, 520, 22)]],
  'corazón': [[1, Array.from({ length: 41 }, (_, i) => { const t = i / 40 * Math.PI * 2; return [500 + 20 * 16 * Math.sin(t) ** 3, 480 - 20 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]; })]],
  'luna': [[4, [...arc(480, 500, 300, 0.9, Math.PI * 2 - 0.9), ...arc(600, 500, 235, Math.PI * 2 - 1.5, 1.5 - 0.0, 24)]]],
  'regalo': [[1, [[260, 420], [740, 420], [740, 820], [260, 820], [260, 420]]], [4, [[500, 420], [500, 820]]], [4, [[260, 620], [740, 620]]], [4, [[500, 420], [380, 290], [300, 360], [500, 420]]], [4, [[500, 420], [620, 290], [700, 360], [500, 420]]]],
  'campana': [[4, [[300, 740], [350, 420], [500, 260], [650, 420], [700, 740], [300, 740]]], [4, arc(500, 240, 40)], [6, arc(500, 785, 55)]],
  'vela': [[1, [[410, 420], [590, 420], [590, 840], [410, 840], [410, 420]]], [0, [[500, 420], [500, 365]]], [4, [[500, 365], [445, 290], [500, 175], [555, 290], [500, 365]]]],
  'cohete': [[0, [[420, 720], [420, 360], [500, 170], [580, 360], [580, 720], [420, 720]]], [1, [[420, 600], [300, 760], [420, 720]]], [1, [[580, 600], [700, 760], [580, 720]]], [2, arc(500, 440, 52)], [6, [[450, 720], [500, 880], [550, 720]]]],
  'gato': [[0, arc(500, 550, 210)], [0, [[330, 420], [340, 220], [460, 350]]], [0, [[670, 420], [660, 220], [540, 350]]], [3, arc(430, 510, 22)], [3, arc(570, 510, 22)], [1, [[475, 575], [525, 575], [500, 610], [475, 575]]], [0, [[390, 595], [240, 575]]], [0, [[390, 625], [240, 645]]], [0, [[610, 595], [760, 575]]], [0, [[610, 625], [760, 645]]]],
  'corona': [[4, [[210, 720], [210, 370], [360, 540], [500, 280], [640, 540], [790, 370], [790, 720], [210, 720]]], [1, arc(500, 600, 32)], [2, arc(340, 615, 24)], [3, arc(660, 615, 24)]],
};

function create(room, io, opts = {}) {
  const m = createMatch(io), teams = byTeams(room, opts);
  const people = new Map(roster(room).map(p => [p.id, { ...p, points: 0, guessed: 0, gained: 0, ok: false }]));
  const list = () => [...people.values()];
  const big = people.size >= BIG, DRAW_MS = (opts.time || 60) * 1000, drawn = (room.drawn ||= new Map());
  // Turnos alternos entre equipos; dentro de cada uno dibujan las personas (los bots, solo si no hay).
  const queues = (teams ? [0, 1] : [-1]).map(t => { const mates = list().filter(p => t < 0 || p.team === t), humans = mates.filter(p => !p.bot); return shuffle(humans.length ? humans : mates).sort((a, b) => (drawn.get(a.id) || 0) - (drawn.get(b.id) || 0)).map(p => p.id); }); // primero quien menos haya dibujado esta noche
  const rounds = opts.rounds || clamp(queues.length * Math.max(...queues.map(q => q.length)), MIN_ROUNDS, big ? BIG_ROUNDS : MAX_ROUNDS), first = Math.random() * 2 | 0;
  const used = (room.usedWords ||= new Set());

  let round = -1, word = null, drawer = null, startsAt = 0, endsAt = 0, strokes = [], count = 0, hint = '', feed = [], roundTimers = [], startTimer = null, started = false, swapped = false, idx = [], shown = new Set();
  const scores = () => teams && [0, 1].map(t => Math.round(mean(list().filter(p => p.team === t).map(p => p.points))));
  const base = () => ({ id: meta.id, startAt: m.startAt, phase: m.phase, total: rounds, scores: scores() });
  const hostState = () => ({
    ...base(), round, drawer, startsAt, endsAt, hint, strokes, feed, word: m.phase === 'reveal' ? word[0] : null,
    people: list().map(({ id, name, team, look, color, points, gained, ok }) => ({ id, name, team, look, color, points, gained, ok })),
  });
  // Sin los trazos: pueden ser muchos y la tele ya los tiene.
  const push = () => { const { strokes: _, ...s } = hostState(); io.toHost('game:state', s); };
  const turnFor = p => ({ type: 'turn', swap: p.id === drawer && !started && !swapped, round, total: rounds, role: p.id === drawer ? 'draw' : 'guess', word: p.id === drawer ? word[0] : null, drawer: people.get(drawer)?.name || '', startsAt, endsAt, ok: p.ok, hint, guessed: list().filter(o => o.id !== drawer && o.ok).length, guessers: Math.max(1, list().length - 1) });

  io.toHost('game:start', hostState());
  io.toPlayers('game:start', { id: meta.id, startAt: m.startAt, instructions: meta.instructions });
  m.after(m.startAt - now(), next);

  function pickWord(forBot) {
    const pool = forBot ? Object.keys(DOODLES).map(k => WORDS.find(w => w[0] === k)) : WORDS;
    let fresh = pool.filter(w => !used.has(w[0]));
    if (!fresh.length) { pool.forEach(w => used.delete(w[0])); fresh = pool; }
    const w = shuffle(fresh)[0]; used.add(w[0]); return w;
  }
  const letters = shown => [...word[0]].map((c, i) => (c === ' ' ? '  ' : shown.has(i) ? c : '_')).join(' ');
  const slots = () => { idx = shuffle([...word[0]].map((c, i) => (c === ' ' ? -1 : i)).filter(i => i >= 0)); shown = new Set(); };
  const later = (ms, fn) => { const t = m.after(ms, fn); roundTimers.push(t); return t; };

  function next() {
    roundTimers.forEach(m.cancel); roundTimers = []; startTimer = null;
    if (++round >= rounds) return end();
    const q = queues[(first + round) % queues.length];
    do { drawer = q.shift(); q.push(drawer); } while (!people.has(drawer)); // los que se van salen de la cola
    // A quien está sin conexión se le salta, si en su equipo hay alguien que sí esté.
    for (let k = 0; k < q.length && !room.players.get(drawer)?.connected; k++) { drawer = q.shift(); q.push(drawer); }
    const d = people.get(drawer);
    drawn.set(drawer, (drawn.get(drawer) || 0) + 1);
    word = pickWord(d.bot); strokes = []; count = 0; feed = []; started = swapped = botGuessArmed = false; slots();
    for (const p of list()) { p.ok = false; p.gained = 0; }
    startsAt = now() + READY_MS; endsAt = startsAt + DRAW_MS; hint = letters(new Set());
    m.phase = 'draw';
    push(); for (const p of list()) io.toPlayer(p.id, 'game:event', turnFor(p));
    [0.45, 0.7, 0.85].forEach((k, i) => later(READY_MS + DRAW_MS * k, () => { if (shown.size >= idx.length / 2) return; shown.add(i === 0 ? 0 : idx.find(j => !shown.has(j))); hint = letters(shown); io.toHost('game:event', { type: 'hint', hint }); for (const p of list()) if (p.id !== drawer) io.toPlayer(p.id, 'game:event', { type: 'hint', hint }); }));
    later(READY_MS + DRAW_MS, reveal);
    if (d.bot) botDraw(); else startTimer = later(READY_MS + START_MS, () => { if (!strokes.length && !started) reveal(); });
  }

  // Trazos: [color, grosor, x, y, x, y...] con coordenadas 0-1000. `more` continúa el último.

  let botGuessArmed = false;
  function armBotGuesses() {
    if (botGuessArmed || m.phase !== 'draw') return;
    botGuessArmed = true;
    const left = Math.max(4000, endsAt - now());
    for (const p of list()) if (p.bot && p.id !== drawer) {
      later(Math.min(left * 0.45, left * (0.14 + Math.random() * 0.25)), () => { if (started) guess(p, shuffle(WORDS)[0][0]); });
      if (Math.random() < 0.72) later(Math.min(left * 0.85, left * (0.28 + Math.random() * 0.50)), () => { if (started) guess(p, word[0]); });
    }
  }
  function draw(data) {
    if (m.phase !== 'draw') return;
    if (data.op === 'swap') { // una vez por turno, y solo antes de empezar a dibujar
      if (started || swapped) return;
      swapped = true; word = pickWord(false); slots(); hint = letters(shown);
      if (startTimer) { m.cancel(startTimer); startTimer = null; }
      startTimer = later(Math.min(START_MS, Math.max(4000, endsAt - now())), () => { if (!strokes.length && !started) reveal(); });
      push();
      for (const p of list()) io.toPlayer(p.id, 'game:event', p.id === drawer ? turnFor(p) : { type: 'hint', hint });
      return;
    }
    if (data.op === 'undo') { const s = strokes.pop(); if (s) count = Math.max(0, count - (s.length - 2)); return io.toHost('game:event', { type: 'undo' }); }
    if (data.op === 'clear') { strokes = []; count = 0; return io.toHost('game:event', { type: 'clear' }); }
    const pts = data.pts;
    if (!Array.isArray(pts) || pts.length < 2 || pts.length > 600 || pts.length % 2 || count + pts.length > MAX_POINTS * 2 || !pts.every(Number.isFinite)) return;
    const safe = pts.map(v => Math.round(clamp(v, 0, 1000))), c = clamp(data.c | 0, 0, COLORS - 1), w = clamp(data.w | 0, 0, SIZES - 1);
    const more = !!data.more && strokes.length > 0;
    if (more) for (const v of safe) strokes.at(-1).push(v); else strokes.push([c, w, ...safe]);
    started = true;
    armBotGuesses();
    count += safe.length;
    io.toHost('game:event', { type: 'ink', c, w, more, pts: safe });
  }

  function guess(p, text) {
    if (m.phase !== 'draw' || p.id === drawer || p.ok) return;
    const said = String(text || '').trim().slice(0, 30);
    if (!said) return;
    const verdict = check(said, word);
    if (verdict === 'yes') {
      const k = clamp((endsAt - now()) / DRAW_MS, 0, 1), before = list().filter(o => o.ok).length;
      p.ok = true; p.guessed++; p.gained = Math.round(400 + 600 * k) + (before === 0 ? 100 : 0); p.points += p.gained;
      io.toPlayer(drawer, 'game:event', { type: 'progress', name: p.name, guessed: before + 1, guessers: Math.max(1, list().length - 1) });
    }
    // Lo que casi es no se enseña en la tele: daría la respuesta a los demás.
    const ev = { type: 'guess', id: p.id, verdict, text: verdict === 'no' ? said : '', gained: p.gained };
    feed.push(ev); if (feed.length > 8) feed.shift();
    io.toHost('game:event', ev); io.toPlayer(p.id, 'game:event', ev);
    checkAll();
  }
  function checkAll() {
    // Acaba cuando aciertan todas las personas; los bots solo cuentan si no hay nadie más adivinando.
    const all = list().filter(p => p.id !== drawer), humans = all.filter(p => !p.bot && room.players.get(p.id)?.connected);
    const waiting = (humans.length ? humans : all).some(p => !p.ok);
    if (m.phase === 'draw' && !waiting) reveal();
  }

  function reveal() {
    if (m.phase !== 'draw') return;
    roundTimers.forEach(m.cancel); roundTimers = []; startTimer = null;
    m.phase = 'reveal';
    const d = people.get(drawer), others = list().filter(p => p.id !== drawer), ok = others.filter(p => p.ok);
    const active = others.filter(o => !o.bot && room.players.get(o.id)?.connected);
    const denom = Math.max(1, ok.length, active.length || others.length);
    if (d && ok.length) { d.gained = Math.round(300 + 500 * ok.length / denom); d.points += d.gained; }
    push();
    for (const p of list()) io.toPlayer(p.id, 'game:event', { type: 'reveal', word: word[0], gained: p.gained, points: p.points, ok: p.ok, drew: p.id === drawer });
    m.after(REVEAL_MS, next);
  }

  function botDraw() {
    const doodle = DOODLES[word[0]], steps = [];
    for (const [c, pts] of doodle) pts.forEach((p, i) => { if (i) for (let k = 1; k <= 4; k++) { const a = pts[i - 1]; steps.push({ c, w: 1, more: !(i === 1 && k === 1), pts: i === 1 && k === 1 ? [...a, a[0] + (p[0] - a[0]) / 4, a[1] + (p[1] - a[1]) / 4] : [a[0] + (p[0] - a[0]) * k / 4, a[1] + (p[1] - a[1]) * k / 4] }); } });
    const gap = Math.min(60, 14000 / Math.max(1, steps.length));
    let i = 0;
    const stepNext = () => {
      if (m.phase !== 'draw' || i >= steps.length) return;
      draw(steps[i++]);
      if (i < steps.length) later(gap, stepNext);
    };
    later(READY_MS + 800, stepNext);
  }

  function end() {
    const best = list().sort((a, b) => b.points - a.points)[0];
    m.phase = 'done';
    m.finish(teams ? leader(scores()) : null, { teams, sides: scores(), host: base(), people, scoreOf: p => p.points, note: best?.points ? `${best.name}, con ${best.points} puntos` : '', noteFor: id => { const p = people.get(id); return `${plural(p.guessed, 'dibujo adivinado', 'dibujos adivinados')}, ${p.points} puntos`; } });
  }

  return {
    input(id, data) {
      const p = people.get(id);
      if (!p || !data) return;
      if (data.type === 'draw' && id === drawer) draw(data);
      else if (data.type === 'guess') guess(p, data.text);
    },
    hostState,
    playerState: id => people.has(id) && !['finished', 'done'].includes(m.phase)
      ? { id: meta.id, startAt: m.startAt, instructions: meta.instructions, current: m.phase === 'draw' ? { ...turnFor(people.get(id)), strokes: id === drawer ? strokes : undefined } : null } : null,
    offline(id) { if (id === drawer && m.phase === 'draw' && !started) later(6000, () => { if (!started && !room.players.get(id)?.connected) reveal(); }); else checkAll(); },
    leave(id) {
      const p = people.get(id);
      if (!p || m.phase === 'finished') return;
      people.delete(id);
      queues.forEach(q => { const i = q.indexOf(id); if (i >= 0) q.splice(i, 1); });
      const mates = list().filter(o => !teams || o.team === p.team), mine = queues[teams ? p.team : 0];
      if (mates.length < (teams ? 1 : 2)) {
        if (round < 0 || m.phase === 'countdown') { m.stop(); io.end(null); return; }
        return m.finish(teams ? 1 - p.team : null, { teams, host: base(), people, scoreOf: p => p.points, noteFor: () => 'Los demás se han ido' });
      }
      if (!mine.length) mine.push(...mates.map(o => o.id));
      if (id === drawer) reveal();
      else {
        checkAll();
        if (m.phase === 'draw') {
          push();
          const guessers = list().filter(o => o.id !== drawer);
          io.toPlayer(drawer, 'game:event', { type: 'progress', guessed: guessers.filter(o => o.ok).length, guessers: Math.max(1, guessers.length) });
        } else if (m.phase === 'countdown' || m.phase === 'reveal') push();
      }
    },
    stop: m.stop,
  };
}

module.exports = { meta, create, check };
