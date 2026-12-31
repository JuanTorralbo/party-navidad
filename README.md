# 🎄 Party Navidad (v0.13.0)

Juegos de fiesta estilo **AirConsole**: un ordenador/tele hace de pantalla y los **móviles de los jugadores son los mandos** (sin instalar nada, solo escanear un QR).

## Arrancar
```bash
npm install
npm start
```
- Abre `http://localhost:3000` en el ordenador conectado a la tele.
- Los móviles (en la **misma WiFi**) escanean el QR o entran a la URL mostrada con el código de sala (también hay botón **Copiar** en la tele).
- Si el QR muestra una IP incorrecta: `PUBLIC_URL=http://192.168.1.50:3000 npm start`.
- Para probar sin gente: **Añadir bots**. `NO_OPEN=1` evita que se abra el navegador, `PORT` cambia el puerto y `DATA_DIR` cambia la carpeta de datos.
- Para comprobar si el servidor y la cámara HTTPS están activos: `GET /api/status`.
- **Sonido y música en la tele**: si el navegador bloquea el audio al abrir, aparece un aviso arriba para activarlo con un toque. Los efectos (**Sonido**) y la **Música** navideña real (`public/audio/*.mp3`, de Kevin MacLeod, incompetech.com, licencia CC BY 4.0), que también suena bajita en la sala, se apagan y encienden por separado; puedes añadir tus propios `.mp3`/`.ogg`/`.wav`/`.m4a` en `public/audio/` y se detectan solos.
- **Organizar la sala desde la tele**: haz clic en el nombre de cualquier jugador para cambiarlo de equipo, o pulsa la `×` para expulsar una pestaña abandonada.
- **Activa el «modo juego» de la tele**: muchas añaden entre 50 y 150 ms de retraso por su cuenta. Lo que quede se compensa con el botón **Ajustar la tele** (15 segundos, una vez por tele).
- En la sala, el punto junto a cada nombre indica su WiFi: verde bien, amarillo regular, rojo mal.
- **El Mac no se duerme**: mientras el servidor está abierto en un Mac, `caffeinate` lo mantiene despierto (se apaga con `NO_CAFFEINATE=1`).
- **Modo fiesta** juega varios juegos seguidos en orden aleatorio, con accesos rápidos (**Rápida 3**, **Normal 5**, **Clásicos**, **Sin cámara**, **Todos**), elección de **cada cual para sí / por equipos / alternando** para los juegos que valen de las dos maneras, botón **Pausar** entre juegos y podio final de 3 escalones. Si la tele se recarga, la fiesta sigue por donde iba.
- **Elegir juego desde el móvil**: quien lleva más tiempo en la sala (📱 junto a su nombre en la tele) tiene el botón **🎮 Elegir juego** y maneja también el modo fiesta. Si se va, le toca a la siguiente persona.
- **Salir** de un juego pregunta antes; en el modo fiesta se puede saltar solo ese juego.
- **Pausa global transparente (`⏸`)**: durante cualquier partida, **cualquier jugador** (desde su móvil o desde la tele, o pulsando `P`) puede pulsar Pausa. El reloj del servidor, los temporizadores, la música y los controles se congelan al instante con efecto sonoro propio, y tanto la tele como los móviles muestran **JUEGO PAUSADO — por: [avatar y nombre]** junto al cronómetro de pausa en vivo.
- **Filtros, botón «Al azar» y atajos en la tele**: pestañas de categoría (`✨ Todos`, `⭐ Favoritos`, `📱 Mundo real`, `⚡ Acción`, `🎭 Fiesta`, `🎲 Clásicos`), botón **`🎲 Al azar`** y atajos de teclado (`P` pausa/reanuda, `M` música, `F` pantalla completa en el lobby, `Esc` cerrar/reanudar).
- **Probador rápido de sensores en el móvil**: en la sala de espera (`#wait`), cada móvil tiene **`🧭 Probar sensores`** para comprobar inclinación, micrófono o abrir la página HTTPS con calma antes de empezar la primera partida.


## Accesibilidad

- **Pantalla completa:** el móvil se pone en pantalla completa al pulsar «Entrar» y, si se pierde (al bloquearlo, cambiar de aplicación o recargar), vuelve con el siguiente toque. Se quita con «⛶ Pantalla completa» en la sala de espera. Los iPhone no lo permiten en una página web y ahí no aparece.
- **Tamaño del texto:** cada móvil tiene tres tamaños (A A A) al entrar, en la sala de espera y en la pausa. En la tele está en «Aa Texto». Se recuerda en cada aparato y, si en una pantalla no cabe, baja lo justo.
- **Contraste:** textos en blanco puro, fondos más oscuros y bordes marcados.
- Si el aparato tiene activado «reducir movimiento», se quitan el telón y las animaciones de la cuenta atrás y del podio.

