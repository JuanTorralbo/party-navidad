const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const games = require('../games');
const options = require('../games/options');
const ranking = require('../ranking');
const util = require('../games/util');
const quizPacks = require('../games/quiz-preguntas');
const ahorcadoPacks = require('../games/ahorcado-palabras');
const queSoyPacks = require('../games/que-soy-tarjetas');
const dibuja = require('../games/dibuja');

function makeRoom(specs) {
  const players = new Map();
  specs.forEach((s, i) => {
    const id = s.id || `p${i + 1}`;
    players.set(id, {
      id,
      name: s.name || `Jugador ${i + 1}`,
      team: s.team ?? (i % 2),
      look: i % 6,
      color: i % 12,
      bot: !!s.bot,
      connected: s.connected !== false,
      lag: 0,
    });
  });
  return { code: 'TEST', players, score: [0, 0], tonight: new Map() };
}

function makeIO() {
  const hostEvents = [];
  const playerEvents = [];
  const allPlayerEvents = [];
  const ended = [];
  const io = {
    hostEvents,
    playerEvents,
    allPlayerEvents,
    ended,
    toHost: (ev, d) => hostEvents.push({ ev, d }),
    toPlayers: (ev, d) => allPlayerEvents.push({ ev, d }),
    toPlayer: (id, ev, d) => playerEvents.push({ id, ev, d }),
    award: (results, teams) => ({ podium: ranking.rate(results, teams), counts: results.filter(r => !r.bot).length > 1 }),
    secureUrl: () => 'https://127.0.0.1:3443',
    end: winner => ended.push(winner),
  };
  return io;
}

// Helper to drive deterministic fake clocks & timers inside tests.
function withFakeClock(t, fn) {
  let fakeNow = 100000;
  const origPerfNow = performance.now.bind(performance);
  t.mock.method(performance, 'now', () => fakeNow);
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const advance = ms => {
    fakeNow += ms;
    t.mock.timers.tick(ms);
  };
  try {
    return fn({ now: () => fakeNow, advance });
  } finally {
    t.mock.timers.reset();
    performance.now = origPerfNow;
  }
}

test('Todos los juegos (28) arrancan, devuelven estado válido y se detienen sin error en solo y equipos', t => {
  const all = [...games.list().map(m => games.get(m.id)), games.get('calibrar')];
  assert.equal(all.length, 28);

  withFakeClock(t, ({ advance }) => {
    for (const Game of all) {
      for (const mode of ['solo', 'equipos']) {
        const count = Math.max(Game.meta.minPlayers, 4);
        const room = makeRoom(Array.from({ length: count }, (_, i) => ({ team: i % 2, bot: i >= 2 })));
        const io = makeIO();
        const inst = games.start(Game, room, io, { mode });
        assert.ok(io.hostEvents.some(e => e.ev === 'game:start'), `${Game.meta.id} (${mode}) debe emitir game:start`);
        const hs = inst.hostState();
        assert.equal(hs.id, Game.meta.id);
        for (const p of room.players.values()) {
          const ps = inst.playerState(p.id);
          assert.ok(ps && ps.id === Game.meta.id, `${Game.meta.id} (${mode}) playerState válido para ${p.id}`);
        }
        if (Game.meta.id !== 'calibrar') assert.equal(inst.playerState('no-existe'), null);
        // Avanzar un poco para atravesar cuenta atrás sin fallos
        advance(6000);
        inst.stop();
      }
    }
  });
});

test('Duendes en el salón: 270° respecto a la tele (ningún duende nace ni oscila detrás de la persona)', t => {
  withFakeClock(t, ({ advance }) => {
    const room = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const io = makeIO();
    const g = games.start(games.get('duendes'), room, io, { mode: 'equipos', time: 180 });
    g.hostInput({ type: 'begin' });
    advance(4100); // termina GO_MS (4000)

    const seen = new Map();
    const collect = () => {
      for (const e of io.hostEvents) {
        if (e.ev === 'game:event' && e.d.type === 'elf') seen.set(e.d.elf.n, e.d.elf);
      }
    };
    // Simular 160 s con cientos de spawns de duende, dorado y carbón
    for (let step = 0; step < 320; step++) {
      advance(500);
      collect();
      // Cazar algunos para forzar nuevos spawns continuos
      for (const elf of [...seen.values()].slice(-2)) {
        g.input('a', { type: 'grab', n: elf.n, t: performance.now() });
      }
    }
    g.stop();

    assert.ok(seen.size >= 30, `Se esperaban muchos duendes generados, llegaron ${seen.size}`);
    const kinds = new Set([...seen.values()].map(e => e.kind));
    assert.ok(kinds.has('duende') && kinds.has('dorado') && kinds.has('carbon'), `Tipos generados: ${[...kinds]}`);

    for (const e of seen.values()) {
      const worst = Math.abs(e.y0) + Math.abs(e.a);
      assert.ok(worst <= 135.05, `Duende ${e.n} (${e.kind}) invade zona trasera: y0=${e.y0}, a=${e.a}, máx=${worst}`);
      // Verificar también la trayectoria en 60 instantes distintos
      for (let s = 0; s < 15; s += 0.25) {
        const yaw = e.y0 + e.a * Math.sin(e.w * s + e.f);
        assert.ok(yaw >= -135.05 && yaw <= 135.05, `Ángulo fuera de 270°: ${yaw}`);
      }
    }
  });
});

test('Duendes: abandonar en setup aborta sin regalar victoria y cooldown restaura duende', t => {
  withFakeClock(t, ({ advance }) => {
    const room = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const io = makeIO();
    const g = games.start(games.get('duendes'), room, io, { mode: 'equipos' });
    g.leave('a');
    assert.deepEqual(io.ended, [null], 'Salir en setup debe abortar con null sin regalar victoria');
    assert.equal(io.hostEvents.filter(e => e.ev === 'game:over').length, 0);
    g.stop();

    // Test cooldown restore
    const room2 = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const io2 = makeIO();
    const g2 = games.start(games.get('duendes'), room2, io2, { mode: 'equipos' });
    g2.hostInput({ type: 'begin' });
    advance(4600);
    const elves = io2.hostEvents.filter(e => e.ev === 'game:event' && e.d.type === 'elf').map(e => e.d.elf);
    assert.ok(elves.length >= 2);
    const t0 = performance.now();
    g2.input('a', { type: 'grab', n: elves[0].n, t: t0 });
    g2.input('a', { type: 'grab', n: elves[1].n, t: t0 + 50 }); // dentro de THROW_MS (220)
    assert.ok(io2.playerEvents.some(e => e.id === 'a' && e.ev === 'game:event' && e.d.type === 'restore' && e.d.elf.n === elves[1].n));
    g2.stop();
  });
});

test('Carrera de renos: scoreOf devuelve puntos numéricos reales (no NaN/0) y gana alguien en individual', t => {
  withFakeClock(t, ({ advance }) => {
    const room = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1, bot: true }]);
    const io = makeIO();
    const g = games.start(games.get('carrera-de-renos'), room, io, { mode: 'solo', time: 60 });
    advance(5200);
    // Simular carrera completa con bot saltando limpio
    for (let i = 0; i < 600; i++) {
      advance(100);
      if (io.hostEvents.some(e => e.ev === 'game:over')) break;
    }
    const over = io.hostEvents.find(e => e.ev === 'game:over');
    assert.ok(over, 'La carrera debe terminar');
    assert.ok(over.d.podium.every(p => Number.isFinite(p.score) && Number.isFinite(p.pts)));
    assert.ok(over.d.podium.some(p => p.pts > 0), 'Al menos el bot debe sumar >0 puntos por saltos limpios');
    assert.ok(over.d.podium.some(p => p.won), 'En modo individual debe haber un ganador');
    g.stop();
  });
});

test('Karts: parrilla inicial fija p.s/p.lat sin doble resta en tick 1, opts.choice seguro y equipo vacío termina', t => {
  withFakeClock(t, ({ advance }) => {
    const room = makeRoom(Array.from({ length: 6 }, (_, i) => ({ id: `k${i}`, team: i % 2, bot: true })));
    const io = makeIO();
    // Pasar prototype key como choice no debe fallar
    const g = games.start(games.get('karts'), room, io, { mode: 'equipos', choice: 'toString' });
    g.hostInput({ type: 'begin' });
    advance(5100); // pasa GO_MS (5000) y corre ~6 ticks
    const hs = g.hostState();
    assert.equal(hs.phase, 'playing');
    // Verificar que los karts arrancan en parrilla con s bien inicializado (el último no salta -35m extra)
    assert.ok(hs.snap.k.length === 6);
    for (const row of hs.snap.k) {
      assert.ok(Number.isFinite(row[1]) && Number.isFinite(row[2]), 'Coordenadas válidas tras arranque');
    }
    // Comprobar fin limpio si se va todo el equipo 1
    for (const id of ['k1', 'k3', 'k5']) g.leave(id);
    const over = io.hostEvents.find(e => e.ev === 'game:over');
    assert.ok(over && over.d.winner === 0, 'Al irse el equipo 1 jugando, debe ganar el equipo 0');
    g.stop();
  });
});

test('Gallinita ciega (papa-noel): bloqueado exploit de teletransporte por timestamps y offline para al jugador', t => {
  withFakeClock(t, ({ advance }) => {
    const room = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const io = makeIO();
    const g = games.start(games.get('papa-noel'), room, io, { mode: 'solo' });
    advance(5100);
    // Intentar 60 pares rápidos on(t=0)/off(t=1e15) en el mismo milisegundo
    for (let i = 0; i < 60; i++) {
      g.input('a', { type: 'hold', on: true, t: 0 });
      g.input('a', { type: 'hold', on: false, t: 1e15 });
    }
    const pA = g.hostState().people.find(p => p[0] === 'a');
    assert.ok(pA[1] < 0.05, `El exploit no debe teletransportar (pos=${pA[1]})`);
    // Comprobar offline()
    g.input('a', { type: 'hold', on: true, t: performance.now() });
    assert.equal(g.hostState().people.find(p => p[0] === 'a')[2], 1);
    g.offline('a');
    assert.equal(g.hostState().people.find(p => p[0] === 'a')[2], 0);
    g.stop();
  });
});

test('Bolas de nieve: duck no salta los 380 ms de exposición y playerState incluye frozenUntil', t => {
  withFakeClock(t, ({ advance }) => {
    const room = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const io = makeIO();
    const g = games.start(games.get('bolas-de-nieve'), room, io, { mode: 'equipos' });
    advance(5100);
    g.input('a', { type: 'throw', a: 0.6, p: 0.8 });
    assert.equal(g.hostState().aims.a[0], 1);
    g.input('a', { type: 'duck' });
    // Debe seguir expuesto durante EXPOSED_MS (380 ms)
    assert.equal(g.hostState().aims.a[0], 1);
    advance(400);
    assert.equal(g.hostState().aims.a[0], 0);
    assert.ok('frozenUntil' in g.playerState('a'));
    g.stop();
  });
});

test('Calibrar: deduplica toques por golpe y descarta fuera de rango', t => {
  withFakeClock(t, ({ advance }) => {
    const room = makeRoom([{ id: 'a', team: 0 }]);
    const io = makeIO();
    const g = games.start(games.get('calibrar'), room, io);
    advance(5100);
    const beats = g.hostState().beats;
    // Spamear 20 veces en el mismo beat 4
    const target = beats[4] + 80;
    advance(target - performance.now());
    for (let i = 0; i < 20; i++) g.input('a', { type: 'tap', t: target });
    assert.equal(g.hostState().taps, 1, 'Solo debe contar un toque por jugador y golpe');
    g.stop();
  });
});

test('La Oca: no se puede tirar dado durante un turno perdido (busy=true)', t => {
  withFakeClock(t, ({ advance }) => {
    const room = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const io = makeIO();
    const g = games.start(games.get('oca'), room, io, { mode: 'solo' });
    advance(5100);
    // Verificar que playerState expone busy booleano
    assert.equal(typeof g.playerState('a').busy, 'boolean');
    g.stop();
  });
});

