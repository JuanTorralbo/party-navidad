// CARRERA DE RENOS: cada jugador es un reno que tira del trineo de su equipo. Vienen obstáculos y
// hay que saltarlos tocando el móvil. El trineo va a la velocidad MEDIA de sus renos, así que es
// justo con equipos desiguales. Gana el primer trineo que cruza la meta.
//
// Latencia: el móvil manda la hora exacta del toque (reloj del servidor) y aquí se juzga el salto
// con esa hora, no con la de llegada. Cada tropiezo se decide un instante después de pasar el obstáculo:
// 100 ms, o algo más para quien tenga mala WiFi (ver graceOf en util.js).
const { now, graceOf, stampOf, roster, createMatch, byTeams, evenSides } = require('./util');

const GAP = 3;             // metros entre renos
const BASE_SPEED = 8;      // m/s con ánimo 1
const JUMP_MS = 660;
const CLEAR_FROM = 50, CLEAR_TO = 610;  // ventana del salto en la que se libra el obstáculo
const PERFECT_MS = 95;     // margen respecto al centro del salto para un "perfecto"
const COOLDOWN_MS = 110;   // entre que aterriza y puede volver a saltar
const STUN_MS = 420;       // tras tropezar, tiempo sin poder saltar
const STEP_MS = 16, PUSH_MS = 50;
// Magia del equipo: se llena con saltos limpios (el perfecto, el doble) y baja al tropezar. Va por
// persona, así que un equipo pequeño la llena igual de rápido. Llena, da un turbo.
const MAGIC_JUMPS = 5, TURBO_MS = 3000, TURBO = 1.3;
const MIN_PULL = 0.45, MAX_PULL = 1.4;

const meta = {
  id: 'carrera-de-renos', name: 'Carrera de renos', emoji: '🦌', minPlayers: 2, mode: 'equipos',
  time: { label: 'Duración', def: 40, list: [[25, 'Unos 25 s'], [40, 'Unos 40 s'], [60, '1 min'], [90, '1 min y medio'], [120, '2 min']] }, rounds: { label: '¿Cuántas partidas?', def: 1, list: [1, 2, 3, 5, 7, 10], series: true },
  description: 'Sois los renos del trineo. Salta los obstáculos y llega antes a la meta.',
  instructions: [
    '🦌 Cada jugador es un reno. Busca tu nombre y tu color en la tele.',
    '📱 Toca la pantalla del móvil para saltar.',
    '🪵 Salta justo antes de que el obstáculo llegue a TU reno. Si tropiezas, frenas el trineo.',
    '⭐ Cada salto limpio os da velocidad. Saltar por saltar os la quita.',
    '✨ Los saltos limpios llenan la magia de vuestro trineo. Llena, ¡turbo!',
    '🏆 Gana el primer trineo que cruce la meta.',
  ],
  rules: { solo: [
    '🦌 Cada jugador es un reno. Busca tu nombre y tu color en la tele.',
    '📱 Toca la pantalla del móvil para saltar.',
    '🪵 Salta justo antes de que el obstáculo llegue a TU reno. Si tropiezas, frenas el trineo.',
    '⭐ Cada salto limpio os da velocidad. Saltar por saltar os la quita.',
    '✨ Los saltos limpios llenan la magia de vuestro trineo. Llena, ¡turbo!',
    '🏆 La carrera acaba cuando un trineo cruza la meta. Gana el mejor reno: 10 puntos por salto limpio, 5 más si es perfecto y 10 menos por tropiezo.',
  ], },
};

function makeCourse(LENGTH) {
  const list = [];
  for (let x = 26; x < LENGTH - 14; x += 11.5 + Math.random() * 8.5) list.push(+x.toFixed(2));
  return list;
}

