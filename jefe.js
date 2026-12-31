// El móvil que manda siempre, entre cuando entre. Se guarda en data/jefe.json y vale para otras noches.
// Se le reconoce por una clave propia del móvil y, si no la trae (la dirección del juego ha cambiado), por el nombre.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const hash = key => (typeof key === 'string' && key.length >= 8 ? crypto.createHash('sha256').update(key.slice(0, 64)).digest('hex').slice(0, 32) : '');

function open(dir, keyOf) {
  const file = path.join(dir, 'jefe.json');
  let who = { name: '', devices: [] };
  try {
    const d = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (typeof d?.name === 'string') who = { name: d.name.slice(0, 14), devices: (Array.isArray(d.devices) ? d.devices : []).filter(x => typeof x === 'string').slice(-8) };
  } catch {}
  function save() {
    try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file + '.tmp', JSON.stringify(who), { mode: 0o600 }); fs.renameSync(file + '.tmp', file); }
    catch (e) { console.error('No se pudo guardar quién manda:', e.message); }
  }
  // 2 = es su móvil, 1 = se llama igual, 0 = no es.
  const rank = p => (!who.name || p.bot ? 0 : p.device && who.devices.includes(p.device) ? 2 : keyOf(p.name) === keyOf(who.name) ? 1 : 0);
  return {
    name: () => who.name,
    find(players) { let best = null, top = 0; for (const p of players) { const r = rank(p); if (r > top) { best = p; top = r; } } return best; },
    set(p) { who = { name: p.name, devices: p.device ? [p.device] : [] }; save(); },
    learn(device) { if (device && !who.devices.includes(device)) { who.devices = [...who.devices, device].slice(-8); save(); } },
    rename(name) { if (name !== who.name) { who.name = name; save(); } },
    clear() { who = { name: '', devices: [] }; save(); },
  };
}
module.exports = { open, hash };