## Mando fijo y QR en cualquier momento

- **👑 Mando fijo**: en la tele, pulsa la corona junto a un nombre y ese móvil manda siempre, aunque entre el último. También se puede desde el móvil que manda: «Elegir juego» → «Gestionar sala» → «Mandar siempre desde este móvil». Se guarda en `data/jefe.json` y vale para otros días. Se reconoce el móvil por una clave propia y, si la dirección del juego ha cambiado, por el nombre con el que entra. Otra pulsación en la corona lo quita.
- **Añadir a alguien**: el QR sale en la sala, en la pausa (tele y móviles), con el botón «📲 QR» entre juegos de la fiesta y con la tecla **Q** en cualquier momento. Desde el móvil: «📲 Añadir a alguien (QR)». Quien entra a media partida juega en la siguiente.

## QR del wifi o de internet

Con el túnel abierto, la tele tiene un botón para elegir si el QR va por internet (datos móviles) o directo por el wifi de casa, con menos retardo. Si el túnel se corta, el QR vuelve solo al del wifi hasta que haya otra dirección.

## Jugar desde la nube (GitHub Codespaces)
Un ordenador de GitHub ejecuta el servidor; la tele y los móviles entran por internet, sin compartir WiFi y sin avisos de certificado.
1. En la página del repositorio: **Code → Codespaces → Create codespace on main**. El juego arranca solo (`.devcontainer/devcontainer.json`).
2. En la pestaña **Ports**, clic derecho en el puerto 3000 → **Port Visibility → Public**. Sin esto los móviles no pueden entrar.
3. Abre en la tele la dirección del puerto 3000. El QR ya lleva la dirección buena. La primera vez, GitHub enseña un aviso a cada persona: **Continue**.
4. Para actualizarlo tras subir cambios a GitHub, páralo y vuelve a encenderlo: al arrancar se pone al día.
5. Al terminar, **para el codespace** (`gh codespace stop` o en github.com/codespaces): mientras está encendido gasta horas del cupo gratuito.

Cualquiera que tenga la dirección puede entrar, así que no la publiques. Con la gente en la misma casa, el servidor en el ordenador de casa siempre responde antes. En otros servicios basta con `npm start` y `PUBLIC_URL=https://…` (en Render se detecta sola).

## Vídeo de cómo se juega
`public/tutorial.mp4` (1 min 23 s, con voz: qué es, cómo se entra y un repaso rápido a los 27 juegos). Se abre con «Cómo se juega» en la sala de la tele y con «Vídeo: cómo se juega» en la entrada del móvil. Música: «Wish Background», Kevin MacLeod (incompetech.com), CC BY 4.0.

`narracion/` tiene la versión con voz en 1080p y, para cambiar la voz, el vídeo mudo, el guion con los tiempos (`guion.md` y `guion.srt`) y la música aparte.

## Ver el juego en el móvil (sin mirar a la tele)
- **Con tele**: en la sala, cada persona puede activar «📺 Ver el juego en este móvil». La imagen sale arriba y el mando, debajo. Durante la partida, la tira «📺 Ver el juego aquí» hace lo mismo. Al tocar la imagen salen las opciones: grande, sonido y quitar.
- **Tumbando el móvil** la imagen ocupa toda la pantalla; en los juegos de acción el mando queda encima.
- **Sin ninguna tele**: al abrir la dirección en un móvil, escribe tu nombre y pulsa «📱 Jugar solo con los móviles». «Invitar» enseña el QR, el código y un enlace para mandar. Elige los juegos quien tenga el mando fijo 👑 y, si no está, el primero que entró. Para usar una tableta como pantalla: `/?tele`.
- *Duendes* no enseña la tele: usa la cámara. En los juegos de hablar hay que estar juntos (o en una llamada).

## Ranking general
Cada partida reparte puntos según el puesto (10, 8, 6, 5, 4, 3, 2 y 1) y 3 más si gana tu equipo. Se guarda en `data/ranking.json`, así que sigue ahí al reiniciar. Cada persona se reconoce por su **nombre** (sin distinguir tildes ni mayúsculas), de modo que conviene entrar siempre con el mismo. Solo puntúan las partidas con dos o más personas: contra bots no suma. Desde **Ranking** se ve el general y el de esta noche, se puede quitar a alguien o borrarlo entero.

