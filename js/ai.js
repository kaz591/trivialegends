// Gemini. Clave vive solo en el navegador del host (localStorage).
import { normalizeQuestion, hintLeaks, plain, shuffle } from './engine.js';
import { GAMES, TEMAS, isGame, isTurn } from './games.js';
import { ACTIONS, cardHash } from './cards.js';
import { BANK } from './bank.js';
const API = 'https://generativelanguage.googleapis.com/v1beta/';
export const store = { get: (k, d = null) => { try { const v = localStorage.getItem(k); return v ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* lleno o bloqueado */ } }, json(k, d) { try { return JSON.parse(this.get(k)) ?? d; } catch { return d; } } };
export const hasKey = () => !!store.get('gemini_api_key');
export const CATS = ['Historia', 'Ciencias', 'Geografía', 'Música', 'Deportes', 'Cine', 'Literatura', 'Arte', 'Tecnología', 'Matemáticas', 'Naturaleza', 'Medicina', 'Astronomía', 'Gastronomía', 'Mitología', 'Videojuegos', 'Anime', 'Series de TV', 'Cultura general'];
export const allCats = () => [...new Set([...CATS, ...store.json('trivia_custom_categories', [])])];

let known = null;
export async function listModels() {
  const r = await fetch(`${API}models?pageSize=200&key=${encodeURIComponent(store.get('gemini_api_key', ''))}`); const d = await r.json();
  if (!r.ok) throw new Error(errText(r.status, d));
  known = (d.models || []).filter(m => m.supportedGenerationMethods?.includes('generateContent')).map(m => m.name.replace('models/', '')); return known;
}
const errText = (s, d) => s === 400 && /key/i.test(d?.error?.message || '') || s === 401 || s === 403 ? 'Clave de Gemini inválida. Revísala en Ajustes.' : s === 429 ? 'Gemini sin cuota por ahora. Espera un minuto.' : d?.error?.message || `Error ${s} de Gemini`;
const lentos = store.json('gemini_lentos', {}); // modelo que se pasó del minuto: diez minutos al final de la fila, para no esperarlo en cada pedido
const lento = m => { lentos[m] = Date.now(); store.set('gemini_lentos', JSON.stringify(lentos)); };
async function candidates() {
  // El mejor va primero siempre: si un día estuvo saturado, no quedarse para siempre con el de respaldo.
  const base = ['gemini-flash-latest', store.get('gemini_model'), 'gemini-2.5-flash', 'gemini-flash-lite-latest'];
  if (!known) try { await listModels(); } catch (e) { if (/inválida/.test(e.message)) throw e; }
  const flash = (known || []).filter(m => /flash/.test(m) && !/image|tts|audio|live|embed|omni/.test(m)).sort().reverse();
  const l = [...new Set([...base, ...flash])].filter(m => m && (!known || known.includes(m))).slice(0, 8), tarda = m => Date.now() - (lentos[m] || 0) < 600000; return [...l.filter(m => !tarda(m)), ...l.filter(tarda)];
}
// Sin maxOutputTokens bajo: modelos nuevos gastan tokens "pensando" y cortaban la pista a media frase.
async function uno(m, prompt, fotos, signal) {
  const r = await fetch(`${API}models/${m}:generateContent?key=${encodeURIComponent(store.get('gemini_api_key', ''))}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal,
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }, ...fotos] }], generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 16384, temperature: 0.9, ...(/2\.5-flash/.test(m) ? { thinkingConfig: { thinkingBudget: 512 } } : {}) } }) }); // "revision" ya lo hace razonar por escrito
  const d = await r.json(); if (!r.ok) throw new Error(errText(r.status, d));
  const t = (d.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join(''); return JSON.parse(t.replace(/^```(?:json)?|```$/g, '').trim());
}
// Carrera: si un modelo no contesta en `espera`, sale el siguiente a la par y gana el primero que responda. Antes uno colgado costaba un minuto.
async function ask(prompt, fotos = [], espera = 7000) {
  const l = await candidates();
  return new Promise((ok, no) => {
    const en = new Set(), ctl = new AbortController(); let i = 0, fin = false, reloj, last = new Error('Gemini no respondió');
    const cierra = (f, v) => { fin = true; clearTimeout(reloj); clearTimeout(tope); ctl.abort(); f(v); }, tope = setTimeout(() => cierra(no, new Error('Gemini tardó demasiado. Intenta otra vez.')), 60000);
    const sale = () => {
      clearTimeout(reloj); if (fin || en.size >= 3) return; if (i >= l.length) { if (!en.size) cierra(no, last); return; }
      const m = l[i++], n = i; en.add(m); reloj = setTimeout(sale, espera);
      uno(m, prompt, fotos, AbortSignal.any([ctl.signal, AbortSignal.timeout(espera * 3)])).then(out => { if (fin) return; for (const x of en) if (l.indexOf(x) < n - 1) lento(x); store.set('gemini_model', m); cierra(ok, out); },
        e => { en.delete(m); if (fin) return; lento(m); if (e.name === 'TimeoutError') { e = new Error('Gemini tardó demasiado. Intenta otra vez.'); } last = e; if (/inválida/.test(e.message)) cierra(no, e); else sale(); });
    };
    sale();
  });
}
const FORMAT = {
  multiple: '"opciones":[4 textos],"correcta":"texto exacto de la opción correcta"', multianswer: '"opciones":[4 textos],"correcta":[2 o 3 textos exactos]', truefalse: '"correcta":"V" o "F"',
  order: '"opciones":[4 o 5 elementos reales YA en el orden correcto]. La pregunta dice qué ordenar y con qué criterio', matching: '"pares":[4 objetos {"izquierda","derecha"} correctos]', open: '"correcta":"respuesta corta"',
  image: '"opciones":[4 textos],"correcta":"texto exacto","busqueda":"título exacto del artículo de Wikipedia en inglés de lo que se VE". Solo cosas cuya foto principal en Wikipedia las muestra claras: monumento, lugar, animal, planta, comida, instrumento, bandera ("Flag of Japan"), cuadro anterior a 1930, planeta o persona histórica. Nunca películas, series, personajes, logos, marcas, canciones ni ideas. Si la categoría es de eso, busca algo de ella que sí se pueda fotografiar (en Cine: un lugar de rodaje, un animal o una persona). La pregunta trata de lo que se ve, empieza por mirar la foto ("¿Qué animal es este?", "¿En qué país queda este lugar?", "¿Quién pintó este cuadro?") y no nombra la respuesta ni lo que aparece', fill: '"correcta":"palabra". La pregunta lleva ____', numeric: '"correcta":"número con unidad". Un número menor de 100 que se pueda recordar, contar o calcular (jugadores, cuerdas, países, patas); nunca medidas, récords ni conteos de especialista',
  lightning: '"lista":[10 objetos {"p":"pregunta muy corta","r":"respuesta de 1 a 3 palabras"}]', audio: '"correcta":"qué suena","busqueda":"búsqueda de YouTube para hallar ese sonido"', chain: '"correcta":"3 ejemplos válidos". La pregunta da la palabra inicial y la regla',
  song: '"correcta":"título de la canción y artista","busqueda":"título artista audio oficial". La pregunta pide seguir cantando cuando la música pare. No escribas letra de la canción',
  ...Object.fromEntries(Object.entries(GAMES).map(([k, g]) => [k, g.pide])),
};
// Se mide por cuánta gente acierta: "fácil" o "difícil" a secas daba preguntas regaladas o imposibles.
export const DIFF = {
  1: 'fácil: la aciertan 7 de cada 10 adultos, tras pensarla unos segundos. "¿Qué país tiene forma de bota?" es demasiado fácil; "¿Qué océano baña las costas de Chile?" es el nivel correcto',
  2: 'media: la acierta la mitad de un grupo de amigos. "¿Quién pintó la Mona Lisa?" es demasiado fácil; "¿Qué país le regaló a Estados Unidos la Estatua de la Libertad?" es el nivel correcto',
  3: 'difícil pero alcanzable: la aciertan 3 de cada 10. "¿Qué planeta gira acostado sobre su eje?" (Urano) es el nivel correcto; fechas exactas, nombres poco conocidos y datos de especialista son demasiado difíciles',
};
const MIXES = { random: 'Mezcla de todo', games: 'Solo mini juegos', quiz: 'Solo preguntas' };
// Los de un solo equipo no salen al azar: son el rescate a las 2 erradas, o el host los elige por nombre.
export const typeFits = (sel, t) => sel === 'random' ? !isTurn(t) : (sel === 'games' ? isGame(t) && !isTurn(t) : sel === 'quiz' ? !isGame(t) : sel === t);
export { MIXES };
const RANDOM = ['multiple', 'multiple', 'multianswer', 'truefalse', 'order', 'matching', 'open', 'numeric', 'fill', 'image'];
// Categoría manual aplica SOLO a la primera. Las demás: categorías distintas al azar.
export function planBatch({ type = 'random', cat = '', n = 5, own = false, rnd = Math.random }) { // own: solo las categorías propias del host
  const quiz = shuffle(RANDOM, rnd), games = shuffle(Object.keys(GAMES).filter(k => !isTurn(k)), rnd), par = rnd() < .5 ? 0 : 1; // mezcla: uno y uno
  const tipo = i => type === 'random' ? (l => l[(i >> 1) % l.length])(i % 2 === par ? games : quiz) : type === 'games' ? games[i % games.length] : type === 'quiz' ? quiz[i % quiz.length] : type;
  const mias = own ? store.json('trivia_custom_categories', []) : [], libre = l => shuffle((mias.length ? mias : l).filter(c => c.toLowerCase() !== cat.trim().toLowerCase()), rnd);
  const cats = libre(allCats()), temas = libre(TEMAS), used = new Set();
  const tema = t => { const l = !mias.length && GAMES[t]?.temas ? shuffle(GAMES[t].temas, rnd) : isGame(t) ? temas : cats, c = l.find(x => !used.has(x)) || l[Math.floor(rnd() * l.length)] || cat.trim(); used.add(c); return c; };
  return Array.from({ length: n }, (_, i) => { const t = tipo(i); return { tipo: t, categoria: i === 0 && cat.trim() ? cat.trim() : tema(t) }; });
}
const askKey = q => (isTurn(q.type) ? q.list.map(x => x.p).join(', ') : q.text).slice(0, 70);
const PISTA = `Pista: 1 o 2 frases completas con un dato NUEVO, concreto y verdadero sobre la respuesta (época, lugar, para qué sirve, con qué se relaciona, algo famoso que le pasó) que alguien de 35 años conozca. Usa solo datos de los que estés totalmente seguro: si dudas de uno (parentescos, fechas, quién hizo qué), usa otro. Debe permitir descartar por lo menos la mitad de las opciones, o acercarse mucho si no hay opciones, y aun así dejar una duda razonable. Inútil, prohibido: repetir la pregunta, "es muy famoso", "piensa bien", "es un país de Europa" si todas las opciones lo son. Delata, prohibido: la respuesta, palabras de ella, sinónimos, su traducción, iniciales o número de letras. En numéricas da una comparación o un rango; en ordenar, qué va primero o último; en verdadero o falso, un dato que haga dudar sin decir cuál es. Ejemplo, para no copiar: "¿Qué país regaló la Estatua de la Libertad?": mala "Es un país europeo"; buena "Ese mismo siglo levantó la torre de hierro más conocida del mundo".`;
export async function generate(opts) {
  const plan = planBatch(opts), asked = store.json('trivia_asked_questions', []);
  const prompt = `Crea ${plan.length} preguntas de trivia o mini juegos de fiesta en español neutro. Dificultad ${DIFF[opts.diff] || DIFF[2]}. Datos verificables, una sola respuesta posible.
Juegan amigos y familia de Latinoamérica, de 25 a 70 años y la mayoría cerca de 35, sin especialistas: elige temas que conozca alguien de 35 (también lo popular de los 90 y 2000) sin dejar fuera a los mayores; en anime, videojuegos, series y tecnología solo lo más famoso. Opciones incorrectas creíbles y del mismo tipo que la correcta. Al leer la respuesta deben pensar "casi lo tenía", no "imposible saberlo" ni "era obvio".
Prohibido que el enunciado, un título o una numeración delaten la respuesta (mal: "¿Cuántos años abarca Cien años de soledad?", ordenar Toy Story 1, 2 y 3). No uses los ejemplos de nivel como preguntas.
Cada objeto empieza con "revision", escrita antes que lo demás: comprueba el dato (en ordenar, el año o valor de cada elemento, y luego los pones en ese orden; en opciones, si cada una es verdadera o falsa) y estima cuántos de cada 10 la acertarían. Si dudas del dato, si es obvia o si no da el nivel pedido, cámbiala por otra de la misma categoría y el mismo tipo. La pregunta siempre trata de su categoría y nunca menciona estas instrucciones.
${plan.some(p => isGame(p.tipo)) ? 'En los mini juegos la categoría es el tema, la dificultad es qué tan conocido es lo que hay que adivinar, y no llevan "pista". Que den risa y se entiendan al instante. Sin temas sexuales, políticos ni crueles.\n' : ''}Respeta tipo y categoría de cada una, en este orden:
${plan.map((p, i) => `${i + 1}. tipo "${p.tipo}", categoría "${p.categoria}". Campos: ${FORMAT[p.tipo]}`).join('\n')}
Toda pregunta lleva además "revision","tipo","categoria","pregunta","explicacion" (1 frase) y "pista". ${PISTA}
No repitas: ${asked.join(' | ') || 'nada aún'}
Responde solo JSON: {"preguntas":[...]}`;
  const read = out => [].concat(out?.preguntas || out || []).map((r, i) => normalizeQuestion({ ...r, imageUrl: '', tipo: plan[i]?.tipo || r.tipo, categoria: plan[i]?.categoria || r.categoria })).filter(q => q && !asked.includes(askKey(q)));
  let list = read(await ask(prompt, [], 4000 + plan.length * 500)); if (!list.length) list = read(await ask(prompt, [], 4000 + plan.length * 500)); // a veces llega vacía o repetida: un reintento
  if (!list.length) throw new Error('Gemini devolvió preguntas incompletas. Intenta otra vez.');
  store.set('trivia_asked_questions', JSON.stringify([...asked, ...list.map(askKey)].slice(-100)));
  return conImagen(list);
}
export async function makeHint(q, answer) {
  const d = await ask(`Pregunta de trivia: ${JSON.stringify(q.text)}.${q.options ? ` Opciones: ${q.options.join(' | ')}.` : ''} Respuesta secreta: ${JSON.stringify(answer)}. ${PISTA} JSON: {"pista":"..."}`);
  const h = String(d.pista || '').trim(); if (!h || hintLeaks(h, q)) throw new Error('La pista decía la respuesta. Toca Pista otra vez.'); return h;
}
// IA lee solo cartas sin acción. Resultado queda guardado en la carta: no gasta tokens otra vez.
export const pendingCards = deck => Object.values(deck).flat().filter(c => !c.action || (c.actionFor && c.actionFor !== cardHash(c)));
export async function interpretCards(deck) {
  const todo = pendingCards(deck); if (!todo.length) return 0;
  const d = await ask(`Un juego de trivia por equipos tiene cartas. Asigna a cada carta la acción que el código debe ejecutar.
Acciones: ${Object.entries(ACTIONS).map(([k, v]) => `${k} = ${v}`).join('; ')}.
"objetivo": "self", "team" (equipo rival), "player" (jugador rival) o "any". "valor": número para points, stealpoints o time; si no, 0. Si nada encaja usa "manual".
Cartas: ${JSON.stringify(todo.map((c, i) => ({ i, nombre: c.name, efecto: c.effect })))}
JSON: {"cartas":[{"i":0,"accion":"","objetivo":"","valor":0}]}`);
  for (const r of d.cartas || []) { const c = todo[r.i]; if (!c) continue; c.action = ACTIONS[r.accion] ? r.accion : 'manual'; c.target = ['self', 'team', 'player', 'any'].includes(r.objetivo) ? r.objetivo : c.target; if (c.action === 'restrict' && c.target === 'self') c.target = 'any'; c.val = +r.valor || 0; c.actionFor = cardHash(c); }
  return todo.length;
}
// Foto del artículo exacto. Un resultado parecido no sirve: traía fotos que no tenían que ver.
export async function findImage(title) {
  if (!title) return '';
  const igual = t => { const a = plain(t), b = plain(title); return a === b || a.startsWith(b + ' ') || b.startsWith(a + ' '); };
  for (const l of ['en', 'es']) for (const que of ['titles=', 'generator=search&gsrlimit=5&gsrsearch=']) try {
    const u = `https://${l}.wikipedia.org/w/api.php?action=query&format=json&origin=*&redirects=1&prop=pageimages&piprop=thumbnail&pithumbsize=960&${que}${encodeURIComponent(title)}`;
    const p = Object.values((await (await fetch(u, { signal: AbortSignal.timeout?.(8000) })).json()).query?.pages || {}).sort((a, b) => a.index - b.index)
      .find(x => x.thumbnail && (que === 'titles=' || igual(x.title)) && !/locator|location|[_-]map|orthographic|logo/i.test(x.thumbnail.source)); if (p) return p.thumbnail.source;
  } catch { /* probar siguiente */ }
  return '';
}
const carga = url => !url ? false : typeof Image === 'undefined' ? true : new Promise(ok => { const i = new Image(); i.onload = () => ok(i.naturalWidth > 0); i.onerror = () => ok(false); setTimeout(() => ok(false), 8000); i.src = url; });
async function chica(url) { // foto reducida para que Gemini la mire
  if (typeof document === 'undefined') return [];
  const b = await createImageBitmap(await (await fetch(url)).blob()), k = Math.min(1, 448 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = b.width * k; c.height = b.height * k;
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height); return [{ inline_data: { mime_type: 'image/jpeg', data: c.toDataURL('image/jpeg', .8).split(',')[1] } }];
}
// Gemini mira las fotos en un solo pedido. Si no puede revisarlas, ninguna pasa: mejor una de la reserva que una equivocada.
async function corresponden(qs) {
  try {
    const fotos = await Promise.all(qs.map(async (q, i) => [{ text: `Foto ${i + 1}:` }, ...await chica(q.imageUrl)]));
    const d = await ask(`Revisa fotos para preguntas de trivia. Van en orden, numeradas. Para cada una: di qué se ve de verdad y luego si sirve. Sirve solo si muestra con claridad aquello de lo que habla la pregunta, si la respuesta correcta es cierta para lo que se ve y si la foto no trae escrita la respuesta. Un mapa, un libro, un logo o alguien que solo comparte el nombre no sirve.
${qs.map((q, i) => `${i + 1}. Pregunta: ${JSON.stringify(q.text)}. Respuesta: ${JSON.stringify(q.options[q.answer[0]])}`).join('\n')}
Responde solo JSON: {"fotos":[{"n":1,"se_ve":"...","sirve":true}]}`, fotos.flat());
    return qs.map((_, i) => (d.fotos || []).find(f => +f.n === i + 1)?.sirve === true);
  } catch { return qs.map(() => false); }
}
// Ninguna pregunta de imagen entra al juego sin su foto ya cargada y revisada. Si no hay, sale una de la reserva; sin internet, una de selección múltiple.
export async function conImagen(list) {
  const libre = t => shuffle(BANK.filter(q => q.tipo === t && !list.some(x => x.text === q.pregunta && x.imageUrl === (q.imageUrl || '')))), fotos = libre('image');
  const propia = q => BANK.some(x => x.imageUrl && x.imageUrl === q.imageUrl), bien = new Set();
  await Promise.all(list.filter(q => q.type === 'image').map(async q => { q.imageUrl ||= await findImage(q.search); if (await carga(q.imageUrl)) bien.add(q); }));
  const nuevas = [...bien].filter(q => !propia(q)); if (nuevas.length) (await corresponden(nuevas)).forEach((ok, i) => { if (!ok) bien.delete(nuevas[i]); });
  return Promise.all(list.map(async q => {
    if (q.type !== 'image' || bien.has(q)) return q;
    for (let i = 0; i < 3 && fotos.length; i++) { const r = fotos.pop(); if (await carga(r.imageUrl)) return normalizeQuestion(r); }
    return normalizeQuestion(libre('multiple')[0]);
  }));
}
export const ytId = u => String(u).match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{11})/)?.[1] || '';
export const ytStart = u => { const m = String(u).match(/[?&](?:t|start)=(\d+)/); return m ? +m[1] : 0; };
