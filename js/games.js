// Mini juegos. Agregar uno = una entrada aquí. Con `ve` es por turnos: juega un equipo con reloj y lista de retos.
// ve: quién lee el reto. 'actor' = solo el celular de quien actúa, 'todos' = TV, 'host' = solo el host.
// cada: el reloj vuelve a empezar en cada reto. pide: campos que se le piden a Gemini.
const cosas = q => `"lista":[6 textos, ${q}]`;
export const GAMES = {
  susurro: { icon: '🎧', name: 'Audífonos locos', secs: 60, ve: 'actor', regla: 'Un compañero se pone audífonos con música a todo volumen. Quien tiene la carta le dice la frase y él la repite leyendo los labios.', pide: cosas('frases graciosas y absurdas de 4 a 7 palabras, fáciles de leer en los labios') },
  mime: { icon: '🎭', name: 'Mímica', secs: 60, ve: 'actor', regla: 'Actúa sin hablar ni hacer sonidos. Su equipo adivina.', pide: cosas('acciones, oficios, películas o situaciones fáciles de actuar') },
  tabu: { icon: '🚫', name: 'Palabra prohibida', secs: 60, ve: 'actor', regla: 'Describe la palabra sin decirla y sin usar las prohibidas. Su equipo adivina.', pide: '"lista":[6 objetos {"palabra":"palabra conocida por todos","prohibidas":[las 3 palabras más obvias para describirla]}]' },
  tararea: { icon: '🎵', name: 'Tararea la canción', secs: 60, ve: 'actor', regla: 'Tararea o silba, sin decir ni una palabra. Su equipo adivina la canción.', pide: cosas('"título, artista" de canciones famosísimas en Latinoamérica con melodía reconocible') },
  imita: { icon: '🦜', name: 'El imitador', secs: 60, ve: 'actor', regla: 'Imita la voz, los gestos o el sonido, sin decir el nombre. Su equipo adivina.', pide: cosas('personajes de ficción, animales u objetos con voz, gesto o sonido inconfundible') },
  dibujo: { icon: '🙈', name: 'Dibujo a ciegas', secs: 60, ve: 'actor', regla: 'Lee la palabra, cierra los ojos y dibújala en papel. Su equipo adivina.', pide: cosas('cosas concretas que se dibujan en 10 segundos') },
  tres: { icon: '⏱️', name: 'Tres en diez', secs: 10, cada: true, ve: 'todos', regla: 'Nombra 3 en 10 segundos. El reloj no perdona.', pide: cosas('retos que empiezan con "3" y piden nombrar cosas cotidianas, como "3 cosas que se pierden en casa"') },
  emojis: { icon: '😜', name: 'Descifra los emojis', regla: '¿Qué se esconde en estos emojis?', pide: '"correcta":"película, canción, serie o refrán famoso". La pregunta son SOLO de 3 a 6 emojis que lo representan, sin texto' },
  letra: { icon: '🎤', name: 'Llena la letra', regla: 'Completa los espacios. Vale cantarla.', pide: '"correcta":"palabras que faltan, en orden","explicacion":"título y artista","busqueda":"título artista audio oficial". La pregunta es UN solo verso corto y real, de 12 palabras como máximo, de una canción famosísima en Latinoamérica, con 1 a 3 palabras reemplazadas por ____. Solo la frase más repetida del coro, la que canta todo el mundo, mejor si contiene el título. En "revision" escribe primero esa frase entera y qué artista la canta; si no la sabes palabra por palabra, usa otra canción más famosa' },
  duelo: { icon: '🤸', name: 'Reto en vivo', secs: 30, regla: 'Pasa uno por equipo. El host decide quién gana.', pide: '"correcta":"cómo se decide quién gana, en 1 frase", siempre presente. La "pregunta" es la orden completa, que dice qué hacer y con qué objeto (como "Doblen una servilleta en forma de barco"): un reto divertido para uno de cada equipo a la vez, de 30 segundos, que pueda hacer alguien de 70 años sin riesgo, sentado o de pie, corto de explicar, sin caminar, correr, fuego, vidrio, cosas filosas ni nada en la boca, con objetos que hay en cualquier casa' },
  precio: { icon: '🏷️', name: 'El precio es correcto', secs: 45, temas: ['Mercado', 'Restaurante', 'Transporte', 'Ropa', 'Tecnología', 'Hogar', 'Servicios', 'Salidas'], regla: '¿Cuánto cuesta en Medellín? Escribe el precio en tu celular. Gana el más cercano sin pasarse.', pide: '"correcta":"precio típico en pesos colombianos, solo el número". La pregunta nombra UN producto o servicio concreto que se compra en Medellín, Colombia, con marca, tamaño o lugar para que el precio sea claro (como "Una bandeja paisa en un restaurante típico"), sin decir el precio. Usa precios actuales de Medellín' },
  // grupo: reglas en grupo.js
  probable: { icon: '👉', name: '¿Quién es más probable?', secs: 30, grupo: true, regla: 'Vota en secreto desde tu celular. Suma 1 punto cada voto que coincida con la mayoría.', pide: '"correcta":"La mayoría". La pregunta empieza con "¿Quién" y pide votar por alguien del grupo, graciosa y sin ofender ni avergonzar (como "¿Quién se dormiría en una boda?")' },
  verdades: { icon: '🤥', name: 'Dos verdades y una mentira', secs: 45, grupo: true, regla: 'Escribe dos verdades y una mentira. Tu equipo suma 1 punto por cada rival engañado.', pide: '"correcta":"La mentira". No es trivia: el jugador contará anécdotas de su propia vida. La pregunta es solo el tema, ligero, y empieza con "Tres cosas que" (como "Tres cosas que te pasaron viajando")' },
  bomba: { icon: '💣', name: 'La bomba', grupo: true, regla: 'Di una respuesta y pasa la bomba, sin repetir. Nadie sabe cuándo explota.', pide: '"correcta":"3 ejemplos". La pregunta es solo una categoría con más de 20 respuestas fáciles (como "Marcas de carros" o "Cosas que hay en una cocina")' },
  telepatia: { icon: '🧠', name: 'Telepatía', secs: 45, grupo: true, regla: 'Dos del mismo equipo escriben 3 palabras sin hablarse. Cada coincidencia da 1 punto.', pide: '"correcta":"3 ejemplos". La pregunta es solo un tema concreto donde casi todos piensan lo mismo (como "Cosas que llevas a la playa")' },
  cien: { icon: '📊', name: '100 personas dijeron', grupo: true, regla: 'Adivinen las respuestas más populares. A los 3 fallos, el rival puede robar.', pide: '"respuestas":[6 objetos {"texto":"respuesta de 1 a 3 palabras","puntos":número}] de más a menos popular, distintas entre sí, los puntos suman 100. La pregunta es de encuesta callejera (como "Diga algo que la gente hace apenas se despierta")' },
};
// Misiones secretas. k = el motor la cuenta sola hasta goal; sin k, el jugador avisa y el host juzga.
export const CUENTA = { racha: 'El juego: aciertos seguidos', timbre: 'El juego: veces que timbra primero', carta: 'El juego: cartas usadas', robo: 'El juego: acierta lo que otro equipo falló', mini: 'El juego: mini juegos con 3 aciertos o más' };
export const MISIONES = [
  { text: 'Acierta 2 preguntas seguidas.', pts: 3, k: 'racha', goal: 2 },
  { text: 'Timbra primero 3 veces.', pts: 2, k: 'timbre', goal: 3 },
  { text: 'Logra 3 aciertos en un solo mini juego.', pts: 3, k: 'mini', goal: 1 },
  { text: 'Usa 2 cartas.', pts: 2, k: 'carta', goal: 2 },
  { text: 'Acierta una pregunta que otro equipo haya fallado.', pts: 3, k: 'robo', goal: 1 },
  { text: 'Haz que un rival diga la palabra "obvio".', pts: 3 },
  { text: 'Logra que alguien te choque la mano sin pedírselo.', pts: 2 },
  { text: 'Di "aguacate" en tres frases distintas sin que nadie pregunte por qué.', pts: 3 },
  { text: 'Consigue que un rival te sirva algo de tomar.', pts: 3 },
  { text: 'Haz que dos personas canten contigo.', pts: 3 },
  { text: 'Convence a un rival de cambiar su respuesta.', pts: 4 },
  { text: 'Haz reír al host a carcajadas.', pts: 2 },
  { text: 'Logra que alguien cuente una anécdota de su infancia.', pts: 2 },
  { text: 'Haz que un rival te dé la razón en voz alta.', pts: 3 },
  // Trampas: el dueño la activa cuando un rival cae; pts es lo que pierde el equipo que cayó.
  { text: 'Un rival se pone de pie.', pts: 1, k: 'trampa' },
  { text: 'Un rival dice "no sé".', pts: 1, k: 'trampa' },
  { text: 'Un rival mira el celular para algo que no es el juego.', pts: 1, k: 'trampa' },
  { text: 'Un rival cruza los brazos.', pts: 1, k: 'trampa' },
  { text: 'Un rival dice tu nombre.', pts: 1, k: 'trampa' },
  { text: 'Un rival pregunta cómo va el marcador.', pts: 1, k: 'trampa' },
  { text: 'Un rival le discute una respuesta al host.', pts: 2, k: 'trampa' },
  { text: 'Un rival bosteza.', pts: 1, k: 'trampa' },
  { text: 'Un rival aplaude.', pts: 1, k: 'trampa' },
  { text: 'Un rival canta o tararea sin que se lo pidan.', pts: 1, k: 'trampa' },
  { text: 'Un rival come algo mientras el host lee la pregunta.', pts: 1, k: 'trampa' },
  { text: 'Un rival dice una grosería.', pts: 1, k: 'trampa' },
  { text: 'Un rival se ríe de su propio chiste.', pts: 2, k: 'trampa' },
  { text: 'Un rival toma un trago sin brindar.', pts: 1, k: 'trampa' },
  { text: 'Un rival choca la mano con alguien de su equipo.', pts: 1, k: 'trampa' },
];
// Temas de fiesta: con categorías de examen (Medicina, Matemáticas) los juegos salían como tarea.
export const TEMAS = ['Cine', 'Música', 'Comida', 'Vida diaria', 'Animales', 'Familia', 'Viajes', 'Fiestas', 'Los 90 y 2000', 'Telenovelas', 'Oficios', 'Famosos'];
export const isGame = t => !!GAMES[t];
export const isTurn = t => !!GAMES[t]?.ve;

// Sorpresas entre preguntas. El motor las ejecuta en giro().
// icono, nombre, texto, a quién se le puede aplicar
export const GIROS = {
  doble: ['💰', 'Todo al doble', 'Lo que viene vale el doble.', []],
  lluvia: ['🎁', 'Lluvia bendita', 'Cada equipo recibe una carta bendita.', ['team', 'player']],
  problema: ['🌩️', 'Rayo inoportuno', 'Una carta problema cae sobre {x}.', ['team', 'player']],
  mono: ['🐒', 'El mono dorado', '{x} encuentra 2 puntos sin hacer nada.', ['team']],
  estatua: ['🗿', 'Estatua viviente', '{x} solo puede moverse para timbrar, hasta la próxima pregunta.', ['player']],
  dado: ['🎲', 'El dado llama', '{x} debe lanzar el D20.', ['player']],
  impuesto: ['👑', 'Impuesto real', '{x} va ganando: entrega 1 punto al último lugar.', ['team']],
  mision: ['📜', 'Mensajero nocturno', 'Alguien acaba de recibir una misión secreta. ¿Quién será?', ['player']],
  trueque: ['🔀', 'Trueque', 'Los equipos se pasan sus cartas entre ellos.', []],
};
