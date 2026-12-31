// Pack global de Cine/Series (150) y Música (130) — 280 preguntas verificadas y únicas.
// Formato: [pregunta, [CORRECTA, falsa, falsa, falsa], curiosidad]

module.exports = {
  newPacks: {},
  extend: {
    cine: [
      // === CLÁSICOS DE HOLLYWOOD Y AÑOS 60-70 (15) ===
      [
        '¿En qué ciudad marroquí transcurre el clásico romántico protagonizado por Humphrey Bogart e Ingrid Bergman en 1942?',
        ['Casablanca', 'Marrakech', 'Tánger', 'Rabat'],
        'Pese a su título, la película se rodó casi por completo en los estudios Warner Bros. de California.',
      ],
      [
        '¿Qué actor dio vida al patriarca Vito Corleone en «El padrino» (1972)?',
        ['Marlon Brando', 'Al Pacino', 'Robert De Niro', 'Gene Hackman'],
        'Brando usó algodones en las mejillas durante la prueba de cámara y luego una prótesis dental para lograr esa mandíbula icónica.',
      ],
      [
        '¿Cómo se llama el inquietante alojamiento de carretera donde transcurre la famosa escena de la ducha en «Psicosis» (1960)?',
        ['Bates Motel', 'Hotel Overlook', 'Motel Cortez', 'Gran Hotel Budapest'],
        'Alfred Hitchcock compró todos los ejemplares que pudo de la novela original para que nadie destripara el giro final.',
      ],
      [
        '¿Cómo se llama la temperamental protagonista de «Lo que el viento se llevó» (1939)?',
        ['Scarlett O’Hara', 'Blanche DuBois', 'Holly Golightly', 'Melanie Hamilton'],
        'Vivien Leigh se impuso a más de 1.400 candidatas en uno de los castings más famosos de la historia de Hollywood.',
      ],
      [
        'En la película «El mago de Oz» de 1939, ¿de qué material y color son los zapatos mágicos de Dorothy?',
        ['Rubí (rojos)', 'Plata (plateados)', 'Cristal (transparentes)', 'Esmeralda (verdes)'],
        'En la novela de 1900 eran plateados, pero el estudio los cambió a rojo rubí para lucir el recién estrenado Technicolor.',
      ],
      [
        '¿Qué bailarín y actor protagoniza la mítica escena bajo el diluvio en «Cantando bajo la lluvia» (1952)?',
        ['Gene Kelly', 'Fred Astaire', 'Frank Sinatra', 'Bing Crosby'],
        'Kelly rodó esa escena con casi 39 grados de fiebre y la clavó en muy pocas tomas.',
      ],
      [
        '¿Cuál es la enigmática última palabra que pronuncia el magnate Charles Foster Kane en «Ciudadano Kane» (1941)?',
        ['Rosebud', 'Xanadú', 'Evermore', 'El Dorado'],
        'Orson Welles dirigió, coescribió y protagonizó esta obra maestra con tan solo 25 años.',
      ],
      [
        '¿Cómo se llama la computadora inteligente de ojo rojo que se rebela en «2001: Una odisea del espacio»?',
        ['HAL 9000', 'Skynet', 'JARVIS', 'GLaDOS'],
        'Como curiosidad, cada letra de HAL precede en el alfabeto inglés a las de IBM, aunque Kubrick y Clarke dijeron que fue casualidad.',
      ],
      [
        '¿En qué hotel aislado por la nieve enloquecía Jack Torrance en «El resplandor» (1980)?',
        ['Hotel Overlook', 'Hotel Cecil', 'Hotel Stanley', 'Hotel Continental'],
        'Stanley Kubrick llegó a repetir la escena de la puerta y el bate de béisbol más de cien veces.',
      ],
      [
        '¿Quién dirigió las películas de culto «La naranja mecánica», «El resplandor» y «La chaqueta metálica»?',
        ['Stanley Kubrick', 'Martin Scorsese', 'Ridley Scott', 'Brian De Palma'],
        'Kubrick era tan perfeccionista que construyó decorados completos y diseñó lentes especiales de la NASA para rodar con luz de velas.',
      ],
      [
        '¿Qué actriz interpreta a la teniente Ellen Ripley en «Alien, el octavo pasajero» (1979)?',
        ['Sigourney Weaver', 'Jamie Lee Curtis', 'Linda Hamilton', 'Meryl Streep'],
        'En el guion original el personaje de Ripley estaba escrito sin género definido, y el papel convirtió a Weaver en un icono de la ciencia ficción.',
      ],
      [
        '¿En qué ciudad estadounidense entrena Rocky Balboa subiendo corriendo las escaleras del Museo de Arte?',
        ['Filadelfia', 'Chicago', 'Boston', 'Detroit'],
        'Hoy existe una estatua de bronce de Rocky al pie de esas escaleras y miles de turistas imitan su salto cada año.',
      ],
      [
        '¿Cómo se llamaba el barco de Quint en el que salen a cazar al escualo gigante de «Tiburón» (1975)?',
        ['Orca', 'Pequod', 'Nautilus', 'Perla Negra'],
        'El tiburón mecánico llamado Bruce fallaba tanto durante el rodaje que Spielberg tuvo que mostrarlo muy poco, aumentando el suspense.',
      ],
      [
        '¿Qué clásico del terror de 1973 cuenta la posesión demoníaca de una niña de 12 años llamada Regan?',
        ['El exorcista', 'La profecía', 'Poltergeist', 'La semilla del diablo'],
        'Fue la primera película de terror nominada al Óscar a Mejor Película y causó desmayos reales en los cines de la época.',
      ],
      [
        '¿Qué actriz inmortalizó el vestido negro y el desayuno frente a Tiffany’s en «Desayuno con diamantes» (1961)?',
        ['Audrey Hepburn', 'Grace Kelly', 'Marilyn Monroe', 'Elizabeth Taylor'],
        'Truman Capote quería originalmente a Marilyn Monroe para el papel de Holly Golightly, pero Hepburn lo hizo eterno.',
      ],

      // === BLOCKBUSTERS Y CLÁSICOS DE CULTO DE LOS 80 Y 90 (22) ===
      [
        '¿Cómo se llama el famoso coche blanco con sirena que conducen los protagonistas de «Cazafantasmas» (1984)?',
        ['Ecto-1', 'KITT', 'DeLorean', 'General Lee'],
        'Era un Cadillac Miller-Meteor de 1959 diseñado originalmente como ambulancia y coche fúnebre.',
      ],
      [
        '¿Qué legendario pirata escondió el tesoro que buscan los chicos de «Los Goonies» (1985)?',
        ['Willy el Tuerto', 'Barbanegra', 'El Capitán Flint', 'Davy Jones'],
        'El barco pirata era real a escala completa y el director no dejó que los niños actores lo vieran antes de rodar su reacción.',
      ],
      [
        '¿Qué espadachín español de «La princesa prometida» (1987) repite «Tú mataste a mi padre, prepárate a morir»?',
        ['Íñigo Montoya', 'Diego de la Vega', 'Don Quijote', 'El Capitán Alatriste'],
        'Mandy Patinkin contó que dedicó su interpretación a su propio padre, fallecido de cáncer poco antes del rodaje.',
      ],
      [
        '¿Qué película juvenil de 1985 dirigida por John Hughes encierra a un grupo de estudiantes muy distintos un sábado castigados en la biblioteca?',
        ['El club de los cinco', 'Todo en un día', 'Cuenta conmigo', 'Rebeldes'],
        'Su canción final, «Don’t You (Forget About Me)» de Simple Minds, es uno de los mayores himnos ochenteros del cine.',
      ],
      [
        '¿Cómo se llaman los androides casi idénticos a los humanos que caza Rick Deckard en «Blade Runner» (1982)?',
        ['Replicantes', 'Sintéticos', 'Cyborgs', 'Anfitriones'],
        'El monólogo final de «Lágrimas en la lluvia» fue improvisado en parte por el propio Rutger Hauer la noche anterior.',
      ],
      [
        '¿Cómo se llama el rascacielos de Los Ángeles donde John McClane se enfrenta a Hans Gruber en «Jungla de cristal»?',
        ['Nakatomi Plaza', 'Torre Stark', 'Edificio Chrysler', 'Torre Tyrell'],
        'Cada diciembre resurge el eterno debate cinéfilo de si «Jungla de cristal» cuenta oficialmente como película de Navidad.',
      ],
      [
        '¿Qué actor ganó el Óscar a Mejor Actor por «El silencio de los corderos» apareciendo solo unos 16 minutos en pantalla?',
        ['Anthony Hopkins', 'Jack Nicholson', 'Gary Oldman', 'Kevin Spacey'],
        'Es una de las tres únicas películas en la historia que ganaron los cinco Óscar principales en la misma gala.',
      ],
      [
        '¿Qué pareja de «Pulp Fiction» (1994) protagoniza el mítico concurso de baile twist en el restaurante Jack Rabbit Slim’s?',
        ['Vincent Vega y Mia Wallace', 'Jules Winnfield y Fabienne', 'Butch Coolidge y Mia Wallace', 'Marsellus y Jody'],
        'John Travolta y Uma Thurman se inspiraron en el baile de «Ocho y medio» de Fellini y en «Los Aristogatos».',
      ],
      [
        '¿En qué prisión ficticia cumple condena Andy Dufresne en «Cadena perpetua» (1994)?',
        ['Shawshank', 'Alcatraz', 'Fox River', 'Cold Mountain'],
        'Aunque pasó sin hacer ruido por taquilla en 1994, lleva años ocupando el número 1 en el ranking histórico de IMDb.',
      ],
      [
        '¿Cómo se llama el carismático y caótico fabricante de jabón que interpreta Brad Pitt en «El club de la lucha» (1999)?',
        ['Tyler Durden', 'Patrick Bateman', 'Travis Bickle', 'Alex DeLarge'],
        'Su primera regla («No se habla del Club de la Lucha») se convirtió en una de las citas cinematográficas más repetidas de los años 90.',
      ],
      [
        '¿Qué director de origen indio firmó el inolvidable giro final de «El sexto sentido» (1999)?',
        ['M. Night Shyamalan', 'Christopher Nolan', 'David Fincher', 'Denis Villeneuve'],
        'A lo largo de toda la película, los objetos rojos avisan al espectador de que hay algo del más allá cerca.',
      ],
      [
        '¿En qué película de 1998 Jim Carrey descubre que toda su vida ha sido un gigantesco programa de televisión en directo?',
        ['El show de Truman', 'La máscara', '¡Olvídate de mí!', 'Mentiroso compulsivo'],
        'La película incluso inspiró el nombre de un fenómeno psicológico real llamado el «delirio de Truman».',
      ],
      [
        '¿Qué dúo de actores protagonizó la icónica comedia romántica «Pretty Woman» (1990)?',
        ['Julia Roberts y Richard Gere', 'Meg Ryan y Tom Hanks', 'Sandra Bullock y Keanu Reeves', 'Demi Moore y Patrick Swayze'],
        'La risa de Julia Roberts cuando Gere cierra de golpe la caja del collar fue totalmente espontánea y decidieron dejarla en el montaje.',
      ],
      [
        '¿Qué actividad artesanal se convirtió en una de las escenas más románticas del cine gracias a «Ghost» (1990)?',
        ['Modelar barro en un torno de alfarero', 'Pintar un retrato al óleo', 'Tocar el piano a cuatro manos', 'Tejer en un telar antiguo'],
        'La escena suena al ritmo de «Unchained Melody» de The Righteous Brothers y ha sido parodiada en cientos de series.',
      ],
      [
        '¿Cómo se llama el dispositivo con flash luminoso que borra la memoria a los testigos en «Men in Black»?',
        ['Neuralizador', 'Desmemorizador', 'Flasher', 'Borrador cuántico'],
        'Por eso los agentes siempre se ponen sus icónicas gafas de sol negras antes de pulsar el botón.',
      ],
      [
        '¿Qué playa de Normandía recrea la impactante secuencia inicial de «Salvar al soldado Ryan» (1998)?',
        ['Playa de Omaha', 'Playa de Utah', 'Playa de Gold', 'Playa de Juno'],
        'El desembarco inicial duró casi un mes de rodaje en Irlanda y está considerado uno de los fragmentos bélicos más realistas del cine.',
      ],
      [
        '¿Qué actor y director italiano subió por encima de las butacas al ganar el Óscar por «La vida es bella» (1997)?',
        ['Roberto Benigni', 'Paolo Sorrentino', 'Giuseppe Tornatore', 'Matteo Garrone'],
        'Sophia Loren gritó «¡Roberto!» al abrir el sobre y Benigni hizo historia ganando también el Óscar a Mejor Actor.',
      ],
      [
        '¿Qué macabro concepto inspira los crímenes que investigan Brad Pitt y Morgan Freeman en «Seven» (1995)?',
        ['Los siete pecados capitales', 'Los doce signos del zodiaco', 'Las diez plagas de Egipto', 'Los siete mares'],
        'El clímax del desierto con la caja de cartón es una de las escenas más recordadas del thriller de los años 90.',
      ],
      [
        '¿A qué héroe escocés del siglo XIII interpreta Mel Gibson en «Braveheart» (1995)?',
        ['William Wallace', 'Robert the Bruce', 'Rob Roy', 'Macbeth'],
        'Aunque es un clásico épico ganador de cinco Óscar, los historiadores recuerdan que los escoceses aún no usaban faldas escocesas en aquella época.',
      ],
      [
        '¿Qué famosa lección de tareas domésticas enseña el señor Miyagi a Daniel LaRusso en «Karate Kid» (1984)?',
        ['«Dar cera, pulir cera»', '«Barrer lento, barrer rápido»', '«Cortar leña, apilar leña»', '«Subir escalón, bajar escalón»'],
        'Sin darse cuenta, Daniel estaba interiorizando la memoria muscular de los bloqueos defensivos del kárate.',
      ],
      [
        '¿En qué película de 1987 pronuncia Patrick Swayze la célebre frase «Nadie pone a Baby en un rincón»?',
        ['Dirty Dancing', 'Footloose', 'Flashdance', 'Fama'],
        'El tema final «(I’ve Had) The Time of My Life» ganó el Óscar y convirtió ese salto final en un clásico de bodas y pistas de baile.',
      ],
      [
        'En «E. T., el extraterrestre» (1982), ¿qué golosina usa Elliott para atraer al pequeño visitante espacial hasta su casa?',
        ['Caramelos Reese’s Pieces', 'Ositos de gominola', 'Nubes de azúcar', 'Regaliz rojo'],
        'Mars rechazó prestar los M&M’s para la película y las ventas de Reese’s Pieces se dispararon más de un 60 % tras el estreno.',
      ],

      // === BLOCKBUSTERS Y CINE MODERNO (2000-2020s) (20) ===
      [
        '¿Cómo se llama el general hispano convertido en esclavo que interpreta Russell Crowe en «Gladiator» (2000)?',
        ['Máximo Décimo Meridio', 'Espartaco', 'Marco Aurelio', 'Cómodo'],
        'Su discurso de venganza en la arena del Coliseo es una de las escenas más citadas del cine del siglo XXI.',
      ],
      [
        '¿A qué polémico corredor de bolsa real interpreta Leonardo DiCaprio en «El lobo de Wall Street» (2013)?',
        ['Jordan Belfort', 'Gordon Gekko', 'Bernie Madoff', 'Patrick Bateman'],
        'La película rompió el récord Guinness de palabras malsonantes en una película de ficción comercial.',
      ],
      [
        '¿Qué actriz dio vida a la guerrera Imperator Furiosa en «Mad Max: Furia en la carretera» (2015)?',
        ['Charlize Theron', 'Emily Blunt', 'Scarlett Johansson', 'Margot Robbie'],
        'Más del 80 % de los efectos visuales de persecuciones y explosiones de la película fueron reales, sin abuso de CGI.',
      ],
      [
        '¿Qué musical de 2016 protagonizado por Emma Stone y Ryan Gosling protagonizó el mayor error de sobres en la historia de los Óscar?',
        ['La La Land', 'El gran showman', 'Los Miserables', 'Tick, Tick… Boom!'],
        'Ya estaban dando las gracias en el escenario cuando anunciaron que la verdadera ganadora a Mejor Película era «Moonlight».',
      ],
      [
        '¿Qué instrumento toca el obsesivo estudiante de música de «Whiplash» (2014) frente al implacable profesor Fletcher?',
        ['La batería', 'El trombón', 'El piano', 'El saxofón'],
        'Miles Teller tocaba la batería desde los 15 años y muchas de las tomas musicales las interpretó él mismo.',
      ],
      [
        '¿Cómo se llama el planeta desértico de «Dune» donde se extrae la valiosa especia rodeado de gusanos gigantes?',
        ['Arrakis', 'Caladan', 'Tatooine', 'Krypton'],
        'Frank Herbert se inspiró en las dunas costeras de Oregón para crear la ecología de este universo de ciencia ficción.',
      ],
      [
        '¿Qué película sobre una lavandería y el multiverso arrasó en los Óscar de 2023 dando la estatuilla a Michelle Yeoh?',
        ['Todo a la vez en todas partes', 'Almas en pena de Inisherin', 'Tár', 'Los Fabelman'],
        'Michelle Yeoh se convirtió en la primera mujer asiática en ganar el Óscar a Mejor Actriz protagonista.',
      ],
      [
        '¿Qué actor ganó el Óscar en 2020 por su inquietante interpretación de Arthur Fleck en «Joker»?',
        ['Joaquin Phoenix', 'Jared Leto', 'Christian Bale', 'Robert Pattinson'],
        'Phoenix perdió más de 20 kilos y estudió grabaciones reales de personas con risa patológica para preparar el papel.',
      ],
      [
        '¿Con qué película dirigida por Alejandro González Iñárritu ganó por fin Leonardo DiCaprio su primer Óscar?',
        ['El renacido', 'El aviador', 'Origen', 'Shutter Island'],
        'El rodaje en Canadá y la Patagonia argentina fue tan extremo que solo grababan con luz natural a temperaturas bajo cero.',
      ],
      [
        'En «Origen» (Inception), ¿qué objeto usa el personaje de Dom Cobb como tótem para comprobar si está soñando?',
        ['Una peonza metálica', 'Un dado trucado', 'Una ficha de ajedrez', 'Un reloj de bolsillo'],
        'El plano final que se corta justo cuando la peonza parece tambalearse sigue generando teorías años después.',
      ],
      [
        '¿En qué famoso barrio de París trabaja de camarera la soñadora protagonista de «Amélie» (2001)?',
        ['Montmartre', 'Le Marais', 'La Défense', 'Barrio Latino'],
        'El Café des Deux Moulins existe de verdad y sigue recibiendo a diario a fans que piden la crème brûlée.',
      ],
      [
        '¿Qué actor se convirtió en el ganador más joven del Óscar a Mejor Actor protagonista por «El pianista» (2002)?',
        ['Adrien Brody', 'Timothée Chalamet', 'Eddie Redmayne', 'Rami Malek'],
        'Tenía 29 años cuando ganó la estatuilla y aprendió a tocar fragmentos de Chopin al piano para el rodaje.',
      ],
      [
        '¿En qué famoso concurso televisivo participa Jamal Malik en la película «Slumdog Millionaire» (2008)?',
        ['¿Quién quiere ser millonario?', 'Pasapalabra', 'La ruleta de la suerte', 'Jeopardy!'],
        'Cada pregunta del concurso se conecta con un episodio real de la dura infancia del protagonista en Bombay.',
      ],
      [
        '¿Cuál es el apodo de piloto de combate de Pete Mitchell, el personaje de Tom Cruise en «Top Gun»?',
        ['Maverick', 'Iceman', 'Goose', 'Rooster'],
        'Para la secuela de 2022, los actores tuvieron que superar un entrenamiento real de vuelo con fuerzas G dentro de cazas F/A-18.',
      ],
      [
        '¿Qué trágico suceso saca de su retiro al letal exasesino a sueldo John Wick en la primera película de la saga?',
        ['Matan al cachorro que le dejó su esposa', 'Secuestran a su hermano pequeño', 'Le roban una fortuna del banco', 'Destruyen el Hotel Continental'],
        'Lo que empezó como una película de acción de presupuesto medio acabó convirtiéndose en una franquicia multimillonaria.',
      ],
      [
        '¿Cómo se llama el excéntrico detective interpretado por Daniel Craig en «Puñales por la espalda» (Knives Out)?',
        ['Benoit Blanc', 'Hércules Poirot', 'Auguste Dupin', 'Philip Marlowe'],
        'Rian Johnson bautizó la franquicia en homenaje a los misterios clásicos de Agatha Christie con un toque moderno.',
      ],
      [
        '¿Qué director estadounidense es famoso por su obsesión por la simetría y los colores pastel en «El gran hotel Budapest»?',
        ['Wes Anderson', 'Tim Burton', 'Taika Waititi', 'Spike Jonze'],
        'En esa película incluso cambia tres veces el formato de pantalla según la década en la que transcurre la narración.',
      ],
      [
        '¿Qué actor irlandés ganó el Óscar a Mejor Actor en 2024 por dar vida al físico teórico en «Oppenheimer»?',
        ['Cillian Murphy', 'Colin Farrell', 'Barry Keoghan', 'Paul Mescal'],
        'Era su sexta colaboración con Christopher Nolan, pero la primera vez que protagonizaba una de sus películas.',
      ],
      [
        '¿Qué película de terror social de 2017 dio a Jordan Peele el Óscar a Mejor Guion Original?',
        ['Déjame salir (Get Out)', 'Nosotros', 'Midsommar', 'Hereditary'],
        'Fue un debut cinematográfico histórico: costó unos 4,5 millones de dólares y recaudó más de 255 millones en todo el mundo.',
      ],
      [
        '¿Qué película dirigida por Sean Baker sobre una bailarina de Brooklyn ganó la Palma de Oro y el Óscar a Mejor Película en 2025?',
        ['Anora', 'The Brutalist', 'Cónclave', 'Emilia Pérez'],
        'Sean Baker batió un récord al ganar cuatro Óscar personales en una misma noche por dirección, guion, montaje y película.',
      ],

      // === PIXAR Y ANIMACIÓN DISNEY (18) ===
      [
        '¿Cómo se llama la moderna robot blanca de la que se enamora el pequeño compactador de basura «WALL-E»?',
        ['EVA', 'R2-D2', 'Siri', 'Nora'],
        'Los primeros 35 minutos de «WALL-E» prácticamente no tienen diálogos humanos y funcionan como cine mudo clásico.',
      ],
      [
        '¿Qué diseñadora de trajes de superhéroes de «Los Increíbles» repite la regla tajante de «¡Sin capas!»?',
        ['Edna Moda', 'Mirage', 'Helen Parr', 'Violeta'],
        'En la versión original en inglés, la voz de Edna Moda la puso el propio director de la película, Brad Bird.',
      ],
      [
        '¿Qué profesión sueña con ejercer a tiempo completo Joe Gardner, el protagonista de «Soul» (Pixar)?',
        ['Pianista de jazz', 'Director de orquesta', 'Chef pastelero', 'Pintor muralista'],
        'Jon Batiste compuso la música de jazz de la película y sus manos reales sirvieron de referencia para animar el piano.',
      ],
      [
        '¿Qué famoso lema grita Buzz Lightyear al lanzarse a volar en «Toy Story»?',
        ['«¡Hasta el infinito y más allá!»', '«¡A toda velocidad, galaxia!»', '«¡Por las estrellas y el honor!»', '«¡Despegue hacia el mañana!»'],
        'Su nombre es un homenaje directo a Buzz Aldrin, el segundo ser humano en pisar la Luna.',
      ],
      [
        '¿En qué pueblo costero ficticio de la Riviera italiana transcurre la película de Pixar «Luca» (2021)?',
        ['Portorosso', 'Cinque Terre', 'Amalfi', 'Bellagio'],
        'Su nombre es un guiño cariñoso a «Porco Rosso», uno de los grandes clásicos de Hayao Miyazaki.',
      ],
      [
        '¿Qué dos simpáticos animales adoptan a Simba en la selva al ritmo de «Hakuna Matata» en «El rey león»?',
        ['Un suricato y un facóquero', 'Un lémur y un jabalí', 'Un mono y un hipopótamo', 'Una hiena y un avestruz'],
        'Timón y Pumba popularizaron esa expresión suajili que significa literalmente «no hay problema».',
      ],
      [
        '¿En qué objeto doméstico se ha transformado el encantador maître Lumière en «La bella y la bestia»?',
        ['Un candelabro', 'Un reloj de péndulo', 'Una tetera', 'Un perchero'],
        'En 1991 «La bella y la bestia» fue la primera película de animación nominada al Óscar a Mejor Película.',
      ],
      [
        '¿Cuál fue el primer largometraje animado estrenado por los estudios Walt Disney en 1937?',
        ['Blancanieves y los siete enanitos', 'Pinocho', 'Fantasía', 'Dumbo'],
        'En los Óscar le entregaron a Walt Disney una estatuilla de tamaño normal acompañada de siete estatuillas en miniatura.',
      ],
      [
        '¿Cómo se llama el anciano carpintero que talla en madera al muñeco protagonista de «Pinocho»?',
        ['Geppetto', 'Strómboli', 'Maurice', 'Fígaro'],
        'En el cuento original de Carlo Collodi (1883) y en el clásico de Disney de 1940, su mayor deseo ante la estrella azul es que el muñeco cobre vida.',
      ],
      [
        '¿Qué rasgo físico permite volar al pequeño elefante protagonista de «Dumbo» (1941)?',
        ['Sus enormes orejas', 'Su trompa mágica', 'Unas plumas encantadas', 'Una capa de circo'],
        'Con apenas 64 minutos de duración, es uno de los largometrajes clásicos más cortos de Disney.',
      ],
      [
        '¿A qué pirata le tiene pánico un cocodrilo que hace tic-tac tras haberse tragado un reloj despertador?',
        ['El Capitán Garfio', 'Long John Silver', 'Barbanegra', 'El Capitán Barbossa'],
        'En la tradición teatral de «Peter Pan», el actor que interpreta al señor Darling suele interpretar también al Capitán Garfio.',
      ],
      [
        '¿Qué villana de Disney está obsesionada con hacerse un abrigo con pieles de cachorros de dálmata?',
        ['Cruella de Vil', 'Maléfica', 'Madre Gothel', 'Lady Tremaine'],
        'Su nombre en inglés es un juego de palabras muy transparente entre «cruel» y «devil» (diablo).',
      ],
      [
        '¿Qué malvada hada maldice a la princesa Aurora por no haber sido invitada a su bautizo en «La bella durmiente»?',
        ['Maléfica', 'Úrsula', 'La Reina Malvada', 'Yzma'],
        'La película se inspiró visualmente en tapices medievales y el castillo sirvió de modelo para el icono de Disneyland.',
      ],
      [
        '¿Cómo se llama el sarcástico dios del Inframundo con pelo de fuego azul en «Hércules» (1997)?',
        ['Hades', 'Ares', 'Poseidón', 'Zeus'],
        'James Woods improvisó tantas líneas rápidas y ácidas en la grabación que reescribieron el personaje a su medida.',
      ],
      [
        '¿Qué semidiós polinesio con anzuelo mágico y tatuajes animados acompaña a la protagonista de «Vaiana» (Moana)?',
        ['Maui', 'Tui', 'Tamatoa', 'Kuzco'],
        'En Europa la película se tituló «Vaiana» en lugar de «Moana» por derechos de marca registrados previamente.',
      ],
      [
        '¿Qué animal es Flash, el desesperantemente lento funcionario de tráfico en «Zootrópolis» (2016)?',
        ['Un perezoso', 'Una tortuga', 'Un caracol', 'Un koala'],
        'El tráiler con la escena del chiste del camello en la oficina de tráfico se volvió viral en todo el mundo antes del estreno.',
      ],
      [
        '¿Qué pequeño animal verde es el inseparable compañero de Rapunzel en «Enredados» (2010)?',
        ['Un camaleón llamado Pascal', 'Una rana llamada Tiana', 'Una iguana llamada Max', 'Un loro llamado Iago'],
        'Animar los más de 20 metros de melena dorada de Rapunzel obligó a Disney a desarrollar un software específico para el pelo.',
      ],
      [
        '¿Cómo se llama el villano hermano de Mufasa que usurpa el trono en «El rey león»?',
        ['Scar', 'Zazu', 'Kovu', 'Shenzi'],
        'Jeremy Irons le dio voz en inglés y la historia bebe directamente de la tragedia «Hamlet» de Shakespeare.',
      ],

      // === STUDIO GHIBLI Y ANIME CLÁSICO (12) ===
      [
        '¿Qué surrealista criatura con faros por ojos transporta a las niñas por el bosque en «Mi vecino Totoro»?',
        ['El Gatobús', 'El Tren Fantasma', 'El Perrovolador', 'El Dragón Blanco'],
        'Totoro es hoy el logotipo oficial de Studio Ghibli y uno de los personajes más queridos de Japón.',
      ],
      [
        '¿Cómo se llama el travieso demonio de fuego que mantiene en marcha «El castillo ambulante»?',
        ['Calcifer', 'Jiji', 'Ponyo', 'Haku'],
        'Está inspirado en la novela homónima de la escritora británica Diana Wynne Jones.',
      ],
      [
        '¿Qué película de Hayao Miyazaki de 1997 enfrenta la industrialización de la Ciudad de Hierro con los dioses del bosque y una joven criada por lobos?',
        ['La princesa Mononoke', 'Nausicaä del Valle del Viento', 'Ponyo en el acantilado', 'El viento se levanta'],
        'Batió récords de taquilla en Japón y fue la primera cinta de animación en ganar el Premio de la Academia Japonesa a Mejor Película.',
      ],
      [
        '¿Qué desgarradora película de Studio Ghibli de 1988, dirigida por Isao Takahata, sigue a dos hermanos durante la Segunda Guerra Mundial?',
        ['La tumba de las luciérnagas', 'Porco Rosso', 'Susurros del corazón', 'Recuerdos del ayer'],
        'Curiosamente se estrenó en Japón en sesión doble junto a «Mi vecino Totoro», ofreciendo un contraste emocional inolvidable.',
      ],
      [
        '¿En qué metrópoli futurista se desarrolla el clásico ciberpunk de anime «Akira» (1988)?',
        ['Neo-Tokio', 'Ciudad Gótica', 'Midgar', 'Mega-City One'],
        'El derrape lateral de la moto roja de Kaneda es uno de los planos más homenajeados en toda la historia del cine y la animación.',
      ],
      [
        '¿Qué exitosa película de anime de Makoto Shinkai (2016) cuenta la historia de dos adolescentes que intercambian sus cuerpos mientras se acerca un cometa?',
        ['Your Name (Kimi no Na wa)', 'El tiempo contigo', 'Suzume', 'Una voz silenciosa'],
        'Arrasó en todo el planeta y revitalizó el turismo hacia los pueblos rurales japoneses que inspiraron sus paisajes.',
      ],
      [
        '¿Cómo se llama el gigantesco dragón verde que aparece al reunir las siete Bolas de Dragón en «Dragon Ball»?',
        ['Shenron', 'Porunga', 'Kaido', 'Rayquaza'],
        'El manga creado por Akira Toriyama en 1984 se inspiró libremente en la novela clásica china «Viaje al Oeste».',
      ],
      [
        '¿Qué prenda icónica hereda Monkey D. Luffy de Shanks y da nombre a su tripulación pirata en «One Piece»?',
        ['Un sombrero de paja', 'Un pañuelo rojo', 'Una capa negra', 'Un parche dorado'],
        'Eiichiro Oda ostenta el récord Guinness por el mayor número de copias publicadas de un cómic creado por un solo autor.',
      ],
      [
        '¿Cómo se llama el título del líder ninja que Naruto Uzumaki sueña con alcanzar en su aldea?',
        ['Hokage', 'Shogun', 'Sensei', 'Kazekage'],
        'Su comida favorita, el ramen de Ichiraku, se convirtió en un símbolo tan popular que existen réplicas del local en Japón.',
      ],
      [
        '¿Cómo se llama el dios de la muerte (shinigami) amante de las manzanas que acompaña a Light Yagami en «Death Note»?',
        ['Ryuk', 'Rem', 'L', 'Misa'],
        'La premisa del cuaderno en el que basta escribir un nombre y conocer un rostro dio pie a uno de los duelos mentales más célebres del anime.',
      ],
      [
        '¿En qué célebre serie de anime la humanidad sobrevive refugiada tras tres gigantescas murallas frente a colosos devoradores?',
        ['Ataque a los titanes', 'Fullmetal Alchemist', 'Demon Slayer', 'Jujutsu Kaisen'],
        'El autor Hajime Isayama se inspiró en la ciudad alemana medieval de Nördlingen para diseñar la arquitectura amurallada.',
      ],
      [
        '¿Cómo se llama el atormentado adolescente obligado a pilotar la unidad biomecánica EVA-01 en «Neon Genesis Evangelion»?',
        ['Shinji Ikari', 'Spike Spiegel', 'Edward Elric', 'Ichigo Kurosaki'],
        'Su opening «A Cruel Angel’s Thesis» sigue siendo una de las canciones más cantadas en los karaokes de Japón.',
      ],

      // === MARVEL Y DC (12) ===
      [
        '¿De qué metal ficticio ultrarresistente está fabricado el icónico escudo del Capitán América?',
        ['Vibranium', 'Adamantium', 'Uru', 'Mithril'],
        'En los cómics y el cine de Marvel, el vibranium absorbe las vibraciones y procede casi en exclusiva de Wakanda.',
      ],
      [
        '¿Cómo se llama el martillo encantado de Thor que solo pueden levantar quienes sean dignos?',
        ['Mjölnir', 'Stormbreaker', 'Excalibur', 'Gungnir'],
        'En la mitología nórdica original también recibe ese nombre, que significa aproximadamente «triturador».',
      ],
      [
        '¿Cuál es el nombre de la nación africana tecnológicamente avanzada que gobierna «Black Panther»?',
        ['Wakanda', 'Genosha', 'Sokovia', 'Latveria'],
        '«Black Panther» (2018) fue la primera película de superhéroes de la historia nominada al Óscar a Mejor Película.',
      ],
      [
        '¿Qué personaje de «Guardianes de la Galaxia» tiene un vocabulario limitado casi por completo a tres palabras sobre su nombre?',
        ['Groot', 'Rocket', 'Drax', 'Mantis'],
        'Vin Diesel grabó la frase «Yo soy Groot» en más de una docena de idiomas distintos para las versiones internacionales.',
      ],
      [
        '¿Qué brillante profesión médica ejercía Stephen Strange antes del accidente que lo convirtió en «Doctor Strange»?',
        ['Neurocirujano', 'Cardiólogo', 'Psiquiatra', 'Pediatra'],
        'Precisamente la pérdida de precisión en sus manos le llevó a buscar una curación mística en Kamar-Taj.',
      ],
      [
        '¿Qué actor interpreta al irreverente mercenario «Deadpool», famoso por hablar directamente a la cámara?',
        ['Ryan Reynolds', 'Chris Pratt', 'Paul Rudd', 'Andrew Garfield'],
        'La película casi nunca se rueda hasta que se filtró en internet un metraje de prueba que desató el entusiasmo de los fans.',
      ],
      [
        '¿Cómo se llama el periódico de Metrópolis en el que trabaja Clark Kent, la identidad secreta de Superman?',
        ['Daily Planet', 'Daily Bugle', 'Gotham Gazette', 'New York Bulletin'],
        'El Daily Bugle pertenece en cambio a Marvel, donde Peter Parker vende fotos de Spider-Man a J. Jonah Jameson.',
      ],
      [
        '¿Qué actor ganó un Óscar póstumo por su legendaria interpretación del Joker en «El caballero oscuro» (2008)?',
        ['Heath Ledger', 'Jack Nicholson', 'Cesar Romero', 'Mark Hamill'],
        'Ledger se encerró semanas en una habitación de hotel escribiendo un diario como el Joker para construir su voz y sus tics.',
      ],
      [
        '¿Cómo se llama el joven protagonista de «Spider-Man: Un nuevo universo» (2018)?',
        ['Miles Morales', 'Peter Parker', 'Miguel O’Hara', 'Ben Reilly'],
        'La película revolucionó la animación comercial imitando el estilo de cómic impreso con puntos de semitono y onomatopeyas.',
      ],
      [
        '¿Qué metal indestructible recubre el esqueleto y las garras de Lobezno (Wolverine)?',
        ['Adamantium', 'Vibranium', 'Titanio', 'Kriptonita'],
        'Hugh Jackman ha interpretado al personaje durante más de dos décadas, logrando un récord Guinness en el cine de superhéroes.',
      ],
      [
        '¿Qué actor británico encarna al carismático dios del engaño Loki en el Universo Cinematográfico de Marvel?',
        ['Tom Hiddleston', 'Benedict Cumberbatch', 'Idris Elba', 'Jude Law'],
        'Curiosamente, Hiddleston hizo originalmente la audición para el papel de Thor antes de que le ofrecieran ser su hermano.',
      ],
      [
        '¿Cómo se llama el fiel mayordomo que cría y aconseja a Bruce Wayne en las películas de Batman?',
        ['Alfred Pennyworth', 'Jarvis', 'Lucius Fox', 'James Gordon'],
        'Michael Caine, Jeremy Irons y Andy Serkis son algunos de los grandes actores británicos que le han dado vida en el cine.',
      ],

      // === STAR WARS, EL SEÑOR DE LOS ANILLOS Y HARRY POTTER (18) ===
      [
        '¿En qué planeta pantanoso vive exiliado el Maestro Yoda cuando entrena a Luke Skywalker en «El Imperio contraataca»?',
        ['Dagobah', 'Endor', 'Hoth', 'Naboo'],
        'La marioneta original de Yoda fue manejada e interpretada por Frank Oz, también creador de la voz de la rana Gustavo.',
      ],
      [
        '¿Cómo se llama el nervioso droide dorado de protocolo de «Star Wars» que domina más de seis millones de formas de comunicación?',
        ['C-3PO', 'R2-D2', 'BB-8', 'K-2SO'],
        'Anthony Daniels es el único actor que ha aparecido en los nueve episodios principales de la saga Skywalker.',
      ],
      [
        '¿Cómo se llamaba la gigantesca estación espacial del Imperio capaz de destruir planetas enteros en «Star Wars»?',
        ['La Estrella de la Muerte', 'El Destructor Estelar', 'La Base Starkiller', 'El Halcón Milenario'],
        'A pesar de su poder colosal, tenía un diminuto conducto de ventilación térmica que resultó ser su talón de Aquiles.',
      ],
      [
        '¿Cómo se llama el desértico planeta de dos soles donde crecieron tanto Anakin como Luke Skywalker?',
        ['Tatooine', 'Coruscant', 'Mustafar', 'Jakku'],
        'George Lucas tomó su nombre de la ciudad tunecina de Tataouine, muy cerca de donde se rodaron las escenas en el desierto.',
      ],
      [
        '¿Cuál es el verdadero nombre de «Baby Yoda», la adorable criatura de la serie «The Mandalorian»?',
        ['Grogu', 'Yaddle', 'Ahsoka', 'Babu Frik'],
        'Durante toda la primera temporada su nombre se mantuvo en secreto total y solo lo llamaban «El Niño».',
      ],
      [
        '¿Qué actor dio vida por primera vez a Luke Skywalker en la trilogía original de «Star Wars»?',
        ['Mark Hamill', 'Harrison Ford', 'Ewan McGregor', 'Hayden Christensen'],
        'Además de Luke, Hamill es famosísimo por poner la mítica voz del Joker en las series y videojuegos de Batman.',
      ],
      [
        '¿Cómo se llama la criatura obsesionada con el Anillo Único que susurra siempre «Mi tesoro»?',
        ['Gollum', 'Saruman', 'Sauron', 'Bilbo'],
        'Andy Serkis marcó un antes y un después en el cine gracias a su interpretación mediante captura de movimiento.',
      ],
      [
        '¿En qué país rodó Peter Jackson íntegramente las trilogías de «El señor de los anillos» y «El hobbit»?',
        ['Nueva Zelanda', 'Irlanda', 'Escocia', 'Islandia'],
        'El set de Hobbiton se reconstruyó con materiales permanentes y hoy es una de las mayores atracciones turísticas del país.',
      ],
      [
        '¿Cuántos miembros salen originalmente de Rivendel formando la Comunidad del Anillo?',
        ['9', '7', '12', '5'],
        'Eran cuatro hobbits, dos hombres, un elfo, un enano y un mago para contrarrestar a los nueve Nazgûl de Sauron.',
      ],
      [
        '¿Cómo se llama el leal jardinero y mejor amigo de Frodo que lo acompaña hasta el mismísimo Mordor?',
        ['Samsagaz Gamyi (Sam)', 'Meriadoc Brandigamo', 'Peregrin Tuk', 'Bilbo Bolsón'],
        'El propio J. R. R. Tolkien escribió en sus cartas que consideraba a Sam el verdadero héroe de la historia.',
      ],
      [
        '¿Qué elfo arquero del Bosque Negro interpreta Orlando Bloom en «El señor de los anillos»?',
        ['Legolas', 'Elrond', 'Thranduil', 'Haldir'],
        'Salió de la escuela de arte dramático apenas dos días antes de enterarse de que había conseguido el papel.',
      ],
      [
        '¿En qué volcán de Mordor fue forjado el Anillo Único y debe ser arrojado para destruirlo?',
        ['El Monte del Destino', 'La Montaña Solitaria', 'Caradhras', 'Minas Tirith'],
        'En lengua élfica se llama Orodruin y su erupción final sella la caída definitiva de Sauron.',
      ],
      [
        '¿Cómo se llama el deporte aéreo sobre escobas que se juega en «Harry Potter» con una Snitch dorada?',
        ['Quidditch', 'Bludger', 'Broomball', 'Gobstones'],
        'Atrapar la Snitch dorada otorga 150 puntos y pone fin inmediatamente al partido.',
      ],
      [
        '¿Cuál es el nombre del temido mago tenebroso conocido como «El que no debe ser nombrado» en «Harry Potter»?',
        ['Lord Voldemort', 'Gellert Grindelwald', 'Lucius Malfoy', 'Severus Snape'],
        'Su verdadero nombre de nacimiento era Tom Marvolo Riddle, un anagrama de «I am Lord Voldemort».',
      ],
      [
        '¿Desde qué andén secreto de la estación londinense de King’s Cross sale el Expreso de Hogwarts?',
        ['Andén 9 y ¾', 'Andén 7 y ½', 'Andén 13', 'Andén 0'],
        'En la estación real de King’s Cross hay un carrito medio metido en la pared donde los fans hacen cola a diario para hacerse fotos.',
      ],
      [
        '¿Qué prenda de ropa libera al elfo doméstico Dobby de servir a la familia Malfoy en «Harry Potter»?',
        ['Un calcetín', 'Una bufanda', 'Un sombrero', 'Un guante'],
        'Harry esconde su calcetín dentro del diario de Tom Riddle para engañar a Lucius Malfoy y que se lo entregue a Dobby.',
      ],
      [
        '¿Qué famoso hechizo sirve para desarmar al oponente y se convierte en la firma personal de Harry Potter?',
        ['Expelliarmus', 'Wingardium Leviosa', 'Lumos', 'Alohomora'],
        'Mientras otros magos recurren a maldiciones oscuras, Harry usa este conjuro incluso en su duelo final contra Voldemort.',
      ],
      [
        '¿Quién es la escritora británica creadora de la saga literaria de «Harry Potter»?',
        ['J. K. Rowling', 'Suzanne Collins', 'Stephenie Meyer', 'Agatha Christie'],
        'Su primer libro fue rechazado por doce editoriales antes de que Bloomsbury aceptara publicarlo en 1997.',
      ],

      // === SERIES ICÓNICAS (21) ===
      [
        '¿Qué apodo científico elige Walter White como nombre en clave en el negocio criminal de «Breaking Bad»?',
        ['Heisenberg', 'Oppenheimer', 'Einstein', 'Schrödinger'],
        'Es un homenaje al físico alemán Werner Heisenberg, autor del principio de incertidumbre de la mecánica cuántica.',
      ],
      [
        '¿Cómo se llama el exitoso spin-off de «Breaking Bad» centrado en el astuto abogado Jimmy McGill?',
        ['Better Call Saul', 'El Camino', 'Los Pollos Hermanos', 'Albuquerque Nights'],
        'Muchos críticos la colocan al mismo nivel de calidad narrativa que la serie original.',
      ],
      [
        '¿Qué pegadiza canción sobre un felino maloliente canta Phoebe Buffay una y otra vez en «Friends»?',
        ['«Smelly Cat»', '«Angry Dog»', '«Crazy Bird»', '«Lonely Mouse»'],
        'Lisa Kudrow la interpretó incluso en directo años después durante un concierto junto a Taylor Swift.',
      ],
      [
        '¿Cuál es la profesión científica de Ross Geller en «Friends», de la que sus amigos siempre se burlan?',
        ['Paleontólogo', 'Astrónomo', 'Biólogo marino', 'Arqueólogo'],
        'A lo largo de las diez temporadas, Ross trabaja en un museo de historia natural y luego da clases en la universidad.',
      ],
      [
        '¿Cómo se llama el tranquilo pueblo de Indiana donde ocurren los fenómenos sobrenaturales de «Stranger Things»?',
        ['Hawkins', 'Derry', 'Twin Peaks', 'Sunnydale'],
        'La serie de los hermanos Duffer es una carta de amor al cine ochentero de Spielberg, Stephen King y John Carpenter.',
      ],
      [
        '¿Cómo llaman los chicos de «Stranger Things» a la oscura dimensión paralela habitada por el Demogorgon?',
        ['El Mundo del Revés', 'La Zona Fantasma', 'El Vacío Gris', 'El Inframundo'],
        'El nombre de los monstruos de la serie lo sacan directamente de sus partidas del juego de rol «Dungeons & Dragons».',
      ],
      [
        '¿Cuál es el famoso lema de la Casa Stark en «Juego de tronos»?',
        ['«Se acerca el invierno»', '«Fuego y sangre»', '«Oye mi rugido»', '«Un Lannister siempre paga sus deudas»'],
        'A diferencia de otras casas que presumen de gloria, el lema de los Stark es una advertencia solemne.',
      ],
      [
        '¿Qué personaje de «Juego de tronos» recibe el título de «Madre de Dragones»?',
        ['Daenerys Targaryen', 'Cersei Lannister', 'Sansa Stark', 'Arya Stark'],
        'Sus tres dragones se llaman Drogon, Rhaegal y Viserion en recuerdo de su marido y sus hermanos.',
      ],
      [
        '¿Cómo se llama la modesta empresa de venta de papel de Scranton donde transcurre la versión estadounidense de «The Office»?',
        ['Dunder Mifflin', 'Wernham Hogg', 'Sterling Cooper', 'Initech'],
        'La ciudad real de Scranton, en Pensilvania, acoge cada año a miles de fans que visitan los locales citados en la serie.',
      ],
      [
        '¿Qué actor interpreta al inolvidable e incómodo jefe regional Michael Scott en «The Office»?',
        ['Steve Carell', 'Ricky Gervais', 'Rainn Wilson', 'John Krasinski'],
        'Muchos de los momentos más vergonzosos y geniales de la serie nacieron de la improvisación del reparto.',
      ],
      [
        '¿Qué marca de cerveza ficticia es la bebida favorita de Homer Simpson en la taberna de Moe?',
        ['Cerveza Duff', 'Cerveza Buzz', 'Cerveza Krusty', 'Cerveza Pawtucket'],
        'En los parques temáticos de Universal Studios se vende una versión real y el nombre ha inspirado cervezas artesanales en medio mundo.',
      ],
      [
        '¿Qué instrumento musical toca con pasión Lisa Simpson desde la cabecera de la serie?',
        ['El saxofón', 'El clarinete', 'El violín', 'La trompeta'],
        'El saxofón barítono de Lisa es uno de los pocos rasgos suyos que permanece intacto desde 1989.',
      ],
      [
        '¿Cuál era el número del vuelo que se estrella en una isla misteriosa al comienzo de la serie «Perdidos» (Lost)?',
        ['Oceanic 815', 'Ajira 316', 'Pan Am 404', 'Pacific 747'],
        'Los números malditos 4, 8, 15, 16, 23 y 42 se repiten escondidos en decenas de detalles de la serie.',
      ],
      [
        '¿Qué actor estadounidense dio vida al carismático jefe mafioso de Nueva Jersey que acude en secreto a terapia en «Los Soprano»?',
        ['James Gandolfini', 'Ray Liotta', 'Joe Pesci', 'Bryan Cranston'],
        'Considerada por muchos la serie que inauguró la edad de oro moderna de la televisión, le valió tres premios Emmy.',
      ],
      [
        '¿En qué ciudad industrial inglesa opera la banda criminal de los hermanos Shelby en «Peaky Blinders»?',
        ['Birmingham', 'Mánchester', 'Liverpool', 'Sheffield'],
        'La serie se inspira en una pandilla callejera real de finales del siglo XIX famosa por su cuidada vestimenta.',
      ],
      [
        '¿El reinado de qué monarca británica retrata la galardonada serie histórica «The Crown»?',
        ['Isabel II', 'La reina Victoria', 'Isabel I', 'Jorge VI'],
        'La producción renovó a todo el reparto principal cada dos temporadas para reflejar fielmente el paso de las décadas.',
      ],
      [
        '¿Qué juego de mesa convierte en prodigio mundial a la huérfana Beth Harmon en «Gambito de dama»?',
        ['El ajedrez', 'El póker', 'El go', 'El backgammon'],
        'Tras su estreno en Netflix en 2020, las ventas mundiales de tableros de ajedrez se dispararon y Garry Kasparov asesoró las partidas.',
      ],
      [
        '¿Sobre qué temática principal giran los episodios independientes de la inquietante serie «Black Mirror»?',
        ['El lado oscuro de la tecnología moderna', 'Crímenes paranormales del siglo XIX', 'Espionaje durante la Guerra Fría', 'Supervivencia en planetas lejanos'],
        'Su creador Charlie Brooker explicó que el «espejo negro» es el reflejo oscuro de una pantalla apagada de móvil o televisor.',
      ],
      [
        '¿Cuál es la famosa dirección londinense donde vive el detective en la serie «Sherlock» de la BBC?',
        ['221B Baker Street', '10 Downing Street', '742 Evergreen Terrace', '4 Privet Drive'],
        'Benedict Cumberbatch y Martin Freeman saltaron a la primera línea mundial gracias a esta adaptación contemporánea.',
      ],
      [
        '¿Cómo se llama el pub neoyorquino donde se reúnen casi a diario los protagonistas de «Cómo conocí a vuestra madre»?',
        ['MacLaren’s Pub', 'Central Perk', 'Cheers', 'Paddy’s Pub'],
        'Está basado en el bar real McGee’s de Manhattan, frecuentado por los creadores de la serie.',
      ],
      [
        '¿Qué excéntrico físico teórico de «The Big Bang Theory» grita «¡Bazinga!» cuando gasta una broma?',
        ['Sheldon Cooper', 'Leonard Hofstadter', 'Howard Wolowitz', 'Raj Koothrappali'],
        'Jim Parsons ganó cuatro premios Emmy gracias a este personaje lleno de manías y contratos de convivencia.',
      ],

      // === ÓSCAR, DIRECTORES, ACTORES Y CURIOSIDADES DEL CINE (12) ===
      [
        '¿Cuál es el récord histórico de premios Óscar ganados por una sola película (empatado por «Ben-Hur», «Titanic» y «El retorno del rey»)?',
        ['11', '9', '14', '8'],
        '«El retorno del rey» es la única de las tres que ganó en el 100 % de las categorías a las que estuvo nominada (11 de 11).',
      ],
      [
        '¿Qué leyenda del cine ostenta el récord absoluto de más premios Óscar ganados por una sola persona, con 26 estatuillas?',
        ['Walt Disney', 'Steven Spielberg', 'John Williams', 'Katharine Hepburn'],
        'Sumó 22 Óscar competitivos y 4 honoríficos, además de un récord de 59 nominaciones a lo largo de su carrera.',
      ],
      [
        '¿Qué actriz estadounidense posee el récord histórico de nominaciones al Óscar en interpretación, con 21 candidaturas?',
        ['Meryl Streep', 'Katharine Hepburn', 'Bette Davis', 'Cate Blanchett'],
        'Ha ganado tres estatuillas por «Kramer contra Kramer», «La decisión de Sophie» y «La dama de hierro».',
      ],
      [
        '¿Qué prestigioso festival internacional de cine entrega cada mes de mayo la Palma de Oro?',
        ['Festival de Cannes', 'Festival de Venecia', 'Festival de Berlín', 'Festival de Sundance'],
        'El trofeo actual está hecho de oro ético de 18 quilates sobre un bloque de cristal de roca.',
      ],
      [
        '¿Qué festival italiano, el más antiguo del mundo, concede el León de Oro como máximo galardón?',
        ['Festival de Venecia', 'Festival de Roma', 'Festival de Turín', 'Festival de Locarno'],
        'Nació en 1932 dentro de la Bienal de Venecia y su premio homenajea al león alado de San Marcos, símbolo de la ciudad.',
      ],
      [
        '¿Qué pionero francés del cine mudo dirigió en 1902 «Viaje a la Luna», famosa por el cohete clavado en el ojo lunar?',
        ['Georges Méliès', 'Charles Chaplin', 'Buster Keaton', 'Fritz Lang'],
        'Antes de dedicarse al cine era ilusionista profesional, lo que le llevó a inventar los primeros trucos y efectos especiales.',
      ],
      [
        '¿Cómo se tituló el largometraje de 1927 que marcó el nacimiento comercial del cine sonoro con diálogos sincronizados?',
        ['El cantor de jazz', 'Metrópolis', 'Luces de la ciudad', 'Nosferatu'],
        'Su frase «Esperen un minuto, ¡aún no han oído nada!» cambió para siempre la industria de Hollywood.',
      ],
      [
        '¿Qué cineasta británico era apodado «el mago del suspense» y hacía breves cameos en casi todas sus películas?',
        ['Alfred Hitchcock', 'Billy Wilder', 'David Lean', 'Orson Welles'],
        'Curiosamente, Hitchcock nunca ganó un Óscar competitivo a Mejor Dirección pese a haber estado nominado cinco veces.',
      ],
      [
        '¿Qué director estadounidense firmó clásicos del cine de gánsteres y crimen como «Taxi Driver», «Uno de los nuestros» y «Casino»?',
        ['Martin Scorsese', 'Francis Ford Coppola', 'Brian De Palma', 'Michael Mann'],
        'Sus colaboraciones con Robert De Niro y Leonardo DiCaprio forman parte de la historia grande del séptimo arte.',
      ],
      [
        '¿Qué legendario director japonés creó «Los siete samuráis» y «Rashomon», influyendo en todo Hollywood?',
        ['Akira Kurosawa', 'Yasujirō Ozu', 'Kenji Mizoguchi', 'Takeshi Kitano'],
        'George Lucas reconoció que la estructura de «La fortaleza escondida» de Kurosawa le inspiró directamente para «Star Wars».',
      ],
      [
        '¿Qué director de estética gótica y fantástica dirigió «Eduardo Manostijeras», «Beetlejuice» y «Big Fish»?',
        ['Tim Burton', 'Guillermo del Toro', 'Henry Selick', 'Terry Gilliam'],
        'Empezó su carrera como animador en Disney, donde su estilo sombrío no encajaba con los cuentos clásicos del estudio.',
      ],
      [
        '¿Qué famoso compositor creó las inolvidables bandas sonoras de «Star Wars», «Tiburón», «Indiana Jones» y «Parque Jurásico»?',
        ['John Williams', 'Hans Zimmer', 'Ennio Morricone', 'Danny Elfman'],
        'Supera el medio centenar de nominaciones al Óscar, siendo la persona viva más nominada en la historia de la Academia.',
      ],
    ],

    musica: [
      // === ROCK CLÁSICO Y LEYENDAS (20) ===
      [
        '¿Cuál de los cuatro miembros de The Beatles tocaba la batería?',
        ['Ringo Starr', 'George Harrison', 'Paul McCartney', 'John Lennon'],
        'Ringo entró en la banda en agosto de 1962 sustituyendo a Pete Best justo antes de que explotara la Beatlemanía.',
      ],
      [
        '¿Qué icónico álbum de The Beatles de 1967 luce en su portada a la banda con uniformes militares de colores rodeada de decenas de personajes célebres?',
        ['Sgt. Pepper’s Lonely Hearts Club Band', 'Revolver', 'Rubber Soul', 'Let It Be'],
        'Está considerado uno de los primeros grandes álbumes conceptuales de la historia del rock.',
      ],
      [
        'Además de ser el guitarrista de Queen, ¿de qué disciplina científica tiene un doctorado Brian May?',
        ['Astrofísica', 'Biología marina', 'Química orgánica', 'Geología'],
        'Construyó su mítica guitarra «Red Special» junto a su padre usando madera de una chimenea del siglo XVIII.',
      ],
      [
        '¿En qué legendario concierto benéfico de 1985 en el estadio de Wembley ofreció Queen una de las actuaciones en directo más famosas de la historia?',
        ['Live Aid', 'Woodstock', 'Monterey Pop', 'Glastonbury'],
        'En apenas veinte minutos, Freddie Mercury puso a todo el estadio a dar palmas al unísono con «Radio Ga Ga».',
      ],
      [
        '¿Qué disco mítico de Pink Floyd de 1973 tiene como portada un prisma descomponiendo un rayo de luz blanca en un arcoíris?',
        ['The Dark Side of the Moon', 'The Wall', 'Wish You Were Here', 'Animals'],
        'Permaneció más de 900 semanas en la lista Billboard 200, un récord difícil de igualar.',
      ],
      [
        '¿Qué mítica banda británica compuso la epopeya rock de ocho minutos «Stairway to Heaven»?',
        ['Led Zeppelin', 'Deep Purple', 'Black Sabbath', 'The Who'],
        'Durante décadas fue tan repetida en las tiendas de guitarras que muchas colgaron en broma el cartel de «Prohibido tocar Stairway to Heaven».',
      ],
      [
        '¿Cómo se llama el incombustible cantante de The Rolling Stones, famoso por sus bailes en el escenario?',
        ['Mick Jagger', 'Keith Richards', 'Robert Plant', 'Roger Daltrey'],
        'Su amistad y rivalidad creativa con Keith Richards lleva más de seis décadas llenando estadios en todo el mundo.',
      ],
      [
        '¿Qué famoso alter ego alienígena y glam-rock creó David Bowie en 1972?',
        ['Ziggy Stardust', 'Major Tom', 'Thin White Duke', 'Aladdin Sane'],
        'Bowie llegó a «matar» al personaje por sorpresa sobre el escenario en Londres en 1973 para pasar a su siguiente etapa artística.',
      ],
      [
        '¿Qué legendario guitarrista zurdo asombró al público prendiendo fuego a su guitarra eléctrica en el festival de Monterey en 1967?',
        ['Jimi Hendrix', 'Eric Clapton', 'Jimmy Page', 'Carlos Santana'],
        'Hendrix tocaba guitarras para diestros dándoles la vuelta y recolocando las cuerdas para poder usarlas con la mano izquierda.',
      ],
      [
        '¿Cómo se titula el célebre álbum de 1977 de Fleetwood Mac grabado mientras sus miembros atravesaban rupturas sentimentales entre sí?',
        ['Rumours', 'Tusk', 'Mirage', 'Tango in the Night'],
        'Pese a la tensión personal en el estudio, vendió más de 40 millones de copias e incluye clásicos como «Dreams» y «Go Your Own Way».',
      ],
      [
        '¿Qué banda californiana de rock lanzó en 1976 el himno inmortal «Hotel California»?',
        ['Eagles', 'Creedence Clearwater Revival', 'Lynyrd Skynyrd', 'Fleetwood Mac'],
        'El solo final de guitarras gemelas de Don Felder y Joe Walsh está votado habitualmente entre los mejores de la historia.',
      ],
      [
        '¿Qué cantante estadounidense de Nueva Jersey, autor de «Born in the U.S.A.», es conocido mundialmente como «The Boss»?',
        ['Bruce Springsteen', 'Tom Petty', 'Bob Seger', 'Billy Joel'],
        'Sus conciertos son célebres por superar con facilidad las tres horas de entrega absoluta sobre el escenario.',
      ],
      [
        '¿De qué país procede la banda de rock U2, liderada por Bono y autora de «With or Without You»?',
        ['Irlanda', 'Escocia', 'Estados Unidos', 'Canadá'],
        'Se formaron en un instituto de Dublín en 1976 tras poner el batería Larry Mullen Jr. un anuncio en el tablón de anuncios.',
      ],
      [
        '¿Qué banda británica encabezada por Mark Knopfler creó los clásicos «Sultans of Swing» y «Money for Nothing»?',
        ['Dire Straits', 'Supertramp', 'Toto', 'Genesis'],
        'Knopfler toca la guitarra eléctrica casi siempre sin púa, usando los dedos directamente sobre las cuerdas.',
      ],
      [
        '¿Qué famosísimo riff de guitarra de Deep Purple nació tras presenciar el incendio del casino de Montreux sobre el lago Lemán?',
        ['«Smoke on the Water»', '«Highway Star»', '«Paranoid»', '«Back in Black»'],
        'El incendio comenzó durante un concierto de Frank Zappa cuando un espectador disparó una pistola de bengalas al techo.',
      ],
      [
        '¿Qué cantautor estadounidense recibió en 2016 el Premio Nobel de Literatura por sus letras poéticas?',
        ['Bob Dylan', 'Leonard Cohen', 'Paul Simon', 'Neil Young'],
        'Fue el primer músico de la historia en recibir el Nobel de Literatura, por canciones como «Blowin’ in the Wind» y «Like a Rolling Stone».',
      ],
      [
        '¿Qué pianista y cantante británico de gafas extravagantes compuso «Rocket Man» y «Your Song»?',
        ['Elton John', 'Billy Joel', 'Phil Collins', 'Rod Stewart'],
        'Su versión de «Candle in the Wind» de 1997 en memoria de Lady Di es uno de los sencillos físicos más vendidos de todos los tiempos.',
      ],
      [
        '¿Qué carismático poeta y vocalista lideraba la banda californiana The Doors en «Light My Fire»?',
        ['Jim Morrison', 'Janis Joplin', 'Lou Reed', 'Iggy Pop'],
        'Su tumba en el cementerio Père-Lachaise de París sigue siendo uno de los lugares más visitados de la capital francesa.',
      ],
      [
        '¿Qué pionero del rock and roll compuso «Johnny B. Goode» y popularizó su característico paso del pato («duckwalk»)?',
        ['Chuck Berry', 'Little Richard', 'Buddy Holly', 'Jerry Lee Lewis'],
        '«Johnny B. Goode» fue la única canción de rock and roll incluida en el Disco de Oro de las sondas espaciales Voyager.',
      ],
      [
        '¿Qué legendario cantante de country apodado «El Hombre de Negro» grabó un histórico disco en directo en la prisión de Folsom?',
        ['Johnny Cash', 'Willie Nelson', 'Hank Williams', 'Kenny Rogers'],
        'Su versión tardía de «Hurt» en 2002 emocionó hasta las lágrimas al propio autor original, Trent Reznor de Nine Inch Nails.',
      ],

      // === GRUNGE, METAL, PUNK Y ROCK ALTERNATIVO (14) ===
      [
        '¿Qué mítica banda británica de Mánchester, liderada por los hermanos Liam y Noel Gallagher, lanzó «Wonderwall»?',
        ['Oasis', 'Blur', 'Pulp', 'The Verve'],
        'En 2024 anunciaron su esperadísima gira de reunión quince años después de su sonada separación en París.',
      ],
      [
        '¿Qué banda inglesa liderada por Thom Yorke pasó del éxito de «Creep» a revolucionar el rock con «OK Computer»?',
        ['Radiohead', 'Muse', 'The Smiths', 'Keane'],
        'En 2007 sorprendieron a toda la industria lanzando su disco «In Rainbows» en internet bajo el modelo «paga lo que quieras».',
      ],
      [
        '¿Qué álbum de Nirvana de 1991 muestra en su célebre portada a un bebé nadando bajo el agua tras un billete de un dólar?',
        ['Nevermind', 'In Utero', 'Bleach', 'MTV Unplugged in New York'],
        'El disco desbancó a Michael Jackson del número 1 de Estados Unidos y convirtió al grunge de Seattle en un fenómeno planetario.',
      ],
      [
        '¿Qué banda estadounidense de heavy metal es autora de himnos como «Enter Sandman» y «Nothing Else Matters»?',
        ['Metallica', 'Megadeth', 'Slayer', 'Pantera'],
        'En 2013 se convirtieron en la primera banda de la historia en haber tocado en los siete continentes, incluida la Antártida.',
      ],
      [
        '¿Cómo se llama la famosa mascota zombi que aparece en casi todas las portadas y conciertos de Iron Maiden?',
        ['Eddie', 'Vic Rattlehead', 'Snaggletooth', 'Murray'],
        'Además, su vocalista Bruce Dickinson es piloto comercial titulado y ha pilotado el propio avión de las giras del grupo.',
      ],
      [
        '¿Qué cantante británico lideró a Black Sabbath en sus orígenes antes de iniciar una explosiva carrera en solitario?',
        ['Ozzy Osbourne', 'Rob Halford', 'Ronnie James Dio', 'Lemmy Kilmister'],
        'Nacidos en la ciudad industrial de Birmingham, Black Sabbath son considerados los padres fundadores del heavy metal.',
      ],
      [
        '¿Qué banda californiana de rock y funk triunfó mundialmente con «Californication» y «Under the Bridge»?',
        ['Red Hot Chili Peppers', 'Pearl Jam', 'Soundgarden', 'Blink-182'],
        'Su bajista Flea es admirado en todo el mundo por su estilo enérgico y sus líneas de bajo llenas de slap.',
      ],
      [
        '¿Qué trío estadounidense de punk rock firmó los discos «Dookie» y la ópera rock «American Idiot»?',
        ['Green Day', 'The Offspring', 'Sum 41', 'Ramones'],
        '«American Idiot» llegó a adaptarse incluso como exitoso musical de Broadway.',
      ],
      [
        '¿Qué banda californiana marcó a toda una generación de los 2000 con «In the End» y «Numb»?',
        ['Linkin Park', 'System of a Down', 'Evanescence', 'Limp Bizkit'],
        'Su debut «Hybrid Theory» (2000) es uno de los álbumes debut más vendidos en toda la historia del rock.',
      ],
      [
        '¿Qué banda de rock fundó Dave Grohl tras la disolución de Nirvana, donde él tocaba la batería?',
        ['Foo Fighters', 'Queens of the Stone Age', 'Audioslave', 'Pearl Jam'],
        'En el primer álbum de Foo Fighters, Grohl grabó prácticamente todos los instrumentos y las voces él solo.',
      ],
      [
        '¿De qué ciudad inglesa procede la banda Arctic Monkeys, autora de «Do I Wanna Know?» y «R U Mine?»?',
        ['Sheffield', 'Londres', 'Bristol', 'Glasgow'],
        'Fueron uno de los primeros grupos en saltar a la fama masiva gracias a que sus fans compartían maquetas por internet en MySpace.',
      ],
      [
        '¿Qué banda estadounidense de rock alternativo compuso el clásico de mandolina «Losing My Religion»?',
        ['R.E.M.', 'Pixies', 'The Smashing Pumpkins', 'Talking Heads'],
        'El título es una expresión del sur de Estados Unidos que significa «perder la paciencia» o estar al borde de estallar.',
      ],
      [
        '¿Qué banda irlandesa encabezada por Dolores O’Riordan emocionó al mundo en 1994 con la canción protesta «Zombie»?',
        ['The Cranberries', 'Sinéad O’Connor', 'The Corrs', 'Snow Patrol'],
        'La canción se escribió como grito antibelicista tras el atentado de Warrington durante el conflicto de Irlanda del Norte.',
      ],
      [
        '¿Qué pioneros neoyorquinos del punk rock con cazadoras de cuero gritaban «Hey! Ho! Let’s Go!» en «Blitzkrieg Bop»?',
        ['Ramones', 'Sex Pistols', 'The Clash', 'Blondie'],
        'Ninguno de los miembros se apellidaba realmente Ramone; adoptaron el seudónimo que Paul McCartney usaba para registrarse en hoteles.',
      ],

      // === ICONOS DEL POP (80s, 90s, 2000s, 2010s, 2020s) (24) ===
      [
        '¿Cómo se llama el mítico paso de baile deslizando los pies hacia atrás que Michael Jackson popularizó en 1983?',
        ['Moonwalk', 'Breakdance', 'Charlestón', 'Voguing'],
        'Lo estrenó ante millones de espectadores durante el especial del 25 aniversario de Motown bailando «Billie Jean».',
      ],
      [
        '¿Cómo se llamaba el famoso grupo familiar de cinco hermanos de Indiana que debutó en Motown en 1969 con «I Want You Back» y «ABC»?',
        ['The Jackson 5', 'The Temptations', 'The Osmonds', 'The Isley Brothers'],
        'Con solo once años, Michael ya lideraba las listas estadounidenses al frente de la banda junto a sus hermanos mayores.',
      ],
      [
        '¿Qué cantante estadounidense apodada «La Reina del Pop» revolucionó los años 80 con «Like a Virgin» y «Material Girl»?',
        ['Madonna', 'Cyndi Lauper', 'Cher', 'Janet Jackson'],
        'Es la artista femenina con más ventas discográficas certificadas de la historia de la música.',
      ],
      [
        '¿Qué genio musical de Minneapolis arrasó en 1984 con la película y banda sonora «Purple Rain»?',
        ['Prince', 'Lionel Richie', 'George Michael', 'Phil Collins'],
        'Prince era un multiinstrumentista prodigioso: en su primer disco tocó los 27 instrumentos él mismo.',
      ],
      [
        '¿Qué estrella del country compuso y grabó originalmente «I Will Always Love You» casi veinte años antes de la famosa versión de Whitney Houston?',
        ['Dolly Parton', 'Shania Twain', 'Patsy Cline', 'Céline Dion'],
        'Parton escribió esa canción en 1974 como despedida profesional de su mentor Porter Wagoner y rechazó cedérsela a Elvis Presley.',
      ],
      [
        '¿Qué canción debut de 1998 convirtió instantáneamente a Britney Spears en la princesa del pop?',
        ['«…Baby One More Time»', '«Oops!… I Did It Again»', '«Toxic»', '«Genie in a Bottle»'],
        'El videoclip rodado en el mismo instituto que «Grease» es uno de los más emblemáticos de la era MTV.',
      ],
      [
        '¿En qué famoso trío femenino de R&B alcanzó Beyoncé la fama antes de arrasar en solitario?',
        ['Destiny’s Child', 'TLC', 'En Vogue', 'The Pussycat Dolls'],
        'A lo largo de su carrera, Beyoncé se ha convertido en la artista con más premios Grammy de toda la historia.',
      ],
      [
        '¿Cómo se llamó la histórica gira mundial de estadios de Taylor Swift celebrada entre 2023 y 2024 que repasaba toda su discografía?',
        ['The Eras Tour', 'Reputation Tour', 'Midnights World Tour', '1989 Stadium Tour'],
        'Fue la primera gira musical en la historia en superar los mil millones y posteriormente los dos mil millones de dólares de recaudación.',
      ],
      [
        '¿Cómo se llama el cantante y pianista británico que lidera la banda Coldplay?',
        ['Chris Martin', 'Damon Albarn', 'Brandon Flowers', 'Robbie Williams'],
        'Coldplay empezó llamándose originalmente «Starfish» cuando sus integrantes estudiaban en la universidad en Londres.',
      ],
      [
        '¿En qué país caribeño nació la cantante Rihanna, autora de «Umbrella» y «Diamonds»?',
        ['Barbados', 'Jamaica', 'Trinidad y Tobago', 'Bahamas'],
        'En 2021 su país la nombró oficialmente Heroína Nacional de Barbados tras convertirse en república.',
      ],
      [
        '¿Qué estrella pop estadounidense canta «Firework», «Roar» y protagonizó una recordada Super Bowl junto a un tiburón bailarín?',
        ['Katy Perry', 'Pink', 'Miley Cyrus', 'Kesha'],
        'Con su álbum «Teenage Dream» igualó el récord de Michael Jackson al lograr cinco sencillos número 1 de un mismo disco en EE. UU.',
      ],
      [
        '¿Cómo se titula el exitoso disco de sonido ochentero de Dua Lipa (2020) que incluye «Don’t Start Now» y «Levitating»?',
        ['Future Nostalgia', 'Radical Optimism', 'Chromatica', 'After Hours'],
        'Salió justo al comienzo de los confinamientos de 2020 y se convirtió en la banda sonora bailable de medio planeta.',
      ],
      [
        '¿De qué famosa boyband británica formó parte Harry Styles antes de triunfar en solitario con «As It Was»?',
        ['One Direction', 'Take That', 'Westlife', 'Jonas Brothers'],
        'Los cinco miembros se presentaron en solitario a «The X Factor» y el jurado decidió unirlos como grupo durante el programa.',
      ],
      [
        '¿Qué cantante canadiense fue descubierto en YouTube siendo adolescente y saltó a la fama mundial en 2010 con «Baby»?',
        ['Justin Bieber', 'Shawn Mendes', 'The Weeknd', 'Drake'],
        'Su madre subía vídeos suyos cantando versiones en concursos locales para que pudiera verlos su familia.',
      ],
      [
        '¿Qué joven cantante estadounidense arrasó en 2021 con su balada debut «drivers license» y el álbum «SOUR»?',
        ['Olivia Rodrigo', 'Billie Eilish', 'Sabrina Carpenter', 'Gracie Abrams'],
        '«drivers license» batió récords de reproducciones diarias en Spotify apenas unos días después de su lanzamiento.',
      ],
      [
        '¿Qué exestrella infantil de Disney ganó sus primeros premios Grammy en 2024 gracias al megahit «Flowers»?',
        ['Miley Cyrus', 'Selena Gomez', 'Demi Lovato', 'Ariana Grande'],
        '«Flowers» se estrenó justo el día del cumpleaños de su exmarido y se convirtió en la canción más reproducida de 2023 en Spotify.',
      ],
      [
        '¿Qué cantante estadounidense de voz privilegiada y coleta icónica interpreta «Thank U, Next» y «7 Rings»?',
        ['Ariana Grande', 'Camila Cabello', 'Doja Cat', 'SZA'],
        'Su registro vocal abarca cuatro octavas y debutó primero en musicales de Broadway y televisión antes de conquistar el pop.',
      ],
      [
        '¿Qué cantante australiana se hizo famosa por ocultar su rostro bajo grandes pelucas bicolores en éxitos como «Chandelier»?',
        ['Sia', 'Kylie Minogue', 'Lorde', 'Tones and I'],
        'Antes de triunfar como solista escribió megahits para otros artistas, entre ellos «Diamonds» de Rihanna y «Titanium» de David Guetta.',
      ],
      [
        '¿Qué inolvidable cantante británica de voz soul publicó en 2006 la obra maestra «Back to Black» con el tema «Rehab»?',
        ['Amy Winehouse', 'Adele', 'Duffy', 'Joss Stone'],
        'Ganó cinco premios Grammy en una sola noche en 2008 y su legado marcó a toda una hornada posterior de cantantes británicas.',
      ],
      [
        '¿Cómo se llamaba el dúo pop británico de los 80 integrado por George Michael y Andrew Ridgeley, autores de «Last Christmas»?',
        ['Wham!', 'Pet Shop Boys', 'Tears for Fears', 'Duran Duran'],
        'En 1985 fueron el primer grupo de pop occidental en dar un gran concierto en China.',
      ],
      [
        'Aunque es canadiense de Quebec, ¿a qué país europeo representó Céline Dion cuando ganó Eurovisión en 1988?',
        ['Suiza', 'Francia', 'Bélgica', 'Luxemburgo'],
        'Ganó por un solo punto de diferencia cantando «Ne partez pas sans moi» en francés.',
      ],
      [
        '¿Con qué contagioso debut de 1996 conquistaron el planeta las cinco integrantes de las Spice Girls?',
        ['«Wannabe»', '«Spice Up Your Life»', '«Say You’ll Be There»', '«2 Become 1»'],
        'Su lema «Girl Power» se convirtió en uno de los mayores fenómenos culturales y comerciales de finales de los años 90.',
      ],
      [
        '¿Qué boyband estadounidense de los 90 canta el clásico de karaoke «I Want It That Way»?',
        ['Backstreet Boys', 'NSYNC', 'Boyz II Men', 'New Kids on the Block'],
        'Pese a que su estribillo no tiene mucho sentido gramatical literal, es una de las canciones pop más reconocibles del planeta.',
      ],
      [
        '¿Qué cantante estadounidense conquistó el verano de 2024 en todo el mundo con el pegadizo hit pop «Espresso»?',
        ['Sabrina Carpenter', 'Chappell Roan', 'Tate McRae', 'Charli XCX'],
        'La canción nació en un viaje a Francia y su estribillo bromeando sobre la cafeína se volvió viral en segundos.',
      ],

      // === DISCO, FUNK, SOUL, R&B Y REGGAE (12) ===
      [
        '¿Qué trío de hermanos dio forma a la legendaria banda sonora disco de «Fiebre del sábado noche» con «Stayin’ Alive»?',
        ['Bee Gees', 'The Beach Boys', 'Jackson 5', 'Kool & the Gang'],
        'El ritmo de «Stayin’ Alive» (unas 103 pulsaciones por minuto) se enseña en cursos de primeros auxilios para marcar el compás de la RCP.',
      ],
      [
        '¿Qué cantante estadounidense, coronada como «La Reina del Soul», inmortalizó el himno «Respect»?',
        ['Aretha Franklin', 'Etta James', 'Tina Turner', 'Diana Ross'],
        'Aunque «Respect» había sido escrita por Otis Redding, la versión de Aretha la transformó en un himno feminista y de derechos civiles.',
      ],
      [
        '¿Qué genio del soul y del funk, ciego desde poco después de nacer, compuso «Superstition» y «Isn’t She Lovely»?',
        ['Stevie Wonder', 'Ray Charles', 'Marvin Gaye', 'Barry White'],
        'Firmó su primer contrato discográfico con Motown cuando tenía apenas once años bajo el apodo de «Little Stevie Wonder».',
      ],
      [
        '¿A qué eléctrico bailarín y cantante de funk se le conocía como «El Padrino del Soul» gracias a temas como «I Got You (I Feel Good)»?',
        ['James Brown', 'Chuck Berry', 'Otis Redding', 'Curtis Mayfield'],
        'Sus ritmos de batería y gritos han sido los más sampleados en toda la historia del hip-hop.',
      ],
      [
        '¿Cómo se llamaba el mítico sello discográfico fundado en Detroit que lanzó a Marvin Gaye, Diana Ross y Stevie Wonder?',
        ['Motown', 'Stax', 'Atlantic', 'Sun Records'],
        'Su nombre combina «Motor» y «Town» en homenaje a Detroit, la capital histórica del automóvil estadounidense.',
      ],
      [
        '¿Qué pianista y cantante de voz profunda, icono del jazz, el soul y los derechos civiles, popularizó «Feeling Good»?',
        ['Nina Simone', 'Billie Holiday', 'Sarah Vaughan', 'Roberta Flack'],
        'Su formación inicial era de pianista clásica y soñaba con ser la primera concertista negra en Estados Unidos.',
      ],
      [
        '¿De qué mes del año pregunta el estribillo del clásico disco-funk de Earth, Wind & Fire si recuerdas la noche del día 21?',
        ['Septiembre', 'Diciembre', 'Noviembre', 'Octubre'],
        'Uno de sus compositores confesó que eligieron el 21 de septiembre simplemente porque sonaba genial al cantarlo.',
      ],
      [
        '¿Qué cuatro letras forman el título del himno disco de Village People de 1978 que todo el mundo baila con los brazos?',
        ['Y.M.C.A.', 'A.B.B.A.', 'D.I.S.C.O.', 'U.S.A.'],
        'Sus miembros vestían disfraces icónicos de policía, obrero, vaquero, motero, militar y jefe nativo americano.',
      ],
      [
        '¿Qué cantante estadounidense grabó en 1978 la versión original en inglés del himno disco «I Will Survive»?',
        ['Gloria Gaynor', 'Donna Summer', 'Diana Ross', 'Tina Turner'],
        'Curiosamente se publicó primero como cara B de otro sencillo hasta que los DJs de discoteca la convirtieron en número 1 mundial.',
      ],
      [
        '¿En qué país caribeño nació el género reggae que Bob Marley llevó a todos los rincones del planeta?',
        ['Jamaica', 'Cuba', 'República Dominicana', 'Haití'],
        'La UNESCO declaró el reggae de Jamaica Patrimonio Cultural Inmaterial de la Humanidad en 2018.',
      ],
      [
        '¿A qué legendario cantante de crooner apodaban «La Voz» por clásicos inmortales como «My Way» y «New York, New York»?',
        ['Frank Sinatra', 'Dean Martin', 'Tony Bennett', 'Nat King Cole'],
        'Sinatra también brilló en el cine y llegó a ganar un Óscar a Mejor Actor de Reparto por «De aquí a la eternidad».',
      ],
      [
        '¿Qué pianista y pionero del soul compuso y popularizó «Hit the Road Jack» y «Georgia on My Mind»?',
        ['Ray Charles', 'Fats Domino', 'Sam Cooke', 'Al Green'],
        'Su versión de «Georgia on My Mind» fue adoptada en 1979 como la canción oficial del estado de Georgia.',
      ],

      // === HIP-HOP Y RAP (10) ===
      [
        '¿En qué distrito de la ciudad de Nueva York nació la cultura hip-hop a comienzos de los años 70?',
        ['El Bronx', 'Manhattan', 'Staten Island', 'Queens'],
        'Se suele señalar como fecha fundacional la fiesta organizada por DJ Kool Herc el 11 de agosto de 1973 en Sedgwick Avenue.',
      ],
      [
        '¿Con qué canción de la película «8 Millas» se convirtió Eminem en el primer rapero en ganar un premio Óscar?',
        ['«Lose Yourself»', '«Stan»', '«The Real Slim Shady»', '«Without Me»'],
        'Eminem ni siquiera asistió a la gala porque pensaba que no tenía ninguna posibilidad de ganar, y actuó por sorpresa 17 años después.',
      ],
      [
        '¿Qué legendario rapero de la Costa Oeste grabó junto a Dr. Dre el himno «California Love»?',
        ['Tupac Shakur (2Pac)', 'The Notorious B.I.G.', 'Nas', 'Ice Cube'],
        'Aunque murió con apenas 25 años en 1996, sigue siendo una de las figuras más influyentes de la historia del rap.',
      ],
      [
        '¿Qué mítico rapero de Brooklyn, rival de la Costa Este en los años 90, firmó los clásicos «Juicy» y «Hypnotize»?',
        ['The Notorious B.I.G.', '50 Cent', 'LL Cool J', 'Wu-Tang Clan'],
        'Su estilo narrativo y su flujo relajado hicieron de su debut «Ready to Die» una biblia del rap neoyorquino.',
      ],
      [
        '¿Qué rapero californiano, descubierto por Dr. Dre, es inconfundible por su estilo relajado y éxitos como «Gin and Juice»?',
        ['Snoop Dogg', 'Ice-T', 'Wiz Khalifa', 'Pharrell Williams'],
        'En los Juegos Olímpicos de París 2024 se convirtió en una de las estrellas mediáticas llevando incluso la antorcha olímpica.',
      ],
      [
        '¿Qué rapero californiano se convirtió en 2018 en el primer artista ajeno a la música clásica o el jazz en ganar el Premio Pulitzer de Música?',
        ['Kendrick Lamar', 'Jay-Z', 'Kanye West', 'Tyler, the Creator'],
        'Lo consiguió gracias a su álbum «DAMN.», elogiado por el jurado por su complejidad lírica y su retrato social.',
      ],
      [
        '¿Qué rapero y empresario neoyorquino interpreta junto a Alicia Keys el himno «Empire State of Mind»?',
        ['Jay-Z', 'Nas', 'Puff Daddy', '50 Cent'],
        'Fue el primer artista de hip-hop en entrar en el Salón de la Fama de los Compositores.',
      ],
      [
        '¿Qué dúo de hip-hop de Atlanta arrasó en 2003 con el contagioso éxito «Hey Ya!» y ganó el Grammy al Álbum del Año?',
        ['OutKast', 'Wu-Tang Clan', 'Beastie Boys', 'Public Enemy'],
        'André 3000 y Big Boi hicieron historia con «Speakerboxxx/The Love Below», un álbum doble con personalidad propia para cada miembro.',
      ],
      [
        '¿De qué ciudad canadiense presume constantemente el rapero Drake en sus canciones, apodándola «The 6»?',
        ['Toronto', 'Montreal', 'Vancouver', 'Ottawa'],
        'El apodo proviene de los prefijos telefónicos de la ciudad (416 y 647) y los seis municipios que se unieron para formarla.',
      ],
      [
        '¿Con qué mítica banda de rock colaboró el grupo de rap Run-D.M.C. en 1986 para relanzar «Walk This Way»?',
        ['Aerosmith', 'AC/DC', 'Kiss', 'Van Halen'],
        'El videoclip en el que derriban la pared entre el estudio de rock y el de rap derribó también barreras musicales para siempre.',
      ],

      // === ELECTRÓNICA, SYNTH-POP Y K-POP (12) ===
      [
        '¿Cómo se titula el último álbum de estudio de Daft Punk (2013), ganador del Grammy al Álbum del Año con «Get Lucky»?',
        ['Random Access Memories', 'Discovery', 'Homework', 'Human After All'],
        'Para este disco apostaron por instrumentos reales en directo junto a leyendas como Nile Rodgers y Giorgio Moroder.',
      ],
      [
        '¿De qué país procedía el DJ y productor Avicii, creador de himnos electrónicos como «Wake Me Up» y «Levels»?',
        ['Suecia', 'Países Bajos', 'Noruega', 'Alemania'],
        'En «Wake Me Up» mezcló música dance electrónica con folk acústico, algo que sorprendió inicialmente a los puristas de la electrónica.',
      ],
      [
        '¿Qué DJ francés produjo «Titanium» junto a Sia y «When Love Takes Over» con Kelly Rowland?',
        ['David Guetta', 'Martin Garrix', 'Tiësto', 'Calvin Harris'],
        'Fue clave para llevar la música house de las discotecas europeas al pop dominante en las radios de todo el mundo.',
      ],
      [
        '¿Qué DJ escocés compuso éxitos mundiales como «Summer» y «We Found Love» junto a Rihanna?',
        ['Calvin Harris', 'Skrillex', 'Zedd', 'Marshmello'],
        'Antes de triunfar en la música trabajaba reponiendo estanterías en un supermercado de su ciudad natal.',
      ],
      [
        '¿Qué grupo alemán de Düsseldorf es considerado el gran pionero de la música electrónica moderna con discos como «Autobahn»?',
        ['Kraftwerk', 'Rammstein', 'Scorpions', 'Tangerine Dream'],
        'Su uso visionario de sintetizadores y cajas de ritmos en los 70 influyó desde el synth-pop hasta el techno y el hip-hop.',
      ],
      [
        '¿Qué banda británica de música electrónica y synth-pop es autora de clásicos como «Enjoy the Silence» y «Personal Jesus»?',
        ['Depeche Mode', 'New Order', 'The Human League', 'Pet Shop Boys'],
        'Su nombre viene de una revista de moda francesa que significa aproximadamente «noticias de moda».',
      ],
      [
        '¿Qué trío noruego revolucionó la MTV en 1985 con el icónico videoclip de dibujos a lápiz de «Take On Me»?',
        ['a-ha', 'Roxette', 'Alphaville', 'Europe'],
        'El videoclip combinó imagen real y rotoscopia con unos 3.000 dibujos hechos a mano durante meses.',
      ],
      [
        '¿Qué famosa banda virtual de personajes animados fue creada por Damon Albarn y el dibujante Jamie Hewlett?',
        ['Gorillaz', 'Daft Punk', 'K/DA', 'Alvin y las Ardillas'],
        'Sus cuatro integrantes ficticios (2-D, Murdoc, Noodle y Russel) han actuado en directo mediante hologramas y pantallas gigantes.',
      ],
      [
        '¿Cómo se llama el célebre cuarteto femenino surcoreano de K-pop autor de «DDU-DU DDU-DU» y «Kill This Love»?',
        ['BLACKPINK', 'TWICE', 'NewJeans', 'Red Velvet'],
        'En 2023 hicieron historia al convertirse en el primer grupo asiático en encabezar el cartel del festival Coachella.',
      ],
      [
        '¿Qué tema del cantante surcoreano PSY fue el primer vídeo en toda la historia de YouTube en superar los mil millones de visualizaciones?',
        ['«Gangnam Style»', '«Despacito»', '«Baby»', '«See You Again»'],
        'Superó el contador original de YouTube en 2014 y obligó a los ingenieros de la plataforma a actualizarlo de 32 a 64 bits.',
      ],
      [
        '¿Qué productor estadounidense popularizó globalmente el subgénero electrónico dubstep con temas como «Bangarang»?',
        ['Skrillex', 'Deadmau5', 'Diplo', 'Flume'],
        'Antes de triunfar como DJ electrónico era el cantante principal de una banda de rock post-hardcore.',
      ],
      [
        '¿En qué país europeo se celebra cada verano el gigantesco festival de música electrónica Tomorrowland?',
        ['Bélgica', 'Países Bajos', 'Alemania', 'Suiza'],
        'Tiene lugar en la localidad flamenca de Boom y sus entradas suelen agotarse en cuestión de minutos.',
      ],

      // === ÉXITOS LATINOS Y MÚSICA GLOBAL (8) ===
      [
        '¿Qué megahit de Daddy Yankee de 2004 es considerado clave en la explosión mundial del reguetón?',
        ['«Gasolina»', '«Danza Kuduro»', '«Atrévete-Te-Te»', '«Safaera»'],
        'En 2023 fue incluida en el Registro Nacional de Grabaciones de la Biblioteca del Congreso de Estados Unidos.',
      ],
      [
        '¿Qué virtuoso guitarrista nacido en México arrasó en los Grammy de 2000 con su disco «Supernatural» y el éxito «Smooth»?',
        ['Carlos Santana', 'Paco de Lucía', 'Gustavo Santaolalla', 'Vicente Amigo'],
        'Su actuación eléctrica en el festival de Woodstock en 1969 lo catapultó a la fama con apenas 22 años.',
      ],
      [
        '¿Qué instrumento tocaba el compositor argentino Astor Piazzolla, gran revolucionario del tango moderno?',
        ['El bandoneón', 'La guitarra criolla', 'El contrabajo', 'El violín'],
        'Aunque inicialmente fue criticado por los puristas en Argentina, hoy «Libertango» es una de las piezas más célebres del siglo XX.',
      ],
      [
        '¿Qué relajado género musical brasileño popularizaron mundialmente Antônio Carlos Jobim y João Gilberto con «La chica de Ipanema»?',
        ['La bossa nova', 'La samba', 'La cumbia', 'El bolero'],
        'La canción nació en un bar de Río de Janeiro viendo pasar camino de la playa a una joven vecina llamada Helô Pinheiro.',
      ],
      [
        '¿Qué querida cantante estadounidense de origen mexicano fue coronada como «La Reina del Tex-Mex» con éxitos como «Como la flor»?',
        ['Selena Quintanilla', 'Gloria Estefan', 'Thalía', 'Rocío Dúrcal'],
        'Jennifer Lopez saltó al estrellato cinematográfico en 1997 interpretándola en su película biográfica.',
      ],
      [
        '¿De qué país procedían los veteranos músicos del legendario proyecto Buena Vista Social Club y su clásico «Chan Chan»?',
        ['Cuba', 'Puerto Rico', 'Colombia', 'República Dominicana'],
        'El álbum se grabó en La Habana en apenas seis días y ganó un premio Grammy además de inspirar un documental nominado al Óscar.',
      ],
      [
        '¿Qué legendaria cantante francesa apodada «El gorrión de París» inmortalizó «La Vie en Rose» y «Non, je ne regrette rien»?',
        ['Édith Piaf', 'Dalida', 'Françoise Hardy', 'Carla Bruni'],
        'Empezó cantando en las calles de París siendo adolescente hasta que el dueño de un cabaret la descubrió por casualidad.',
      ],
      [
        '¿Qué famoso tenor italiano, ciego desde los 12 años, emocionó al planeta con «Con te partirò»?',
        ['Andrea Bocelli', 'Luciano Pavarotti', 'Plácido Domingo', 'José Carreras'],
        'Su dueto «Time to Say Goodbye» junto a Sarah Brightman vendió más de 12 millones de copias en todo el mundo.',
      ],

      // === MÚSICA CLÁSICA Y JAZZ (14) ===
      [
        '¿Para qué instrumento compuso prácticamente toda su obra el genio romántico polaco Frédéric Chopin?',
        ['El piano', 'El violín', 'El violonchelo', 'El órgano'],
        'Sus nocturnos, valses y polonesas son piezas esenciales en el repertorio de cualquier pianista del mundo.',
      ],
      [
        '¿Qué compositor italiano del siglo XIX creó óperas monumentales como «La traviata», «Rigoletto» y «Aida»?',
        ['Giuseppe Verdi', 'Giacomo Puccini', 'Gioachino Rossini', 'Antonio Vivaldi'],
        'Su coro «Va, pensiero» de la ópera «Nabucco» se convirtió en un símbolo oficioso de la unificación de Italia.',
      ],
      [
        '¿Quién compuso la ópera «Turandot», célebre por la emocionante aria «Nessun dorma»?',
        ['Giacomo Puccini', 'Giuseppe Verdi', 'Wolfgang Amadeus Mozart', 'Gaetano Donizetti'],
        'Puccini falleció antes de terminarla; en su estreno en La Scala, Arturo Toscanini detuvo la orquesta en el compás exacto donde dejó de escribir.',
      ],
      [
        '¿Qué compositor alemán escribió la épica «Cabalgata de las valquirias» dentro de su ciclo «El anillo del nibelungo»?',
        ['Richard Wagner', 'Johannes Brahms', 'Robert Schumann', 'Gustav Mahler'],
        'Mandó construir su propio teatro de ópera en Bayreuth con un foso oculto para que el público solo viera el escenario.',
      ],
      [
        '¿Qué compositor francés ambientó en Sevilla su famosa ópera «Carmen», con la célebre «Habanera»?',
        ['Georges Bizet', 'Maurice Ravel', 'Claude Debussy', 'Camille Saint-Saëns'],
        'Irónicamente, Bizet nunca visitó España y murió tres meses después del estreno creyendo que la ópera había sido un fracaso.',
      ],
      [
        '¿Quién compuso las chispeantes óperas «El barbero de Sevilla» y «Guillermo Tell»?',
        ['Gioachino Rossini', 'Claudio Monteverdi', 'Niccolò Paganini', 'Vincenzo Bellini'],
        'Rossini era famoso por su rapidez componiendo y también por ser un apasionado gastrónomo que dio nombre al solomillo Rossini.',
      ],
      [
        '¿Qué compositor francés creó el hipnótico «Bolero», construido sobre una única melodía repetida en un largo crescendo?',
        ['Maurice Ravel', 'Hector Berlioz', 'Erik Satie', 'Gabriel Fauré'],
        'El propio Ravel bromeaba diciendo que había compuesto una obra maestra que en realidad «no contenía música», solo orquestación.',
      ],
      [
        '¿Qué compositor impresionista francés escribió la célebre pieza para piano «Claro de luna» (Clair de lune)?',
        ['Claude Debussy', 'Frédéric Chopin', 'Franz Liszt', 'Franz Schubert'],
        'No debe confundirse con la «Sonata Claro de luna» de Beethoven: la de Debussy forma parte de su «Suite bergamasque».',
      ],
      [
        '¿Qué revolucionario compositor ruso provocó un sonado escándalo en el estreno parisino de su ballet «La consagración de la primavera» en 1913?',
        ['Ígor Stravinski', 'Serguéi Prokófiev', 'Dmitri Shostakóvich', 'Serguéi Rajmáninov'],
        'Sus ritmos salvajes y la coreografía vanguardista de Nijinsky dividieron al teatro entre abucheos y aplausos apasionados.',
      ],
      [
        '¿Qué carismático trompetista y cantante de voz rasgada inmortalizó «What a Wonderful World»?',
        ['Louis Armstrong', 'Miles Davis', 'Chet Baker', 'Dizzy Gillespie'],
        'Apodado «Satchmo», fue el primer músico de jazz en convertir la improvisación solista en el centro absoluto del espectáculo.',
      ],
      [
        '¿Qué trompetista estadounidense grabó en 1959 «Kind of Blue», el álbum de jazz más vendido de la historia?',
        ['Miles Davis', 'Charlie Parker', 'Duke Ellington', 'Thelonious Monk'],
        'El disco se grabó casi sin ensayos previos, dando a los músicos apenas unos bocetos de escalas para fomentar la frescura.',
      ],
      [
        '¿Qué cantante estadounidense apodada «La Primera Dama de la Canción» fue la gran maestra de la improvisación vocal «scat»?',
        ['Ella Fitzgerald', 'Billie Holiday', 'Dinah Washington', 'Sarah Vaughan'],
        'Cuando Marilyn Monroe supo que un club de Hollywood se negaba a contratar a Ella por racismo, prometió sentarse en primera fila cada noche hasta que la aceptaron.',
      ],
      [
        '¿Qué legendario saxofonista de jazz compuso la espiritual obra maestra «A Love Supreme» en 1965?',
        ['John Coltrane', 'Stan Getz', 'Sonny Rollins', 'Benny Goodman'],
        'Su técnica vertiginosa llena de cascadas de notas llegó a ser bautizada por los críticos como «sábanas de sonido».',
      ],
      [
        '¿Qué ciudad del sur de Estados Unidos es considerada mundialmente la cuna del jazz?',
        ['Nueva Orleans', 'Memphis', 'Nashville', 'Chicago'],
        'Allí confluyeron a finales del siglo XIX los ritmos africanos, el blues, el ragtime y las bandas de metales europeas.',
      ],

      // === INSTRUMENTOS, TÉRMINOS MUSICALES Y RÉCORDS (16) ===
      [
        '¿Qué indica la palabra italiana «forte» (abreviada con una f) escrita en una partitura?',
        ['Tocar con intensidad fuerte', 'Tocar muy despacio', 'Repetir desde el principio', 'Acelerar el ritmo'],
        'El italiano es el idioma universal de las indicaciones musicales desde el Renacimiento y el Barroco.',
      ],
      [
        '¿Qué significa la expresión musical «a cappella»?',
        ['Cantar sin acompañamiento instrumental', 'Cantar acompañado solo por piano', 'Cantar en voz muy baja', 'Cantar únicamente en latín'],
        'Su traducción literal es «como en la capilla», en referencia a los antiguos coros religiosos que cantaban sin instrumentos.',
      ],
      [
        '¿Cuál es el instrumento de cuerda frotada más grande y de sonido más grave en una orquesta sinfónica?',
        ['El contrabajo', 'El violonchelo', 'La viola', 'El arpa'],
        'Puede superar los 1,80 metros de altura, por lo que suele tocarse de pie o sentado en un taburete alto.',
      ],
      [
        '¿Cómo se llama el registro vocal femenino más agudo en la música clásica y la ópera?',
        ['Soprano', 'Mezzosoprano', 'Contralto', 'Tenor'],
        'Maria Callas y Montserrat Caballé son dos de las sopranos más célebres del siglo XX.',
      ],
      [
        '¿Cómo se llama el registro vocal masculino más grave en la ópera y el canto coral?',
        ['Bajo', 'Barítono', 'Tenor', 'Contratenor'],
        'En las óperas clásicas, este registro suele reservarse para reyes, padres solemnes, sabios o villanos imponentes.',
      ],
      [
        '¿Qué dispositivo utilizan los músicos para marcar un pulso regular en pulsaciones por minuto (BPM)?',
        ['El metrónomo', 'El diapasón', 'La sordina', 'El afinador'],
        'Beethoven fue uno de los primeros grandes compositores en añadir indicaciones exactas de metrónomo a sus partituras.',
      ],
      [
        '¿De qué país es originario el sitar, el instrumento de cuerda que fascinó a George Harrison en los años 60?',
        ['India', 'Japón', 'Marruecos', 'Grecia'],
        'Su sonido inconfundible se escucha en temas de The Beatles como «Norwegian Wood» gracias a las lecciones de Ravi Shankar.',
      ],
      [
        '¿Qué instrumento aerófono con bolsa de aire y tubos sonoros es un emblema tradicional de Escocia y del norte de España?',
        ['La gaita', 'El oboe', 'La ocarina', 'El acordeón'],
        'La bolsa actúa como depósito de aire para mantener un sonido continuo incluso mientras el músico vuelve a inspirar.',
      ],
      [
        '¿Qué famoso nombre italiano identifica a los violines antiguos fabricados en Cremona considerados los más valiosos del mundo?',
        ['Stradivarius', 'Steinway', 'Fender', 'Yamaha'],
        'Algunos ejemplares bien conservados de Antonio Stradivari han superado los 15 millones de dólares en subastas.',
      ],
      [
        '¿Cuál es el álbum musical más vendido de todos los tiempos a nivel mundial?',
        ['«Thriller» de Michael Jackson', '«Back in Black» de AC/DC', '«The Dark Side of the Moon» de Pink Floyd', '«Abbey Road» de The Beatles'],
        'Publicado en 1982, siete de sus nueve canciones llegaron al Top 10 de Estados Unidos y ganó ocho premios Grammy.',
      ],
      [
        '¿Qué indica la abreviatura «pp» («pianissimo») en una partitura musical?',
        ['Tocar muy suave', 'Tocar muy rápido', 'Tocar con pedal', 'Tocar dos veces'],
        'De hecho, el nombre completo del piano es «pianoforte» porque fue el primer teclado capaz de sonar tanto suave como fuerte.',
      ],
      [
        '¿Cómo se llama la fina varilla que sostiene el director de orquesta para marcar el compás y la expresión?',
        ['La batuta', 'El arco', 'La baqueta', 'La púa'],
        'Antes de popularizarse en el siglo XIX, los directores marcaban el ritmo golpeando el suelo con un bastón pesado, algo que le costó la vida a Jean-Baptiste Lully tras herirse el pie.',
      ],
      [
        '¿Qué instrumento de percusión tiene láminas de madera afinadas como un teclado que se golpean con baquetas?',
        ['El xilófono', 'El timbal', 'El pandero', 'El triángulo'],
        'Su nombre viene del griego «xylon» (madera) y «phone» (sonido), literalmente «sonido de madera».',
      ],
      [
        '¿Cómo se llama el intervalo musical de ocho notas que separa un «do» del siguiente «do» al doble de frecuencia?',
        ['Octava', 'Quinta', 'Tercera', 'Semitono'],
        'El oído humano percibe dos notas separadas por una octava como la misma nota, solo que más aguda o más grave.',
      ],
      [
        '¿Qué curioso instrumento electrónico inventado en 1920 se toca sin tocarlo, moviendo las manos cerca de dos antenas?',
        ['El theremín', 'El sintetizador', 'La melódica', 'El clavecín'],
        'Su sonido fantasmagórico se usó muchísimo en películas clásicas de ciencia ficción y en «Good Vibrations» de The Beach Boys.',
      ],
      [
        '¿Qué nombre recibe una agrupación musical de cámara formada por cuatro intérpretes, como dos violines, viola y violonchelo?',
        ['Cuarteto', 'Quinteto', 'Trío', 'Sexteto'],
        'El cuarteto de cuerda es una de las formaciones favoritas de compositores como Haydn, Mozart y Beethoven.',
      ],
    ],
  },
};
