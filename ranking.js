// Ranking general: puntos de cada persona sumando todos los juegos. Se guarda en data/ranking.json
// para que siga ahí mañana. Cada persona se reconoce por su nombre (sin contar tildes ni mayúsculas).
const fs = require('fs');
const path = require('path');

const PLACES = [10, 8, 6, 5, 4, 3, 2]; // puntos por puesto; de ahí en adelante, 1
const TEAM_WIN = 3;                    // extra por ganar en equipo
const MAX_PEOPLE = 500;

const keyOf = name => String(name).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

// results: [{ id, name, look, color, team, bot, score, won }] -> lo mismo, ordenado, con `place` y `points`.
// Con el mismo resultado se comparte puesto. Sin haber hecho nada (score 0) solo cuenta participar.
function rate(results, teams) {
  const list = results.map(r => ({ ...r, score: Math.max(0, Math.round(r.score) || 0) })).sort((a, b) => b.score - a.score);
  return list.map(r => {
    const place = list.findIndex(o => o.score === r.score) + 1;
    return { ...r, place, points: (r.score ? PLACES[place - 1] || 1 : 1) + (teams && r.won ? TEAM_WIN : 0) };
  });
}

// Suma un resultado a una tabla: Map clave -> { name, look, color, points, games, wins }.
function add(table, r) {
  const k = keyOf(r.name), e = table.get(k) || { points: 0, games: 0, wins: 0 };
  Object.assign(e, { name: r.name, look: r.look, color: r.color, points: e.points + r.points, games: e.games + 1, wins: e.wins + (r.won ? 1 : 0) });
  table.set(k, e);
}
// Ordenada y con puesto; a igualdad de puntos, por delante quien tenga más victorias.
function standings(table, limit = 50) {
  const list = [...table].map(([key, e]) => ({ key, ...e })).sort((a, b) => b.points - a.points || b.wins - a.wins || a.games - b.games);
  return list.slice(0, limit).map(e => ({ ...e, place: list.findIndex(o => o.points === e.points && o.wins === e.wins) + 1 }));
}

function open(dir) {
  const file = path.join(dir, 'ranking.json');
  let table = new Map(), timer = null;
  try {
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    for (const [k, e] of Object.entries(saved.people || {})) if (e && Number.isFinite(e.points)) table.set(k, { name: String(e.name), look: e.look | 0, color: e.color | 0, points: e.points, games: e.games | 0, wins: e.wins | 0 });
  } catch (e) {
    // Si el archivo está dañado se aparta, no se pisa: puede que se quiera recuperar a mano.
    if (e.code !== 'ENOENT') { console.error('No se pudo leer el ranking:', e.message); try { fs.renameSync(file, `${file}.${Date.now()}.roto`); } catch {} }
  }
  // Se escribe en otro archivo y se cambia de golpe: un apagón a medias no lo estropea.
  let saving = false, dirty = false;
  function saveSync() {
    clearTimeout(timer); timer = null; dirty = false;
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(file + '.tmp', JSON.stringify({ people: Object.fromEntries(table) }, null, 1));
      fs.renameSync(file + '.tmp', file);
    } catch (e) { console.error('No se pudo guardar el ranking:', e.message); }
  }
  async function saveAsync() {
    timer = null;
    if (saving) { dirty = true; return; }
    saving = true; dirty = false;
    const payload = JSON.stringify({ people: Object.fromEntries(table) }, null, 1);
    try {
      await fs.promises.mkdir(dir, { recursive: true });
      await fs.promises.writeFile(file + '.tmp', payload);
      await fs.promises.rename(file + '.tmp', file);
    } catch (e) { console.error('No se pudo guardar el ranking:', e.message); }
    saving = false;
    if (dirty) saveAsync();
  }
  const later = () => { dirty = true; timer ||= setTimeout(saveAsync, 200); };
  return {
    add(list) {
      list.forEach(r => add(table, r));
      if (table.size > MAX_PEOPLE) table = new Map(standings(table, MAX_PEOPLE).map(({ key, place, ...e }) => [key, e]));
      later();
    },
    list: () => standings(table),
    remove(key) { if (table.delete(key)) later(); },
    clear() { table.clear(); later(); },
    flush() { if (timer || dirty) saveSync(); },
  };
}

module.exports = { open, rate, add, standings, keyOf };