## Cámara y sensor de giro del móvil (Duendes y Karts)
Los móviles solo dejan usar la cámara y el sensor de giro en páginas HTTPS, así que el servidor abre además un segundo puerto seguro (`3443`, o `PORT + 443`; se cambia con `HTTPS_PORT`) con un certificado autofirmado que crea en `data/` usando `openssl`.
- **Compatible con iPhone (Safari / iOS)**: el certificado se genera para **365 días** (dentro del límite de 398 días que exige Apple) e incluye todas las IPs locales de la WiFi (y el host de `PUBLIC_URL` si se define) como SAN.
- **Paso automático sin perder la sesión**: al entrar en *Duendes* o en *Karts*, cada móvil pide un pase de un solo uso (`player:handoff`) que guarda su sitio 2 minutos y lo reengancha automáticamente al abrir la página HTTPS.
- **Primer aviso de certificado**: como es autofirmado, la primera vez el móvil avisa de que la conexión no es privada:
  - En **iPhone (Safari)**: *Mostrar detalles → visitar este sitio web → Visitar sitio web*. Si antes había un certificado antiguo (>398 días) de una versión anterior y Safari lo rechaza, borra solo `data/https-cert.pem` y `data/https-key.pem` y reinicia el servidor para regenerarlo (no borres `data/ranking.json`).
  - En **Android (Chrome)**: *Configuración avanzada → Acceder a … (sitio no seguro)*.
- **Privacidad y alternativa**: la imagen de la cámara nunca sale del móvil. Si un móvil (p. ej. iPhone con certificado local) bloquea el giroscopio, el juego activa automáticamente un **seguimiento óptico por cámara** para que los duendes sigan el movimiento real del salón (más arrastre táctil opcional). Quien no quiera cámara puede jugar en el bosque deslizando el dedo.
- **El volante se centra solo**: si alguien empieza con el móvil en vertical y lo tumba (también en plena carrera), esa postura pasa a ser el recto. Y si la carrera empieza sin que haya tocado «¡Listo!», conduce igual.
- **Karts sin sensor**: si un móvil no da el giro, o alguien lo prefiere, aparece un volante en la pantalla que se gira con el dedo. Para que ningún móvil vea el aviso de certificado hace falta un HTTPS de confianza por delante: `SECURE_URL=https://… npm start`. Si el navegador trae el sensor apagado (pasa en Brave), el propio móvil explica dónde encenderlo.

## Lista rápida para probar en el salón (WiFi real)
1. **Reinicia `npm start`** si ya había un servidor antiguo encendido (los cambios en `server.js`, `secure.js`, `ranking.js` y `games/` no se cargan hasta reiniciar).
2. **Desbloquea el audio de la tele** haciendo clic una vez en la pantalla (el aviso dorado desaparece cuando el sonido está listo).
3. **Conecta un iPhone y un Android por el QR**: comprueba que el punto de WiFi en la tele está en verde, que la pantalla del móvil no se apaga sola (Wake Lock) y que el móvil vuelve a su sitio si bloqueas y desbloqueas en menos de 25 s.
4. **Prueba *Karts de Navidad* o *Duendes en el salón*** antes de empezar la fiesta para aceptar el certificado HTTPS una sola vez en cada móvil (así durante el Modo fiesta ya entran directo).

## Si alguien suelta el móvil
Nadie bloquea la partida: a quien se despista una vez se le espera el turno entero, y desde entonces el juego mueve por esa persona (💤) hasta que vuelve a tocar su móvil. En los karts, piloto automático.

## Opciones de cada juego y favoritos
Al elegir un juego (en la tele o en el móvil de quien manda) se puede cambiar:
- **Individual o por equipos**, en los 25 juegos. Los equipos son el Rojo y el Verde de la sala; si solo hay gente en uno, se juega en individual.
- **Tiempo** (el de escribir, el de cada turno, el de la partida… según el juego).
- **Rondas**: letras, palabras, preguntas, vueltas… y, en los juegos sin rondas propias, cuántas **partidas seguidas**. Entre una y otra sale el resultado parcial y al final se suma todo.

La elección se recuerda hasta que se cierra la pestaña. El modo fiesta tiene su propio modo (lo habitual, individual, por equipos o alternando) y partidas cortas, normales o largas.

**Al acabar**, la tele y cada móvil enseñan los puntos de cada persona **y** los de cada equipo, se juegue como se juegue. En los juegos de equipo con una sola nota (fuego, renos, quién es quién…) la del equipo es un porcentaje o una distancia.