function create(room, io, opts = {}) {
  const m = createMatch(io), teamed = byTeams(room, opts), LENGTH = Math.round((opts.time || 40) * 8.5); // metros hasta la meta
  const startAt = m.startAt;
  const course = makeCourse(LENGTH);
  const teams = [0, 1].map(() => ({ dist: 0, speed: 0, magic: 0, turbo: 0 }));
  const runners = new Map();
  const slots = [0, 0];
  for (const p of teamed ? roster(room) : evenSides(roster(room))) { // cada cual para sí: dos trineos parejos, pero cuentan los saltos de cada uno
    runners.set(p.id, {
      id: p.id, name: p.name, team: p.team, home: p.home, look: p.look, color: p.color, slot: slots[p.team]++, bot: !!p.bot,
      pull: 0.25,         // cuánto tira: 1 = ritmo normal
      takeoff: -Infinity, landed: true, useful: false, stunUntil: 0,
      next: 0,            // siguiente obstáculo que le toca
      pending: [],        // obstáculos ya pasados a la espera de veredicto
      clean: 0, perfect: 0, hits: 0, lead: 0.33,
    });
  }
  let last = 0, lastPush = 0;

  const list = () => [...runners.values()];
  const jumps = r => Math.max(0, r.clean * 10 + r.perfect * 5 - r.hits * 10); // lo que ha hecho cada reno
  const snapshot = () => ({ phase: m.phase, t: Math.round(now()), teams: teams.map(t => ({ d: +t.dist.toFixed(3), v: +t.speed.toFixed(3), m: +t.magic.toFixed(2), u: Math.round(t.turbo) })), points: teamed ? null : [...runners.values()].map(r => [r.id, jumps(r)]) });
  const hostState = () => ({
    id: meta.id, startAt, teamed, length: LENGTH, gap: GAP, jumpMs: JUMP_MS, course,
    runners: list().map(r => ({ id: r.id, name: r.name, team: r.team, slot: r.slot, color: r.color })), ...snapshot(),
  });
  const forPlayer = r => ({ id: meta.id, startAt, instructions: meta.instructions, slot: r.slot, color: r.color });

  io.toHost('game:start', hostState());
  for (const r of runners.values()) io.toPlayer(r.id, 'game:start', forPlayer(r));

  m.after(startAt - now(), () => {
    m.phase = 'playing'; last = now();
    m.every(STEP_MS, step);
    pushState();
  });

  function pushState() { lastPush = now(); io.toHost('game:state', snapshot()); }

  function jump(r, t) {
    if (t < r.takeoff + JUMP_MS + COOLDOWN_MS || t < r.stunUntil) return;
    r.takeoff = t; r.landed = false; r.useful = false;
    io.toHost('game:event', { type: 'jump', id: r.id, t: Math.round(t) });
    // Si un obstáculo pendiente ya queda limpio con este salto recién llegado, se premia al instante (0 ms de espera).
    while (r.pending.length) {
      const air = r.pending[0].at - t;
      if (air >= CLEAR_FROM && air <= CLEAR_TO) judge(r, r.pending.shift());
      else break;
    }
  }

  function magic(r, jumps) {
    const team = teams[r.team], mates = list().filter(o => o.team === r.team), t = now();
    if (t < team.turbo) return;
    team.magic = Math.max(0, team.magic + jumps / (MAGIC_JUMPS * Math.max(1, mates.length)));
    if (team.magic < 0.999) return;
    team.magic = 0; team.turbo = t + TURBO_MS;
    io.toHost('game:event', { type: 'turbo', team: r.team });
    for (const o of mates) io.toPlayer(o.id, 'game:event', { type: 'turbo', ms: TURBO_MS });
  }

  function judge(r, { index, at }) {
    const air = at - r.takeoff;
    if (air >= CLEAR_FROM && air <= CLEAR_TO) {
      const perfect = Math.abs(air - JUMP_MS / 2) <= PERFECT_MS;
      r.useful = true; r.clean++; if (perfect) r.perfect++;
      r.pull = Math.min(MAX_PULL, r.pull + (perfect ? 0.11 : 0.07));
      magic(r, perfect ? 2 : 1); report(r, { type: 'clear', perfect, index });
    } else {
      r.hits++; r.pull = MIN_PULL; r.stunUntil = now() + STUN_MS; r.takeoff = -Infinity; r.landed = true;
      if (room.players.get(r.id)?.connected !== false) magic(r, -1.5);
      report(r, { type: 'hit', index });
    }
  }
  function report(r, ev) {
    io.toHost('game:event', { ...ev, id: r.id, t: now() });
    io.toPlayer(r.id, 'game:event', ev);
  }

  function step() {
    const t = now(), dt = Math.min(0.1, Math.max(0, (t - last) / 1000)), from = last;
    last = t;
    for (let i = 0; i < teams.length; i++) {
      const team = teams[i];
      let totalCnt = 0, activeCnt = 0, activePull = 0, allPull = 0;
      for (const r of runners.values()) {
        if (r.team !== i) continue;
        totalCnt++;
        if (r.pull < 1) r.pull = Math.min(1, r.pull + 0.4 * dt); else r.pull = Math.max(1, r.pull - 0.02 * dt);
        allPull += r.pull;
        if (r.bot || room.players.get(r.id)?.connected !== false) { activeCnt++; activePull += r.pull; }
      }
      const pullMean = activeCnt ? activePull / activeCnt : totalCnt ? allPull / totalCnt : 1;
      const offlineDrag = activeCnt ? 1 : 0.55;
      team.speed = BASE_SPEED * offlineDrag * pullMean * (t < team.turbo ? TURBO : 1);
      const before = team.dist;
      team.dist += team.speed * dt;

      for (const r of runners.values()) {
        if (r.team !== i) continue;
        const rp = room.players.get(r.id);
        const connected = r.bot || rp?.connected !== false;
        const grace = graceOf(rp);
        const x0 = before - r.slot * GAP, x1 = team.dist - r.slot * GAP;
        if (r.bot) botThink(r, x1, team.speed, t);
        while (r.next < course.length && course[r.next] <= x1) {
          const at = from + (x1 > x0 ? (course[r.next] - x0) / (x1 - x0) : 1) * (t - from);
          if (connected || !activeCnt) {
            const air = at - r.takeoff;
            // Acertar no espera nunca: si el salto ya cubre el obstáculo, se juzga al instante (0 ms de retraso).
            if (air >= CLEAR_FROM && air <= CLEAR_TO) judge(r, { index: r.next++, at });
            else r.pending.push({ index: r.next++, at });
          } else r.next++;
        }
        while (r.pending.length && t >= r.pending[0].at + grace) judge(r, r.pending.shift());
        if (!r.landed && t >= r.takeoff + JUMP_MS + grace) { // saltar sin obstáculo cansa
          r.landed = true;
          if (!r.useful) r.pull = Math.max(Math.min(r.pull, 0.6), r.pull - 0.08);
        }
      }
    }
    const done = teams.map((tm, i) => ({ i, late: (tm.dist - LENGTH) / Math.max(0.01, tm.speed) })).filter(d => d.late >= 0);
    if (done.length) {
      done.sort((a, b) => b.late - a.late);
      const win = done.length >= 2 && Math.abs(done[0].late - done[1].late) < 0.005 ? null : done[0].i;
      return finish(win);
    }
    if (t - lastPush >= PUSH_MS) pushState();
  }

  function botThink(r, x, speed, t) {
    if (r.next >= course.length || r.plan === r.next) return;
    if ((course[r.next] - x) / speed > r.lead) return;
    r.plan = r.next;
    jump(r, t);
    // Calcula con qué antelación saltará el próximo; a veces se equivoca a propósito.
    r.lead = Math.random() < 0.14 ? 0.02 : 0.33 + (Math.random() + Math.random() - 1) * 0.2;
  }

  function finish(winner) {
    if (m.phase === 'finished') return;
    const best = list().sort((a, b) => a.hits - b.hits || b.clean - a.clean)[0];
    const fmtJumps = n => `${n} ${n === 1 ? 'salto limpio' : 'saltos limpios'}`;
    const trips = n => n === 0 ? 'sin tropezar' : `${n} ${n === 1 ? 'tropiezo' : 'tropiezos'}`;
    m.finish(winner, { teams: teamed, sides: teamed && teams.map(t => Math.min(LENGTH, Math.round(t.dist))), unit: ' m', host: { ...snapshot(), phase: 'finished', sled: winner }, people: runners, scoreOf: jumps, note: best ? `${best.name}, ${fmtJumps(best.clean)} y ${trips(best.hits)}` : '', noteFor: id => { const r = runners.get(id); return `${fmtJumps(r.clean)}, ${trips(r.hits)}`; } });
  }

  return {
    input(id, data) {
      const r = runners.get(id);
      if (m.phase === 'playing' && r && data?.type === 'tap') jump(r, stampOf(room.players.get(id), data.t));
    },
    hostState,
    playerState: id => runners.has(id) && m.phase !== 'finished' ? forPlayer(runners.get(id)) : null,
    leave(id) {
      const r = runners.get(id);
      if (!r || m.phase === 'finished') return;
      runners.delete(id);
      io.toHost('game:event', { type: 'leave', id });
      if (!teamed) {
        if (runners.size < 2) return m.phase === 'playing' ? finish(null) : (m.stop(), io.end(null));
        return;
      }
      if (!list().some(o => o.team === r.team)) return m.phase === 'playing' ? finish(1 - r.team) : (m.stop(), io.end(null));
    },
    stop: m.stop,
  };
}

module.exports = { meta, create };