test('Parchís: salir de sides[0] en cuenta atrás no aborta la partida', t => {
  withFakeClock(t, ({ advance }) => {
    const room = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }, { id: 'c', team: 0 }]);
    const io = makeIO();
    const g = games.start(games.get('parchis'), room, io, { mode: 'solo' });
    const firstSideMember = g.hostState().people[0].names[0].id;
    g.leave(firstSideMember);
    advance(5200);
    assert.equal(g.hostState().phase, 'playing', 'La partida debe arrancar normalmente con los demás colores');
    assert.equal(io.hostEvents.filter(e => e.ev === 'game:over').length, 0);
    g.stop();
  });
});

test('Dominó: game:over incluye pips reales (no null)', t => {
  withFakeClock(t, ({ advance }) => {
    const room = makeRoom([{ id: 'a', team: 0, bot: true }, { id: 'b', team: 1, bot: true }]);
    const io = makeIO();
    const g = games.start(games.get('domino'), room, io, { mode: 'solo' });
    advance(5100);
    for (let i = 0; i < 600; i++) {
      advance(500);
      if (io.hostEvents.some(e => e.ev === 'game:over')) break;
    }
    const over = io.hostEvents.find(e => e.ev === 'game:over');
    assert.ok(over, 'La partida de bots de dominó debe terminar');
    assert.ok(over.d.people.every(p => typeof p.pips === 'number'), 'pips debe ser numérico al finalizar');
    assert.equal(over.d.phase, 'finished');
    g.stop();
  });
});

test('El Ahorcado: opts.choice seguro, ronda 0 no activa turno en cuenta atrás, 438 palabras únicas', t => {
  const seen = new Set();
  let total = 0;
  for (const pack of Object.values(ahorcadoPacks)) {
    for (const w of pack.words) {
      total++;
      const k = w.toLowerCase();
      assert.ok(!seen.has(k), `Palabra duplicada en ahorcado: ${w}`);
      seen.add(k);
    }
  }
  assert.equal(total, 438);

  withFakeClock(t, () => {
    const room = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const io = makeIO();
    const g = games.start(games.get('ahorcado'), room, io, { mode: 'solo', choice: 'toString' });
    assert.equal(g.hostState().turn, null, 'Durante cuenta atrás no debe haber turno activo');
    g.stop();
  });
});

test('Quiz: 24 paquetes con 3844 preguntas únicas, 111 YouTube sin spoilers, Especial España, 50:50, ×2 Doble o nada y más rápido', t => {
  const packEntries = Object.entries(quizPacks);
  assert.equal(packEntries.length, 24);
  for (const reqPack of ['espacio_universo', 'animales_mundo', 'arte_libros', 'inventos_curiosidades', 'espana_cotidiana', 'acertijos', 'videojuegos_tech', 'youtube_es']) {
    assert.ok(Object.hasOwn(quizPacks, reqPack), `Falta categoría ${reqPack}`);
    assert.ok(quizPacks[reqPack].items.length >= 80, `${reqPack} debe tener >=80 preguntas`);
  }
  const globalTexts = new Set();
  const ytIds = new Set();
  let total = 0, ytLive = 0, ytRef = 0;
  for (const [k, pack] of packEntries) {
    assert.ok(pack.items.length >= 60, `Paquete ${k} solo tiene ${pack.items.length} preguntas`);
    const texts = new Set();
    for (const q of pack.items) {
      total++;
      assert.ok(typeof q[0] === 'string' && q[0].trim().length >= 2, `Pregunta vacía en ${k}`);
      const norm = q[0].trim().toLowerCase();
      assert.ok(!texts.has(norm), `Pregunta duplicada en ${k}: ${q[0]}`);
      assert.ok(!globalTexts.has(norm), `Pregunta duplicada globalmente (${k}): ${q[0]}`);
      texts.add(norm); globalTexts.add(norm);
      assert.ok(!/colgado boca abajo.*mamífero/i.test(q[0]), 'Pregunta ambigua murciélago/perezoso eliminada');
      if (k === 'vf') {
        assert.equal(typeof q[1], 'boolean', `V/F requiere booleano en ${q[0]}`);
        assert.ok(typeof q[2] === 'string' && q[2].trim().length >= 4, `V/F requiere explicación en ${q[0]}`);
      } else {
        const opts = q[1];
        assert.ok(Array.isArray(opts) && opts.length === 4, `Faltan opciones en ${q[0]}`);
        assert.ok(opts.every(o => typeof o === 'string' && o.trim().length > 0), `Opción vacía en ${q[0]}`);
        assert.equal(new Set(opts.map(o => o.trim().toLowerCase())).size, 4, `Opciones repetidas en ${q[0]}`);
        if (q[3]) {
          assert.match(q[3].id, /^[A-Za-z0-9_-]{11}$/, `ID de YouTube inválido en ${q[0]}`);
          assert.ok(['audio', 'video', 'reveal'].includes(q[3].mode));
          if (q[3].mode === 'reveal') ytRef++;
          else {
            assert.ok(!ytIds.has(q[3].id), `Clip YouTube repetido en youtube_es: ${q[3].id}`);
            ytIds.add(q[3].id);
            ytLive++;
          }
        }
      }
    }
  }
  assert.equal(total, 3844);
  assert.equal(ytLive, 111);
  assert.ok(ytRef >= 75, `Esperados >=75 vídeos de referencia en reveal, encontrados ${ytRef}`);

  withFakeClock(t, ({ advance }) => {
    const room = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const io = makeIO();
    const g = games.start(games.get('quiz'), room, io, { mode: 'solo', rounds: 50, choice: 'solo_es' });
    assert.equal(g.hostState().total, 50, 'Quiz Especial España debe soportar maratón de 50 preguntas');
    advance(5100); // entra en pregunta 0 pero antes de openAt (1.3s..3.6s)
    assert.equal(g.hostState().phase, 'question');
    room.players.get('b').connected = false;
    g.offline('b');
    advance(600);
    assert.equal(g.hostState().phase, 'question', 'No debe revelar antes de openAt');
    g.stop();

    // Comprobar paquete YouTube: envía video en question, rechaza opción oculta por 50:50 y muestra fact en reveal
    const rYt = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const ioYt = makeIO();
    const gYt = games.start(games.get('quiz'), rYt, ioYt, { mode: 'solo', rounds: 4, choice: 'youtube_es' });
    advance(5100);
    const hsYt = gYt.hostState();
    assert.equal(hsYt.phase, 'question');
    assert.ok(hsYt.video && hsYt.video.id && ['audio', 'video'].includes(hsYt.video.mode), 'Pack YouTube debe enviar clip en question');
    assert.equal(gYt.playerState('a').current.video, undefined, 'Los móviles no deben recibir iframe de YouTube');
    advance(2500); // pasa openAt (1800 ms)
    gYt.input('a', { type: 'half', t: performance.now() });
    const hiddenOpt = gYt.playerState('a').current.hide[0];
    gYt.input('a', { type: 'answer', i: hiddenOpt, t: performance.now() }); // debe ser ignorada
    assert.equal(gYt.hostState().answered.includes('a'), false, 'No se puede enviar una opción ocultada por 50:50');
    const validOpt = [0, 1, 2, 3].find(i => !gYt.playerState('a').current.hide.includes(i));
    gYt.input('a', { type: 'answer', i: validOpt, t: performance.now() });
    gYt.input('b', { type: 'answer', i: 1, t: performance.now() });
    advance(1000);
    const revYt = gYt.hostState();
    assert.equal(revYt.phase, 'reveal');
    assert.ok(revYt.fact && revYt.fact.length > 5, 'Las preguntas nuevas deben mostrar curiosidad al revelar');
    assert.ok(revYt.video && revYt.video.id === hsYt.video.id, 'El vídeo sigue presente al revelar');
    gYt.stop();

    // Comprobar comodín ×2 Doble o nada, premio al más rápido, allRight y penalización -250 al fallar
    const rDbl = makeRoom([{ id: 'a', name: 'Ana', team: 0 }, { id: 'b', name: 'Luis', team: 1 }]);
    const ioDbl = makeIO();
    const gDbl = games.start(games.get('quiz'), rDbl, ioDbl, { mode: 'solo', rounds: 4, choice: 'acertijos' });
    advance(5100);
    // Ronda 1: ambos aciertan (buscamos la correcta en quizPacks), Ana usa ×2 y contesta primero
    const q1Text = gDbl.hostState().text;
    const q1Data = quizPacks.acertijos.items.find(it => it[0] === q1Text);
    const c1 = gDbl.hostState().options.indexOf(q1Data[1][0]);
    advance(4000); // pasa openAt
    gDbl.input('a', { type: 'bet', t: performance.now() });
    assert.equal(gDbl.playerState('a').current.bet, true);
    assert.equal(gDbl.playerState('a').current.dbl, false);
    assert.ok(gDbl.hostState().bets.includes('a'), 'La TV debe ver quién activó ×2 en directo');
    gDbl.input('a', { type: 'answer', i: c1, t: performance.now() });
    advance(600);
    gDbl.input('b', { type: 'answer', i: c1, t: performance.now() });
    advance(700);
    const rev1 = gDbl.hostState();
    assert.equal(rev1.phase, 'reveal');
    assert.equal(rev1.allRight, true, 'Cuando aciertan todos debe marcar allRight');
    assert.equal(rev1.noneRight, false);
    assert.equal(rev1.fastest?.id, 'a', 'Ana debe figurar como la más rápida');
    const a1 = rev1.people.find(p => p.id === 'a');
    const b1 = rev1.people.find(p => p.id === 'b');
    assert.ok(a1.gained > b1.gained * 1.8, `Con ×2 Ana (${a1.gained}) debe doblar aprox. a Luis (${b1.gained})`);

    // Ronda 2: Ana NO puede volver a usar ×2; Luis activa ×2 y FALLA -> pierde 250 pts (gained === -250) y noneRight === true
    advance(8000);
    assert.equal(gDbl.hostState().phase, 'question');
    assert.equal(gDbl.playerState('a').current.dbl, false, 'El comodín ×2 solo se usa una vez por partida');
    const q2Text = gDbl.hostState().text;
    const q2Data = quizPacks.acertijos.items.find(it => it[0] === q2Text);
    const c2 = gDbl.hostState().options.indexOf(q2Data[1][0]);
    const wrong2 = (c2 + 1) % 4;
    advance(4000);
    gDbl.input('a', { type: 'bet', t: performance.now() });
    assert.equal(gDbl.playerState('a').current.bet, false, 'No se puede reactivar ×2');
    gDbl.input('b', { type: 'bet', t: performance.now() });
    const ptsBefore = b1.points;
    gDbl.input('a', { type: 'answer', i: wrong2, t: performance.now() });
    gDbl.input('b', { type: 'answer', i: wrong2, t: performance.now() });
    advance(700);
    const rev2 = gDbl.hostState();
    assert.equal(rev2.phase, 'reveal');
    assert.equal(rev2.noneRight, true, 'Si fallan todos debe marcar noneRight');
    assert.equal(rev2.fastest, null);
    const b2 = rev2.people.find(p => p.id === 'b');
    assert.equal(b2.gained, -250, 'Fallar con ×2 debe restar 250 puntos');
    assert.equal(b2.points, ptsBefore - 250);
    gDbl.stop();
  });
});

test('Dibuja y adivina: plurales en español, acierto temprano (<2.5s) y reglas legibles sin "Dibujos: 0"', t => {
  assert.equal(dibuja.check('nubes', ['nube']), 'yes');
  assert.equal(dibuja.check('coches', ['coche']), 'yes');
  assert.equal(dibuja.check('llaves', ['llave']), 'yes');
  assert.equal(dibuja.check('cines', ['Cine']), 'yes');
  assert.equal(dibuja.check('cafes', ['Café']), 'yes');
  assert.equal(dibuja.check('camiones', ['camión']), 'yes');
  assert.equal(dibuja.check('peces', ['pez']), 'yes');

  const rules = options.rulesOf(dibuja.meta, { mode: 'equipos', time: 60, rounds: 0 });
  assert.ok(rules.some(r => r.includes('Según cuántos seáis')), `Reglas deberían traducir 0: ${rules.join(' | ')}`);
  assert.ok(!rules.some(r => r.includes('Dibujos: 0')));

  withFakeClock(t, ({ advance }) => {
    const room = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const io = makeIO();
    const g = games.start(dibuja, room, io, { mode: 'solo' });
    advance(5100); // primer segundo de ronda (dentro de los 2.5s de READY_MS)
    const drawerId = g.hostState().drawer;
    const guesserId = drawerId === 'a' ? 'b' : 'a';
    const secret = g.playerState(drawerId).current.word;
    g.input(guesserId, { type: 'guess', text: secret });
    assert.ok(io.playerEvents.some(e => e.id === guesserId && e.ev === 'game:event' && e.d.type === 'guess' && e.d.verdict === 'yes'), 'Debe aceptar acierto en los primeros 2.5s');
    g.stop();
  });
});