**Favoritos**: la estrella ★ de cada juego, en la tele o en el móvil de quien manda, lo pone el primero de la lista. Se guardan en `data/favoritos.json`; de serie: Stop, El Ahorcado, Duendes y Apaga la llama.

## Juegos
### ❄️ Juegos interactivos con el mundo real (sensores, cámara y micrófono)
Todos incluyen una breve fase de preparación (`25 s`, o inicio inmediato al estar todos listos) y alternativa táctil automática si algún móvil no tiene sensor o no concede permiso. La cámara y el micrófono se procesan siempre en el propio móvil. Dejar el móvil en una mesa no vale: se detecta y no suma. Con el dedo hay que corregir de verdad, y «Busca el color» sin cámara da la mitad de puntos.
- **❄️ Bandeja de nieve**: un equipo mantiene el móvil lo más plano posible con la pantalla hacia arriba para acumular la máxima nieve mientras caen copos (y ráfagas doradas ×2); el equipo rival intenta hacerles inclinar el móvil con retos reales en el salón (sin tocarles el móvil) y ataques desde su pantalla (**💨 Ráfaga helada** y **👻 Falsa alarma**). En el segundo turno se intercambian los papeles.
- **🎨 Busca el color**: la tele pide un color y todos corren por la habitación apuntando con la cámara del móvil a un objeto real de ese color y manteniéndolo encuadrado. Cuanto antes lo encuentres, más puntos (con extra por ser el primero).
- **💨 ¡Sopla el regalo!**: sopla al micrófono del móvil para hacer volar un globo con regalo y recoger estrellas mientras esquivas nubes de tormenta.
- **🥁 Ritmo y zambomba**: agita el móvil al ritmo de las órdenes de la tele (**¡AGITA!**, **¡DOBLE!**, **¡MÓVIL ARRIBA!**) y quédate quieto al instante cuando salga **¡ESTATUA!**.
- **🧊 Estatuas de hielo**: adopta la postura que pide la tele sujetando el móvil y quédate completamente inmóvil; el acelerómetro y giroscopio miden hasta el más mínimo temblor y agrietan tu estatua si te mueves.
- **🥂 El camarero navideño**: lleva el móvil plano como una bandeja de copas navideñas e inclínalo suavemente para contrarrestar curvas cerradas, frenazos, baches y suelo helado sin que se caiga la copa.

### 🏎️ Karts de Navidad (2 a 12 personas)
Carrera en la que **el móvil es el volante**: se coge tumbado con las dos manos y se gira. El kart acelera solo; a la izquierda está el freno y a la derecha el objeto. La tele se parte en una ventana por persona. Tres circuitos: Aldea de Papá Noel, Lago helado (resbala) y Monte Aurora. Los regalos dan 🚀 turbo, ❄️ bola de nieve que persigue al de delante, 🪨 carbón que se queda en la pista y ⭐ estrella; a quien va detrás le tocan mejores. Antes de salir, cada cual prueba su volante y lo ve girar en la tele. Al llegar el primero quedan 25 s. Una carrera dura unos 2 minutos.

### 🦋 La polilla tramposa (3 a 16 personas)
En tu turno echas una carta un número mayor o menor que la del montón (del 5 se pasa al 1). Las polillas no se pueden jugar: hay que **colarlas** deslizándolas hacia abajo en el móvil, y entonces se ve caer una carta en la tele. La chinche vigila la tele y acusa desde su móvil; si acierta, el tramposo ocupa su lugar. También se puede **amagar** para que se equivoque. Hormiga: todos roban. Araña: regalas una carta. Mosquito: el último en dar la palmada roba dos. Cucaracha: quien tenga ese número lo suelta ya. Con 7 o más personas hay dos montones, dos turnos a la vez y dos chinches. Gana quien se queda sin cartas o con las menos malas.

### 🕵️ El impostor (3 a 16 personas)
Todos ven la misma palabra en el móvil menos el impostor, que solo sabe la categoría (~156 palabras en 8 categorías). Se dan pistas (el servidor bloquea pistas que contengan la palabra secreta), se debate y se vota. Si lo pillan, aún puede adivinar la palabra. Tres rondas; con 7 o más personas hay dos impostores.

### 🧐 ¿Quién es quién?
Cada equipo busca a un personaje secreto en un tablero de 24 caras que se inventa en cada partida. En cada ronda se vota una pregunta de sí o no (siempre útil para las caras vivas) y las que no encajan se bajan solas. Cuando queda 1 sola cara, el mando cambia automáticamente a la pestaña **Arriesgar**. Arriesgarse con un nombre y fallar cuesta una ronda.

