// Preguntas de reserva: juego funciona sin clave de IA ni internet.
const m = (categoria, pregunta, correcta, otras, pista, explicacion = '') => ({ tipo: 'multiple', categoria, pregunta, opciones: [correcta, ...otras], correcta, pista, explicacion });
export const BANK = [
  m('Geografía', '¿Cuál es el río más largo de Sudamérica?', 'Amazonas', ['Orinoco', 'Paraná', 'Magdalena'], 'Cruza la selva tropical más grande del planeta.', 'Recorre más de 6.400 km.'),
  m('Astronomía', '¿Qué planeta tiene el día más corto del sistema solar?', 'Júpiter', ['Saturno', 'Marte', 'Mercurio'], 'También es el más grande de todos.', 'Gira en unas 10 horas.'),
  m('Arte', '¿Quién pintó "La persistencia de la memoria"?', 'Salvador Dalí', ['Joan Miró', 'Pablo Picasso', 'René Magritte'], 'Artista catalán, famoso por su bigote.', 'La terminó en 1931.'),
  m('Historia', '¿En qué año cayó el Muro de Berlín?', '1989', ['1987', '1991', '1985'], 'Ocurrió en noviembre, cerca del final de una década.', 'Cayó el 9 de noviembre de 1989.'),
  m('Ciencias', '¿Qué gas toman las plantas para la fotosíntesis?', 'Dióxido de carbono', ['Oxígeno', 'Nitrógeno', 'Helio'], 'Es lo mismo que exhalamos al respirar.'),
  m('Literatura', '¿Quién escribió "Cien años de soledad"?', 'Gabriel García Márquez', ['Mario Vargas Llosa', 'Julio Cortázar', 'Isabel Allende'], 'Nació en Aracataca y ganó el Nobel en 1982.'),
  m('Videojuegos', '¿En qué reino ocurre la mayoría de juegos de The Legend of Zelda?', 'Hyrule', ['Azeroth', 'Tamriel', 'Midgar'], 'Su nombre empieza con una letra muda en español.'),
  m('Gastronomía', '¿De qué país es originario el sushi moderno?', 'Japón', ['China', 'Tailandia', 'Corea del Sur'], 'Es un archipiélago del este de Asia.'),
  { tipo: 'truefalse', categoria: 'Naturaleza', pregunta: 'Los pulpos tienen tres corazones.', correcta: 'V', pista: 'Su sistema circulatorio es bastante raro para nosotros.', explicacion: 'Dos bombean a las branquias, uno al resto del cuerpo.' },
  { tipo: 'truefalse', categoria: 'Geografía', pregunta: 'La Gran Muralla China se ve a simple vista desde la Luna.', correcta: 'F', pista: 'Piensa en su ancho, no en su largo.', explicacion: 'Es demasiado angosta para verse a esa distancia.' },
  { tipo: 'truefalse', categoria: 'Medicina', pregunta: 'Los adultos tienen más huesos que los bebés.', correcta: 'F', pista: 'Algunas piezas se fusionan al crecer.', explicacion: 'Un adulto tiene unos 206; un bebé, cerca de 300.' },
  { tipo: 'order', categoria: 'Música', pregunta: 'Ordena estos álbumes de Queen, del más antiguo al más reciente.', opciones: ['Queen II', 'A Night at the Opera', 'News of the World', 'The Game', 'Innuendo'], pista: 'El que incluye Bohemian Rhapsody salió en 1975.', explicacion: '1974, 1975, 1977, 1980 y 1991.' },
  { tipo: 'order', categoria: 'Astronomía', pregunta: 'Ordena estos planetas, del más cercano al más lejano del Sol.', opciones: ['Mercurio', 'Venus', 'Marte', 'Saturno', 'Neptuno'], pista: 'El planeta rojo queda justo en la mitad de esta lista.' },
  { tipo: 'order', categoria: 'Historia', pregunta: 'Ordena estos hechos, del más antiguo al más reciente.', opciones: ['Revolución francesa', 'Independencia de Colombia', 'Primera Guerra Mundial', 'Llegada a la Luna'], pista: 'Dos ocurrieron en el siglo XX.', explicacion: '1789, 1810, 1914 y 1969.' },
  { tipo: 'matching', categoria: 'Geografía', pregunta: 'Empareja cada país con su capital.', pares: [['Australia', 'Canberra'], ['Canadá', 'Ottawa'], ['Turquía', 'Ankara'], ['Brasil', 'Brasilia']].map(([izquierda, derecha]) => ({ izquierda, derecha })), pista: 'Ninguna es la ciudad más poblada de su país.' },
  { tipo: 'matching', categoria: 'Mitología', pregunta: 'Empareja cada dios griego con su dominio.', pares: [['Poseidón', 'El mar'], ['Hades', 'El inframundo'], ['Ares', 'La guerra'], ['Hermes', 'Los mensajes']].map(([izquierda, derecha]) => ({ izquierda, derecha })), pista: 'El de sandalias aladas corre de un lado a otro.' },
  { tipo: 'multianswer', categoria: 'Ciencias', pregunta: '¿Cuáles de estos son gases nobles?', opciones: ['Neón', 'Argón', 'Hidrógeno', 'Cloro'], correcta: ['Neón', 'Argón'], pista: 'Uno da nombre a letreros luminosos. Son dos en total.' },
  { tipo: 'open', categoria: 'Cine', pregunta: '¿Qué película animada cuenta la vida de juguetes cuando nadie los mira?', correcta: 'Toy Story', pista: 'Fue el primer largometraje de Pixar, en 1995.' },
  { tipo: 'numeric', categoria: 'Matemáticas', pregunta: '¿Cuántas caras tiene un dodecaedro?', correcta: '12', pista: 'Tiene las mismas que los meses del año.' },
  { tipo: 'fill', categoria: 'Literatura', pregunta: '"En un lugar de la ____, de cuyo nombre no quiero acordarme".', correcta: 'Mancha', pista: 'Es una región del centro de España.' },
];