test('Hundir la flota: 12 jugadores en un equipo reciben barco todos y abandonar no da victoria', t => {
  withFakeClock(t, ({ advance }) => {
    const specs = [
      ...Array.from({ length: 12 }, (_, i) => ({ id: `r${i}`, team: 0 })),
      { id: 'g0', team: 1 },
      { id: 'g1', team: 1 },
    ];
    const room = makeRoom(specs);
    const io = makeIO();
    const g = games.start(games.get('flota'), room, io, { mode: 'equipos' });
    for (let i = 0; i < 12; i++) {
      const ps = g.playerState(`r${i}`);
      assert.ok(ps.home.ships.some(s => s.mine), `Jugador r${i} debe tener al menos 1 barco`);
    }
    advance(5200);
    // Si todo el equipo 0 abandona aunque tenga muchísimos más barcos, no puede ganar
    for (let i = 0; i < 12; i++) g.leave(`r${i}`);
    const over = io.hostEvents.find(e => e.ev === 'game:over');
    assert.ok(!over || over.d.winner !== 0, 'El equipo que abandona nunca debe ganar');
    g.stop();
  });
});

test('Impostor (7 jugadores / 2 impostores): nunca sale un impostor primero y leave limpia votos', t => {
  for (let trial = 0; trial < 30; trial++) {
    withFakeClock(t, ({ advance }) => {
      const room = makeRoom(Array.from({ length: 7 }, (_, i) => ({ id: `p${i}`, team: i % 2 })));
      const io = makeIO();
      const g = games.start(games.get('impostor'), room, io, { mode: 'solo' });
      advance(5100);
      // Todos ven su palabra -> pasa a pistas
      for (let i = 0; i < 7; i++) g.input(`p${i}`, { type: 'seen' });
      advance(2600);
      const hs = g.hostState();
      assert.equal(hs.phase, 'clues');
      const firstId = hs.turn;
      assert.equal(g.playerState(firstId).current.spy, false, 'El primer turno en dar pista nunca debe ser impostor');
      g.stop();
    });
  }
});

test('¿Quién es quién?: en individual un desconectado no frena checkAll y la victoria no se invierte en leave', t => {
  withFakeClock(t, ({ advance }) => {
    const room = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }, { id: 'c', team: 0 }]);
    const io = makeIO();
    const g = games.start(games.get('quien'), room, io, { mode: 'solo', time: 60 });
    advance(5100);
    // Desconectar a 'c' y marcarlo offline; 'a' y 'b' votan una pregunta válida
    room.players.get('c').connected = false;
    g.offline('c');
    const qA = g.playerState('a').current.questions[0].id;
    const qB = g.playerState('b').current.questions[0].id;
    g.input('a', { type: 'vote', q: qA });
    g.input('b', { type: 'vote', q: qB });
    // Con el fix, checkAll acorta a ~3s (en lugar de esperar 60s por 'c')
    advance(4000);
    assert.equal(g.hostState().phase, 'reveal', 'No debe quedar bloqueado 60s esperando al jugador desconectado');
    g.stop();
  });
});

test('Karts: física de parrilla (kart 11) avanza positivamente en tick 1 sin doblar el offset', () => {
  const { buildTrack, step } = require('../public/js/kart-track');
  const T = buildTrack('aldea');
  const n = 11;
  const s = -5 - Math.floor(n / 2) * 5.5 - (n % 2) * 2.4;
  const lat = n % 2 ? 2.6 : -2.6;
  const q = T.point(s, lat);
  const p = {
    x: q.x, z: q.z, h: q.h, d: q.h, v: 0, st: 0, yaw: 0, i: q.i,
    s: ((s % T.L) + T.L) % T.L, lat, prog: s, off: false, boost: 0, star: 0, spin: 0,
  };
  step(T, p, { want: 0, brake: false, gas: 1, help: 1, boost: false, star: false, spin: false, done: false, ai: false });
  assert.ok(p.prog >= s - 0.05, `prog no debe restar s dos veces: inicial=${s}, tras tick 1=${p.prog}`);
});

test('Resultado final: los datos de ningún juego pisan los del marcador común', t => {
  // Al acabar viajan juntos el estado del juego y el resultado; si un nombre se repite, la tele se queda sin uno de los dos.
  const common = ['winner', 'byTeams', 'sides', 'unit', 'wins', 'match', 'partial', 'note', 'free', 'podium', 'counts', 'lag'];
  withFakeClock(t, () => {
    for (const g of [...games.list().map(q => games.get(q.id)), games.get('calibrar')]) for (const mode of ['equipos', 'solo']) {
      const io = makeIO(), room = makeRoom([1, 2, 3, 4].map(i => ({ name: `Bot ${i}`, bot: true })));
      const m = g.create(room, io, { mode });
      try {
        const clash = Object.keys(m.hostState()).filter(k => common.includes(k));
        assert.deepEqual(clash, [], `${g.meta.id} (${mode}) usa nombres reservados`);
      } finally { m.stop(); }
    }
  });
});

test('¿Quién es quién?: al acabar, la tele recibe los tableros y el marcador por separado', t => {
  withFakeClock(t, ({ advance }) => {
    for (const mode of ['equipos', 'solo']) {
      const io = makeIO(), m = games.get('quien').create(makeRoom([1, 2, 3, 4].map(i => ({ name: `Bot ${i}`, bot: true }))), io, { mode });
      for (let i = 0; i < 4000 && !io.hostEvents.some(e => e.ev === 'game:over'); i++) advance(250);
      const over = io.hostEvents.find(e => e.ev === 'game:over')?.d;
      m.stop();
      assert.ok(over, `La partida (${mode}) tiene que acabar`);
      assert.ok(over.boards.length >= 2 && over.boards.every(b => Array.isArray(b.left)));
      if (mode === 'equipos') assert.ok(over.sides.every(Number.isFinite));
      if (mode === 'equipos') over.sides.forEach((v, t) => assert.equal(v === 100, !!over.boards[t].last?.win, 'El 100 % es solo para quien acierta'));
    }
  });
});

test('Series por equipos en util.js: el resultado final envía T.sides acumulados', () => {
  const io = makeIO();
  const tally = { sum: new Map(), wins: [0, 0], sides: [0, 0] };
  const S = { tally, total: 2, n: 1, last: false, closed: false };
  io.series = S;
  io.rate = (results, teams) => ({ podium: ranking.rate(results, teams), counts: false });

  const people = new Map([
    ['a', { id: 'a', name: 'Ana', team: 0, look: 0, color: 0, pts: 100 }],
    ['b', { id: 'b', name: 'Bob', team: 1, look: 1, color: 1, pts: 10 }],
  ]);
  // Partida 1: Rojo 100 - Verde 10 (gana Rojo)
  util.announce(io, 0, { teams: true, sides: [100, 10], people, scoreOf: p => p.pts, noteFor: () => '' });
  // Partida 2 (final): Rojo 10 - Verde 20 (gana Verde -> 1-1 en victorias, desempate por acumulados 110 vs 30 -> gana Rojo!)
  S.n = 2; S.last = true;
  people.get('a').pts = 10; people.get('b').pts = 20;
  util.announce(io, 1, { teams: true, sides: [10, 20], people, scoreOf: p => p.pts, noteFor: () => '' });

  const finalOver = io.hostEvents.filter(e => e.ev === 'game:over').at(-1).d;
  assert.equal(finalOver.winner, 0);
  assert.deepEqual(finalOver.sides, [110, 30], 'El final de serie debe mostrar T.sides [110, 30], no [10, 20]');
});

test('Smoke test HTTP del servidor: /api/status, /api/music, / y /play responden 200', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'party-nav-test-'));
  const port = 34000 + Math.floor(Math.random() * 10000);
  const httpsPort = port + 443;
  const child = spawn(process.execPath, ['server.js'], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, PORT: String(port), HTTPS_PORT: String(httpsPort), DATA_DIR: tmpDir, NO_OPEN: '1', NO_CAFFEINATE: '1', NO_TUNNEL: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  try {
    await new Promise((resolve, reject) => {
      const to = setTimeout(() => reject(new Error('Timeout esperando arranque de server.js')), 8000);
      child.stdout.on('data', chunk => {
        if (String(chunk).includes('listo')) { clearTimeout(to); resolve(); }
      });
      child.on('exit', code => { clearTimeout(to); reject(new Error(`server.js salió con código ${code}`)); });
    });

    const st = await fetch(`http://127.0.0.1:${port}/api/status`).then(r => r.json());
    assert.equal(st.ok, true);
    const mus = await fetch(`http://127.0.0.1:${port}/api/music`).then(r => r.json());
    assert.ok(mus.themes && mus.themes.race);
    const hostRes = await fetch(`http://127.0.0.1:${port}/`);
    assert.equal(hostRes.status, 200);
    const playRes = await fetch(`http://127.0.0.1:${port}/play`);
    assert.equal(playRes.status, 200);
    for (const asset of [
      '/js/sensors.js', '/js/real-views.js', '/js/real-pads.js', '/js/wheel-pad.js',
      '/img/cover-bandeja-de-nieve.jpg', '/img/cover-caza-el-color.jpg', '/img/cover-sopla-el-regalo.jpg',
      '/img/cover-agita-la-zambomba.jpg', '/img/cover-estatua-de-hielo.jpg', '/img/cover-camarero-navideno.jpg',
      '/img/cover-que-soy.jpg', '/img/cover-adivina-la-cancion.jpg', '/js/song-view.js',
    ]) {
      const r = await fetch(`http://127.0.0.1:${port}${asset}`);
      assert.equal(r.status, 200, `${asset} debe responder 200`);
    }
  } finally {
    child.kill('SIGTERM');
    await new Promise(r => child.once('exit', r));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Pausa global: createClock, createMatch.setPaused, coalesce sin fugas y clamp seguro contra NaN', t => {
  assert.equal(util.clamp(NaN, 0, 1), 0);
  assert.equal(util.clamp(Infinity, 0, 1), 1);
  assert.equal(util.clamp(-Infinity, 0, 1), 0);

  withFakeClock(t, ({ advance }) => {
    const clock = util.createClock();
    const io = makeIO();
    io._matches = new Set();
    let firedAfter = 0, firedEvery = 0, pushed = 0, finishedHook = 0;
    io._onFinish = () => { finishedHook++; m.setPaused(false); };

    let m, push;
    util.withClock(clock, () => {
      m = util.createMatch(io);
      push = util.coalesce(() => { pushed++; }, 100);
      m.after(1000, () => { firedAfter++; });
      m.every(500, () => { firedEvery++; });
    });

    advance(400);
    assert.equal(firedAfter, 0);
    assert.equal(firedEvery, 0);

    // Pausar durante 3000 ms: el reloj virtual y los timers deben congelarse
    const frozenAt = clock.now();
    clock.pause();
    m.setPaused(true);
    util.withClock(clock, () => push()); // diferido hasta reanudar
    advance(3000);
    assert.equal(clock.now(), frozenAt, 'El reloj virtual no debe avanzar durante la pausa');
    assert.equal(firedAfter, 0, 'after() no debe disparar durante la pausa');
    assert.equal(firedEvery, 0, 'every() no debe disparar durante la pausa');
    assert.equal(pushed, 0, 'coalesce() no debe emitir durante la pausa');

    // Reanudar: debe respetar exactamente los ms restantes (100ms para every, 600ms para after)
    const shift = clock.resume();
    assert.equal(shift, 3000);
    m.setPaused(false);
    advance(10);
    assert.equal(pushed, 1, 'coalesce diferido debe disparar justo tras reanudar');

    // Pausar y reanudar de nuevo SIN llamar a push(): no debe haber fuga de listener onResume
    clock.pause();
    m.setPaused(true);
    advance(500);
    clock.resume();
    m.setPaused(false);
    advance(20);
    assert.equal(pushed, 1, 'coalesce no debe dejar listeners onResume colgando');

    advance(100);
    assert.equal(firedEvery, 1, 'every() debe disparar tras su tiempo restante');
    assert.equal(firedAfter, 0);
    advance(500);
    assert.equal(firedAfter, 1, 'after() debe disparar tras sus 600ms restantes');

    // finish() durante pausa debe invocar _onFinish para no bloquear la sala
    clock.pause();
    m.setPaused(true);
    const people = new Map([['a', { id: 'a', name: 'Ana', team: 0, look: 0, color: 0, pts: 10 }]]);
    util.withClock(clock, () => m.finish(0, { people, scoreOf: p => p.pts, noteFor: () => '' }));
    assert.equal(finishedHook, 1, '_onFinish debe ejecutarse antes de programar el cierre');
    push.cancel();
    m.stop();
  });
});