### 📸 Duendes en el salón (realidad aumentada)
Los duendes se esconden delante y a los lados respecto a la tele (en un arco de 270°, nunca a tu espalda) y se ven con la cámara del móvil (o en el bosque táctil): hay que girarse para encontrarlos y tocarlos antes que los demás. Todos comparten los mismos. El dorado vale triple y el carbón resta. La tele hace de radar con barrido en vivo. Dura 75 s.
Desde el tercer duende seguido (menos de 4 s entre uno y otro), cada uno da 5 puntos más.

### 🎲 Juegos de mesa (2 a 16 personas)
- **Parchís**: rápido (2 fichas, 7 minutos como máximo) o clásico (4 fichas, 14 como máximo). Con más de 4 personas se reparten los cuatro colores. Si se acaba el tiempo gana el color más adelantado.
- **La Oca**: 63 casillas con todas las trampas y tirada exacta para llegar. Como mucho, 6 minutos.
- **Dominó**: doble 6. Con 5 o más personas se juntan varios juegos de fichas.
- **El Ahorcado**: 5 rondas y 438 palabras y frases en 6 categorías. Se puede resolver en cualquier momento, aunque no sea tu turno; fallar cuesta 100 puntos y 7 segundos.

### 👤👥 Clásicos (2 a 16 personas)
Con equipos desiguales, los puntos del pequeño valen más.
- **Bingo**: 90 bolas y cartón de 15 números. Línea 20, doble línea 30 y bingo 100 puntos. Hay que tachar y cantar en el móvil (o activar «Se tacha solo»). Si varias personas cantan casi a la vez, todas cobran. La tele canta los números en voz alta.
- **Serpientes**: 90 segundos. Se gira tocando las flechas o deslizando el dedo (el móvil se adapta solo a cada cual), hacia atrás da media vuelta y, justo antes de chocar, hay un instante para rectificar. Chocar hace perder el cuerpo y un par de segundos; hacer chocar a alguien da puntos.
- **Hundir la flota**: todas las personas apuntan a la vez y los disparos caen uno detrás de otro en la tele. Tocar da 10 puntos y hundir, 20 más. Quien se queda sin barco sigue disparando.
- **Stop** (tutti frutti): 3 letras y 5 categorías. 10 puntos si nadie más la ha puesto, 5 si está repetida y 20 si solo tú tienes respuesta. Después, entre todos se tachan las que no valen.

### 🎓 Quiz
Ocho preguntas (~216 en total). La pregunta sale en la tele y se responde en el móvil. Acertar da de 500 a 1000 puntos según la rapidez, con extra por racha (`🔥`), y la última vale doble (`⭐`). Cada persona tiene un comodín 50:50 por partida. Temas: mezcla, Navidad, cultura general, cine y series, música, geografía, ciencia, emojis y verdadero o falso. No se repiten preguntas en la misma sala mientras queden nuevas.

### ❄️ Guerra de bolas de nieve
El móvil es un tirachinas: arrastra hacia atrás y suelta. Al apuntar asomas por encima del muro y te pueden dar (2 s congelado, con cuenta atrás en el móvil). Dura 60 s; el trineo dorado vale triple. Con equipos desiguales, los aciertos del pequeño valen más. Cada cuatro bolazos, dados o recibidos, toca una **bola gigante** que atraviesa los muros. Si hay empate, el siguiente acierto gana.

### 🎅 Gallinita ciega
Mantén pulsado para andar y suelta cuando se gire. Si te pilla, retrocedes un 20 % y quedas aturdido un instante. A veces **amaga** y sigue contando. Gana el equipo que antes reúne a todos en el árbol, o el que más haya avanzado a los 90 s.

### ✏️ Dibuja y adivina
Por turnos, uno dibuja en su móvil (~180 palabras y 14 dibujos de bot) con colores, grosores, borrador `🧼`, barra de tiempo y contador de aciertos; los demás escriben qué es. Se perdonan tildes, artículos y alguna errata. Puntúan quien acierta y quien dibuja. Quien dibuja puede cambiar la palabra una vez, antes de empezar.

### 🔥 Apaga la llama
2 equipos. Cada toque resta vida a la llama de tu equipo, con mensajes de ánimo al ir bajando. Cada pocos segundos llega **agua** (cada toque vale doble) o **viento** (tocar aviva el fuego); se avisa un segundo antes. Vida = 120 toques × nº de jugadores del equipo. Gana quien la apague primero. Máximo 20 toques/seg por jugador.

