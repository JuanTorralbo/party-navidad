// HUNDIR LA FLOTA (2 a 16 jugadores). Nadie espera turno: en cada ronda todos apuntan a la vez y los
// disparos caen juntos en la tele.
//  · Cada cual para sí: todos los barcos están escondidos en el mismo mar.
//  · Por equipos: un mar para cada equipo y cada equipo dispara al del otro. Los dos disparan lo mismo
//    por ronda: si a un equipo le falta gente, algunos tienen dos disparos.
const { now, shuffle, pick, roster, createMatch, createAway, coalesce, leader, plural, byTeams } = require('./util');

const PLACE_MS = 16000;
const FLY_MS = 700, SETTLE_MS = 1500, SUNK_MS = 1300; // tiempos de la animación en la tele
const HIT = 10, SINK = 20, AFLOAT = 40;
const FLEETS = [0, 0, 0, [4, 3, 2], [4, 3, 3, 2], [4, 3, 3, 2, 2], [4, 4, 3, 3, 2, 2], [4, 4, 3, 3, 3, 2, 2], [4, 4, 3, 3, 3, 2, 2, 2]];
const fleetOf = n => FLEETS[n] || [...FLEETS[8], ...Array(n - 8).fill(2)];

const meta = {
  id: 'flota', name: 'Hundir la flota', emoji: '🚢', minPlayers: 2, patient: true, maxPlayers: 16, free: true, mode: 'solo',
  time: { label: 'Tiempo para apuntar', def: 15, list: [[8, '8 s'], [15, '15 s'], [25, '25 s'], [40, '40 s']], short: 'Apuntar' }, rounds: { label: 'Rondas de disparos (como mucho)', def: 14, list: [5, 8, 10, 14, 20], short: 'Rondas' },
  description: 'Esconde tu barco y dispara a los demás. Todos a la vez.',
  instructions: [
    '🚢 Tienes tu barco escondido. Solo lo ves tú, en el móvil.',
    '🎯 En cada ronda, toca una casilla para apuntar y pulsa «¡FUEGO!». Disparáis todos a la vez.',
    '💥 Tocar un barco: 10 puntos. Hundirlo: 20 más.',
    '👤 Cada cual para sí: todos en el mismo mar. Acabar a flote vale 40 puntos.',
    '👥 Por equipos: gana quien hunda antes toda la flota del otro.',
  ],
};

