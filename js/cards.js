// Mazo. Cada carta lleva `action`: qué ejecuta el motor. Ver ACTIONS.
export const ACTIONS = {
  restrict: 'Carta problema: el objetivo cumple una regla',
  eliminate: 'Quita 2 opciones incorrectas',
  double: 'Próximo acierto vale doble',
  block: 'Equipo rival no puede timbrar',
  peek: 'Ver categoría de la siguiente pregunta',
  hint: 'Muestra pista',
  second: 'Segunda oportunidad si falla',
  choosetype: 'Elegir tipo de la próxima pregunta',
  time: 'Suma segundos al cronómetro',
  cleanse: 'Quita cartas problema propias',
  steal: 'Toma la palabra ya',
  skip: 'Pasa la pregunta sin penalización',
  immunity: 'Próximo error no cuenta',
  vip: 'Prioridad en empate de timbre',
  curse: 'Carta problema al azar para un rival',
  points: 'Suma o resta puntos propios',
  stealpoints: 'Roba puntos a un rival',
  dicestreak: 'D20 decide aciertos para ganar ronda',
  dicepoints: 'D20 decide puntos en juego',
  dicecurse: 'D20: carta problema al equipo líder',
  dicetime: 'D20: segundos extra para el último',
  diceduel: 'D20 entre equipos, el mayor elige tipo',
  duel: 'Solo quien la usa y un rival timbran en una pregunta',
  mirror: 'La próxima carta problema regresa a quien la envió',
  bet: 'Próxima respuesta: doble si acierta, pierde 2 puntos si falla',
  mission: 'Recibe una misión secreta',
  manual: 'El host la aplica de palabra',
};
export const TYPES = { bad: 'Carta problema', good: 'Carta bendita', player: 'Guerrero', dice: 'Dado' };
const c = (id, icon, name, effect, action, n = 1, unit = 'preguntas', target = 'self', val = 0, secret = false) =>
  ({ id, icon, name, effect, action, dur: { n, unit }, target, val, secret }); // secret: no se puede revelar ni sale en la TV