### 🦌 Carrera de renos
Cada jugador es un reno del trineo de su equipo y toca para saltar obstáculos. El trineo va a la **media** de lo que tiran sus renos (justo con equipos desiguales). Salto limpio = más velocidad y chispas doradas; tropezar o saltar sin motivo = menos. Los saltos limpios llenan la **magia** del equipo; llena, da 3 s de turbo. Gana el primer trineo que cruza la meta (unos 30-35 s).

## Arquitectura (para continuar con cualquier IA)
- **Node + Express + Socket.IO**. El servidor es la autoridad (cuenta toques, juzga saltos, guarda secretos, decide ganador).
- `server.js` → salas (máximo 24 jugadores), QR, equipos, `host:move`/`host:kick`, `player:handoff`, recuperación de huecos desconectados, `/api/status`, marcador, reconexión y reenvío de inputs al juego activo.
- `games/index.js` → registro de juegos (lo que aparece en el selector). `games/util.js` → reloj monotónico (`performance.now`), envío agrupado, compensación de retraso (`stampOf`, `graceOf`), ciclo de partida (`createMatch`) y ausentes (`createAway`: a quién no hay que esperar).
- `games/options.js` → modo, tiempo y rondas de cualquier juego, y partidas seguidas con su suma. `favorites.js` → juegos favoritos. `public/js/options.js` → sus selectores y el resultado por equipos, iguales en la tele y en el móvil.
- `ranking.js` → puntos por puesto y archivo del ranking (`data/ranking.json`). `secure.js` → certificado multi-SAN de 365 días para la cámara (`data/https-cert.pem` y `data/https-key.pem`).
- `games/quiz-preguntas.js`, `games/dibuja-palabras.js`, `games/impostor-palabras.js`, `games/ahorcado-palabras.js` y `games/stop-palabras.js` (lo que escriben los bots) → **preguntas y palabras: para añadir más basta con editar estos archivos.**
- `games/<id>.js` → lógica de cada juego. Exporta:
  - `meta: { id, name, emoji, description, minPlayers, instructions: [...] }`
    **Obligatorio:** `instructions` (frases cortas con emoji, para gente que nunca ha jugado). También `mode` (`'solo'` o `'equipos'`: lo habitual), `time: { label, list, value }` y `rounds: { label, list, value }` (con `series: true`, son partidas seguidas y las encadena `games/options.js`). Opcional: `choices` (como los temas del quiz), `rules: { solo, equipos }` (instrucciones propias de un modo), `dots: true` (bola de color en los nombres si se juega por equipos), `maxPlayers` y `hidden`. En el juego, `byTeams(room, opts)` dice si es por equipos.
  - `create(room, io, opts)` → devuelve `{ input(id, data), hostState(), playerState(id), leave(id), stop() }` y, si la tele tiene botones propios, `hostInput(data)`.
    - Al acabar, `m.finish(ganador, { people, scoreOf, noteFor, note, host, free })` (o `announce`) manda el resultado y reparte los puntos del ranking. **`scoreOf(persona)`** decide el orden del podio.
    - `hostState()` / `playerState(id)`: lo mismo que se manda en `game:start`; permite recargar a media partida (`null` si ese jugador no participa).
    - `leave(id)`: el jugador se ha ido del todo. Los bots (`player.bot`) los mueve el propio juego.
    - `io` tiene `toHost(ev,d)`, `toPlayers(ev,d)`, `toPlayer(id,ev,d)`, `secureUrl()` y `end(equipoGanador)` (suma al marcador y vuelve a la sala; `null` = empate).