function create(room, io, opts = {}) {
  const m = createMatch(io), away = createAway(room), teams = byTeams(room, opts), AIM_MS = (opts.time || 15) * 1000, MAX_ROUNDS = opts.rounds || 14;
  const people = new Map(shuffle(roster(room)).map((p, i) => [p.id, { ...p, i, points: 0, hits: 0, sinks: 0, aim: [], quota: 1, locked: false, ready: false }]));
  const list = () => [...people.values()], n0 = people.size, side = t => list().filter(p => p.team === t);
  let step = 'countdown', round = 0, until = 0, timer = null;

  // ---------- Mares y barcos ----------
  const seas = [];
  const newSea = (n, team) => { const s = { n, team, ships: [], shots: new Map() }; seas.push(s); return s; }; // shots: casilla -> ¿tocado?
  const line = (n, c, len, down) => { const x = c % n, y = c / n | 0; return down ? (y + len > n ? null : Array.from({ length: len }, (_, i) => c + i * n)) : x + len > n ? null : Array.from({ length: len }, (_, i) => c + i); };
  function place(sea, ship, old = '') { // en un sitio libre y distinto del que tenía, a ser posible sin tocar a otro barco
    const busy = new Set(sea.ships.filter(s => s !== ship).flatMap(s => s.cells));
    const near = c => busy.has(c) || busy.has(c - sea.n) || busy.has(c + sea.n) || (c % sea.n > 0 && busy.has(c - 1)) || (c % sea.n < sea.n - 1 && busy.has(c + 1));
    for (let i = 0; i < 400; i++) { const cells = line(sea.n, Math.random() * sea.n * sea.n | 0, ship.len, Math.random() < 0.5); if (cells && String(cells) !== old && !cells.some(c => (i < 200 ? near(c) : busy.has(c)))) { ship.cells = cells; return true; } }
    for (const check of [near, c => busy.has(c)]) for (const down of [false, true]) for (let c = 0; c < sea.n * sea.n; c++) { const cells = line(sea.n, c, ship.len, down); if (cells && String(cells) !== old && !cells.some(check)) { ship.cells = cells; return true; } }
    return false;
  }
  const add = (sea, owner, len) => { const s = { owner: owner.id, who: { name: owner.name, look: owner.look, color: owner.color, team: owner.team }, len, cells: [], hits: new Set(), sunk: false }; sea.ships.push(s); place(sea, s); };
  if (teams) {
    const big = Math.max(3, side(0).length, side(1).length), fleet = fleetOf(big), grid = big <= 3 ? 7 : big <= 6 ? 8 : big <= 8 ? 9 : big <= 12 ? 10 : 11;
    [0, 1].forEach(t => { const sea = newSea(grid, t), crew = side(t); fleet.forEach((len, i) => add(sea, crew[i % crew.length], len)); });
  } else {
    const sea = newSea(n0 <= 3 ? 7 : n0 <= 6 ? 8 : n0 <= 9 ? 9 : n0 <= 12 ? 10 : 11, null);
    for (const len of n0 <= 3 ? [4, 3, 2] : n0 <= 6 ? [3, 2] : [3]) list().forEach(p => add(sea, p, len));
  }
  const target = p => (teams ? seas[1 - p.team] : seas[0]), home = p => (teams ? seas[p.team] : seas[0]);
  const mine = p => home(p).ships.filter(s => s.owner === p.id), afloat = p => mine(p).some(s => !s.sunk);
  const left = t => seas[t].ships.reduce((a, s) => a + s.len - s.hits.size, 0);
  // Disparos de cada persona en esta ronda: los dos equipos suman lo mismo. Siendo dos o tres, van de dos en dos.
  function quota(p) {
    if (!teams) return n0 <= 3 ? 2 : 1;
    const crew = side(p.team), big = Math.max(side(0).length, side(1).length), k = (crew.indexOf(p) + round) % crew.length;
    return Math.min(4, Math.floor(big / crew.length) + (k < big % crew.length ? 1 : 0));
  }
  const legal = (p, c) => { const s = target(p); return Number.isInteger(c) && c >= 0 && c < s.n * s.n && !s.shots.has(c) && (teams || !mine(p).some(q => q.cells.includes(c))); };

  // ---------- Estado ----------
  const seaOut = (s, all) => ({ n: s.n, team: s.team, shots: [...s.shots].map(([c, hit]) => [c, hit ? 1 : 0]), ships: s.ships.map(q => ({ ...q.who, len: q.len, sunk: q.sunk, hits: q.hits.size, cells: q.sunk || all ? q.cells : null })) });
  const common = () => ({ id: meta.id, phase: m.phase, startAt: m.startAt, teams, step, round, total: MAX_ROUNDS, until });
  const hostState = () => ({ ...common(), seas: seas.map(s => seaOut(s, m.phase === 'finished')), left: teams ? [left(0), left(1)] : null, people: list().map(p => ({ id: p.id, i: p.i, name: p.name, look: p.look, color: p.color, team: p.team, points: p.points, ok: step === 'place' ? p.ready : p.locked, afloat: afloat(p), ships: mine(p).map(s => [s.len, s.hits.size]) })) });
  const forPlayer = p => {
    const t = target(p), h = home(p);
    return {
      ...common(), instructions: meta.instructions, points: p.points, afloat: afloat(p), ready: p.ready, locked: p.locked, aim: p.aim, quota: step === 'aim' ? p.quota : quota(p),
      sea: { ...seaOut(t), own: teams ? [] : mine(p).map(s => ({ cells: s.cells, hits: [...s.hits], sunk: s.sunk })) },
      home: teams ? { n: h.n, shots: [...h.shots.keys()], ships: h.ships.map(s => ({ cells: s.cells, mine: s.owner === p.id, sunk: s.sunk })) } : null,
      mates: teams && step === 'aim' ? side(p.team).filter(q => q !== p).flatMap(q => q.aim) : [],
    };
  };
  const pushHost = coalesce(() => io.toHost('game:state', hostState()), 100);
  const sync = p => io.toPlayer(p.id, 'game:event', { type: 'sync', ...forPlayer(p) });
  const syncAll = () => { pushHost.flush(); list().forEach(sync); };
  const mates = coalesce(() => { if (step === 'aim') for (const p of list()) if (!p.bot) io.toPlayer(p.id, 'game:event', { type: 'mates', aims: side(p.team).filter(q => q !== p).flatMap(q => q.aim) }); }, 120);

  io.toHost('game:start', hostState());
  for (const p of list()) io.toPlayer(p.id, 'game:start', forPlayer(p));
  m.after(m.startAt - now(), () => {
    m.phase = 'playing'; step = 'place'; until = now() + PLACE_MS; list().forEach(p => { p.ready = p.bot; }); syncAll();
    timer = m.after(PLACE_MS, aim); allReady();
  });
  function allReady() { if (step === 'place' && list().every(p => p.ready || away.is(p))) { m.cancel(timer); timer = m.after(500, aim); } }

  // ---------- Rondas ----------
  function aim() {
    if (m.phase !== 'playing') return;
    round++; step = 'aim'; until = now() + AIM_MS; list().forEach(p => { p.aim = []; p.locked = false; p.quota = quota(p); }); syncAll();
    for (const p of list()) if (p.bot) m.after(900 + Math.random() * 2600, () => { if (step === 'aim' && people.has(p.id)) { for (let k = p.quota; k > 0; k--) { const c = think(p); if (c !== null) p.aim.push(c); } if (teams) mates(); lock(p); } });
    timer = m.after(AIM_MS, () => { list().forEach(p => { if (!p.aim.length) away.mark(p); }); fire(); });
  }
  function lock(p) { if (p.locked) return; p.locked = true; pushHost(); allLocked(); }
  function allLocked() { if (step === 'aim' && list().every(p => p.locked || away.is(p))) { m.cancel(timer); timer = m.after(250, fire); } }

  function fire() {
    if (m.phase !== 'playing') return;
    step = 'fire'; const shots = [], sunk = [], got = new Map(list().map(p => [p.id, { hits: 0, sinks: 0, lost: 0 }]));
    for (const p of shuffle(list())) for (const c of p.aim) if (legal(p, c)) {
      const sea = target(p), ship = sea.ships.find(s => s.cells.includes(c));
      shots.push({ p, sea, c, ship });
    }
    for (const { p, sea, c, ship } of shots) {
      sea.shots.set(c, !!ship); if (!ship) continue;
      ship.hits.add(c); p.points += HIT; p.hits++; got.get(p.id).hits++; if (got.has(ship.owner)) got.get(ship.owner).lost++;
    }
    for (const sea of seas) sea.ships.forEach((ship, k) => {
      if (ship.sunk || ship.hits.size < ship.len) return;
      ship.sunk = true; const by = [...new Set(shots.filter(s => s.ship === ship).map(s => s.p))];
      const victim = people.get(ship.owner);
      if (victim) { victim.sunkBy ||= new Set(); by.forEach(p => victim.sunkBy.add(p.id)); }
      let revenge = false;
      by.forEach(p => {
        const isRevenge = !teams && !afloat(p) && p.sunkBy?.has(ship.owner);
        p.points += SINK + (isRevenge ? 10 : 0);
        if (isRevenge) revenge = true;
        p.sinks++; got.get(p.id).sinks++;
      });
      sunk.push({ sea: seas.indexOf(sea), k, cells: ship.cells, ...ship.who, by: by.map(p => p.name), revenge });
    });
    const gap = Math.min(190, 1700 / Math.max(1, shots.length)), at = now() + 150, landed = at + FLY_MS + shots.length * gap, showAt = landed + (sunk.length ? 250 : 0), end = landed + SETTLE_MS + sunk.length * 350 + (sunk.length ? SUNK_MS : 0);
    until = end;
    io.toHost('game:event', { type: 'salvo', at, fly: FLY_MS, gap, showAt, shots: shots.map(s => ({ i: s.p.i, sea: seas.indexOf(s.sea), c: s.c, hit: !!s.ship })), sunk });
    for (const p of list()) io.toPlayer(p.id, 'game:event', { type: 'result', showAt, fired: p.aim.length, ...got.get(p.id), points: p.points, afloat: afloat(p) });
    timer = m.after(end - now(), () => (over() ? finish() : aim()));
  }
  const over = () => round >= MAX_ROUNDS || (teams ? !left(0) || !left(1) : list().filter(afloat).length <= 1);

  // Bots: rematan lo que ya está tocado; si no hay nada, al azar en damero.
  function think(p) {
    const sea = target(p), free = Array.from({ length: sea.n * sea.n }, (_, c) => c).filter(c => legal(p, c) && !p.aim.includes(c)); if (!free.length) return null;
    const taken = teams ? new Set(side(p.team).filter(q => q !== p).flatMap(q => q.aim)) : null;
    const fresh = taken ? free.filter(c => !taken.has(c)) : free, all = fresh.length ? fresh : free;
    const hot = new Set(); for (const [c, hit] of sea.shots) if (hit && !sea.ships.find(s => s.cells.includes(c)).sunk) for (const d of [1, -1, sea.n, -sea.n]) if (Math.abs((c + d) % sea.n - c % sea.n) <= 1) hot.add(c + d);
    const good = all.filter(c => hot.has(c)); if (good.length && Math.random() < 0.7) return pick(good);
    const even = all.filter(c => (c % sea.n + (c / sea.n | 0)) % 2 === round % 2); return pick(even.length ? even : all);
  }

  function finish(winnerOverride) {
    if (m.phase === 'finished') return;
    pushHost.cancel(); mates.cancel();
    if (!teams) list().filter(afloat).forEach(p => { p.points += AFLOAT; });
    const best = [...list()].sort((a, b) => b.points - a.points)[0]; step = 'end';
    const abandoned = teams && !side(0).length !== !side(1).length;
    const winner = winnerOverride !== undefined ? winnerOverride : !teams ? null : abandoned ? (round > 0 ? (side(0).length ? 0 : 1) : null) : leader([left(0), left(1)]) ?? leader([0, 1].map(t => side(t).reduce((a, p) => a + p.points, 0)));
    m.phase = 'finished'; const host = hostState(); m.phase = 'playing'; host.phase = 'finished';
    m.finish(winner, {
      free: !teams, host, people, scoreOf: p => p.points, sides: teams && [left(0), left(1)], unit: ' a flote',
      note: best?.points ? `${best.name}, con ${plural(best.hits, 'impacto', 'impactos')} y ${plural(best.sinks, 'barco hundido', 'barcos hundidos')}` : '',
      noteFor: id => { const p = people.get(id); return `${p.points} puntos · ${plural(p.hits, 'impacto', 'impactos')} · ${afloat(p) ? 'acabas a flote' : 'te hundieron'}`; },
    });
  }

  return {
    input(id, data) {
      const p = people.get(id); if (!p || m.phase !== 'playing') return;
      if (away.back(p)) pushHost();
      if (step === 'place') {
        if (data.type === 'move' && !p.ready) {
          const s = home(p), own = mine(p), old = own.map(q => q.cells);
          own.forEach(q => { q.cells = []; });
          if (!own.every((q, i) => place(s, q, String(old[i])))) own.forEach((q, i) => { q.cells = old[i]; });
          sync(p); if (teams) side(p.team).forEach(q => q !== p && !q.bot && sync(q));
        } else if (data.type === 'ready') { p.ready = true; pushHost(); allReady(); }
      } else if (step === 'aim' && !p.locked) {
        if (data.type === 'aim' && Array.isArray(data.cells)) { p.aim = [...new Set(data.cells.slice(0, 16))].filter(c => legal(p, c)).slice(0, p.quota); if (teams) mates(); }
        else if (data.type === 'fire' && p.aim.length) lock(p);
      }
    },
    hostState,
    playerState: id => (people.has(id) && m.phase !== 'finished' ? forPlayer(people.get(id)) : null),
    offline() { allReady(); allLocked(); },
    leave(id) {
      const p = people.get(id); if (!p || m.phase === 'finished') return;
      people.delete(id);
      if (people.size < 2) return m.phase === 'playing' ? finish(null) : (pushHost.cancel(), mates.cancel(), m.stop(), io.end(null));
      if (teams && [0, 1].some(t => !side(t).length)) return m.phase === 'playing' ? finish(round > 0 ? (side(0).length ? 0 : 1) : null) : (pushHost.cancel(), mates.cancel(), m.stop(), io.end(null));
      if (teams && step === 'aim') mates();
      pushHost(); if (step === 'place') allReady(); else if (step === 'aim') allLocked();
    },
    stop() { pushHost.cancel(); mates.cancel(); m.stop(); },
    test: { people, seas, info: () => ({ step, round, until }) }, // para las pruebas
  };
}

module.exports = { meta, create };
