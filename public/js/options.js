// Lo que se elige antes de jugar, igual en la tele y en el móvil: modo, tiempo, rondas y variantes del juego.
const optValue = o => (Array.isArray(o) ? o[0] : o), optName = o => (Array.isArray(o) ? o[1] : String(o));
const MODE_NAMES = { solo: '👤 Individual', equipos: '👥 Por equipos' };
const gameRules = (g, mode) => g.rules?.[mode] || g.instructions || [g.description];

// Lo último que se eligió en ese juego o, si no, lo habitual. `both`: hay gente en los dos equipos.
function optionsOf(g, last = {}, both = true) {
  const keep = (set, v) => (set ? (set.list.some(o => optValue(o) === v) ? v : set.def) : undefined);
  const want = MODE_NAMES[last.mode] ? last.mode : g.mode;
  return { mode: both ? want : 'solo', time: keep(g.time, last.time), rounds: keep(g.rounds, last.rounds), choice: g.choices && (g.choices.find(c => c.id === last.choice) || g.choices[0]).id };
}
// Pinta los selectores dentro de `box` y avisa a `change` con lo elegido cada vez que se toca algo.
function drawOptions(box, g, now, both, change = () => {}) {
  const row = (key, title, list, wide) => `<h3>${esc(title)}</h3><div class="opt-row ${wide ? 'wide' : ''}" data-key="${key}">${list.map(([v, name, off]) => `<button type="button" data-v="${esc(v)}" ${off ? 'disabled' : ''}>${esc(name)}</button>`).join('')}</div>`;
  box.innerHTML = row('mode', '¿Cómo se juega?', [['solo', MODE_NAMES.solo], ['equipos', MODE_NAMES.equipos, !both]]) + (both ? '' : '<p class="opt-note">Para jugar por equipos tiene que haber alguien en el rojo y en el verde.</p>')
    + (g.time ? row('time', g.time.label, g.time.list.map(o => [optValue(o), optName(o)])) : '')
    + (g.rounds ? row('rounds', g.rounds.label, g.rounds.list.map(o => [optValue(o), optName(o)])) : '')
    + (g.choices ? row('choice', g.choiceLabel, g.choices.map(c => [c.id, c.name]), true) : '');
  const mark = () => box.querySelectorAll('.opt-row button').forEach(b => b.setAttribute('aria-pressed', String(now[b.parentNode.dataset.key]) === b.dataset.v));
  box.querySelectorAll('.opt-row button').forEach(b => { b.onclick = () => { const k = b.parentNode.dataset.key; now[k] = k === 'time' || k === 'rounds' ? +b.dataset.v : b.dataset.v; mark(); change(now); }; });
  mark(); change(now);
}
// Los favoritos, primero y en el orden en que se marcaron; el resto, como siempre.
const byFavorite = (games, favs) => [...favs.map(id => games.find(g => g.id === id)).filter(Boolean), ...games.filter(g => !favs.includes(g.id))];

// Para el modo fiesta: partidas más cortas o más largas de lo habitual, un paso arriba o abajo.
function partyOptions(g, mode, size) {
  const step = { corta: -1, larga: 1 }[size] || 0;
  const move = set => { if (!set) return undefined; if (!set.def || set.series) return set.def; const i = set.list.findIndex(o => optValue(o) === set.def); return optValue(set.list[clamp(i + step, 0, set.list.length - 1)]); };
  return { mode, time: move(g.time), rounds: move(g.rounds) };
}

// ---------- Resultado: siempre lo de cada persona y lo de los equipos ----------
const sidesHtml = r => {
  if (!r.sides) return '';
  const top = r.sides[0] === r.sides[1] ? -1 : r.sides[0] > r.sides[1] ? 0 : 1;
  return `<div class="sides ${r.byTeams ? '' : 'extra'}">${[0, 1].map(t => `<span class="t${t} ${(r.byTeams && r.winner !== undefined && r.winner !== null ? r.winner : top) === t ? 'top' : ''}"><i>${TEAM[t].name}</i><b>${r.sides[t]}${r.unit || ''}</b>${r.wins ? `<em>${r.wins[t]} ${r.wins[t] === 1 ? 'partida ganada' : 'partidas ganadas'}</em>` : ''}</span>`).join('')}</div>`;
};
const matchText = r => (r.match ? (r.partial ? `Partida ${r.match.n} de ${r.match.total}` : `Resultado de ${r.match.n} ${r.match.n === 1 ? 'partida' : 'partidas'}`) : '');