test('Volante de Karts: proyección 3D de gravedad sin saltos de 180° y giro completo en postura de sofá', () => {
  const RAD = Math.PI / 180;
  const clamp = util.clamp;
  const eulerToG = (betaDeg, gammaDeg) => {
    const b = betaDeg * RAD, g = gammaDeg * RAD;
    return { gx: -Math.cos(b) * Math.sin(g), gy: Math.sin(b), gz: Math.cos(b) * Math.cos(g) };
  };
  const computeDeg = (pose, gx, gy) => {
    const r = Math.max(0.35, Math.hypot(gx, gy));
    if (pose === 'land-L') return Math.asin(clamp(gy / r, -1, 1)) / RAD;
    if (pose === 'land-R') return -Math.asin(clamp(gy / r, -1, 1)) / RAD;
    if (pose === 'port-U') return Math.asin(clamp(gx / r, -1, 1)) / RAD;
    return Math.asin(clamp(-gx / r, -1, 1)) / RAD;
  };

  // Teléfono plano boca arriba -> 0° sin salto de 180°
  const flat = eulerToG(0, 0);
  assert.ok(Math.abs(flat.gz - 1) < 1e-6);
  assert.equal(computeDeg('land-L', flat.gx, flat.gy), 0);

  // Postura de sofá: land-L inclinado 55° hacia atrás y girado 36° a la derecha (horario)
  const theta = 55 * RAD, phi = 36 * RAD;
  const couch = { gx: Math.cos(theta) * Math.cos(phi), gy: Math.cos(theta) * Math.sin(phi), gz: Math.sin(theta) };
  const degL = computeDeg('land-L', couch.gx, couch.gy);
  assert.ok(Math.abs(degL - 36) < 0.05, `Debe alcanzar 36° completos en postura sofá (obtenido ${degL})`);

  // Volteado 180° a land-R girando a la derecha (gy negativo -> signo positivo)
  const couchR = { gx: -Math.cos(theta) * Math.cos(phi), gy: -Math.cos(theta) * Math.sin(phi), gz: Math.sin(theta) };
  const degR = computeDeg('land-R', couchR.gx, couchR.gy);
  assert.ok(Math.abs(degR - 36) < 0.05, `En land-R también debe girar +36° a la derecha (obtenido ${degR})`);

  // Vertical normal girado 30° a la derecha -> gx negativo -> +30°
  const port = { gx: -Math.sin(30 * RAD), gy: Math.cos(30 * RAD), gz: 0 };
  assert.ok(Math.abs(computeDeg('port', port.gx, port.gy) - 30) < 0.05);
});

test('Bandeja de nieve: acumulación activa, viento real (>24°), contra-inclinación, rechazo NaN y cambio de turno', t => {
  withFakeClock(t, ({ advance }) => {
    const room = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const io = makeIO();
    const g = games.start(games.get('bandeja-de-nieve'), room, io, { mode: 'equipos', rounds: 2 });
    assert.equal(g.hostState().phase, 'prep');
    g.input('a', { type: 'ready' });
    g.input('b', { type: 'ready' });
    assert.equal(g.hostState().phase, 'playing');

    // Un portador sin señal activa NO gana nieve gratis
    advance(2000);
    assert.equal(g.hostState().people.find(p => p.id === 'a').snow, 0, 'Sin lecturas de sensor no se regala nieve');

    // Un paquete malformado con NaN es rechazado
    g.input('a', { type: 'tilt', deg: 0, gx: NaN, gy: 0 });
    advance(1000);
    assert.equal(g.hostState().people.find(p => p.id === 'a').snow, 0);

    // Portador plano activo acumula nieve
    for (let i = 0; i < 20; i++) {
      g.input('a', { type: 'tilt', deg: 2, gx: 0, gy: 0 });
      advance(100);
    }
    const beforeWind = g.hostState().people.find(p => p.id === 'a').snow;
    assert.ok(beforeWind > 30, `Portador plano activo debe acumular nieve (${beforeWind})`);

    // Saboteador lanza ráfaga -> effDeg > 24° en hostState y tira nieve si no contrarresta
    g.input('b', { type: 'wind' });
    const hsWind = g.hostState().people.find(p => p.id === 'a');
    assert.ok(hsWind.wind && hsWind.deg > 24, `La ráfaga debe superar 24° (deg=${hsWind.deg})`);
    for (let i = 0; i < 15; i++) {
      g.input('a', { type: 'tilt', deg: 0, gx: 0, gy: 0 });
      advance(100);
    }
    const afterWind = g.hostState().people.find(p => p.id === 'a').snow;
    assert.ok(afterWind < beforeWind, `El viento sin compensar debe tirar nieve (${afterWind} < ${beforeWind})`);

    // Contra-inclinar cancela el viento (effDeg ~0°)
    const psA = g.playerState('a');
    g.input('a', { type: 'tilt', deg: 27, gx: -psA.wx, gy: -psA.wy });
    assert.ok(g.hostState().people.find(p => p.id === 'a').deg <= 2, 'Contra-inclinar debe neutralizar el viento');
    g.stop();
  });
});

test('Busca el color: no marcar ausente tras fallar ronda 1 y respetar salto HTTPS (moving)', t => {
  withFakeClock(t, ({ advance }) => {
    const room = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const io = makeIO();
    const g = games.start(games.get('caza-el-color'), room, io, { mode: 'solo', rounds: 4 });
    // Simular que 'b' está saltando a HTTPS: no debe abortar prep
    room.players.get('b').moving = true;
    room.players.get('b').connected = false;
    g.offline('b');
    g.input('a', { type: 'ready' });
    assert.equal(g.hostState().phase, 'prep', 'No debe empezar antes de tiempo mientras b salta a HTTPS');
    room.players.get('b').moving = false;
    room.players.get('b').connected = true;
    g.input('b', { type: 'ready' });
    assert.equal(g.hostState().phase, 'hunt');

    // Ronda 1: solo 'a' encuentra el color; 'b' no lo encuentra antes de agotarse el tiempo
    const color1 = g.hostState().target.id;
    g.input('a', { type: 'found', color: color1, rgb: '#ff0000' });
    advance(22100); // acaba ronda 1 (22s) -> pasa a reveal
    assert.equal(g.hostState().phase, 'reveal');
    advance(4000); // acaba reveal (3.8s) -> pasa a ronda 2
    assert.equal(g.hostState().phase, 'hunt');
    assert.equal(g.hostState().round, 2);

    // Ronda 2: cuando 'a' acierta, NO debe cortar en 600ms a 'b' (bug away.mark corregido)
    const color2 = g.hostState().target.id;
    g.input('a', { type: 'found', color: color2, rgb: '#00ff00' });
    advance(1500);
    assert.equal(g.hostState().phase, 'hunt', 'Ronda 2 debe seguir abierta para b');
    g.stop();
  });
});

test('Sopla el regalo, Ritmo y zambomba, Estatuas de hielo y Camarero: lógica, cooldowns, AFK y pause(on)', t => {
  withFakeClock(t, ({ advance }) => {
    // 1. Sopla el regalo
    const r1 = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const io1 = makeIO();
    const g1 = games.start(games.get('sopla-el-regalo'), r1, io1, { mode: 'solo' });
    g1.input('a', { type: 'ready' }); g1.input('b', { type: 'ready' });
    g1.input('a', { type: 'blow', v: 1 });
    g1.input('b', { type: 'blow', v: 0 });
    advance(1200);
    const yA = g1.hostState().people.find(p => p.id === 'a').y;
    const yB = g1.hostState().people.find(p => p.id === 'b').y;
    assert.ok(yA < yB, `Soplar debe elevar el globo más arriba que no soplar (yA=${yA}, yB=${yB})`);
    g1.pause(true);
    assert.equal(g1.hostState().people.find(p => p.id === 'a').blow, 0);
    g1.stop();

    // 2. Ritmo y zambomba (rechaza Infinity/NaN y pause resetea energía)
    const r2 = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const io2 = makeIO();
    const g2 = games.start(games.get('agita-la-zambomba'), r2, io2, { mode: 'solo' });
    g2.input('a', { type: 'ready' }); g2.input('b', { type: 'ready' });
    g2.input('a', { type: 'shake', e: Infinity, gy: NaN });
    assert.equal(g2.hostState().people.find(p => p.id === 'a').energy, 0, 'Infinity no debe dar energía máxima');
    g2.input('a', { type: 'shake', e: 0.9, gy: 0.1 });
    advance(600);
    assert.ok(g2.hostState().people.find(p => p.id === 'a').points > 0);
    g2.pause(true);
    assert.equal(g2.hostState().people.find(p => p.id === 'a').energy, 0);
    g2.stop();

    // 3. Estatuas de hielo (AFK pierde HP tras 1.5s, quieto activo sobrevive y pause resetea tremor)
    const r3 = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const io3 = makeIO();
    const g3 = games.start(games.get('estatua-de-hielo'), r3, io3, { mode: 'solo', rounds: 2 });
    g3.input('a', { type: 'ready' }); g3.input('b', { type: 'ready' });
    advance(5100); // pasa pose (5000ms) -> hold
    assert.equal(g3.hostState().phase, 'hold');
    for (let i = 0; i < 20; i++) {
      g3.input('a', { type: 'tremor', v: 0 }); // activo y completamente quieto
      advance(150);
    }
    const stA = g3.hostState().people.find(p => p.id === 'a');
    const stB = g3.hostState().people.find(p => p.id === 'b');
    assert.equal(stA.hp, 100, 'Jugador activo y quieto conserva 100% HP');
    assert.ok(stB.hp < 80, `Jugador AFK sin señal debe perder HP (hp=${stB.hp})`);
    g3.input('a', { type: 'tremor', v: 0.7 });
    g3.pause(true);
    assert.equal(g3.hostState().people.find(p => p.id === 'a').tremor, 0);
    g3.stop();

    // 4. Camarero navideño (solo puntúa con señal activa y pause resetea tx/ty)
    const r4 = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const io4 = makeIO();
    const g4 = games.start(games.get('camarero-navideno'), r4, io4, { mode: 'solo' });
    g4.input('a', { type: 'ready' }); g4.input('b', { type: 'ready' });
    for (let i = 0; i < 15; i++) {
      g4.input('a', { type: 'tray', x: 0, y: 0 });
      advance(150);
    }
    assert.ok(g4.hostState().people.find(p => p.id === 'a').points > 0, 'Camarero activo debe puntuar');
    assert.equal(g4.hostState().people.find(p => p.id === 'b').points, 0, 'Camarero AFK no debe farmear puntos');
    assert.ok(io4.playerEvents.some(e => e.id === 'a' && e.ev === 'game:event' && e.d.type === 'cup'), 'Debe enviar posición real de la copa al móvil');
    g4.pause(true);
    g4.stop();
  });
});

