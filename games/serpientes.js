// SERPIENTES (2 a 16 jugadores, todos a la vez), cada cual para sí o por equipos. La serpiente de toda la
// vida: comer regalos hace crecer y chocar contra un cuerpo hace desaparecer. Nadie queda eliminado:
// se reaparece a los dos segundos. Los bordes se atraviesan.
//
// El tablero va por casillas y a golpe de reloj: en cada paso todas avanzan una casilla. La tele anima el
// paso entero, así que la cabeza llega al centro de la casilla justo cuando toca decidir el siguiente giro.
const { now, shuffle, roster, createMatch, stampOf, leader, plural, byTeams, teamTotals } = require('./util');

const STEP_MS = 138, FAST_MS = 116, FAST_LAST = 30000; // el último tramo va más deprisa
const START_LEN = 4, GHOST_MS = 2000, BACK_MS = 2000;
const LATE_MS = 125; // un giro que llega hasta esto después del paso, pero se tocó antes, todavía cuenta
const GIFT = 0, CANDY = 1, STAR = 2, POINTS = [10, 5, 30], GROW = [1, 1, 3], MAX_LEN = 34, KILL = 20; // con tope: doce muy largas no caben
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1]; // 0 derecha, 1 abajo, 2 izquierda, 3 arriba

const meta = {
  id: 'serpientes', name: 'Serpientes', emoji: '🐍', minPlayers: 2, maxPlayers: 16, free: true, mode: 'solo',
  time: { label: 'Duración', def: 90, list: [[45, '45 s'], [60, '1 min'], [90, '1 min y medio'], [120, '2 min'], [180, '3 min'], [300, '5 min']] }, rounds: { label: '¿Cuántas partidas?', def: 1, list: [1, 2, 3, 5, 7, 10], series: true },
  description: 'La serpiente de siempre, todos a la vez en la tele.',
  instructions: [
    '🕹️ Toca una flecha o desliza el dedo hacia donde quieras girar. Hacia atrás, da media vuelta.',
    '🎁 Come regalos para crecer y sumar 10 puntos. La estrella vale 30.',
    '💥 No choques contra ningún cuerpo, ni siquiera el tuyo. Los bordes sí se atraviesan.',
    '😈 Si alguien choca contra ti, ganas 20 puntos y deja caramelos por el suelo.',
    '🏆 Si te chocas, vuelves en 2 segundos y conservas tus puntos.',
  ],
};