export const DEFAULT_CARDS = {
  bad: [
    c('b1','👅','Solo la I','Solo pueden usar la vocal I. Otra vocal: pierden 2 puntos.','restrict',1,'preguntas','team'),
    c('b2','🍌','Hablen como Minions','Hablen como minions. Si hablan normal: pierden 2 puntos.','restrict',1,'preguntas','any'),
    c('b3','🌀','Idioma Inventado','Comuníquense en un idioma inventado, sin palabras reales.','restrict',1,'preguntas','team'),
    c('b4','🤫','Solo Susurros','Respondan en susurros. Si hablan fuerte: pierden 2 puntos.','restrict',1,'preguntas','any'),
    c('b5','🎭','En Rima','Cada oración debe rimar con la anterior. Sin rima: pierden 2 puntos.','restrict',1,'preguntas','any'),
    c('b6','🔄','Al Revés','Digan las palabras de cada oración de atrás hacia adelante.','restrict',1,'preguntas','any'),
    c('b7','👤','Tercera Persona','Hablen de sí mismos en tercera persona.','restrict','d20','minutos','any'),
    c('b8','👃','Dedo en la Nariz','Respondan con un dedo en la nariz, sin quitarlo.','restrict',1,'preguntas','player'),
    c('b9','🦩','Un Solo Pie','Párense en un solo pie al responder.','restrict',1,'preguntas','any'),
    c('b10','👏','Palmada Ritual','Aplaudan 3 veces antes de cada respuesta. Si no, no vale.','restrict','d20','preguntas','any'),
    c('b11','🐢','Cámara Lenta','Hablen y muévanse en cámara lenta al responder.','restrict',1,'preguntas','any'),
    c('b12','🎤','Todo Cantado','Solo valen las respuestas cantadas.','restrict',1,'preguntas','any'),
    c('b13','🗿','Cara de Piedra','Prohibido reír. Quien se ría hace perder 1 punto a su equipo.','restrict',2,'preguntas','team'),
    c('b14','📺','Final de Telenovela','Responde llorando, como en el último capítulo.','restrict',1,'preguntas','player'),
    c('b15','🦜','El Eco','Repite la última palabra de cada frase que te digan.','restrict',3,'minutos','player'),
    c('b16','👑','Su Majestad','Llamen "su majestad" a los rivales cada vez que les hablen.','restrict',2,'preguntas','team'),
    c('b17','💪','Codo Valiente','Solo puedes timbrar con el codo.','restrict',2,'preguntas','player'),
    c('b18','👂','Tic Misterioso','Tócate la oreja antes de cada respuesta. No puedes explicar por qué.','restrict',3,'preguntas','player',0,true),
    c('b19','🙊','Palabra Vetada','No puedes decir "yo". Cada vez que lo digas, tu equipo pierde 1 punto.','restrict',5,'minutos','player',0,true),
  ],
  good: [
    c('g1','✂️','Eliminar 2 Opciones','Desaparecen 2 opciones incorrectas.','eliminate',1,'uso'),
    c('g2','✨','Respuesta x2','La próxima respuesta correcta vale el doble.','double',1,'uso'),
    c('g3','🚫','Bloqueo Total','El equipo rival no puede timbrar en la próxima pregunta.','block',1,'preguntas','team'),
    c('g4','🔮','Ver Categoría','Ven en secreto la categoría de la siguiente pregunta.','peek',1,'uso'),
    c('g5','💡','Pista Gratis','Aparece una pista sin penalización.','hint',1,'uso'),
    c('g6','🔁','Segunda Oportunidad','Si fallan, intentan una vez más.','second',1,'uso'),
    c('g7','📖','Elegir Tipo','Eligen el tipo de la próxima pregunta.','choosetype',1,'uso'),
    c('g8','⏰','+30 Segundos','30 segundos más en ronda relámpago.','time',1,'uso','self',30),
    c('g9','🛡','Anular Problema','Quita toda carta problema activa del equipo.','cleanse',1,'uso'),
    c('g10','⚔️','Robar Turno','Toman la palabra antes de que termine la lectura.','steal',1,'uso'),
    c('g11','🪙','Cofre Escondido','El equipo gana 2 puntos.','points',1,'uso','self',2),
    c('g12','🎰','Doble o Nada','Próxima respuesta: vale doble si aciertan. Si fallan, pierden 2 puntos.','bet',1,'uso'),
    c('g13','🪞','Escudo Espejo','La próxima carta problema regresa a quien la envió.','mirror',1,'uso','self',0,true),
    c('g14','🧲','Imán Silencioso','Roban 1 punto a un rival. La TV no dice quién fue.','stealpoints',1,'uso','team',1,true),
    c('g15','📞','Llamada a un Amigo','30 segundos para llamar a quien quieran y pedir ayuda.','manual',1,'uso'),
  ],
  player: [
    c('p1','⏭','Pasar Pregunta','Pasa la pregunta sin penalización.','skip',1,'uso'),
    c('p2','💥','Doble Individual','Tu próxima respuesta correcta vale el doble.','double',1,'uso'),
    c('p3','🤝','Pista al Compañero','Susurra una pista a un compañero.','manual',1,'uso'),
    c('p4','🛡','Inmunidad','Tu próximo error no cuenta.','immunity',1,'uso'),
    c('p5','⚡','Timbre VIP','Ganas todo empate de timbre.','vip',1,'preguntas'),
    c('p6','😈','Problema al Rival','Un rival recibe una carta problema al azar.','curse',1,'preguntas','player'),
    c('p7','🤺','Duelo Personal','Reta a un rival: solo ustedes dos timbran en una pregunta.','duel',1,'uso','player'),
    c('p8','🎰','Todo o Nada','Tu próxima respuesta vale doble. Si fallas, tu equipo pierde 2 puntos.','bet',1,'uso'),
    c('p9','🪞','Espejo Oculto','La próxima carta problema que te lancen regresa a quien la envió.','mirror',1,'uso','self',0,true),
    c('p10','🥷','Ladrón Silencioso','Roba 1 punto a un equipo rival. La TV no dice quién fue.','stealpoints',1,'uso','team',1,true),
    c('p11','📣','Última Palabra','Quítale la palabra a quien timbró primero.','steal',1,'uso'),
    c('p12','📜','Contrato Secreto','Recibes una misión secreta que da puntos de victoria.','mission',1,'uso','self',0,true),
  ],
  dice: [
    c('d1','🐉','Decreto del Dragón','D20 decide cuántos aciertos ganan la ronda.','dicestreak',1,'uso'),
    c('d2','🔮','Juicio del Oráculo','D20 decide los puntos en juego.','dicepoints',1,'uso'),
    c('d3','💀','Problema Aleatorio','Lanza el D20: el equipo líder recibe una carta problema.','dicecurse',1,'preguntas'),
    c('d4','🌪','Caos Bendito','D20 en segundos extra para el último lugar.','dicetime',1,'uso'),
    c('d5','⚖️','El Destino Decide','Cada equipo lanza. El mayor elige tipo de pregunta.','diceduel',1,'uso'),
  ],
};