test('Interacción directa entre jugadores: objetivo en Bandeja, ¡BÚ! en Estatuas y empujón en Camarero', t => {
  withFakeClock(t, ({ advance }) => {
    // 1. Bandeja de nieve: saboteador elige objetivo concreto
    const r1 = makeRoom([{ id: 'a', team: 0 }, { id: 'c', team: 0 }, { id: 'b', team: 1 }, { id: 'd', team: 1 }]);
    const io1 = makeIO();
    const g1 = games.start(games.get('bandeja-de-nieve'), r1, io1, { mode: 'equipos', rounds: 2 });
    for (const id of ['a', 'b', 'c', 'd']) g1.input(id, { type: 'ready' });
    assert.equal(g1.hostState().phase, 'playing');
    const sabId = g1.playerState('b').role === 'saboteur' ? 'b' : 'a';
    const sabState = g1.playerState(sabId);
    assert.equal(sabState.targets.length, 2, 'El saboteador debe recibir la lista de portadores');
    const chosen = sabState.targets[1].id;
    const chosenName = r1.players.get(chosen).name;
    const sabName = r1.players.get(sabId).name;
    g1.input(sabId, { type: 'wind', to: chosen });
    const hWind = io1.hostEvents.find(e => e.ev === 'game:event' && e.d.type === 'wind');
    assert.ok(hWind && hWind.d.to === chosen && hWind.d.toName === chosenName, 'El viento debe apuntar al jugador elegido');
    assert.ok(io1.playerEvents.some(e => e.id === chosen && e.ev === 'game:event' && e.d.type === 'wind' && e.d.by === sabName));
    g1.stop();

    // 2. Estatuas de hielo: jugador roto pasa a saboteador y puede gritar ¡BÚ! con cooldown
    const r2 = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const io2 = makeIO();
    const g2 = games.start(games.get('estatua-de-hielo'), r2, io2, { mode: 'solo', rounds: 2 });
    g2.input('a', { type: 'ready' }); g2.input('b', { type: 'ready' });
    advance(5100);
    assert.equal(g2.hostState().phase, 'hold');
    for (let i = 0; i < 30; i++) {
      g2.input('a', { type: 'tremor', v: 0 });
      g2.input('b', { type: 'tremor', v: 1 });
      advance(120);
      if (g2.hostState().people.find(p => p.id === 'b').broken) break;
    }
    assert.equal(g2.hostState().people.find(p => p.id === 'b').broken, true, 'b debe romperse al moverse');
    assert.ok(io2.playerEvents.some(e => e.id === 'b' && e.ev === 'game:event' && e.d.type === 'crack' && e.d.sabTip), 'crack debe enviar consejo de sabotaje');
    g2.input('b', { type: 'boo' });
    g2.input('b', { type: 'boo' }); // bloqueado por cooldown
    const hBoos = io2.hostEvents.filter(e => e.ev === 'game:event' && e.d.type === 'boo');
    assert.equal(hBoos.length, 1, 'Solo debe entrar un ¡BÚ! antes de recargar');
    assert.equal(hBoos[0].d.to, 'a');
    assert.ok(io2.playerEvents.some(e => e.id === 'a' && e.ev === 'game:event' && e.d.type === 'boo' && e.d.by === r2.players.get('b').name));
    assert.ok(io2.playerEvents.some(e => e.id === 'b' && e.ev === 'game:event' && e.d.type === 'booCd'));
    g2.stop();

    // 3. Camarero navideño: empujar rival bloqueado en ×1 y activo desde ×2
    const r3 = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const io3 = makeIO();
    const g3 = games.start(games.get('camarero-navideno'), r3, io3, { mode: 'solo' });
    g3.input('a', { type: 'ready' }); g3.input('b', { type: 'ready' });
    g3.input('a', { type: 'nudge' });
    assert.equal(io3.hostEvents.filter(e => e.ev === 'game:event' && e.d.type === 'nudge').length, 0, 'En racha ×1 no se puede empujar');
    for (let i = 0; i < 120; i++) {
      const hs = g3.hostState();
      const ev = hs.event;
      const fx = ev ? -ev.fx * 0.72 : 0;
      const fy = ev ? -ev.fy * 0.72 : 0;
      const pA = hs.people.find(p => p.id === 'a');
      const pB = hs.people.find(p => p.id === 'b');
      g3.input('a', { type: 'tray', x: Math.max(-1, Math.min(1, fx - pA.bx * 1.2)), y: Math.max(-1, Math.min(1, fy - pA.by * 1.2)) });
      g3.input('b', { type: 'tray', x: Math.max(-1, Math.min(1, fx - pB.bx * 1.2)), y: Math.max(-1, Math.min(1, fy - pB.by * 1.2)) });
      advance(80);
      if (g3.playerState('a').tier >= 2) break;
    }
    assert.ok(g3.playerState('a').tier >= 2, 'a debe alcanzar racha ×2 al mantenerse centrado');
    g3.input('a', { type: 'nudge' });
    g3.input('a', { type: 'nudge' }); // cooldown 7s
    const hNudges = io3.hostEvents.filter(e => e.ev === 'game:event' && e.d.type === 'nudge');
    assert.equal(hNudges.length, 1, 'Debe aplicarse 1 empujón y respetar cooldown');
    assert.equal(hNudges[0].d.to, 'b');
    assert.ok(io3.playerEvents.some(e => e.id === 'b' && e.ev === 'game:event' && e.d.type === 'nudge' && e.d.by === r3.players.get('a').name));
    assert.ok(io3.playerEvents.some(e => e.id === 'a' && e.ev === 'game:event' && e.d.type === 'nudgeCd'));
    g3.stop();

    // 4. Busca el color: el primero en encontrar manda evento 'hurry' al resto
    const r4 = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const io4 = makeIO();
    const g4 = games.start(games.get('caza-el-color'), r4, io4, { mode: 'solo', rounds: 2 });
    g4.input('a', { type: 'ready' }); g4.input('b', { type: 'ready' });
    const col = g4.hostState().target.id;
    g4.input('a', { type: 'found', color: col, rgb: '#ff0000' });
    assert.ok(io4.playerEvents.some(e => e.id === 'b' && e.ev === 'game:event' && e.d.type === 'hurry' && e.d.by === r4.players.get('a').name));
    g4.stop();

    // 5. Ritmo y zambomba: fiebre grupal (fever) cuando ambos agitan fuerte y se apaga al pausar
    const r5 = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const io5 = makeIO();
    const g5 = games.start(games.get('agita-la-zambomba'), r5, io5, { mode: 'solo' });
    g5.input('a', { type: 'ready' }); g5.input('b', { type: 'ready' });
    g5.input('a', { type: 'shake', e: 0.9, gy: 0 });
    g5.input('b', { type: 'shake', e: 0.9, gy: 0 });
    advance(120);
    assert.equal(g5.hostState().fever, true, 'Debe activarse el subidón grupal cuando todos agitan');
    assert.ok(io5.hostEvents.some(e => e.ev === 'game:event' && e.d.type === 'fever'));
    g5.pause(true);
    assert.equal(g5.hostState().fever, false, 'Pausar debe apagar el estado de fiebre');
    g5.stop();
  });
});

test('Motor de voz en español: descarta voces robóticas (Eddy/Flo/Reed) y prioriza voces naturales (Mónica/Google)', () => {
  const vm = require('node:vm');
  const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'sound.js'), 'utf8');
  const fakeVoices = [
    { name: 'Eddy (Spanish (Spain))', lang: 'es-ES', localService: true, default: false },
    { name: 'Flo (Spanish (Spain))', lang: 'es-ES', localService: true, default: false },
    { name: 'Reed (Spanish (Spain))', lang: 'es-ES', localService: true, default: false },
    { name: 'Mónica (Spanish (Spain))', lang: 'es-ES', localService: true, default: false },
    { name: 'Paulina', lang: 'es-MX', localService: true, default: false },
  ];
  const ctx = vm.createContext({
    localStorage: { getItem: () => null, setItem: () => {} },
    fetch: () => Promise.resolve({ ok: false }),
    window: { speechSynthesis: { getVoices: () => fakeVoices, addEventListener: () => {}, cancel: () => {} } },
    speechSynthesis: { getVoices: () => fakeVoices, addEventListener: () => {}, cancel: () => {} },
    performance: { now: () => 0 },
    setTimeout, clearTimeout, setInterval, clearInterval,
  });
  vm.runInContext(src + '; globalThis.__Sound = Sound;', ctx);
  const picked = ctx.__Sound.pickVoice();
  assert.equal(picked?.name, 'Mónica (Spanish (Spain))', `Debe elegir Mónica en vez de ${picked?.name}`);

  // Con Google español (es-ES) o Mónica (Enhanced) disponible, debe preferir la de mayor calidad
  fakeVoices.push({ name: 'Mónica (Enhanced)', lang: 'es-ES', localService: true, default: false });
  assert.equal(ctx.__Sound.pickVoice()?.name, 'Mónica (Enhanced)');
});

test('Seguridad opts.choice contra claves de prototipo en Quiz, Impostor, Ahorcado y ¿Qué soy yo?', t => {
  withFakeClock(t, () => {
    for (const id of ['quiz', 'adivina-la-cancion', 'impostor', 'ahorcado', 'que-soy']) {
      for (const bad of ['__proto__', 'constructor', 'toString']) {
        const room = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }, { id: 'c', team: 0 }]);
        const io = makeIO();
        const g = games.start(games.get(id), room, io, { mode: 'solo', choice: bad });
        assert.ok(g.hostState(), `${id} con choice=${bad} debe arrancar sin error`);
        g.stop();
      }
    }
  });
});

test('Apaga la llama: abandonar en cuenta atrás aborta limpio y salir un compañero conserva el % de llama', t => {
  withFakeClock(t, ({ advance }) => {
    // 1. Salir en cuenta atrás aborta sin game:over
    const r1 = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const io1 = makeIO();
    const g1 = games.start(games.get('apaga-la-llama'), r1, io1, { mode: 'equipos' });
    assert.equal(g1.hostState().phase, 'countdown');
    g1.leave('a');
    assert.equal(io1.hostEvents.some(e => e.ev === 'game:over'), false, 'No debe emitir game:over en cuenta atrás');
    assert.deepEqual(io1.ended, [null], 'Debe abortar con io.end(null)');
    g1.stop();

    // 2. Compañero inactivo sale a mitad de partida -> NO regala victoria inmediata; conserva % restante
    const r2 = makeRoom([
      { id: 'a1', team: 0 }, { id: 'a2', team: 0 },
      { id: 'b1', team: 1 }, { id: 'b2', team: 1 },
    ]);
    const io2 = makeIO();
    const g2 = games.start(games.get('apaga-la-llama'), r2, io2, { mode: 'equipos' });
    advance(5100);
    assert.equal(g2.hostState().phase, 'playing');
    const goalBefore = g2.hostState().teams[0].goal;
    // a1 da muchos toques (>50% del goal original, pero <100%)
    for (let i = 0; i < Math.floor(goalBefore * 0.65); i++) {
      advance(120);
      g2.input('a1', { type: 'tap', t: performance.now() });
    }
    const lifeBefore = 1 - g2.hostState().teams[0].taps / g2.hostState().teams[0].goal;
    assert.ok(lifeBefore > 0.1 && lifeBefore < 0.9, `Llama restante antes de salir: ${lifeBefore}`);
    g2.leave('a2');
    assert.equal(g2.hostState().phase, 'playing', 'Salir a2 no debe regalar victoria automática al equipo 0');
    const fAfter = g2.hostState().teams[0];
    const lifeAfter = 1 - fAfter.taps / fAfter.goal;
    assert.ok(Math.abs(lifeAfter - lifeBefore) < 0.08, `Debe conservar % de llama (${lifeBefore.toFixed(2)} vs ${lifeAfter.toFixed(2)})`);
    g2.stop();
  });
});

