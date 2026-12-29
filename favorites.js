// Juegos favoritos de la casa: se guardan en data/favoritos.json, en el orden en que se marcaron.
const fs = require('fs');
const path = require('path');
const FIRST = ['stop', 'ahorcado', 'duendes', 'apaga-la-llama']; // los de casa, mientras no se cambien

function open(dir) {
  const file = path.join(dir, 'favoritos.json');
  let list = [...FIRST];
  try { const saved = JSON.parse(fs.readFileSync(file, 'utf8')); if (Array.isArray(saved)) list = saved.filter(id => typeof id === 'string').slice(0, 50); } catch {}
  let saving = false, dirty = false;
  async function saveAsync() {
    if (saving) { dirty = true; return; }
    saving = true; dirty = false;
    const payload = JSON.stringify(list);
    try {
      await fs.promises.mkdir(dir, { recursive: true });
      await fs.promises.writeFile(file + '.tmp', payload);
      await fs.promises.rename(file + '.tmp', file);
    } catch (e) { console.error('No se pudieron guardar los favoritos:', e.message); }
    saving = false;
    if (dirty) saveAsync();
  }
  return {
    list: () => list,
    toggle(id) {
      list = list.includes(id) ? list.filter(o => o !== id) : [...list, id];
      saveAsync();
      return true;
    },
  };
}
module.exports = { open };
