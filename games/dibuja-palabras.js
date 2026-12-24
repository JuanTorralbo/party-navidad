// Palabras de «Dibuja y adivina». Si hay varias formas válidas, van todas y la primera es la que se muestra.
module.exports = [
  'árbol de Navidad', 'muñeco de nieve', 'reno', 'trineo', 'estrella', 'regalo', 'campana', 'vela', 'bota', 'chimenea',
  ['Papá Noel', 'santa claus', 'san nicolas'], 'camello', 'corona', 'copo de nieve', 'turrón', 'uvas', ['bastón de caramelo', 'baston', 'caramelo'], 'ángel', 'duende', ['calcetín', 'media'],
  'guirnalda', 'roscón', 'bola de nieve', 'pandereta', 'estrella fugaz', 'trineo volador', 'carta', 'chimenea encendida', 'bufanda', 'manoplas',
  'casa', 'castillo', 'puente', 'faro', 'iglesia', 'tienda de campaña', 'pirámide', 'molino', 'ventana', 'escalera', 'iglú', 'rascacielos', 'cabaña', 'palacio',
  ['avión', 'aeroplano'], 'barco', ['bicicleta', 'bici'], ['coche', 'auto', 'carro'], 'tren', 'cohete', ['helicóptero', 'helicoptero'], 'submarino', 'globo', ['camión', 'camion'], 'patinete', 'velero', 'moto', 'ovni',
  'gato', 'perro', 'pez', 'elefante', 'jirafa', 'serpiente', 'tortuga', 'mariposa', 'caracol', 'pingüino', 'araña', 'pulpo', 'conejo', 'búho', 'cocodrilo', 'tiburón', 'abeja', 'caballo', 'delfín', 'león', 'oso polar', 'flamenco', 'cangrejo', 'murciélago', 'ballena', 'pato', 'rana', 'dinosaurio',
  'pizza', 'helado', 'tarta', 'plátano', 'manzana', 'zanahoria', 'huevo frito', 'hamburguesa', 'piña', 'queso', 'sandía', ['palomitas', 'palomitas de maiz'], 'churros', 'fresa', 'croissant', 'donuts', 'magdalena', 'espaguetis', 'taza de café', 'taco', 'cereza',
  'guitarra', 'piano', 'tambor', 'paraguas', 'gafas', 'reloj', 'llave', 'tijeras', 'lápiz', 'bombilla', 'teléfono', 'sombrero', 'zapato', 'cámara', 'martillo', 'balón', 'libro', 'silla', 'cama', 'corona real', 'linterna', 'imán', 'micrófono', 'auriculares', 'mochila', 'maleta', 'espejo', 'telescopio', 'brújula', 'espada', 'escudo', 'anillo', 'diamante', 'dado', 'cometa',
  'sol', 'luna', 'nube', 'arcoíris', 'rayo', 'volcán', 'montaña', 'isla', 'flor', 'cactus', 'seta', 'palmera', 'ola', 'cascada', 'planeta',
  'fantasma', 'pirata', 'robot', 'dragón', 'sirena', 'bruja', 'astronauta', 'payaso', 'corazón', 'diente', 'esqueleto', 'unicornio', 'vampiro', 'momia', 'superhéroe', 'mago', 'ninja', 'alienígena',
].map(w => (Array.isArray(w) ? w : [w]));