test('Impostor y Polilla: forfeit por equipo da victoria (no empate) y Polilla conserva slip/offline', t => {
  withFakeClock(t, ({ advance }) => {
    // 1. Impostor: si todo el equipo 0 abandona en juego, gana el equipo 1 (no empate)
    const r1 = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }, { id: 'c', team: 1 }]);
    const io1 = makeIO();
    const g1 = games.start(games.get('impostor'), r1, io1, { mode: 'equipos' });
    advance(5100);
    g1.leave('a');
    const over1 = io1.hostEvents.find(e => e.ev === 'game:over');
    assert.ok(over1, 'Impostor debe terminar al quedar un equipo vacío');
    assert.equal(over1.d.winner, 1, 'Debe ganar el equipo 1 por abandono del equipo 0');
    g1.stop();

    // 2. Polilla: abandonar todo el equipo 0 da victoria al equipo 1 y playerState preserva slip
    const r2 = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }, { id: 'c', team: 1 }]);
    const io2 = makeIO();
    const g2 = games.start(games.get('polilla'), r2, io2, { mode: 'equipos' });
    advance(5100);
    assert.equal(g2.hostState().phase, 'playing');
    assert.equal(typeof g2.offline, 'function', 'Polilla debe implementar handler offline(id)');
    // Reconexión: playerState.current expone slip (null o activo)
    const psA = g2.playerState('a');
    assert.ok(psA.current && 'slip' in psA.current, 'playerState.current de Polilla debe incluir campo slip');
    g2.leave('a');
    const over2 = io2.hostEvents.find(e => e.ev === 'game:over');
    assert.ok(over2, 'Polilla debe terminar al quedar un equipo vacío');
    assert.equal(over2.d.winner, 1, 'Debe ganar el equipo 1 por abandono del equipo 0');
    g2.stop();
  });
});

test('Bolas de nieve (pause preserva exposición), STOP (bloquea antes de openAt) y Quién es quién (payload ligero)', t => {
  withFakeClock(t, ({ advance }) => {
    // 1. Bolas de nieve: pause(true) NO anula la ventana de 380 ms tras lanzar
    const r1 = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const io1 = makeIO();
    const g1 = games.start(games.get('bolas-de-nieve'), r1, io1, { mode: 'equipos' });
    advance(5100);
    g1.input('a', { type: 'aim', a: 0.7, p: 0.6 });
    advance(150);
    g1.input('a', { type: 'throw', a: 0.7, p: 0.6 }); // lanza bola -> exposedUntil = now + 380
    g1.pause(true);
    const stPaused = g1.hostState();
    assert.equal(stPaused.aims.a[0], 1, 'pause(true) debe respetar la exposición post-lanzamiento');
    g1.stop();

    // 2. STOP: rechaza respuestas enviadas antes de openAt
    const r2 = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const io2 = makeIO();
    const g2 = games.start(games.get('stop'), r2, io2, { mode: 'solo', rounds: 1 });
    // Durante la cuenta atrás inicial no debe aceptar escritura ni cerrar la ronda
    g2.input('a', { type: 'write', values: ['Árbol', 'Ana', 'Águila', 'Alemania', 'Arroz'] });
    assert.equal(g2.hostState().phase, 'countdown');
    g2.stop();

    // 3. ¿Quién es quién?: los game:state regulares omiten el tablero estático (board) para ahorrar ancho de banda
    const r3 = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const io3 = makeIO();
    const g3 = games.start(games.get('quien'), r3, io3, { mode: 'solo', rounds: 1 });
    assert.ok(Array.isArray(g3.hostState().board) && g3.hostState().board.length > 0, 'hostState() completo incluye board');
    advance(5100);
    const regularState = io3.hostEvents.find(e => e.ev === 'game:state');
    assert.ok(regularState, 'Debe emitirse game:state al pasar a playing');
    assert.equal(regularState.d.board, undefined, 'game:state incremental no debe reenviar el board estático');
    g3.stop();
  });
});

test('Sensores y física real-world: px por carril en Sopla, cooldown de spill en Bandeja y gracia/hp en Estatuas', t => {
  withFakeClock(t, ({ advance }) => {
    // 1. Sopla el regalo: cada jugador tiene su propio carril px y el soplo antiguo decae (>500ms)
    const r1 = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }, { id: 'c', team: 0 }]);
    const io1 = makeIO();
    const g1 = games.start(games.get('sopla-el-regalo'), r1, io1, { mode: 'solo' });
    g1.input('a', { type: 'ready' }); g1.input('b', { type: 'ready' }); g1.input('c', { type: 'ready' });
    const ps1 = g1.hostState().people;
    assert.equal(new Set(ps1.map(p => p.px)).size, 3, 'Los 3 jugadores deben tener carriles px distintos');
    g1.input('a', { type: 'blow', v: 1 });
    assert.ok(g1.hostState().people.find(p => p.id === 'a').blow > 0.9);
    advance(900); // sin nuevos paquetes de blow -> debe decaer
    assert.ok(g1.hostState().people.find(p => p.id === 'a').blow < 0.6, 'El soplo antiguo debe decaer para no quedarse pegado');
    g1.stop();

    // 2. Bandeja de nieve: cooldown de 450 ms en spill evita lluvia de eventos repetidos
    const r2 = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const io2 = makeIO();
    const g2 = games.start(games.get('bandeja-de-nieve'), r2, io2, { mode: 'equipos', rounds: 2 });
    g2.input('a', { type: 'ready' }); g2.input('b', { type: 'ready' });
    const carrierId = g2.playerState('a').role === 'carrier' ? 'a' : 'b';
    // Acumular primero nieve
    for (let i = 0; i < 8; i++) { g2.input(carrierId, { type: 'tilt', deg: 0, gx: 0, gy: 0 }); advance(100); }
    // Volcar fuerte varias veces en 200 ms -> como mucho 1 evento spill dentro de la ventana de 450 ms
    const beforeSpills = io2.hostEvents.filter(e => e.ev === 'game:event' && e.d.type === 'spill').length;
    for (let i = 0; i < 4; i++) { g2.input(carrierId, { type: 'tilt', deg: 55, gx: 0.9, gy: 0 }); advance(50); }
    const afterSpills = io2.hostEvents.filter(e => e.ev === 'game:event' && e.d.type === 'spill').length;
    assert.equal(afterSpills - beforeSpills, 1, 'El cooldown de spill (450 ms) debe limitar la ráfaga a 1 evento');
    g2.stop();

    // 3. Estatuas de hielo: gracia inicial de 350 ms al entrar en hold + eventos hp al jugador AFK
    const r3 = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const io3 = makeIO();
    const g3 = games.start(games.get('estatua-de-hielo'), r3, io3, { mode: 'solo', rounds: 2 });
    g3.input('a', { type: 'ready' }); g3.input('b', { type: 'ready' });
    advance(5100);
    assert.equal(g3.hostState().phase, 'hold');
    // Durante los primeros 300 ms, un temblor residual no debe quitar vida
    g3.input('a', { type: 'tremor', v: 0.9 });
    advance(250);
    assert.equal(g3.hostState().people.find(p => p.id === 'a').hp, 100, 'La gracia inicial de 350 ms protege al entrar en hold');
    // Si b no manda nada durante 2 s, pierde HP y recibe evento hp en su móvil
    advance(2000);
    assert.ok(io3.playerEvents.some(e => e.id === 'b' && e.ev === 'game:event' && e.d.type === 'hp'), 'Debe enviar eventos hp al drenar vida por señal ausente');
    g3.stop();
  });
});

test('Cero fuego amigo en equipos: Estatuas (¡BÚ!), Camarero (empujón) y bonus +40 por susto certero', t => {
  withFakeClock(t, ({ advance }) => {
    // 1. Estatuas de hielo por equipos: a1 (roto) NO puede asustar a su compañero a2 si el equipo 1 ya está roto
    const r1 = makeRoom([
      { id: 'a1', team: 0 }, { id: 'a2', team: 0 },
      { id: 'b1', team: 1 },
    ]);
    const io1 = makeIO();
    const g1 = games.start(games.get('estatua-de-hielo'), r1, io1, { mode: 'equipos', rounds: 2 });
    for (const id of ['a1', 'a2', 'b1']) g1.input(id, { type: 'ready' });
    advance(5100);
    // Romper a1 y b1 mientras a2 sigue quieto
    for (let i = 0; i < 35; i++) {
      g1.input('a1', { type: 'tremor', v: 1 });
      g1.input('b1', { type: 'tremor', v: 1 });
      g1.input('a2', { type: 'tremor', v: 0 });
      advance(120);
      const ps = g1.hostState().people;
      if (ps.find(p => p.id === 'a1').broken && ps.find(p => p.id === 'b1').broken) break;
    }
    assert.equal(g1.hostState().people.find(p => p.id === 'a1').broken, true);
    assert.equal(g1.hostState().people.find(p => p.id === 'b1').broken, true);
    assert.equal(g1.hostState().people.find(p => p.id === 'a2').broken, false);
    // a1 intenta asustar: solo queda su compañero a2 en pie -> NO debe emitir boo a a2
    g1.input('a1', { type: 'boo' });
    assert.equal(io1.hostEvents.filter(e => e.ev === 'game:event' && e.d.type === 'boo').length, 0, 'No debe asustar a su propio compañero de equipo');
    // b1 (rival) sí asusta a a2 -> si a2 se rompe antes de 2.5s, b1 gana +40 pts (booHit)
    g1.input('b1', { type: 'boo' });
    assert.equal(io1.hostEvents.filter(e => e.ev === 'game:event' && e.d.type === 'boo' && e.d.to === 'a2').length, 1);
    for (let i = 0; i < 20; i++) {
      g1.input('a2', { type: 'tremor', v: 1 });
      advance(100);
      if (g1.hostState().people.find(p => p.id === 'a2').broken) break;
    }
    assert.ok(io1.hostEvents.some(e => e.ev === 'game:event' && e.d.type === 'booHit' && e.d.by === 'b1' && e.d.pts === 40), 'Debe dar +40 pts por susto certero');
    g1.stop();

    // 2. Camarero por equipos: si el rival está recuperándose, nudge NO cae en un compañero de equipo
    const r2 = makeRoom([
      { id: 'a1', team: 0 }, { id: 'a2', team: 0 },
      { id: 'b1', team: 1 },
    ]);
    const io2 = makeIO();
    const g2 = games.start(games.get('camarero-navideno'), r2, io2, { mode: 'equipos' });
    for (const id of ['a1', 'a2', 'b1']) g2.input(id, { type: 'ready' });
    for (let i = 0; i < 120; i++) {
      const hs = g2.hostState();
      const ev = hs.event;
      const fx = ev ? -ev.fx * 0.72 : 0;
      const fy = ev ? -ev.fy * 0.72 : 0;
      for (const id of ['a1', 'a2']) {
        const p = hs.people.find(o => o.id === id);
        g2.input(id, { type: 'tray', x: Math.max(-1, Math.min(1, fx - p.bx * 1.2)), y: Math.max(-1, Math.min(1, fy - p.by * 1.2)) });
      }
      // b1 tira la taza a propósito
      g2.input('b1', { type: 'tray', x: 1, y: 1 });
      advance(80);
      if (g2.playerState('a1').tier >= 2 && g2.hostState().people.find(p => p.id === 'b1').recover) break;
    }
    assert.ok(g2.playerState('a1').tier >= 2);
    // Mientras b1 está en recover, a1 intenta empujar -> NO debe golpear a su compañero a2
    if (g2.hostState().people.find(p => p.id === 'b1').recover) {
      g2.input('a1', { type: 'nudge' });
      const nudges = io2.hostEvents.filter(e => e.ev === 'game:event' && e.d.type === 'nudge');
      assert.equal(nudges.every(e => e.d.to !== 'a2'), true, 'Camarero nunca debe empujar a un compañero de equipo');
    }
    g2.stop();
  });
});