function create(room, io, opts = {}) {
  const m = createMatch(io), teams = byTeams(room, opts), GAME_MS = (opts.time || 90) * 1000, who = shuffle(roster(room));
  const n0 = who.length, COLS = n0 <= 4 ? 34 : n0 <= 8 ? 42 : 48, ROWS = n0 <= 4 ? 18 : n0 <= 8 ? 22 : 25;
  const endAt = m.startAt + GAME_MS;
  const snakes = new Map(who.map((p, i) => [p.id, { ...p, i, body: [], dir: 0, was: 0, queue: [], grow: 0, alive: false, ghostUntil: 0, points: 0, eaten: 0, kills: 0, deaths: 0, clean: false, grace: false, held: false, undo: null, told: 0 }]));
  const list = () => [...snakes.values()], food = new Map(); // casilla -> { id, k }
  let step = 0, stepAt = 0, nextAt = m.startAt, foodId = 0, starAt = m.startAt + 9000, news = null;

  const cell = (x, y) => ((y + ROWS) % ROWS) * COLS + (x + COLS) % COLS;
  const move = (c, d, k = 1) => cell(c % COLS + DX[d] * k, (c / COLS | 0) + DY[d] * k);
  const friends = (a, b) => teams && a !== b && a.team === b.team;
  const scores = () => (teams ? teamTotals(list(), s => s.points) : null);
  const msOf = t => (endAt - t < FAST_LAST ? FAST_MS : STEP_MS);
  const taken = () => { const o = new Map(); for (const s of list()) if (s.alive) for (const c of s.body) { const a = o.get(c); if (a) a.push(s); else o.set(c, [s]); } return o; };

  // ---------- Comida ----------
  function put(c, k) { if (food.has(c)) return; const f = { id: ++foodId, k }; food.set(c, f); news.add.push([f.id, c, k]); }
  function eat(s, c) {
    const f = food.get(c); if (!f) return false;
    food.delete(c); s.points += POINTS[f.k]; s.grow = Math.min(s.grow + GROW[f.k], Math.max(0, MAX_LEN - s.body.length)); s.eaten++;
    news.del.push([f.id, s.i]); io.toPlayer(s.id, 'game:event', { type: 'eat', k: f.k, points: s.points });
    return true;
  }
  function freeCell(o) { for (let i = 0; i < 40; i++) { const c = Math.random() * COLS * ROWS | 0; if (!o.has(c) && !food.has(c)) return c; } return null; }
  function sow(o) {
    let gifts = 0; for (const f of food.values()) if (f.k === GIFT) gifts++;
    for (; gifts < snakes.size + 4; gifts++) { const c = freeCell(o); if (c !== null) put(c, GIFT); }
    if (now() > starAt) { starAt = now() + 11000; const c = freeCell(o); if (c !== null) put(c, STAR); }
  }

  // ---------- Aparecer y desaparecer ----------
  function spawn(s) {
    const o = taken(); let best = null, score = -1;
    for (let i = 0; i < 40; i++) { // el sitio más despejado de unos cuantos al azar
      const c = Math.random() * COLS * ROWS | 0, d = Math.random() * 2 | 0 ? 0 : 2; let ok = 0;
      for (let k = -START_LEN; k < 9; k++) for (const w of [-1, 0, 1]) if (!o.has(cell(c % COLS + DX[d] * k, (c / COLS | 0) + w))) ok++;
      if (ok > score) { score = ok; best = { c, d }; }
    }
    s.dir = s.was = best.d; s.body = Array.from({ length: START_LEN }, (_, k) => move(best.c, (best.d + 2) % 4, k));
    s.grow = 0; s.queue = []; s.alive = true; s.clean = s.grace = s.held = false; s.undo = null; s.told = s.dir; s.ghostUntil = now() + GHOST_MS;
    news.up.push([s.i, s.body, s.dir, s.ghostUntil]);
    if (m.phase === 'playing') io.toPlayer(s.id, 'game:event', { type: 'spawn', d: s.dir });
  }
  function die(s, by) {
    s.alive = false; s.deaths++;
    s.body.forEach((c, i) => { if (i % 2 && food.size < 90) put(c, CANDY); });
    if (by && by !== s) { by.points += KILL; by.kills++; by.clean = false; io.toPlayer(by.id, 'game:event', { type: 'kill', name: s.name, points: by.points }); }
    news.dead.push([s.i, by && by !== s ? by.i : -1]);
    s.body = [];
    io.toPlayer(s.id, 'game:event', { type: 'dead', until: now() + BACK_MS, by: by && by !== s ? by.name : '' });
    m.after(BACK_MS, () => { if (m.phase === 'playing' && snakes.has(s.id) && endAt - now() > 1500) s.back = true; });
  }

  // ---------- Un paso ----------
  function tick() {
    if (m.phase !== 'playing') return;
    if (now() >= endAt) return finish();
    const ms = msOf(nextAt); step++; stepAt = nextAt; nextAt += ms;
    if (nextAt < now()) nextAt = now() + ms; // el Mac se había dormido: no se recuperan pasos de golpe
    news = { add: [], del: [], up: [], dead: [] };
    const run = list().filter(s => s.alive);
    for (const s of run) {
      if (s.bot) think(s);
      s.was = s.dir; s.clean = true; s.held = false; s.tail = null;
      while (s.queue.length) { const d = s.queue.shift(); if (d !== s.dir && d !== (s.dir + 2) % 4) { s.dir = d; break; } }
      s.next = move(s.body[0], s.dir);
      if (s.grow > 0) { s.grow--; s.clean = false; } else s.tail = s.body.pop(); // la cola deja libre su casilla
    }
    const t = now(), solid = s => t >= s.ghostUntil, o = new Map(), heads = new Map(), dead = [], held = [];
    for (const s of run) if (solid(s)) for (const c of s.body) { const a = o.get(c); if (a) a.push(s); else o.set(c, [s]); }
    for (const s of run) if (solid(s)) heads.set(s.next, [...(heads.get(s.next) || []), s]);
    for (const s of run) {
      if (!solid(s)) continue;
      const cellOcc = o.get(s.next), hit = cellOcc?.find(q => q !== s && !friends(q, s)) || cellOcc?.find(q => q === s), face = heads.get(s.next).find(q => q !== s && !friends(q, s));
      // Primer aviso: en vez de chocar se queda quieta un paso, por si el giro llega tarde. Si no gira, choca al siguiente.
      if (hit && !face && !s.grace) held.push(s);
      else if (hit) dead.push([s, hit]); else if (face) dead.push([s, null]);
    }
    for (const [s, by] of dead) die(s, by);
    for (const s of held) {
      s.grace = s.held = true; s.clean = false;
      if (s.tail === null) s.grow++; else s.body.push(s.tail);
      if (s.dir !== s.was) { if (!s.bot) s.queue.unshift(s.dir); s.dir = s.was; } // el giro que no cabía se vuelve a intentar
    }
    for (const s of run) if (s.alive && !s.held) { s.grace = false; s.body.unshift(s.next); if (eat(s, s.next)) s.clean = false; }
    for (const s of run) if (s.alive && s.dir !== s.told) { s.told = s.dir; io.toPlayer(s.id, 'game:event', { type: 'dir', d: s.dir }); }
    for (const s of list()) if (s.back) { s.back = false; spawn(s); }
    sow(taken());
    io.toHost('game:event', { type: 'tick', at: stepAt, ms, s: list().filter(s => s.alive).map(s => [s.i, s.body[0], s.body.length]), p: list().map(s => [s.i, s.points]), scores: scores(), ...(held.length ? { hold: held.map(s => s.i) } : {}), ...news });
    m.after(nextAt - now(), tick);
  }

  // Giro que se tocó antes del paso pero llegó justo después: se deshace la última casilla y se gira.
  function late(s, d) {
    if (!s.clean || s.queue.length || s.dir !== s.was || d === s.dir || d === (s.dir + 2) % 4) return false;
    const c = move(s.body[1], d); if (taken().has(c)) return false;
    news = { add: [], del: [], up: [], dead: [] };
    s.body[0] = c; s.dir = s.told = d; s.clean = false; eat(s, c); io.toPlayer(s.id, 'game:event', { type: 'dir', d });
    io.toHost('game:event', { type: 'fix', i: s.i, c, del: news.del });
    return true;
  }
  // Media vuelta: un paso hacia el lado más despejado y otro hacia atrás. Si no cabe por ninguno, no hace nada.
  function back(s, d) {
    const o = taken(), room4 = side => {
      let c = move(s.body[0], side), free = 0;
      if (o.has(c)) return 0;
      for (; free < 6; free++) { c = move(c, d); if (o.has(c)) break; }
      return free;
    };
    const [side, free] = [(s.dir + 1) % 4, (s.dir + 3) % 4].map(q => [q, room4(q)]).sort((a, b) => b[1] - a[1])[0];
    if (free) s.queue = [side, d];
  }
  // redo: el dedo ha apoyado y enseguida se ha deslizado; lo que vale es el deslizamiento y no dónde apoyó.
  function turn(s, d, t, redo) {
    if (!Number.isInteger(d) || d < 0 || d > 3) return;
    const at = stampOf(room.players.get(s.id), t);
    if (!s.alive) return;
    if (redo && s.undo?.step === step) s.queue = s.undo.queue;
    s.undo = { step, queue: [...s.queue] };
    if (at < stepAt && now() - stepAt < LATE_MS && late(s, d)) return;
    if (s.held && d !== (s.dir + 2) % 4) { s.queue = d === s.dir ? [] : [d]; return; } // parada ante un cuerpo: vale lo último
    const last = s.queue.at(-1);
    if (last === undefined) { if (d === (s.dir + 2) % 4) back(s, d); else if (d !== s.dir) s.queue.push(d); }
    else if (d === (last + 2) % 4) s.queue[s.queue.length - 1] = d; // se ha corregido antes de girar
    else if (d !== last && s.queue.length < 3) s.queue.push(d);
  }

  // ---------- Bots: van a por la comida más cercana sin meterse en líos (casi nunca) ----------
  const gap = (a, b) => { const dx = Math.abs(a % COLS - b % COLS), dy = Math.abs((a / COLS | 0) - (b / COLS | 0)); return Math.min(dx, COLS - dx) + Math.min(dy, ROWS - dy); };
  function think(s) {
    const o = taken(), head = s.body[0];
    const danger = d => o.get(move(head, d))?.some(q => !friends(q, s));
    if (!danger(s.dir) && Math.random() < 0.28) return;
    let goal = null, near = 1e9;
    for (const [c, f] of food) { const g = gap(head, c) - (f.k === STAR ? 12 : 0); if (g < near) { near = g; goal = c; } }
    let best = s.dir, top = -1e9;
    for (const d of [s.dir, (s.dir + 1) % 4, (s.dir + 3) % 4]) {
      const c = move(head, d), hit = o.get(c)?.some(q => !friends(q, s)); let v = -gap(c, goal ?? c) + (d === s.dir ? 0.4 : 0);
      if (hit) v -= 1000;
      else {
        let exits = 0;
        for (let e = 0; e < 4; e++) {
          const n2 = move(c, e);
          if (o.get(n2)?.some(q => q !== s && !friends(q, s))) v -= 2.5;
          else exits++;
        }
        if (exits === 0) v -= 40;
      }
      if (v > top) { top = v; best = d; }
    }
    if (best !== s.dir) s.queue = [best];
  }

  // ---------- Estado ----------
  const common = () => ({ id: meta.id, phase: m.phase, startAt: m.startAt, endAt, teams });
  const hostState = () => ({
    ...common(), cols: COLS, rows: ROWS, scores: scores(), food: [...food].map(([c, f]) => [f.id, c, f.k]), at: stepAt, ms: msOf(now()),
    people: list().map(s => ({ id: s.id, i: s.i, name: s.name, look: s.look, color: s.color, team: s.team, bot: s.bot, points: s.points, alive: s.alive, body: s.body, dir: s.dir, ghostUntil: s.ghostUntil })),
  });
  const forPlayer = s => ({ ...common(), instructions: meta.instructions, points: s.points, alive: s.alive, dir: s.dir });

  news = { add: [], del: [], up: [], dead: [] };
  list().forEach(spawn); list().forEach(s => { s.ghostUntil = m.startAt + 1500; }); sow(taken()); // a la vista desde la cuenta atrás
  io.toHost('game:start', hostState());
  for (const s of list()) io.toPlayer(s.id, 'game:start', forPlayer(s));
  m.after(m.startAt - now(), () => { m.phase = 'playing'; io.toHost('game:state', { phase: 'playing' }); tick(); });

  function finish(winnerOverride) {
    const best = [...list()].sort((a, b) => b.points - a.points)[0], hunter = [...list()].sort((a, b) => b.kills - a.kills)[0];
    const winner = winnerOverride !== undefined ? winnerOverride : (teams ? leader(scores()) : null);
    m.finish(winner, {
      free: !teams, host: { scores: scores() }, people: snakes, scoreOf: s => s.points,
      note: best?.points ? `${best.name}, con ${best.points} puntos${hunter?.kills > 1 ? ` · ${hunter.name} ha hecho chocar a ${hunter.kills}` : ''}` : '',
      noteFor: id => { const s = snakes.get(id); return `${s.points} puntos · ${plural(s.eaten, 'bocado', 'bocados')}${s.kills ? ` · ${plural(s.kills, 'choque provocado', 'choques provocados')}` : ''}`; },
    });
  }

  return {
    input(id, data) { const s = snakes.get(id); if (s && m.phase === 'playing' && data.type === 'turn') turn(s, data.d, data.t, data.redo === true); },
    hostState,
    playerState: id => (snakes.has(id) && m.phase !== 'finished' ? forPlayer(snakes.get(id)) : null),
    leave(id) {
      const s = snakes.get(id); if (!s || m.phase === 'finished') return;
      snakes.delete(id); io.toHost('game:event', { type: 'gone', i: s.i });
      if (snakes.size < 2) return m.phase === 'playing' ? finish() : (m.stop(), io.end(null));
      if (teams && [0, 1].some(t => !list().some(o => o.team === t))) return m.phase === 'playing' ? finish(list()[0]?.team ?? null) : (m.stop(), io.end(null));
    },
    stop() { m.stop(); },
    test: { snakes, food, move, cell, COLS, ROWS, late: turn, info: () => ({ step, stepAt, nextAt }) }, // para las pruebas
  };
}

module.exports = { meta, create };
