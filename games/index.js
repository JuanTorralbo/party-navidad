// Registro de juegos. Para añadir uno: crea games/<id>.js con { meta, create } y añádelo aquí.
const options = require('./options');
const registry = ['./polilla', './impostor', './quien', './que-soy', './duendes', './bandeja-de-nieve', './caza-el-color', './sopla-el-regalo', './agita-la-zambomba', './estatua-de-hielo', './camarero-navideno', './quiz', './adivina-la-cancion', './bolas-de-nieve', './papa-noel', './karts', './carrera-de-renos', './dibuja', './apaga-la-llama', './domino', './oca', './parchis', './ahorcado', './bingo', './serpientes', './flota', './stop', './calibrar'].map(f => require(f));

const LIST = registry.filter(g => !g.meta.hidden).map(g => g.meta);
const BY_ID = new Map(registry.map(g => [g.meta.id, g]));

module.exports = {
  list: () => LIST,
  get: id => BY_ID.get(id),
  start: (game, room, io, opts) => options.create(game, room, io, opts),
};