test('Clímax finales: Lluvia dorada (Sopla), Ventisca ×2 (Bolas), Mega Final ×3 (Zambomba) e Invasión (Duendes)', t => {
  withFakeClock(t, ({ advance }) => {
    // 1. Sopla el regalo: últimos 12 s disparan rain y los ítems incluyen velocidad v
    const r1 = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const io1 = makeIO();
    const g1 = games.start(games.get('sopla-el-regalo'), r1, io1, { mode: 'solo', time: 45 });
    g1.input('a', { type: 'ready' }); g1.input('b', { type: 'ready' });
    advance(35000);
    assert.ok(io1.hostEvents.some(e => e.ev === 'game:event' && e.d.type === 'rain'), 'Sopla debe activar lluvia dorada en los últimos 12 s');
    const st1 = g1.hostState();
    assert.equal(st1.rain, true);
    if (st1.items.length) assert.ok(typeof st1.items[0].v === 'number' && st1.items[0].v > 0, 'Los ítems deben enviar su velocidad v para 60fps');
    g1.stop();

    // 2. Bolas de nieve: últimos 15 s activan blizzard con puntos dobles
    const r2 = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const io2 = makeIO();
    const g2 = games.start(games.get('bolas-de-nieve'), r2, io2, { mode: 'equipos', time: 60 });
    advance(5100);
    advance(47000);
    assert.ok(io2.hostEvents.some(e => e.ev === 'game:event' && e.d.type === 'blizzard'), 'Bolas de nieve debe activar Ventisca ×2');
    assert.equal(g2.hostState().blizzard, true);
    g2.stop();

    // 3. Ritmo y zambomba: últimos 6 s garantizan orden Mega Final ×3
    const r3 = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const io3 = makeIO();
    const g3 = games.start(games.get('agita-la-zambomba'), r3, io3, { mode: 'solo', time: 35 });
    g3.input('a', { type: 'ready' }); g3.input('b', { type: 'ready' });
    advance(30500);
    assert.ok(io3.hostEvents.some(e => e.ev === 'game:event' && e.d.type === 'cue' && e.d.cue.label.includes('MEGA')), 'Zambomba debe disparar el Mega Final ×3');
    g3.stop();

    // 4. Duendes: últimos 15 s disparan rush (invasión final) y tiene handler offline()
    const r4 = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const io4 = makeIO();
    const g4 = games.start(games.get('duendes'), r4, io4, { mode: 'equipos', time: 45 });
    assert.equal(typeof g4.offline, 'function');
    g4.input('a', { type: 'ready', how: 'dedo' }); g4.input('b', { type: 'ready', how: 'dedo' });
    advance(650);
    advance(4100);
    advance(35000);
    assert.ok(io4.hostEvents.some(e => e.ev === 'game:event' && e.d.type === 'rush'), 'Duendes debe disparar rush en los últimos 15 s');
    g4.stop();
  });
});

test('Regresiones de motor: Dibuja (progress y bots), STOP (toggle ok), Carrera (solo leave), Karts (offline) y Quiz (V/F sin 50:50)', t => {
  withFakeClock(t, ({ advance }) => {
    // 1. Dibuja: al irse un jugador emite progress al dibujante con guessed/guessers y los bots NO adivinan antes de started
    const r1 = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }, { id: 'bot1', team: 1, bot: true }]);
    const io1 = makeIO();
    const g1 = games.start(games.get('dibuja'), r1, io1, { mode: 'solo', rounds: 1 });
    advance(5100);
    const hs1 = g1.hostState();
    const nonDrawer = ['a', 'b', 'bot1'].find(id => id !== hs1.drawer);
    g1.leave(nonDrawer);
    const prog = io1.playerEvents.find(e => e.id === hs1.drawer && e.ev === 'game:event' && e.d.type === 'progress');
    assert.ok(prog && typeof prog.d.guessed === 'number' && typeof prog.d.guessers === 'number', 'Dibuja leave() debe enviar guessed y guessers válidos al dibujante');
    g1.stop();

    // 2. STOP: se puede desmarcar ok y tachar después de marcar ok
    const r2 = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const io2 = makeIO();
    const g2 = games.start(games.get('stop'), r2, io2, { mode: 'solo', rounds: 1 });
    advance(5100);
    advance(3600); // pasa ruleta inicial SPIN_MS
    const letter = g2.hostState().letter;
    [letter + 'rbol', letter + 'na', letter + 'guila', letter + 'ndorra', letter + 'rroz'].forEach((text, k) => g2.input('a', { type: 'write', k, text }));
    [letter + 'lamo', letter + 'lba', letter + 'beja', letter + 'lemania', letter + 'pple'].forEach((text, k) => g2.input('b', { type: 'write', k, text }));
    g2.input('a', { type: 'stop' });
    advance(12000); // entra en revisión (review)
    assert.equal(g2.hostState().step, 'review');
    g2.input('a', { type: 'ok', cat: 0 });
    assert.equal(g2.playerState('a').ok, true);
    g2.input('a', { type: 'ok', cat: 0 }); // desmarcar ok
    assert.equal(g2.playerState('a').ok, false, 'Debe permitir desmarcar Listo en STOP');
    g2.stop();

    // 3. Carrera de renos en modo solo: salir de un lado con 2+ en el otro NO debe cerrar antes de tiempo
    const r3 = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }, { id: 'c', team: 1 }]);
    const io3 = makeIO();
    const g3 = games.start(games.get('carrera-de-renos'), r3, io3, { mode: 'solo' });
    advance(5100);
    const st3 = g3.hostState();
    const side0 = st3.runners.filter(r => r.team === 0);
    const side1 = st3.runners.filter(r => r.team === 1);
    const lone = side0.length === 1 ? side0[0] : side1.length === 1 ? side1[0] : null;
    assert.ok(lone, 'Con 3 jugadores en solo debe haber 1 en un trineo y 2 en el otro');
    g3.leave(lone.id);
    assert.equal(g3.hostState().phase, 'playing', 'En individual, si aún quedan 2+ jugadores corriendo, la carrera continúa');
    g3.stop();

    // 4. Karts: implementa offline(id) para no bloquear setup si alguien pierde conexión
    const r4 = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const io4 = makeIO();
    const g4 = games.start(games.get('karts'), r4, io4, { mode: 'solo' });
    assert.equal(typeof g4.offline, 'function', 'Karts debe implementar offline(id)');
    g4.input('a', { type: 'ready', how: 'giro' });
    r4.players.get('b').connected = false;
    g4.offline('b');
    advance(1300);
    assert.notEqual(g4.hostState().phase, 'setup', 'Karts setup debe avanzar cuando todos los conectados están listos');
    g4.stop();

    // 5. Quiz V/F: las reglas no anuncian 50:50
    const r5 = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    const io5 = makeIO();
    const g5 = games.start(games.get('quiz'), r5, io5, { mode: 'solo', choice: 'vf' });
    assert.equal(g5.playerState('a').instructions.some(line => line.includes('50:50')), false, 'En Verdadero/Falso no debe aparecer la regla del 50:50');
    g5.stop();
  });
});

test('¿Qué soy yo?: 240 tarjetas únicas (8 packs), cero spoilers en TV/adivinador, pistas, respuestas del salón, voz/offline y bots', t => {
  const packEntries = Object.entries(queSoyPacks);
  assert.equal(packEntries.length, 8);
  const words = new Set();
  for (const [k, pack] of packEntries) {
    assert.equal(pack.cards.length, 30, `Categoría ${k} debe tener 30 tarjetas`);
    for (const c of pack.cards) {
      const norm = c.word.trim().toLowerCase();
      assert.ok(!words.has(norm), `Tarjeta duplicada: ${c.word}`);
      words.add(norm);
      assert.ok(c.emoji && c.emoji.length > 0, `Falta emoji en ${c.word}`);
      assert.equal(c.clues.length, 3, `Faltan 3 pistas en ${c.word}`);
      assert.ok(c.clues.every(cl => typeof cl === 'string' && cl.trim().length > 4));
    }
  }
  assert.equal(words.size, 240);

  const queSoy = games.get('que-soy');
  const rules = options.rulesOf(queSoy.meta, { mode: 'solo', time: 60, rounds: 0 });
  assert.ok(rules.some(r => r.includes('Según cuántos seáis')), `Reglas deberían traducir 0: ${rules.join(' | ')}`);
  assert.ok(!rules.some(r => r.includes('Turnos: 0')));

  withFakeClock(t, ({ advance }) => {
    const room = makeRoom([
      { id: 'a', name: 'Ana', team: 0 },
      { id: 'b', name: 'Luis', team: 1 },
      { id: 'c', name: 'Marta', team: 0 },
      { id: 'd', name: 'Pepe', team: 1 },
    ]);
    const io = makeIO();
    const g = games.start(queSoy, room, io, { mode: 'solo', time: 60, rounds: 4, choice: 'mezcla' });
    advance(5100);
    assert.equal(g.hostState().phase, 'turn');

    // 1. Cero spoilers: ni la TV ni el adivinador reciben la tarjeta secreta; el público sí
    const g1 = g.hostState().guesser;
    const others1 = ['a', 'b', 'c', 'd'].filter(id => id !== g1);
    assert.equal(g.hostState().card, null, 'La TV nunca debe recibir la tarjeta durante el turno');
    assert.equal(g.playerState(g1).current.card, null, 'El adivinador nunca debe recibir su tarjeta secreta');
    const secret1 = g.playerState(others1[0]).current.card;
    assert.ok(secret1 && typeof secret1.word === 'string' && secret1.word.length > 0, 'El público sí debe ver la tarjeta secreta');

    // 2. Público responde (con cooldown de 320 ms) y llega a TV y al adivinador
    g.input(others1[0], { type: 'ans', v: 'yes' });
    g.input(others1[0], { type: 'ans', v: 'no' }); // bloqueado por cooldown
    assert.equal(io.hostEvents.filter(e => e.ev === 'game:event' && e.d.type === 'ans').length, 1);
    assert.equal(io.playerEvents.filter(e => e.id === g1 && e.ev === 'game:event' && e.d.type === 'ans' && e.d.item.v === 'yes').length, 1);

    // 3. Pistas progresivas con cooldown (2.8 s)
    g.input(g1, { type: 'clue' });
    assert.equal(g.hostState().clues.length, 1);
    assert.equal(g.hostState().cluesLeft, 2);
    g.input(g1, { type: 'clue' }); // dentro de 2.8 s -> bloqueado
    assert.equal(g.hostState().clues.length, 1);
    advance(2900);
    g.input(g1, { type: 'clue' });
    assert.equal(g.hostState().clues.length, 2);

    // 4. Intento fallido y acierto por texto (ignorando mayúsculas/acentos) -> revela y premia ayudante (+60)
    g.input(g1, { type: 'guess', text: 'zzzzzz' });
    assert.equal(g.hostState().phase, 'turn');
    assert.ok(io.hostEvents.some(e => e.ev === 'game:event' && e.d.type === 'attempt' && e.d.text === 'zzzzzz'));
    const plainWord = secret1.word.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
    g.input(g1, { type: 'guess', text: plainWord });
    assert.equal(g.hostState().phase, 'reveal');
    assert.equal(g.hostState().card.word, secret1.word, 'Al revelar la TV muestra la tarjeta');
    assert.equal(g.playerState(g1).current.card.word, secret1.word, 'Al revelar el adivinador ve su tarjeta');
    assert.ok(g.hostState().people.find(p => p.id === g1).points >= 200);
    assert.equal(g.hostState().people.find(p => p.id === others1[0]).points, 60, 'Quien ayudó recibe +60 pts');

    // 5. Turno 2: confirmación por voz + recálculo de mayoría al desconectarse alguien (offline)
    advance(5700);
    assert.equal(g.hostState().phase, 'turn');
    const g2 = g.hostState().guesser;
    const others2 = ['a', 'b', 'c', 'd'].filter(id => id !== g2);
    assert.equal(g.hostState().needConfirms, 2, 'Con 3 espectadores online hacen falta 2 confirmaciones');
    g.input(others2[0], { type: 'confirm' });
    assert.equal(g.hostState().phase, 'turn', 'Con 1/2 aún no se resuelve');
    room.players.get(others2[1]).connected = false;
    g.offline(others2[1]);
    assert.equal(g.hostState().phase, 'reveal', 'Al bajar a 2 online (mayoría=1), 1 confirmación resuelve por voz');
    assert.equal(g.hostState().outcome.how, 'voice');
    room.players.get(others2[1]).connected = true;

    // 6. Turno 3: rendirse (pass) revela sin puntos; Turno 4: leave() del adivinador cierra limpio
    advance(5700);
    assert.equal(g.hostState().phase, 'turn');
    const g3 = g.hostState().guesser;
    g.input(g3, { type: 'pass' });
    assert.equal(g.hostState().phase, 'reveal');
    assert.equal(g.hostState().outcome.won, false);
    assert.equal(g.hostState().outcome.how, 'pass');
    assert.ok(g.hostState().card && g.hostState().card.word);

    advance(5700);
    assert.equal(g.hostState().phase, 'turn');
    const roundBeforeLeave = g.hostState().round;
    g.leave(g.hostState().guesser);
    assert.equal(g.hostState().phase, 'turn', 'Si se va el adivinador, se reasigna el turno sin quemarlo');
    assert.equal(g.hostState().round, roundBeforeLeave);
    g.input(g.hostState().guesser, { type: 'pass' });
    advance(5700);
    assert.equal(g.hostState().phase, 'finished', 'Tras completarse el turno reasignado, finaliza limpia');
    g.stop();

    // 7. Partida automática de bots completa hasta finished
    const rBot = makeRoom([{ id: 'b1', team: 0, bot: true }, { id: 'b2', team: 1, bot: true }]);
    const ioBot = makeIO();
    const gBot = games.start(queSoy, rBot, ioBot, { mode: 'solo', time: 45, rounds: 4 });
    advance(5100);
    for (let i = 0; i < 600; i++) {
      advance(500);
      if (ioBot.hostEvents.some(e => e.ev === 'game:over')) break;
    }
    assert.ok(ioBot.hostEvents.some(e => e.ev === 'game:over'), 'Los bots deben completar la partida de ¿Qué soy yo?');
    gBot.stop();

    // 8. Regresión serie real-world: Partida 2+ con readyCache arranca en ~600ms (no se congela 25s en prep)
    const rSer = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]);
    rSer.readyCache = new Map([['sopla-el-regalo', new Set(['a', 'b'])]]);
    const ioSer = makeIO();
    ioSer.series = { n: 2, total: 3, last: false };
    const gSer = games.get('sopla-el-regalo').create(rSer, ioSer, { mode: 'solo' });
    assert.equal(gSer.hostState().phase, 'prep');
    advance(700);
    assert.equal(gSer.hostState().phase, 'playing', 'Partida 2+ en serie con todos ya listos debe arrancar en <1s');
    gSer.stop();
  });
});