const DEF = Object.fromEntries(Object.values(DEFAULT_CARDS).flat().map(x => [x.id, x]));
// Nombres de antes, guardados en el navegador del host. Si no los cambió, pasan al nombre nuevo.
const VIEJO = { g9: 'Anular Maldición', p6: 'Maldición Rival', d3: 'Maldición Aleatoria', d4: 'Bendición del Caos' };
const parseDur = s => {
  s = String(s || '').toLowerCase();
  const n = /d20|dado/.test(s) ? 'd20' : (parseInt(s) || 1);
  if (/min/.test(s)) return { n, unit: 'minutos' };
  if (/preg|ronda/.test(s) || n === 'd20') return { n, unit: 'preguntas' };
  return { n: 1, unit: 'uso' };
};
export const cardHash = k => [k.name, k.effect].join('|').toLowerCase();

// Acepta cartas del formato viejo (duration, isAffliction, afflictTarget).
export function normalizeCard(k, type) {
  const d = DEF[k.id];
  if (d && VIEJO[k.id] === k.name) k = { ...k, name: d.name, effect: /maldici/i.test(k.effect || k.desc) ? d.effect : k.effect || k.desc, actionFor: undefined };
  const o = { id: k.id, icon: k.icon || '🃏', name: k.name || 'Sin nombre', effect: k.effect || k.desc || '', type,
    action: k.action, target: k.target, val: k.val || 0, secret: !!(k.secret ?? d?.secret), dur: k.dur, actionFor: k.actionFor };
  if (!o.dur) o.dur = (d && !k.duration) || (d && d.name === k.name) ? { ...d.dur } : parseDur(k.duration);
  if (k.usesDice && !k.dur && type !== 'dice') o.dur.n = 'd20';
  if (!o.target) o.target = (k.isAffliction && k.afflictTarget !== 'none' && k.afflictTarget) || (d && d.target) || (type === 'bad' ? 'any' : 'self');
  if (!o.action && d && d.name === k.name) { o.action = d.action; o.val = d.val; }
  if (!o.action && (type === 'bad' || k.isAffliction)) o.action = 'restrict';
  if (o.action === 'restrict' && o.target === 'self') o.target = 'any';
  return o; // action undefined => la interpreta la IA una sola vez
}
export function normalizeDeck(raw) {
  const out = {};
  // Mazo guardado antes de la versión 2: suma una vez las cartas nuevas del juego. Después, si el host las borra, no vuelven.
  const vieja = id => +id.slice(1) <= { b: 10, g: 10, p: 6, d: 5 }[id[0]];
  const con = t => !raw?.[t] ? DEFAULT_CARDS[t] : raw.v >= 2 ? raw[t] : [...raw[t], ...DEFAULT_CARDS[t].filter(d => !vieja(d.id) && !raw[t].some(k => k.id === d.id))];
  for (const t of Object.keys(TYPES)) out[t] = con(t).map(k => normalizeCard(k, t));
  return out;
}
export const durText = d => !d || d.unit === 'uso' ? '1 uso'
  : d.n === 'd20' ? `D20 ${d.unit}` : `${d.n} ${d.n == 1 ? d.unit.slice(0, -1) : d.unit}`;
