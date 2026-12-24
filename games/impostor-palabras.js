// Palabras de «El impostor». Formato: 'Palabra: pista, pista, pista, pista'. Las pistas solo las usan
// los bots. Para añadir más, escribe líneas nuevas; para otra categoría, copia un bloque entero.
const PACKS = {
  navidad: { name: 'Navidad', words: `
Turrón: almendra, Jijona, duro, sobremesa
Papá Noel: barba, trineo, saco, rojo
Reyes Magos: camello, enero, Oriente, tres
Árbol de Navidad: luces, abeto, estrella, adornos
Villancico: cantar, pandereta, coro, tradición
Uvas: doce, campanadas, suerte, Nochevieja
Roscón: sorpresa, enero, corona, nata
Belén: figuras, musgo, pesebre, portal
Muñeco de nieve: zanahoria, frío, bufanda, bola
Reno: cuernos, nariz, trineo, animal
Calcetín: chimenea, pie, colgar, regalos
Lotería: bombo, niños, suerte, diciembre
Mazapán: Toledo, dulce, figuritas, almendra
Regalo: lazo, sorpresa, papel, abrir
Polvorón: harina, deshacer, papel, dulce
Chimenea: fuego, humo, invierno, calcetines
Cabalgata: caramelos, carrozas, enero, frío
Champán: burbujas, brindis, copa, corcho
Guirnalda: luces, balcón, brillar, colgar
Carbón: negro, portarse mal, azúcar, piedra` },
  comida: { name: 'Comida', words: `
Pizza: queso, horno, redonda, Italia
Tortilla de patatas: cebolla, huevo, sartén, pincho
Paella: arroz, domingo, Valencia, azafrán
Helado: frío, verano, cucurucho, sabores
Hamburguesa: pan, carne, rápida, lechuga
Croqueta: abuela, bechamel, freír, jamón
Sushi: arroz, palillos, crudo, Japón
Chocolate: dulce, cacao, tableta, negro
Gazpacho: verano, tomate, frío, vaso
Sandía: verano, roja, pepitas, grande
Churros: desayuno, azúcar, mojar, madrugada
Macarrones: tomate, queso, pasta, tenedor
Palomitas: cine, sal, maíz, explotar
Jamón: loncha, cuchillo, ibérico, pata
Tacos: picante, México, tortilla, lima
Empanada: masa, relleno, Galicia, horno
Tarta de queso: postre, horno, cremoso, porción
Café: mañana, taza, despertar, espuma
Patatas bravas: tapa, salsa, picante, bar
Lentejas: cuchara, chorizo, plato, caliente` },
  animales: { name: 'Animales', words: `
Perro: paseo, hueso, amigo, correa
Gato: siesta, bigotes, arañar, independiente
Elefante: trompa, grande, memoria, gris
Pingüino: hielo, traje, nadar, frío
Jirafa: cuello, manchas, alta, sabana
Tiburón: aleta, dientes, mar, miedo
Gallina: huevo, corral, plumas, granja
Pulpo: tentáculos, tinta, ocho, Galicia
Murciélago: noche, cueva, boca abajo, alas
Abeja: miel, flor, picar, rayas
Canguro: saltar, bolsa, Australia, boxeo
Loro: hablar, pirata, colores, repetir
Tortuga: lenta, caparazón, vieja, lechuga
Caballo: montar, carrera, galope, establo
Delfín: saltar, mar, listo, silbido
Camaleón: colores, lengua, lento, rama
Oso panda: bambú, China, manchas, siesta
Búho: noche, girar, ojos, plumas
Cocodrilo: río, mandíbula, verde, pantano
Flamenco: rosa, pata, laguna, plumas` },
  lugares: { name: 'Lugares', words: `
Playa: arena, sombrilla, olas, verano
Hospital: médico, bata, urgencias, pasillo
Aeropuerto: maleta, retraso, viajar, pasaporte
Cine: pantalla, oscuro, entrada, butaca
Colegio: recreo, pizarra, mochila, deberes
Supermercado: carro, cola, ofertas, pasillo
Gimnasio: pesas, sudor, enero, espejo
Biblioteca: silencio, libros, estudiar, carné
Discoteca: música, noche, bailar, luces
Estación de esquí: nieve, botas, telesilla, frío
Museo: cuadros, silencio, guía, arte
Camping: tienda, saco, mosquitos, linterna
Peluquería: tijeras, espejo, cotilleo, lavar
Parque de atracciones: cola, gritos, altura, algodón
Farmacia: cruz, receta, guardia, caja
Panadería: olor, mañana, barra, horno
Estadio: gradas, césped, goles, ruido
Zoo: jaula, animales, paseo, entrada
Restaurante: carta, camarero, cuenta, mesa
Ascensor: botones, espejo, subir, música` },
  objetos: { name: 'Objetos', words: `
Paraguas: lluvia, olvidar, abrir, mango
Móvil: batería, pantalla, llamar, bolsillo
Mando a distancia: sofá, pilas, perder, botones
Cepillo de dientes: mañana, baño, pasta, cerdas
Nevera: frío, cocina, imán, noche
Espejo: reflejo, baño, romper, mirarse
Reloj: hora, muñeca, aguja, prisa
Tijeras: cortar, papel, filo, peluquería
Almohada: dormir, blanda, cama, pluma
Lavadora: ropa, girar, calcetín, ruido
Guitarra: cuerdas, campamento, música, púa
Maleta: viaje, ruedas, llenar, peso
Vela: cumpleaños, cera, soplar, llama
Escoba: barrer, bruja, palo, suelo
Sartén: mango, aceite, cocina, fuego
Llaves: bolsillo, puerta, ruido, perder
Gafas de sol: verano, playa, ojos, oscuro
Mochila: espalda, cremallera, colegio, peso
Tostadora: pan, saltar, desayuno, caliente
Despertador: mañana, sonar, odiar, cama` },
  personajes: { name: 'Personajes', words: `
Superman: capa, volar, periodista, fuerte
Harry Potter: gafas, varita, cicatriz, colegio
Cenicienta: zapato, medianoche, calabaza, baile
Drácula: noche, colmillos, capa, castillo
Batman: noche, cueva, murciélago, coche
Don Quijote: molinos, caballo, La Mancha, loco
Sherlock Holmes: lupa, pipa, Londres, pistas
Pinocho: nariz, madera, mentira, ballena
Spiderman: araña, máscara, edificios, tela
Caperucita: lobo, abuela, cesta, bosque
Robin Hood: flecha, bosque, ricos, verde
Peter Pan: volar, niño, sombra, garfio
Cleopatra: Egipto, reina, serpiente, nariz
Frankenstein: tornillos, laboratorio, verde, rayo
Pikachu: amarillo, rayo, cola, japonés
Mario Bros: bigote, setas, gorra, tubería
Shrek: ogro, pantano, verde, burro
Darth Vader: casco, respiración, oscuro, espada
Elsa: hielo, cantar, trenza, reina
Jack Sparrow: pirata, barco, brújula, ron` },
  planes: { name: 'Deportes y planes', words: `
Fútbol: portería, balón, árbitro, afición
Tenis: raqueta, red, amarilla, saque
Boda: anillo, vestido, baile, invitados
Cumpleaños: tarta, velas, globos, año
Karaoke: micrófono, desafinar, letra, vergüenza
Barbacoa: carbón, humo, domingo, jardín
Natación: agua, gorro, calle, gafas
Yoga: esterilla, calma, postura, respirar
Siesta: sofá, después de comer, corta, baba
Mudanza: cajas, cansancio, furgoneta, amigos
Escondite: contar, esconderse, niños, pillar
Ajedrez: reina, tablero, pensar, jaque
Baloncesto: alto, canasta, botar, triple
Acampada: hoguera, estrellas, tienda, bichos
Crucero: barco, bufé, mar, camarote
Festival: pulsera, escenario, verano, música
Escape room: pistas, candado, tiempo, salir
Bolera: bolos, zapatos, pista, pleno
Senderismo: botas, montaña, camino, mochila
Cena de empresa: jefe, copa, diciembre, baile` },
  profesiones: { name: 'Profesiones', words: `
Bombero: fuego, manguera, camión, casco
Astronauta: espacio, casco, cohete, flotar
Cocinero: gorro, cuchillo, fuego, receta
Dentista: boca, sillón, cepillo, miedo
Piloto: cabina, nubes, uniforme, aterrizar
Veterinario: mascota, vacuna, consulta, perro
Detective: lupa, pistas, misterio, sospechoso
Mago: sombrero, conejo, truco, cartas
Árbitro: silbato, tarjeta, pitar, campo
Peluquero: tijeras, secador, espejo, peinar
Maestro: pizarra, clase, deberes, tiza
Cartero: buzón, paquete, calle, timbre
Fotógrafo: cámara, flash, sonreír, pose
Mecánico: taller, grasa, rueda, motor
Electricista: cables, enchufe, luz, chispazo
Panadero: madrugar, harina, horno, masa` },
};
for (const p of Object.values(PACKS)) p.words = p.words.trim().split('\n').map(l => { const [word, clues] = l.split(': '); return { word, clues: clues.split(', ') }; });
module.exports = PACKS;