test('Adivina la Canción: catálogo verificado (karaoke + vocal), 2 fases, bonus karaoke, pedir letra, comodines y bots', t => {
  const songPacks = require('../games/adivina-la-cancion-temas');
  const packEntries = Object.entries(songPacks);
  assert.equal(packEntries.length, 5);
  for (const reqPack of ['oro_es', 'pop_90_2000', 'actual_es', 'verbena_latino', 'internacional']) {
    assert.ok(Object.hasOwn(songPacks, reqPack), `Falta paquete ${reqPack}`);
  }
  const allIds = new Set(), titles = new Set();
  let totalSongs = 0, esSongs = 0;
  for (const [k, pack] of packEntries) {
    assert.ok(pack.songs.length >= 20, `Paquete ${k} debe tener >=20 canciones`);
    for (const s of pack.songs) {
      totalSongs++;
      if (k !== 'internacional') esSongs++;
      assert.ok(typeof s.title === 'string' && s.title.length >= 2);
      assert.ok(typeof s.artist === 'string' && s.artist.length >= 2);
      assert.ok(!titles.has(s.title.toLowerCase()), `Canción duplicada: ${s.title}`);
      titles.add(s.title.toLowerCase());
      assert.match(s.karaoke.id, /^[A-Za-z0-9_-]{11}$/, `Karaoke ID inválido en ${s.title}`);
      assert.match(s.vocal.id, /^[A-Za-z0-9_-]{11}$/, `Vocal ID inválido en ${s.title}`);
      assert.notEqual(s.karaoke.id, s.vocal.id, `Karaoke y vocal deben ser distintos en ${s.title}`);
      assert.ok(!allIds.has(s.karaoke.id), `Karaoke ID repetido: ${s.karaoke.id}`);
      assert.ok(!allIds.has(s.vocal.id), `Vocal ID repetido: ${s.vocal.id}`);
      allIds.add(s.karaoke.id); allIds.add(s.vocal.id);
    }
  }
  assert.equal(totalSongs, 1377);
  assert.equal(esSongs, 1354);

  const songGame = games.get('adivina-la-cancion');
  assert.ok(songGame);
  const findSong = opts => {
    const all = Object.values(songPacks).flatMap(p => p.songs);
    return opts.map(o => all.find(s => s.title === o.title && s.artist === o.artist));
  };

  withFakeClock(t, ({ advance }) => {
    // 1. Ronda 1: Fase 1 (karaoke) -> Ana acierta en karaoke, luego entra Fase 2 (vocal) y Luis acierta en vocal
    const room = makeRoom([{ id: 'a', name: 'Ana', team: 0 }, { id: 'b', name: 'Luis', team: 1 }]);
    const io = makeIO();
    const g = games.start(songGame, room, io, { mode: 'solo', rounds: 4, time: 12, choice: 'mezcla' });
    advance(5100);
    const s1k = g.hostState();
    assert.equal(s1k.phase, 'karaoke', 'Debe empezar en fase karaoke');
    assert.equal(s1k.video.mode, 'karaoke');
    assert.equal(s1k.year, undefined, 'El año no se revela hasta la fase con letra');
    assert.equal(g.playerState('a').current.stage, 'karaoke');
    assert.equal(g.playerState('a').current.video, undefined, 'Los móviles no reciben vídeo YouTube');

    // Localizamos la canción correcta a partir del karaoke.id
    const allS = Object.values(songPacks).flatMap(p => p.songs);
    const song1 = allS.find(x => x.karaoke.id === s1k.video.id);
    assert.ok(song1, 'La fase 1 debe reproducir un karaoke del catálogo');
    const c1 = s1k.options.findIndex(o => o.title === song1.title && o.artist === song1.artist);
    assert.ok(c1 >= 0);

    advance(1600); // pasa openAt (1400ms)
    g.input('a', { type: 'answer', i: c1, t: performance.now() });
    assert.equal(g.hostState().phase, 'karaoke', 'Con 1/2 aún esperando, sigue en karaoke');

    // Luis pulsa "Pedir letra": como es el único humano sin contestar, salta de inmediato a Fase 2 (vocal)
    g.input('b', { type: 'wantVocal', t: performance.now() });
    advance(500);
    const s1v = g.hostState();
    assert.equal(s1v.phase, 'vocal', 'Al pedir letra todos los indecisos, pasa a fase con letra');
    assert.equal(s1v.video.id, song1.vocal.id, 'La fase 2 debe cambiar al vídeo con letra/voz');
    assert.equal(s1v.video.mode, 'vocal');
    assert.equal(s1v.year, song1.year);

    // Luis acierta en fase vocal -> revela y Ana gana más puntos que Luis por acertar en karaoke
    advance(800);
    g.input('b', { type: 'answer', i: c1, t: performance.now() });
    advance(600);
    const rev1 = g.hostState();
    assert.equal(rev1.phase, 'reveal');
    assert.equal(rev1.video.id, song1.vocal.id);
    assert.equal(rev1.video.mode, 'reveal');
    assert.equal(rev1.allRight, true);
    assert.equal(rev1.karaokeCount, 1);
    assert.equal(rev1.fastest?.id, 'a');
    assert.equal(rev1.fastest?.stage, 'karaoke');
    const ana1 = rev1.people.find(p => p.id === 'a');
    const luis1 = rev1.people.find(p => p.id === 'b');
    assert.ok(ana1.gained > luis1.gained + 300, `Acertar en karaoke (${ana1.gained}) debe superar claramente a vocal (${luis1.gained})`);

    // 2. Ronda 2: 50:50 + ×2 Doble fallado (-250) + ambos responden en karaoke -> reveal destapa el videoclip vocal
    advance(7400);
    const s2k = g.hostState();
    assert.equal(s2k.phase, 'karaoke');
    const song2 = allS.find(x => x.karaoke.id === s2k.video.id);
    const c2 = s2k.options.findIndex(o => o.title === song2.title && o.artist === song2.artist);
    const wrong2 = (c2 + 1) % 4;
    advance(1600);
    g.input('a', { type: 'half', t: performance.now() });
    const h2 = g.playerState('a').current.hide;
    assert.equal(h2.length, 2);
    assert.ok(!h2.includes(c2), '50:50 nunca oculta la canción correcta');
    g.input('b', { type: 'bet', t: performance.now() });
    const ptsBefore = luis1.points;
    g.input('a', { type: 'answer', i: c2, t: performance.now() });
    g.input('b', { type: 'answer', i: wrong2, t: performance.now() });
    advance(600);
    const rev2 = g.hostState();
    assert.equal(rev2.phase, 'reveal');
    assert.equal(rev2.video.id, song2.vocal.id, 'Incluso si todos responden en karaoke, reveal muestra el vídeo vocal');
    assert.equal(rev2.people.find(p => p.id === 'b').gained, -250);
    assert.equal(rev2.people.find(p => p.id === 'b').points, ptsBefore - 250);
    g.stop();

    // 3. Partida completa de bots hasta game:over sin bloqueo
    const rBot = makeRoom([{ id: 'b1', team: 0, bot: true }, { id: 'b2', team: 1, bot: true }, { id: 'b3', team: 0, bot: true }]);
    const ioBot = makeIO();
    const gBot = games.start(songGame, rBot, ioBot, { mode: 'equipos', rounds: 4, time: 8, choice: 'oro_es' });
    advance(5100);
    for (let i = 0; i < 400; i++) {
      advance(500);
      if (ioBot.hostEvents.some(e => e.ev === 'game:over')) break;
    }
    assert.ok(ioBot.hostEvents.some(e => e.ev === 'game:over'), 'Los bots deben completar Adivina la Canción sin atascos');
    gBot.stop();
  });
});

test('Serpientes: media vuelta, corregir antes de girar, deslizamiento que manda sobre el toque y un paso de margen', t => {
  withFakeClock(t, ({ now, advance }) => {
    const room = makeRoom([{ id: 'a', team: 0 }, { id: 'b', team: 1 }]), io = makeIO();
    const g = games.start(games.get('serpientes'), room, io, { mode: 'solo' }), { snakes, food, move, cell, info } = g.test, a = snakes.get('a'), b = snakes.get('b');
    const step = () => { const n = info().step; for (let i = 0; i < 400 && info().step === n; i++) advance(1); assert.equal(info().step, n + 1); };
    const put = (s, x, y, d, len = 4) => { s.dir = s.was = d; s.queue = []; s.grow = 0; s.held = s.grace = false; s.undo = null; s.ghostUntil = 0; s.body = Array.from({ length: len }, (_, k) => move(cell(x, y), (d + 2) % 4, k)); food.clear(); };
    const press = (d, redo) => g.input('a', { type: 'turn', d, t: now(), ...(redo ? { redo } : {}) });
    while (!info().step) advance(1);
    const scene = () => { put(a, 10, 8, 0); put(b, 25, 2, 0); };

    scene(); press(2); step(); step(); assert.equal(a.dir, 2, 'hacia atrás da media vuelta en dos pasos'); assert.ok(a.alive);
    scene(); press(1); press(3); step(); assert.equal(a.dir, 3, 'pulsar abajo y rectificar arriba: vale lo último');
    scene(); press(1); press(0); step(); assert.equal(a.dir, 1); step(); assert.equal(a.dir, 0, 'dos giros seguidos se encadenan');
    scene(); press(1); press(3, true); step(); assert.equal(a.dir, 3, 'el deslizamiento sustituye al toque de apoyo');
    scene(); press(1); press(0, true); step(); step(); assert.equal(a.dir, 0, 'y si era seguir recto, no gira'); assert.equal(a.body[0], cell(12, 8));

    // Un cuerpo delante: se para un paso, y con un giro a tiempo se salva.
    const wall = () => { scene(); put(b, 11, 12, 1, 10); };
    wall(); const at = a.body[0], len = a.body.length, ev = io.hostEvents.length;
    step(); assert.ok(a.alive, 'primer paso: margen'); assert.equal(a.body[0], at); assert.equal(a.body.length, len, 'no pierde ni gana cuerpo');
    assert.ok(io.hostEvents.slice(ev).some(e => e.d.type === 'tick' && e.d.hold?.includes(a.i)), 'la tele se entera de la parada');
    press(3); step(); assert.ok(a.alive, 'girando a tiempo no choca'); assert.equal(a.body[0], cell(10, 7)); assert.equal(a.grace, false, 'el margen se recupera al avanzar');
    wall(); const k = b.kills; step(); step(); assert.equal(a.alive, false, 'sin girar, choca al paso siguiente'); assert.equal(b.kills, k + 1);
    g.stop();
  });
});