- `public/js/`
  - `net.js` → conexión, `Clock.now()` (hora del servidor) y cuenta atrás sincronizada. Lo usan tele y móvil.
  - `stage.js` → bucle de dibujo, `viewNow()` (hora a la que se dibuja, con el ajuste de la tele) y piezas comunes. `host.js` → sala, modo fiesta y `VIEWS[id]`: `resize, start, state, event, over, frame(ctx, dt)`.
  - `moth-view.js` (polilla), `party-views.js` (impostor y quién es quién), `elf-view.js` (duendes), `quiz-view.js`, `snowballs.js`, `santa.js`, `sleigh-race.js`, `draw-view.js`, `fireplace.js` → la pantalla de cada juego.
  - `board-views.js` y `board-pads.js` → tele y móvil de parchís, oca, dominó y ahorcado.
  - `bingo-view.js`, `snake-view.js`, `fleet-view.js`, `stop-view.js` → la tele de los cuatro clásicos; `classic-pads.js` → sus mandos.
  - **Karts**: `kart-track.js` → circuitos y geometría, **el mismo archivo para el servidor y la tele** (un circuito nuevo es una lista de puntos más en `TRACKS`). `kart-gl.js` → motor WebGL2 propio, sin librerías. `kart-models.js` → decorado, coches y personajes hechos por código. `kart-view.js` → cámaras, pantalla partida y marcadores (sin WebGL2 se ve el circuito desde arriba). `wheel-pad.js` → el volante.
  - `art.js` → dibujo compartido. `people.js` → los seis personajes y Papá Noel. `cards.js` → cartas y bichos. `faces.js` → caras del quién es quién. `sound.js` → motor WebAudio con compresor, buses independientes de SFX/música y los temas `race`, `party`, `rush` y `lobby`.
  - `controller.js` → entrar, sala, Screen Wake Lock, pulsos visuales, reconexión y traspaso `?handoff=` en el móvil. `pads.js` → `PADS[id]`, el mando de cada juego (botón gigante o panel propio con `panel: true`). `party-pads.js` y `ar-pad.js` → los de los cuatro juegos de fiesta/AR.

**Añadir un juego:** `games/<id>.js` + registro en `games/index.js`, una vista en `VIEWS` (y su miniatura en `drawThumb`) y una entrada en `PADS`.

### La tele dentro del móvil
`public/js/mini.js` mete la página de la tele (`/?mini=CÓDIGO&me=ID`) en un marco, la dibuja como si midiera al menos 1280×720 y la encoge. `net.js` pone `MINI`; `host.js` no crea sala, solo mira. Si la sala es sin tele (`room.noTv`), el servidor elige una de esas páginas como anfitriona (`miniHost`) y la cambia si se va. En los karts, cada móvil enseña solo la cámara de su kart.

### Reglas para que no vuelva la latencia
- El toque se envía al contacto, con su hora (`t: Clock.now()`). Juzga con `stampOf(player, t)`, no con la hora de llegada.
- Antes de un veredicto negativo espera `graceOf(player)`: 100 ms, que cubren los picos de una WiFi normal, y hasta 250 ms para quien la tenga mal. Un acierto no espera nunca.
- Durante la partida el móvil habla 10 veces por segundo (`Clock.pace(100)`) para que su WiFi no entre en ahorro de energía.
- Lo que se pueda saber antes se manda antes, con su hora (giros de Papá Noel, parábola de cada bola), y la tele lo dibuja en `viewNow()`.
- Los estados se envían con `coalesce` (nunca se pierde el último) o, si algo se mueve solo, como posición + velocidad + hora para que la tele lo calcule en cada fotograma.
- La conexión va siempre por WebSocket. El canal lento (`polling`) solo se prueba tras varios fallos seguidos y vuelve al directo en cuanto puede: quedarse en él son miles de peticiones por minuto y la nube admite 1500 por sala. Si en partida nadie contesta en 2 s, `net.js` abre otra conexión (al pasar de WiFi a datos la vieja se queda muda).
- Nada de `transition` CSS ni suavizados largos en valores que dependan de un toque. `ease()` va por tiempo real, no por fotogramas.
- Lo que no cambia se dibuja una vez con `layer()` (o gradientes cacheados en `resize`/`build`); las luces y partículas son sprites. Evita `createLinearGradient`, `createRadialGradient`, `shadowBlur` y `backdrop-filter` en cada fotograma.

### Física de los karts
El servidor simula a 60 pasos por segundo y manda a la tele 30 fotos por segundo. La física (`step`) está en `kart-track.js` y la usan los dos lados:
- **La pantalla** parte de la última foto y sigue simulando hasta `viewNow()`. Cuando llega otra, reparte la diferencia en unas décimas. Aguanta 1,5 s sin noticias sin congelarse.
- **En el móvil de cada persona**, su propio kart usa el volante que tiene en la mano (`window.kartWheel.trail`), así que responde sin esperar al servidor.
- **El servidor** recibe cada giro con su hora (`t`). Si llega tarde (hasta 700 ms), devuelve ese kart a aquel momento y repite el camino con el giro puesto (`replay`). A los 350 ms sin noticias suelta el volante poco a poco y a los 1200 ms pasa a piloto automático.

Hay una ayuda suave que acompaña las curvas y se nota menos cuanto más se gira.

