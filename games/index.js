// Registro de juegos. Para añadir uno: crea games/<id>.js con { meta, create } y añádelo aquí.
const registry = ['./polilla', './impostor', './quien', './duendes', './quiz', './bolas-de-nieve', './papa-noel', './karts', './carrera-de-renos', './dibuja', './apaga-la-llama', './domino', './oca', './parchis', './ahorcado', './bingo', './serpientes', './flota', './stop', './calibrar'].map(f => require(f));

module.exports = {
  list: () => registry.filter(g => !g.meta.hidden).map(g => g.meta),
  get: id => registry.find(g => g.meta.id === id),
};