### Eventos Socket.IO
| Evento | Dirección | Datos |
|---|---|---|
| `clock` | cliente→srv (ack) | hora estimada, última ida y vuelta → hora del servidor |
| `host:create` | host→srv (ack) | `{token?}` → `{code,token,url,qr,lobby,ranking}` |
| `host:start` | host→srv | `gameId`, `{choice?,mode?,time?,rounds?}` |
| `host:fav` | host→srv | `gameId`: pone o quita el favorito |
| `host:pause` / `player:pause` | host o móvil→srv | `boolean?` (pausa/reanuda la partida y emite `game:pause` con `{paused, by, shift}`) |
| `game:pause` | srv→todos | `{paused, by?, shift?, ending?}` |
| `host:stop` / `host:shuffle` / `host:bots` / `host:clearbots` / `host:reset` | host→srv | — |
| `host:move` / `host:kick` | host→srv | `(playerId, team?)` / `playerId` (gestionar sala desde la tele) |
| `host:input` | host→srv | según juego (`{type:'begin'}` en los duendes y los karts) |
| `ranking:remove` / `ranking:clear` | host→srv | clave de la persona / — |
| `ranking` | srv→host | `{tonight:[…], general:[…]}` |
| `player:moving` | móvil→srv | va a pasar a la página segura: se le guarda el sitio 2 min |
| `player:handoff` | móvil→srv (ack) | — → `{ok,ticket,code,name,look}` (pase único para saltar a HTTPS) |
| `player:join` | móvil→srv (ack) | `{code,name,token,recovery?,handoff?,look?}` → `{ok,player,token,playing}` o `{error}` |
| `phone:create` | móvil→srv (ack) | sala sin tele → `{code}` |
| `invite` | móvil→srv (ack) | → `{code,url,qr}` |
| `mini:watch` (ack) / `mini:away` | tele del móvil→srv | recibe lo mismo que la tele / el móvil se ha bloqueado: que mande otra |
| `mini:host` / `mini:off` | srv→tele del móvil | en una sala sin tele, a esta le toca hacer de anfitriona (con la fiesta por donde iba) / deja de serlo |
| `host:party` | host→srv | por dónde va la fiesta, para el relevo y los reinicios |
| `news` | srv→móviles | progreso de la fiesta y quién ha ganado |
| `player:kicked` | srv→móvil | expulsado de la sala por el anfitrión |
| `player:team` / `player:look` | móvil→srv | equipo `0`/`1` / personaje `0`-`5` |
| `input` | móvil→srv | `{type,t,…}` según juego (`tap`, `hold`, `answer`, `aim`, `throw`, `draw`, `guess`, `play`, `cheat`, `accuse`, `slap`, `give`, `seen`, `clue`, `vote`, `final`, `ready`, `grab`, `look`, `w` = volante `{a:-1…1, b:freno}`, `item`) |
| `pings` | srv→host | `[[id, ms], …]` para los puntos de conexión |
| `lobby` | srv→todos | `{code,players,games,playing,score,secure}` |
| `game:start` | srv→host/móviles | incluye `startAt`; cada pantalla hace su cuenta atrás |
| `game:state` / `game:event` | srv→host (y `event` al móvil afectado) | según juego |
| `game:over` | srv→host/móviles | los dos `{winner,byTeams,sides,unit,match,partial}`; host además `{note,free,podium,counts,…}`, móvil `{won,title,note,place,of,pts,total,points,general}` (`null` = empate) |
| `room:closed` | srv→móviles | — |
| `host:panel` / `panel` | host→srv→móvil que manda | lo que se puede hacer ahora: `{view:'lobby'｜'next'｜'game',…}` |
| `boss:panel` (ack) / `boss:do` / `remote` | móvil que manda→srv→host | pide el panel / `{do:'play'｜'party'｜'go'｜'pause'｜'skip'｜'stop',…}` |
| `host:refused` | srv→host | no se puede empezar ese juego ahora |
| `tv` | srv→móviles | la tele se ha desconectado (`false`) o ha vuelto (`true`) |

Reconexión: un móvil bloqueado conserva su sitio 25 s (2 min en los juegos con `meta.patient` y al saltar a HTTPS). `offline(id)`, opcional en cada juego, avisa en cuanto se corta una conexión. Con gente dentro, la sala aguanta 10 min sin la tele. Las salas se copian en `data/salas.json` cada 5 s: tras reiniciar el programa, todos vuelven solos (se pierde solo la partida a medias).

## Ideas / próximos pasos
- [ ] Más juegos. Los que inclinen el móvil o usen la cámara tienen que pasar por la página segura, como los duendes y los karts (`jumpToSecure` en `ar-pad.js`).
