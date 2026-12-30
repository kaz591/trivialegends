// Motor puro: sin DOM, sin red. Todo cambio pasa por dispatch(S, acción).
// Host manda. Celulares piden acciones; host valida, aplica, publica.
import { normalizeCard, TYPES } from './cards.js';
import { GAMES, GIROS, MISIONES, isTurn } from './games.js';
import { stats } from './stats.js';
import * as grupo from './grupo.js';

export const TEAM_DEFS = [
  { name: 'Los Dragones', color: '#e6b54a', crest: 'dragon' },
  { name: 'Los Fénix', color: '#ee6b52', crest: 'fenix' },
  { name: 'Los Grifos', color: '#74b4f2', crest: 'grifo' },
  { name: 'Los Basiliscos', color: '#bd9bf5', crest: 'basilisco' },
];
export const VER = '2026-12-30.23'; // la sube `npm run version` antes de publicar; TV y celulares abiertos se actualizan solos
export const COLORS = ['#e6b54a', '#ee6b52', '#74b4f2', '#bd9bf5', '#a8d15c', '#f291b8', '#5fd0c5', '#e9e2d0'];
export const Q_TYPES = {
  multiple: 'Selección múltiple', truefalse: 'Verdadero o falso', order: 'Ordenar', multianswer: 'Varias correctas',
  matching: 'Emparejar', open: 'Abierta', image: 'Imagen', fill: 'Completar frase', numeric: 'Numérica',
  lightning: 'Relámpago', audio: 'Sonido', chain: 'Cadena de palabras', song: 'Sigue cantando',
  ...Object.fromEntries(Object.entries(GAMES).map(([k, g]) => [k, g.name])),
};
const HAND_MAX = 10;
let seq = 0;
export const uid = () => Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 6);
export const shuffle = (a, rnd = Math.random) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const LET = ['A', 'B', 'C', 'D', 'E', 'F'];

export function newState(room) {
  return { v: 10, room, gameId: uid(), phase: 'setup', diff: 2, teams: TEAM_DEFS.slice(0, 2).map(t => ({ ...t })), perTeam: 2, players: [] };
}
export function newGame(S, now = Date.now(), keep = false) { // keep: revancha con los mismos jugadores
  const teams = S.teams.map(t => ({ name: t.name, color: t.color, crest: t.crest, score: 0, hand: [] }));
  const players = keep ? S.players.map(({ id, dev, ti, name }) => ({ id, dev, ti, name, correct: 0, hand: [] })) : [];
  if (!keep) teams.forEach((t, ti) => { for (let i = 0; i < S.perTeam; i++) players.push({ id: uid(), dev: null, ti, name: `Jugador ${i + 1}`, correct: 0, hand: [] }); });
  Object.assign(S, { gameId: uid(), phase: 'lobby', teams, players, queue: [], qi: -1, qPhase: 'none', effects: [], selected: players.map(p => p.id),
    buzz: { open: false, id: null, first: null }, failed: [], pick: null, props: [], miss: [], dice: null, diceQ: [], draw: null, hint: null, notes: [], ask: null,
    lastScore: null, event: null, timer: null, bonusTime: 0, race: null, duel: null, pts: null, mg: null, mgTi: null, guess: [], mj: null, mjTi: null, only: null, prevSel: null, giros: S.giros !== false, log: [], history: [], startedAt: now });
  return S;
}

// ---------- preguntas ----------
export function normalizeQuestion(r) {
  const type = Q_TYPES[r.tipo] ? r.tipo : 'open';
  const q = { id: uid(), type, cat: String(r.categoria || 'Cultura general'), text: String(r.pregunta || '').trim(), expl: String(r.explicacion || ''), hint: String(r.pista || ''),
    search: r.busqueda || r.imageSearch || '', imageUrl: r.imageUrl || '', gone: [] };
  const strip = s => String(s).replace(/^\s*(?:[A-F]|\d{1,2})\s*[.:)°-]\s+/i, '').trim();
  if (['multiple', 'image', 'multianswer'].includes(type)) {
    const ops = (r.opciones || []).map(strip).filter(Boolean).slice(0, 6);
    if (ops.length < 2) return null;
    const raw = Array.isArray(r.correcta) ? r.correcta.map(String) : type === 'multianswer' ? String(r.correcta).split(/[,;/]| y /) : [String(r.correcta)];
    const ans = raw.map(x => {
      const t = x.trim(); const m = t.match(/^([A-F])(?:\s*[.:)-].*)?$/i);
      if (m) return LET.indexOf(m[1].toUpperCase());
      return ops.findIndex(o => o.toLowerCase() === strip(t).toLowerCase());
    }).filter(i => i >= 0 && i < ops.length);
    if (!ans.length) return null;
    const perm = shuffle(ops.map((_, i) => i));
    q.options = perm.map(i => ops[i]); q.answer = ans.map(i => perm.indexOf(i)).sort();
  } else if (type === 'truefalse') {
    q.options = ['Verdadero', 'Falso']; q.answer = [/^\s*(v|true|sí|si)/i.test(String(r.correcta)) ? 0 : 1];
  } else if (type === 'order') {
    const ok = (r.opciones || []).map(strip).filter(Boolean);
    if (ok.length < 3) return null;
    q.correct = ok; let s = shuffle(ok); while (s.every((x, i) => x === ok[i])) s = shuffle(ok); q.options = s;
  } else if (type === 'matching') {
    const p = (r.pares || []).map(x => [String(x.izquierda ?? x.left ?? ''), String(x.derecha ?? x.right ?? '')]).filter(x => x[0] && x[1]);
    if (p.length < 2) return null;
    q.pairs = p; q.left = p.map(x => x[0]); const rs = p.map(x => x[1]); let s = shuffle(rs); while (rs.length > 1 && new Set(rs).size > 1 && s.every((x, i) => x === rs[i])) s = shuffle(rs); q.right = s;
  } else if (isTurn(type)) { // lista de retos; la regla la pone el juego, no la IA. Escrita a mano llega en `opciones`
    q.list = (r.lista || r.opciones || []).map(x => typeof x === 'string' ? { p: x.trim() } : { p: String(x?.palabra || x?.p || '').trim(), no: (x?.prohibidas || []).map(String).slice(0, 5) }).filter(x => x.p).slice(0, 12);
    if (!q.list.length) return null; q.text = GAMES[type].regla; q.hint = '';
  } else if (type === 'lightning') {
    q.list = (r.lista || []).map(x => ({ p: String(x.p || x.pregunta || ''), r: String(x.r || x.respuesta || '') })).filter(x => x.p);
    if (!q.list.length) return null; q.li = 0; q.text = q.text || 'Ronda relámpago';
  } else if (grupo.esGrupo(type)) {
    if (!q.text) return null; q.solution = String(r.correcta || GAMES[type].regla); q.hint = '';
    if (type === 'cien') { // escrita a mano: una respuesta por línea, con sus puntos al final
      q.list = (r.respuestas || r.opciones || []).map(x => typeof x === 'string' ? { p: x.replace(/[\s,:]*\d+\s*$/, '').trim(), n: +(x.match(/(\d+)\s*$/)?.[1] || 0) } : { p: String(x?.texto || '').trim(), n: Math.round(+x?.puntos) || 0 }).filter(x => x.p).slice(0, 8).sort((a, b) => b.n - a.n);
      if (q.list.length < 3) return null; q.solution = q.list.map(x => `${x.p}, ${x.n}`).join('\n');
    }
  } else if (type === 'precio') {
    q.price = price(r.correcta); if (!q.price) return null; q.solution = cop(q.price);
  } else q.solution = String(r.correcta ?? '').trim();
  if (type === 'duelo' && !q.solution) q.solution = 'El host decide quién gana.';
  if (!q.text || (['emojis', 'letra'].includes(type) && !q.solution)) return null;
  if (hintLeaks(q.hint, q)) q.hint = '';
  return q;
}
// '$18.000', '18,000.00 COP' o '18000' son el mismo precio
export const price = s => { const n = +(String(s ?? '').match(/\d[\d.,]*/)?.[0] || '').replace(/[.,]\d{1,2}$/, '').replace(/\D/g, ''); return n >= 100 && n < 1e10 ? n : 0; };
export const cop = n => '$' + String(n).replace(/\B(?=(\d{3})+$)/g, '.');
export const plain = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ]+/g, ' ').trim();
// Pista que dice la respuesta no sirve. Verdadero/falso, ordenar y emparejar no tienen una respuesta única que buscar.
export function hintLeaks(hint, q) {
  const a = ['multiple', 'image', 'multianswer'].includes(q.type) ? q.answer.map(i => q.options[i]) : [q.solution];
  return a.some(x => x && plain(x) && ` ${plain(hint)} `.includes(` ${plain(x)} `));
}
export function answerText(q) {
  if (!q) return '';
  if (q.type === 'order') return q.correct.map((x, i) => `${i + 1}. ${x}`).join('\n');
  if (q.type === 'matching') return q.pairs.map(p => `${p[0]}: ${p[1]}`).join('\n');
  if (q.type === 'lightning') return q.list.map(x => `${x.p} ${x.r}`).join('\n');
  if (isTurn(q.type)) return q.list.map(x => x.p).join('\n');
  if (q.answer) return q.answer.map(i => q.options.length === 2 && q.type === 'truefalse' ? q.options[i] : `${LET[i]}. ${q.options[i]}`).join('\n');
  return q.solution || '';
}

// ---------- consultas ----------
export const curQ = S => S.queue?.[S.qi] || null;
export const player = (S, id) => S.players.find(p => p.id === id);
export const byDev = (S, dev) => S.players.find(p => p.dev && p.dev === dev);
export const targetName = (S, t) => !t ? 'Todos' : t.id ? player(S, t.id)?.name || '?' : S.teams[t.ti]?.name || '?';
export const effectsOn = (S, t) => S.effects.filter(e => t.id ? e.target.id === t.id : !e.target.id && e.target.ti === t.ti);
const covers = (e, ti, id) => e.target.id ? e.target.id === id : e.target.ti === ti;
export function leftText(e, now = Date.now()) {
  if (e.pending) return 'Falta D20';
  if (e.unit === 'uso') return 'Hasta usarse';
  if (e.unit === 'minutos') { const s = Math.max(0, Math.round((e.until - now) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
  return `${e.left} ${e.left === 1 ? 'pregunta' : 'preguntas'}`;
}
export function findCard(S, u) {
  for (const p of S.players) { const c = p.hand.find(x => x.uid === u); if (c) return { card: c, owner: { ti: p.ti, id: p.id }, hand: p.hand }; }
  for (let ti = 0; ti < S.teams.length; ti++) { const c = S.teams[ti].hand.find(x => x.uid === u); if (c) return { card: c, owner: { ti }, hand: S.teams[ti].hand }; }
  if (S.draw?.uid === u) return { card: S.draw, owner: null, hand: null };
  return null;
}
export const needsTarget = c => ['restrict', 'block', 'curse', 'stealpoints', 'duel'].includes(c.action);
export function targetKinds(c) { return c.action === 'duel' ? ['player'] : c.action === 'block' || c.action === 'stealpoints' ? ['team'] : c.action === 'curse' ? ['player'] : c.target === 'team' ? ['team'] : c.target === 'player' ? ['player'] : ['team', 'player']; }
export function points(S, ti, id) {
  const base = S.pts && S.pts.qi === S.qi ? S.pts.n : S.diff;
  return base * (S.effects.some(e => ['double', 'bet'].includes(e.action) && covers(e, ti, id)) ? 2 : 1);
}
export const canBuzz = (S, p) => !!p && S.buzz.open && !S.buzz.first && S.selected.includes(p.id) && !S.failed.includes(p.ti)
  && !S.effects.some(e => e.action === 'block' && !e.fresh && covers(e, p.ti, p.id));

const TIE_MS = 500;
const hasVip = (S, p) => !!p && S.effects.some(e => e.action === 'vip' && covers(e, p.ti, p.id));

// ---------- internos ----------
export const log = (S, icon, text, now) => { S.log.unshift({ id: uid(), icon, text, ts: now }); };
const draw = (C, type) => { const pool = C.deck[type]; if (!pool?.length) return null; return { ...normalizeCard(pool[Math.floor(C.rnd() * pool.length)], type), uid: uid() }; };
const give = (S, C, card, t) => {
  const hand = t.id ? player(S, t.id)?.hand : S.teams[t.ti]?.hand;
  if (!hand) return false;
  if (hand.length >= HAND_MAX) { log(S, 'bag', `${targetName(S, t)} ya tiene ${HAND_MAX} cartas`, C.now); return false; }
  hand.push({ ...card, uid: card.uid || uid() }); log(S, 'bag', `${targetName(S, t)} recibe ${card.name}`, C.now); return true;
};
function addEffect(S, C, card, target, by, over = {}) { // over.from: quién la envió, por id
  const d = card.dur || { n: 1, unit: 'preguntas' };
  const e = { id: uid(), icon: card.icon, name: card.name, text: card.effect, action: card.action, good: !['restrict', 'block'].includes(card.action), target, by, unit: d.unit, left: d.n, ...over };
  if (e.unit === 'uso' && !e.good) { e.unit = 'preguntas'; e.left = 1; }
  if (e.unit === 'preguntas' && ['question', 'revealed'].includes(S.qPhase)) e.fresh = true; // pregunta en curso no descuenta
  if (e.left === 'd20') { e.pending = true; S.effects.push(e); openDice(S, C, { who: S._roller || { host: true }, label: `${card.name}: ¿cuánto dura?`, use: { k: 'duration', eid: e.id, unit: d.unit }, secret: e.secret }); }
  else { if (e.unit === 'minutos') e.until = C.now + e.left * 60000; S.effects.push(e); }
  log(S, e.good ? 'sparkles' : 'skull', `${targetName(S, target)} ${e.good ? 'gana' : 'sufre'} ${e.name}. Por ${by}`, C.now);
  return e;
}
function openDice(S, C, d) { d = { id: uid(), result: null, ...d }; if (S.dice) S.diceQ.push(d); else S.dice = d; }
function endEffect(S, C, e, why) { S.effects = S.effects.filter(x => x !== e); log(S, 'check', `${e.name} terminó en ${targetName(S, e.target)}${why ? '. ' + why : ''}`, C.now); C.toast?.(`${e.name} terminó en ${targetName(S, e.target)}`); }
const useEffect = (S, C, action, ti, id) => { const e = S.effects.find(x => x.action === action && covers(x, ti, id)); if (e) endEffect(S, C, e, 'Usada'); return e; };
const resetBuzz = S => { S.buzz = { open: false, id: null, first: null }; };
const rank = S => S.teams.map((t, ti) => ({ ti, s: t.score })).sort((a, b) => b.s - a.s);
export function score(S, C, ti, pts, who) {
  const t = S.teams[ti], before = t.score; t.score = Math.max(0, t.score + pts);
  S.lastScore = { id: uid(), ti, pts: t.score - before, who: who || '' };
  return before;
}
// Cruzar un múltiplo de 5: líder único recibe carta problema; los demás, carta bendita.
export function milestone(S, C, ti, before) {
  const s = S.teams[ti].score; if (Math.floor(s / 5) <= Math.floor(before / 5)) return;
  const r = rank(S), solo = r[0].ti === ti && r[0].s > (r[1]?.s ?? -1), why = `${S.teams[ti].name} ${solo ? 'lidera y ' : ''}cruza ${Math.floor(s / 5) * 5} puntos`;
  if (solo) log(S, 'crown', why, C.now); propose(S, C, { k: solo ? 'bad' : 'good', to: { ti }, why });
}
function raceHit(S, C, ti) {
  if (!S.race || ++S.race.hits[ti] < S.race.n) return;
  const n = S.race.n, name = S.teams[ti].name; S.race = null;
  S.event = { id: uid(), icon: '🏆', name: 'Ronda ganada', text: `${name} llegó a ${n} ${n === 1 ? 'acierto' : 'aciertos'}.`, by: name, to: '', bad: false }; log(S, 'crown', `${name} gana la ronda con ${n} ${n === 1 ? 'acierto' : 'aciertos'}`, C.now);
}
const fijo = k => ({ ...k, dur: k.dur.n === 'd20' ? { n: 1, unit: k.dur.unit } : k.dur });
// Mini juego por turnos: le toca al equipo siguiente y, dentro de él, a quien menos ha actuado.
function turn(S, ti = S.mgTi == null ? 0 : (S.mgTi + 1) % S.teams.length, id) {
  const eq = S.players.filter(p => p.ti === ti), ch = eq.filter(p => S.selected.includes(p.id)), l = ch.length ? ch : eq, on = l.filter(p => p.dev), a = (on.length ? on : l).sort((x, y) => (x.acts || 0) - (y.acts || 0))[0];
  S.mg = { ti, id: id || a?.id || null, i: 0, hits: 0, on: false };
}
const inGame = S => S.qPhase === 'question' && isTurn(curQ(S)?.type) && S.mg;
export const gamePts = S => S.pts?.qi === S.qi ? 2 : 1; // puntos especiales en juego: cada acierto vale doble
const clock = (S, C, s) => { s += S.bonusTime; S.bonusTime = 0; S.timer = { until: C.now + s * 1000, total: s }; };
function endGame(S, C) {
  const m = S.mg, q = curQ(S), p = m.id && player(S, m.id), pts = m.hits * gamePts(S); S.timer = null; S.qPhase = 'revealed'; S.mg.on = false; S.mgTi = m.ti; if (p) p.acts = (p.acts || 0) + 1; if (m.hits >= 3) avance(S, C, p, 'mini');
  S.history.unshift({ text: GAMES[q.type].name, cat: q.cat, type: q.type, id: m.id, ti: m.ti, who: p?.name || '', ok: m.hits > 0, pts, answer: answerText(q) });
  log(S, 'drama', `${GAMES[q.type].name}: ${p?.name || S.teams[m.ti].name} logra ${m.hits}. +${pts} para ${S.teams[m.ti].name}`, C.now);
}
// ---------- lo que sale al azar espera al host ----------
// k: sorpresa de GIROS, 'mision', o carta 'bad' | 'good' | 'player'. Nada se aplica ni sale en TV hasta propOk.
export const propKinds = x => x.k === 'rescate' ? [] : x.k === 'player' || (x.k === 'mision' && !x.giro) ? ['player'] : GIROS[x.k]?.[3] || ['team', 'player'];
function fill(S, C, x) {
  const pick = l => l[Math.floor(C.rnd() * l.length)];
  if (x.k === 'rescate') { x.q = C.reto?.(x.q?.type); if (x.q) x.q.para = x.to.ti; return !!x.q; }
  if (x.giro) {
    const r = rank(S), con = S.players.filter(p => p.dev), l = con.length ? con : S.players;
    x.k = pick(Object.keys(GIROS).filter(k => k !== x.k && !(k === 'impuesto' && !(r[0].s > r[1].s)) && !(k === 'trueque' && !S.teams.some(t => t.hand.length)) && !(k === 'mision' && !l.length) && !(['estatua', 'dado'].includes(k) && !l.length)));
    const p = pick(l); x.to = x.k === 'impuesto' ? { ti: r[0].ti } : x.k === 'lluvia' ? null : propKinds(x).includes('team') ? { ti: Math.floor(C.rnd() * S.teams.length) } : propKinds(x).length ? { ti: p.ti, id: p.id } : null;
  }
  const tipo = { lluvia: 'good', problema: 'bad', bad: 'bad', good: 'good', player: 'player' }[x.k]; x.card = tipo ? draw(C, tipo) : null;
  x.mis = x.k === 'mision' ? pickMission(C, player(S, x.to.id), x.mis) : null;
  return !(tipo && !x.card) && !(x.k === 'mision' && !x.mis);
}
function propose(S, C, x) { x.id = uid(); if (!fill(S, C, x)) return false; (S.props ||= []).push(x); return true; }
const mete = (S, C, q) => { S.queue.splice(S.qi + 1, 0, q); if (S.qPhase === 'none') { S.qi = S.queue.length - 2; advance(S, C); } };
// Rescate: a las 2 erradas, el host recibe un mini juego donde juega solo ese equipo.
export const ERRADAS = 2;
function fallo(S, C, ti) {
  S.miss ||= []; S.miss[ti] = (S.miss[ti] || 0) + 1;
  if (S.miss[ti] >= ERRADAS && !S.props?.some(x => x.k === 'rescate' && x.to.ti === ti) && propose(S, C, { k: 'rescate', to: { ti }, why: `${S.teams[ti].name} lleva ${S.miss[ti]} erradas` })) S.miss[ti] = 0;
}
function applyProp(S, C, x, to) {
  if (x.k === 'rescate') { mete(S, C, x.q); log(S, 'wand', `Rescate para ${S.teams[x.to.ti].name}: ${GAMES[x.q.type].name}`, C.now); return true; }
  const no = m => { C.toast?.(m, true); return false; }, kinds = propKinds(x), p = to?.id && player(S, to.id);
  if (to && (!S.teams[to.ti] || (to.id && p?.ti !== to.ti) || !kinds.includes(to.id ? 'player' : 'team'))) return no('Elige a otro');
  if (!to && kinds.length && x.k !== 'lluvia') return no('Elige a quién');
  if (x.k === 'impuesto' && !S.teams[to.ti].score) return no('Ese equipo no tiene puntos');
  if (x.giro) {
    const [icon, name, tx] = GIROS[x.k], text = x.k === 'lluvia' && to ? `${targetName(S, to)} recibe una carta bendita.` : tx.replace('{x}', to ? targetName(S, to) : '');
    S.event = { id: uid(), icon, name, text, by: '¡Sorpresa!', to: '', bad: ['problema', 'estatua', 'impuesto'].includes(x.k), giro: true }; log(S, 'wand', `${name}. ${text}`, C.now);
    if (x.k === 'estatua') addEffect(S, C, { icon, name, effect: text, action: 'restrict', dur: { n: 1, unit: 'preguntas' } }, to, 'El destino');
    if (x.k === 'mono') score(S, C, to.ti, 2, name);
    if (x.k === 'impuesto') { S.teams[to.ti].score--; score(S, C, rank(S).filter(r => r.ti !== to.ti).at(-1).ti, 1, name); }
    if (x.k === 'dado') openDice(S, C, { who: to, label: `${name}: ${targetName(S, to)}`, use: { k: 'free' } });
  }
  if (x.k === 'doble') S.pts = { n: S.diff * 2, qi: ['category', 'question'].includes(S.qPhase) ? S.qi : S.qi + 1 };
  else if (x.k === 'trueque') { const h = S.teams.map(t => t.hand); S.teams.forEach((t, i) => { t.hand = h[(i + 1) % h.length]; }); }
  else if (x.k === 'mision') setMission(S, C, p, x.mis);
  else if (x.card && !['problema', 'bad'].includes(x.k)) (to ? [to] : S.teams.map((_, ti) => ({ ti }))).forEach(t => give(S, C, { ...x.card, uid: uid() }, t));
  else if (x.card) addEffect(S, C, fijo(x.card), to, 'El destino');
  return true;
}
// ---------- campeones: quién responde por cada equipo ----------
export const champs = S => S.players.some(p => !S.selected.includes(p.id)) ? S.players.filter(p => S.selected.includes(p.id)) : []; // vacío: responden todos
function champion(S, a) { // id: solo esa persona por su equipo; repetir, o solo ti: todo el equipo
  const p = a.id && player(S, a.id), ti = p ? p.ti : +a.ti, eq = S.players.filter(x => x.ti === ti).map(x => x.id), on = eq.filter(id => S.selected.includes(id));
  return [...S.selected.filter(id => !eq.includes(id)), ...(p && !(on.length === 1 && on[0] === p.id) ? [p.id] : eq)];
}
const enrol = (S, p) => [S.selected, S.prevSel].forEach(l => { if (l && S.players.every(x => x === p || x.ti !== p.ti || l.includes(x.id))) l.push(p.id); }); // si su equipo ya tiene campeón, el nuevo espera
// ---------- misiones secretas ----------
function pickMission(C, p, no) { // evita las que ya tuvo y la que el host acaba de cambiar
  const all = (C.missions || MISIONES).filter(m => m.text), l = all.filter(m => !(p?.old || []).includes(m.text) && m.text !== no?.text), o = l.length ? l : all;
  return o[Math.floor(C.rnd() * o.length)] || null;
}
// p.mis: lista, sin límite por jugador. Partida guardada de antes: era una sola.
export const misl = p => (p.mis = Array.isArray(p.mis) ? p.mis : p.mis ? [p.mis] : []);
const laMis = (p, id) => p && (id ? misl(p).find(m => m.uid === id) : misl(p)[0]), sinMis = (p, m) => { p.mis = misl(p).filter(x => x !== m); };
function setMission(S, C, p, m) { misl(p).push({ ...m, uid: uid(), n: 0, claim: false }); p.old = [...(p.old || []), m.text]; log(S, 'send', `${p.name} recibe misión secreta: ${m.text}`, C.now); }
const giveMission = (S, C, p, why) => !!p && !S.props?.some(x => x.k === 'mision' && x.to.id === p.id) && propose(S, C, { k: 'mision', to: { ti: p.ti, id: p.id }, why });
function doneMission(S, C, p, m) {
  if (m.k === 'trampa') {
    const v = m.victim, n = m.pts; if (!v || !S.teams[v.ti]) return; sinMis(p, m); p.mok = (p.mok || 0) + 1; score(S, C, v.ti, -n, 'Carta trampa');
    S.event = { id: uid(), icon: '🪤', name: 'Carta trampa', text: `${m.text} Cayó ${targetName(S, v)}: ${S.teams[v.ti].name} pierde ${n} ${n === 1 ? 'punto' : 'puntos'}.`, by: p.name, to: '', bad: true, giro: true }; log(S, 'drama', `${p.name} activa su trampa: ${m.text} Cae ${targetName(S, v)} -${n}`, C.now); return;
  } sinMis(p, m); p.mpts = (p.mpts || 0) + m.pts; p.mok = (p.mok || 0) + 1; S.teams[p.ti].score += m.pts;
  S.event = { id: uid(), icon: '📜', name: 'Misión cumplida', text: `${m.text} +${m.pts} para ${S.teams[p.ti].name}.`, by: p.name, to: '', bad: false, giro: true }; log(S, 'crown', `${p.name} cumple su misión: ${m.text} +${m.pts}`, C.now);
}
const avance = (S, C, p, k, v = 1) => { if (p && k) for (const m of [...misl(p)]) if (m.k === k) { m.n = v ? m.n + v : 0; if (m.n >= m.goal) doneMission(S, C, p, m); } };
export const noBuzz = q => isTurn(q?.type) || q?.type === 'precio' || grupo.esGrupo(q?.type); // se juegan sin timbre
function advance(S, C) {
  const between = S.qPhase !== 'none';
  if (S.qPhase !== 'none') for (const e of [...S.effects]) if (e.unit === 'preguntas' && !e.pending) { if (e.fresh) e.fresh = false; else if (--e.left <= 0) endEffect(S, C, e); }
  resetBuzz(S); S.failed = []; S.hint = null; S.timer = null; S.lastScore = null; S.event = null; S.mg = null; S.guess = []; S.mj = null;
  if (S.prevSel) { S.selected = S.prevSel; S.prevSel = null; } // terminó el duelo: vuelven los campeones
  if (S.qi + 1 < S.queue.length) { S.qi++; S.qPhase = 'category'; if (S.only && !noBuzz(curQ(S))) { if (S.only.every(id => player(S, id))) { S.prevSel = S.selected; S.selected = S.only; } S.only = null; } if (between && S.giros !== false && !S.props?.some(x => x.giro) && C.rnd() < .35) propose(S, C, { giro: true }); } else { S.qi = S.queue.length - 1; S.qPhase = 'none'; } // se queda en la última: la próxima que llegue es qi + 1
}
function hintNow(S) { const q = curQ(S); if (q && S.qPhase !== 'none') S.hint = q.hint || null; return S.hint; }

function play(S, C, found, target, by, from) {
  const { card, owner } = found; const me = owner || target || { ti: 0 };
  if (found.hand) found.hand.splice(found.hand.indexOf(card), 1); else S.draw = null; // carta sale de la mano aquí, siempre
  S.pick = null;
  const esp = owner && ['restrict', 'curse'].includes(card.action) && S.effects.find(e => e.action === 'mirror' && covers(e, target.ti, target.id));
  if (esp) { endEffect(S, C, esp, 'Devolvió la carta'); by = `el espejo de ${targetName(S, target)}`; target = owner; from = null; }
  // Carta a una persona o marcada secreta: solo se enteran quien la usa, el host y a quien le cae. La TV no. El duelo sí se anuncia.
  const secret = !!card.secret || !!(needsTarget(card) && target?.id && card.action !== 'duel'), firma = card.secret && !esp ? 'Alguien, en secreto' : by;
  S.event = secret ? null : { id: uid(), icon: card.icon, name: card.name, text: card.effect, by, to: needsTarget(card) ? targetName(S, target) : '', bad: ['restrict', 'block', 'curse', 'stealpoints'].includes(card.action) };
  log(S, 'swords', `${by} usó ${card.name}${needsTarget(card) ? ' contra ' + targetName(S, target) : ''}${secret ? ', en secreto' : ''}`, C.now);
  S._roller = owner ? owner : { host: true };
  const q = curQ(S), inPlay = !!q && ['category', 'question'].includes(S.qPhase), who = owner?.id ? { ti: owner.ti, id: owner.id } : { ti: me.ti };
  const dice = (use, w = S._roller) => openDice(S, C, { who: w, label: card.name, use });
  switch (card.action) {
    case 'restrict': case 'block': addEffect(S, C, card, target, firma, { from, secret }); break;
    case 'double': case 'second': case 'immunity': case 'vip': case 'mirror': case 'bet': addEffect(S, C, card, who, by, { secret }); break;
    case 'mission': if (!owner?.id || !giveMission(S, C, player(S, owner.id), `${targetName(S, owner)} usó ${card.name}`)) back(S, C, found, owner?.id ? 'Ya hay una misión en camino, o no quedan en Ajustes' : 'Solo la puede usar un jugador'); break;
    case 'duel': if (!owner?.id || player(S, target.id).ti === owner.ti) back(S, C, found, 'El duelo es entre un jugador y un rival'); else if (inPlay && !noBuzz(q)) { S.prevSel ||= S.selected; S.selected = [owner.id, target.id]; S.failed = []; } else S.only = [owner.id, target.id]; break;
    case 'curse': { const b = draw(C, 'bad'); if (b) addEffect(S, C, { ...b, action: 'restrict', dur: card.dur }, target, firma, { from, secret }); else back(S, C, found, 'No quedan cartas problema en el mazo'); break; }
    case 'eliminate': if (inPlay && q.options && q.answer && q.options.length - q.gone.length > q.answer.length) {
      const wrong = q.options.map((_, i) => i).filter(i => !q.answer.includes(i) && !q.gone.includes(i));
      q.gone.push(...shuffle(wrong, C.rnd).slice(0, Math.min(2, Math.max(0, wrong.length)))); } else back(S, C, found, 'Esta pregunta no tiene opciones para quitar'); break;
    case 'peek': { const n = S.queue[S.qi + 1]; if (n) S.notes.push({ id: uid(), to: who, icon: card.icon, text: `Siguiente categoría: ${n.cat}` }); else back(S, C, found, 'No hay siguiente pregunta en la ronda'); break; }
    case 'hint': if (!inPlay || !hintNow(S)) back(S, C, found, 'Esta pregunta no tiene pista'); break;
    case 'choosetype': S.ask = { who: targetName(S, who) }; break;
    case 'time': if (S.timer) { S.timer.until += (card.val || 30) * 1000; S.timer.total += card.val || 30; } else S.bonusTime += card.val || 30; break;
    case 'cleanse': { const bad = S.effects.filter(e => !e.good && e.target.ti === me.ti); bad.forEach(e => endEffect(S, C, e, 'Anulada')); if (!bad.length) back(S, C, found, 'No tienen cartas problema que quitar'); break; }
    case 'steal': if (q && !noBuzz(q) && S.qPhase !== 'revealed' && S.qPhase !== 'none') { S.buzz = { open: false, id: uid(), first: { ti: me.ti, id: owner?.id || null } }; } else back(S, C, found, 'No hay pregunta que robar'); break;
    case 'skip': if (inPlay) { const ev = S.event; advance(S, C); S.event = ev; } else back(S, C, found, 'No hay pregunta que pasar'); break;
    case 'points': milestone(S, C, me.ti, score(S, C, me.ti, card.val || 1, card.name)); break;
    case 'stealpoints': { const n = Math.min(card.val || 1, S.teams[target.ti].score); if (!n) { back(S, C, found, `${S.teams[target.ti].name} no tiene puntos`); break; } S.teams[target.ti].score -= n; milestone(S, C, me.ti, score(S, C, me.ti, n, card.name)); break; }
    case 'dicestreak': dice({ k: 'streak', ti: me.ti }); break;
    case 'dicepoints': dice({ k: 'points' }); break;
    case 'dicecurse': dice({ k: 'curse', dur: card.dur }); break;
    case 'dicetime': dice({ k: 'time' }, { ti: rank(S).at(-1).ti }); break;
    case 'diceduel': startDuel(S, C, S.teams.map((_, ti) => ti)); break;
  }
  if (secret) S.lastScore = null; // si no, la TV celebra el robo
  if (owner?.id && !found.hand.includes(card)) { const p = player(S, owner.id); p.used = (p.used || 0) + 1; avance(S, C, p, 'carta'); }
  delete S._roller;
}
const startDuel = (S, C, tis) => { S.duel = { n: tis.length, r: {} }; tis.forEach(ti => openDice(S, C, { who: { ti }, label: `El destino decide: ${S.teams[ti].name}`, use: { k: 'duel', ti } })); };
function back(S, C, f, why) { // carta sin efecto posible: vuelve a la mano
  if (f.hand) f.hand.push(f.card); else S.draw = f.card;
  S.event = null; log(S, 'rotate', `${f.card.name} vuelve a la mano. ${why}`, C.now); S.notes.push({ id: uid(), to: f.owner, icon: f.card.icon, text: why });
}
function applyDice(S, C) {
  const d = S.dice; if (!d || d.result == null || d.done) return; d.done = true; const n = d.result, u = d.use || { k: 'free' };
  if (u.k === 'duration') { const e = S.effects.find(x => x.id === u.eid); if (e) { e.pending = false; e.left = n; if (e.unit === 'minutos') e.until = C.now + n * 60000; d.msg = `${e.name} dura ${n} ${u.unit}`; } }
  else if (u.k === 'points') { S.pts = { n, qi: ['question', 'category'].includes(S.qPhase) ? S.qi : S.qi + 1 }; d.msg = `${n} puntos en juego`; }
  else if (u.k === 'time') { if (S.timer) { S.timer.until += n * 1000; S.timer.total += n; } else S.bonusTime += n; d.msg = `${n} segundos extra`; }
  else if (u.k === 'streak') { const x = n >= 20 ? 10 : n >= 16 ? 7 : n >= 11 ? 5 : n >= 6 ? 3 : 1; S.race = { n: x, hits: S.teams.map(() => 0) }; d.msg = `Gana la ronda quien llegue a ${x} ${x === 1 ? 'acierto' : 'aciertos'}`; }
  else if (u.k === 'curse') { const b = draw(C, 'bad'), t = { ti: rank(S)[0].ti }; if (b) { addEffect(S, C, { ...b, dur: u.dur?.n === 'd20' ? { n: 1, unit: 'preguntas' } : u.dur }, t, 'El dado'); d.msg = `${S.teams[t.ti].name}: ${b.name}`; } }
  else if (u.k === 'duel') { const r = S.duel.r; r[u.ti] = n; if (Object.keys(r).length === S.duel.n) { const m = Math.max(...Object.values(r)), w = Object.keys(r).filter(k => r[k] === m).map(Number); if (w.length > 1) { d.msg = 'Empate. Lanzan otra vez'; startDuel(S, C, w); } else { S.ask = { who: S.teams[w[0]].name }; d.msg = `${S.teams[w[0]].name} elige tipo de pregunta`; } } else d.msg = 'Falta el rival'; }
  else { // tirada libre: 1-9 carta problema, 10-14 carta de dado, 15-20 carta bendita
    const type = n >= 15 ? 'good' : n >= 10 ? 'dice' : 'bad', k = draw(C, type); d.msg = `${n === 20 ? 'Crítico. ' : n === 1 ? 'Pifia. ' : ''}${TYPES[type]}: ${k?.name || ''}`;
    if (k) { if (d.who.host) S.draw = k; else if (type === 'bad') addEffect(S, C, fijo(k), d.who, 'El dado'); else give(S, C, k, d.who); }
  }
  log(S, 'dice', `D20: ${n}. ${d.msg || ''}`, C.now);
}

// ---------- acciones ----------
const HOST = {
  start(S) { S.phase = 'play'; },
  toLobby(S) { S.phase = 'lobby'; },
  end(S) { S.phase = 'end'; resetBuzz(S); S.dice = null; },
  setDiff(S, a) { S.diff = +a.n; },
  queue(S, a, C) { S.qi = Math.min(S.qi, S.queue.length - 1); const rest = S.queue.slice(0, Math.min(S.qi + 1, S.queue.length)); const live = ['category', 'question'].includes(S.qPhase); S.queue = a.replace ? [...rest, ...a.list] : [...S.queue, ...a.list]; if (!live && !a.replace) advance(S, C); },
  swap(S, a) { const i = S.queue.findIndex(x => x.id === a.qid); if (i !== S.qi || !['category', 'question'].includes(S.qPhase)) return; a.q.para = S.queue[i].para; S.queue[i] = a.q; S.qPhase = 'category'; S.failed = []; S.hint = null; S.timer = null; S.mg = null; S.guess = []; S.mj = null; resetBuzz(S); }, // regenerar la pregunta en juego
  mission(S, a, C) { giveMission(S, C, player(S, a.id), 'La pediste tú'); },
  propOk(S, a, C) { const x = S.props?.find(x => x.id === a.id); if (x && applyProp(S, C, x, a.target)) S.props = S.props.filter(y => y !== x); },
  propNew(S, a, C) { const x = S.props?.find(x => x.id === a.id); if (x && !fill(S, C, x)) S.props = S.props.filter(y => y !== x); },
  propNo(S, a) { S.props = S.props?.filter(x => x.id !== a.id); },
  misGive(S, a, C) { // el host la da directo. id 'todos', un jugador, o ti: un equipo; i: una de la lista, o nada: n al azar
    const con = S.players.filter(p => p.dev), l = a.id === 'todos' ? (con.length ? con : S.players) : S.players.filter(p => a.id ? p.id === a.id : p.ti === +a.ti), fija = a.i != null && a.i !== '' ? (C.missions || MISIONES)[a.i] : null;
    for (const p of l) for (let k = fija ? 1 : Math.min(50, Math.max(1, Math.floor(+a.n) || 1)); k--;) { const m = fija || pickMission(C, p); if (m?.text) setMission(S, C, p, m); }
  },
  misDrop(S, a) { const p = player(S, a.id), m = laMis(p, a.uid); if (m) sinMis(p, m); },
  misOk(S, a, C) { const p = player(S, a.id), m = laMis(p, a.uid); if (m) doneMission(S, C, p, m); },
  misNo(S, a) { const p = player(S, a.id), m = laMis(p, a.uid); if (m) { m.claim = false; m.victim = null; S.notes.push({ id: uid(), to: { ti: p.ti, id: p.id }, icon: '📜', text: 'El host dice que tu misión aún no está cumplida.' }); } },
  misLeak(S, a, C) { const p = player(S, a.id), m = laMis(p, a.uid); if (!m) return; sinMis(p, m); score(S, C, p.ti, -2, 'Misión revelada'); S.event = { id: uid(), icon: '🤐', name: 'Misión revelada', text: `Contó su misión secreta. ${S.teams[p.ti].name} pierde 2 puntos.`, by: p.name, to: '', bad: true, giro: true }; log(S, 'x', `${p.name} contó su misión: ${m.text} -2`, C.now); },
  guessFor(S, a, C) { putGuess(S, C, +a.ti, null, a.v); },
  setPrice(S, a) { const q = curQ(S), n = price(a.v); if (q?.type === 'precio' && S.qPhase === 'question' && n) { q.price = n; q.solution = cop(n); } },
  priceEnd(S, a, C) { const q = curQ(S); if (q?.type !== 'precio' || S.qPhase !== 'question') return; S.timer = null;
    const near = l => [...l].sort((x, y) => Math.abs(q.price - x.v) - Math.abs(q.price - y.v) || x.at - y.at)[0], w = near(S.guess.filter(g => g.v <= q.price)) || near(S.guess); // todos se pasaron: el más cercano
    if (!w) { S.qPhase = 'revealed'; return; } S.guess.forEach(g => { g.win = g === w; }); S.buzz = { open: false, id: uid(), first: { ti: w.ti, id: w.id } }; HOST.mark(S, { ok: true }, C); },
  giros(S) { S.giros = S.giros === false; },
  mgWho(S, a) { if (inGame(S) && !S.mg.on && S.teams[a.ti]) turn(S, +a.ti, player(S, a.id)?.ti === +a.ti ? a.id : undefined); },
  mgStart(S, a, C) { if (!inGame(S) || S.mg.on) return; S.mg.on = true; clock(S, C, GAMES[curQ(S).type].secs); },
  mgNext(S, a, C) { const m = inGame(S), q = curQ(S); if (!m || !m.on) return; if (a.ok) { m.hits++; milestone(S, C, m.ti, score(S, C, m.ti, gamePts(S), GAMES[q.type].name)); }
    if (++m.i >= q.list.length) endGame(S, C); else if (GAMES[q.type].cada) clock(S, C, GAMES[q.type].secs); },
  mgEnd(S, a, C) { if (inGame(S)) endGame(S, C); },
  insert(S, a, C) { S.ask = null; mete(S, C, a.q); },
  dismissAsk(S) { S.ask = null; },
  mj(S, a, C) { grupo.host(S, a, C); },
  showQ(S, a, C) { if (S.qPhase === 'category') { S.qPhase = 'question'; S.event = null; if (isTurn(curQ(S).type)) turn(S, curQ(S).para); if (grupo.esGrupo(curQ(S).type)) grupo.abre(S, C); } },
  award(S, a, C) { // ya revelada y nadie la ganó con timbre: el host elige
    const q = curQ(S); if (S.qPhase !== 'revealed' || !q || noBuzz(q) || q.type === 'lightning' || S.won === q.id || !S.teams[a.ti] || (a.id && player(S, a.id)?.ti !== +a.ti)) return;
    S.qPhase = 'question'; S.buzz = { open: false, id: uid(), first: { ti: +a.ti, id: a.id || null } }; HOST.mark(S, { ok: true }, C); },
  reveal(S) { if (curQ(S)) { S.qPhase = 'revealed'; S.buzz.open = false; } },
  // Fila: solo se toca lo que aún no ha salido
  qMove(S, a) { const i = S.queue.findIndex(q => q.id === a.qid), min = S.qi + 1; if (i < min) return; const [q] = S.queue.splice(i, 1); S.queue.splice(Math.min(S.queue.length, Math.max(min, a.to === 'first' ? min : i + (+a.to || 0))), 0, q); },
  qDel(S, a) { const i = S.queue.findIndex(q => q.id === a.qid); if (i > S.qi) S.queue.splice(i, 1); },
  next(S, a, C) { if (S.qPhase !== 'none' || S.qi + 1 < S.queue.length) advance(S, C); },
  image(S, a) { const q = S.queue.find(x => x.id === a.qid); if (q) q.imageUrl = a.url; },
  hint(S, a) { if (a.text) { const q = curQ(S); if (q) q.hint = a.text; } hintNow(S); },
  hideHint(S) { S.hint = null; },
  select(S, a) { S.selected = a.all ? S.players.map(p => p.id) : a.none ? [] : champion(S, a); },
  tvPart(S, a) { S.tvOff = { ...S.tvOff, [a.k]: !S.tvOff?.[a.k] }; },
  propMis(S, a, C) { const x = S.props?.find(x => x.id === a.id), m = (C.missions || MISIONES)[a.i]; if (x?.mis && m?.text) x.mis = m; },
  buzzOpen(S, a, C) { if (!curQ(S) || noBuzz(curQ(S)) || S.qPhase === 'revealed') return; S.buzz = { open: true, id: uid(), first: null, t0: C.now }; log(S, 'bell', 'Timbre habilitado', C.now); },
  buzzClose(S) { resetBuzz(S); },
  word(S, a) { S.buzz = { open: false, id: uid(), first: a.id ? { ti: player(S, a.id).ti, id: a.id } : { ti: +a.ti, id: null } }; },
  mark(S, a, C) {
    const f = S.buzz.first; if (!f || S.qPhase === 'revealed') return; const { ti, id } = f, p = id && player(S, id), who = p ? p.name : '';
    const q = curQ(S), hist = (ok, pts) => S.history.unshift({ text: q?.text || '', cat: q?.cat || '', type: q?.type, id, ms: f.at && S.buzz.t0 ? f.at - S.buzz.t0 : null, ti, who, ok, pts, answer: answerText(q) });
    if (a.ok) {
      const pts = points(S, ti, id), before = score(S, C, ti, pts, who); useEffect(S, C, 'double', ti, id); useEffect(S, C, 'bet', ti, id); hist(true, pts);
      log(S, 'check', `${who || S.teams[ti].name} acierta. +${pts} para ${S.teams[ti].name}`, C.now);
      if (p && ++p.correct % 2 === 0) propose(S, C, { k: 'player', to: { ti, id }, why: `${p.name} lleva ${p.correct} aciertos` });
      milestone(S, C, ti, before); raceHit(S, C, ti);
      S.qPhase = 'revealed'; S.won = q?.id; S.buzz.open = false; S.hint = null;
      avance(S, C, p, 'racha'); if (S.failed.length) avance(S, C, p, 'robo'); if (p && S.diff === 3) giveMission(S, C, p, `${p.name} acertó una difícil`); // pregunta difícil acertada: misión secreta
    } else if (useEffect(S, C, 'immunity', ti, id)) { resetBuzz(S); }
    else if (useEffect(S, C, 'second', ti, id)) { log(S, 'rotate', `${who || S.teams[ti].name} intenta otra vez`, C.now); }
    else { hist(false, 0); log(S, 'x', `${who || S.teams[ti].name} falla`, C.now); S.failed.push(ti); fallo(S, C, ti); avance(S, C, p, 'racha', 0); if (useEffect(S, C, 'bet', ti, id)) score(S, C, ti, -2, 'Doble o nada'); resetBuzz(S);
      if (S.teams.every((_, i) => S.failed.includes(i))) S.qPhase = 'revealed'; }
  },
  adjust(S, a, C) { score(S, C, +a.ti, +a.n, 'Host'); log(S, 'pencil', `Host ajusta ${S.teams[a.ti].name}: ${a.n > 0 ? '+' : ''}${a.n}`, C.now); },
  drawCard(S, a, C) { S.draw = draw(C, a.type); },
  dropDraw(S) { S.draw = null; },
  giveDraw(S, a, C) { if (S.draw && give(S, C, S.draw, a.target)) S.draw = null; },
  giveCard(S, a, C) { give(S, C, { ...a.card, uid: uid() }, a.target); },
  discard(S, a, C) { const f = findCard(S, a.uid); if (f?.hand) { f.hand.splice(f.hand.indexOf(f.card), 1); if (S.pick?.uid === a.uid) S.pick = null; log(S, 'trash', `Host descarta ${f.card.name}`, C.now); } },
  cancelPick(S) { S.pick = null; },
  removeEffect(S, a, C) { const e = S.effects.find(x => x.id === a.id); if (e) endEffect(S, C, e, 'Host la quitó'); },
  setEffect(S, a, C) { const e = S.effects.find(x => x.id === a.id); if (!e) return; e.pending = false; e.unit = a.unit; e.left = +a.n; if (a.unit === 'minutos') e.until = C.now + a.n * 60000; },
  dice(S, a, C) { openDice(S, C, { who: a.who || { host: true }, label: a.who ? `Lanza ${targetName(S, a.who)}` : 'Lanza el host', use: { k: 'free' } }); },
  diceApply(S, a, C) { if (S.dice?.id === a.id) applyDice(S, C); },
  diceClose(S) { S.dice = S.diceQ.shift() || null; },
  timer(S, a, C) { if (a.stop) { S.timer = null; return; } clock(S, C, +a.s || 60); },
  lightNext(S, a, C) { const q = curQ(S); if (!q?.list) return; if (a.ti != null) milestone(S, C, +a.ti, score(S, C, +a.ti, 1, 'Relámpago')); if (q.li < q.list.length - 1) q.li++; else { S.qPhase = 'revealed'; S.timer = null; } },
  restart(S, a, C) { newGame(S, C.now, true); },
  rename(S, a) { const p = player(S, a.id); if (p && a.name) p.name = a.name.slice(0, 20); },
  addPlayer(S, a) { const p = { id: uid(), dev: null, ti: +a.ti, name: `Jugador ${S.players.filter(x => x.ti == a.ti).length + 1}`, correct: 0, hand: [] }; S.players.push(p); enrol(S, p); },
  kick(S, a, C) { const p = player(S, a.id); if (!p) return; S.players = S.players.filter(x => x !== p); S.selected = S.selected.filter(x => x !== p.id); S.prevSel &&= S.prevSel.filter(x => x !== p.id); const eq = S.players.filter(x => x.ti === p.ti).map(x => x.id); if (!S.prevSel && S.selected.length && !eq.some(id => S.selected.includes(id))) S.selected.push(...eq); // se fue el campeón: responde todo su equipo
    S.effects = S.effects.filter(e => e.target.id !== p.id);
    if (S.buzz.first?.id === p.id) resetBuzz(S); if (S.dice?.who.id === p.id) S.dice.who = { host: true }; if (S.pick?.id === p.id) S.pick = null; if (S.mg?.id === p.id) S.mg.id = null; S.guess = (S.guess || []).filter(g => g.id !== p.id); log(S, 'door', `Host sacó a ${p.name}`, C.now); },
  tick(S, a, C) { grupo.tic(S, C); for (const e of [...S.effects]) if (e.unit === 'minutos' && !e.pending && e.until <= C.now) endEffect(S, C, e); },
};
const BOTH = { // host y celulares
  play(S, a, C, me) {
    const f = findCard(S, a.uid); if (!f) return; // ya usada: primero en elegir gana
    if (me && (!f.owner || (f.owner.id ? f.owner.id !== me.id : f.owner.ti !== me.ti))) return;
    if (S.phase !== 'play') return;
    let t = a.target || null; const by = me ? `${me.name} (${S.teams[me.ti].name})` : f.owner ? targetName(S, f.owner) : 'Host';
    if (needsTarget(f.card)) {
      const kinds = targetKinds(f.card);
      if (!t && kinds.length === 1 && kinds[0] === 'team' && f.owner && S.teams.length === 2) t = { ti: 1 - f.owner.ti };
      if (!t) { S.pick = { uid: a.uid, id: me?.id || null }; return; }
      if (!kinds.includes(t.id ? 'player' : 'team')) return;
      if (t.id) { const p = player(S, t.id); if (!p) return; t = { ti: p.ti, id: p.id }; } else if (!S.teams[t.ti]) return; else t = { ti: +t.ti };
    }
    play(S, C, f, t, by, me ? { ti: me.ti, id: me.id } : f.owner);
  },
  diceRoll(S, a, C, me) { const d = S.dice; if (!d || d.id !== a.id || d.result != null) return; if (me && !(d.who.id ? d.who.id === me.id : d.who.ti === me.ti)) return; d.result = 1 + Math.floor(C.rnd() * 20); },
};
function putGuess(S, C, ti, id, v) { v = price(v); if (curQ(S)?.type !== 'precio' || S.qPhase !== 'question' || !S.teams[ti] || !v) return; S.guess = [...S.guess.filter(g => id ? g.id !== id : g.id || g.ti !== ti), { ti, id, v, at: C.now }]; }
const PHONE = {
  join(S, a, C, me, dev) {
    if (!dev || S.phase === 'setup' || S.phase === 'end') return; const ti = +a.ti; if (!S.teams[ti]) return;
    const name = String(a.name || '').trim().slice(0, 20); if (!name) return;
    if (me && me.ti === ti) { me.name = name; return; }
    if (me) HOST.kick(S, { id: me.id }, C);
    let p = S.players.find(x => x.ti === ti && !x.dev && x.id === a.slot) || S.players.find(x => x.ti === ti && !x.dev);
    if (!p) { p = { id: uid(), ti, correct: 0, hand: [] }; S.players.push(p); enrol(S, p); }
    const n = S.players.some(x => x !== p && x.ti === ti && x.name.toLowerCase() === name.toLowerCase()) ? `${name} 2` : name;
    p.name = n; p.dev = dev; log(S, 'users', `${n} entró a ${S.teams[ti].name}`, C.now); C.toast?.(`${n} entró a ${S.teams[ti].name}`);
  },
  buzz(S, a, C, me) {
    const f = S.buzz.first; // empate: Timbre VIP le gana a quien llegó hasta TIE_MS antes
    if (f?.at != null && S.buzz.id === a.id && f.id !== me?.id && S.qPhase !== 'revealed' && C.now - f.at <= TIE_MS && hasVip(S, me) && !hasVip(S, player(S, f.id)) && canBuzz({ ...S, buzz: { open: true, first: null } }, me)) { S.buzz.first = { ti: me.ti, id: me.id, at: f.at }; log(S, 'bell', `${me.name} gana el empate con Timbre VIP`, C.now); return; }
    if (S.buzz.id === a.id && canBuzz(S, me)) { S.buzz.first = { ti: me.ti, id: me.id, at: C.now }; S.buzz.open = false; log(S, 'bell', `${me.name} (${S.teams[me.ti].name}) timbró primero`, C.now); avance(S, C, me, 'timbre'); } },
  mj(S, a, C, me) { grupo.celular(S, a, C, me); },
  guess(S, a, C, me) { if (me && S.selected.includes(me.id)) putGuess(S, C, me.ti, me.id, a.v); },
  misClaim(S, a, C, me) { const m = a.uid && laMis(me, a.uid); if (!m || (m.k && m.k !== 'trampa')) return; if (m.k) { const v = player(S, a.target?.id); if (!v || v.ti === me.ti) return; m.victim = { ti: v.ti, id: v.id }; } m.claim = true; C.toast?.(`${me.name} ${m.k ? 'activa una trampa' : 'dice que cumplió su misión'}`); },
  unpick(S, a, C, me) { if (me && S.pick?.id === me.id && S.pick.uid === a.uid) S.pick = null; },
  leave(S, a, C, me) { if (me) { me.dev = null; log(S, 'door', `${me.name} salió`, C.now); } },
};
// from: null = host. {dev} = celular. Devuelve true si la acción existe.
export function dispatch(S, a, C = {}, from = null) {
  C = { now: Date.now(), rnd: Math.random, deck: {}, ...C };
  const me = from ? byDev(S, from.dev) : null;
  const f = from ? PHONE[a.t] || (me && BOTH[a.t]) : HOST[a.t] || BOTH[a.t];
  if (!f || S.phase === 'setup') return false;
  if (from && a.g && a.g !== S.gameId) return false;
  f(S, a, C, me, from?.dev); return true;
}

// Lo que ven TV y celulares. Nunca filtra respuesta ni pregunta oculta.
export function publicView(S, now = Date.now()) {
  if (S.phase === 'setup') return { ver: VER, phase: 'setup', gameId: S.gameId, now };
  const q = curQ(S), open = ['question', 'revealed'].includes(S.qPhase), rev = S.qPhase === 'revealed';
  const pq = q && S.qPhase !== 'none' ? { id: q.id, cat: q.cat, type: q.type, para: q.para ?? null } : null;
  if (pq && open) Object.assign(pq, { text: q.type === 'lightning' ? q.list[q.li].p : q.type === 'audio' ? q.text || 'Escucha y adivina' : q.text,
    options: q.options || null, gone: q.gone, left: q.left || null, right: q.right || null, imageUrl: q.imageUrl || '' });
  if (pq && rev) Object.assign(pq, { answer: answerText(q), ok: q.answer || null, expl: q.expl });
  // Reto secreto viaja solo con el reloj andando y a los celulares: se muestra solo a quien actúa. shortcut: sala pública, quien abra las herramientas del navegador puede leerlo; cifrar por celular si importa.
  const g = q && S.mg && open && isTurn(q.type) ? { ...S.mg, n: q.list.length, ve: GAMES[q.type].ve, pts: gamePts(S), item: S.mg.on && GAMES[q.type].ve !== 'host' ? q.list[S.mg.i] : null } : null;
  const { phase, gameId, teams, players, effects, selected, buzz, failed, pick, dice, hint, notes, lastScore, event, timer, qPhase, room, race } = S;
  return { ver: VER, phase, gameId, teams, players, effects, selected, buzz, failed, pick, dice, hint, notes: (notes || []).slice(-6), lastScore, event, timer, qPhase, room, race, tv: S.tvOff || {}, mj: open ? grupo.vista(S) : null, q: pq, mg: g, now,
    guess: q?.type === 'precio' && open ? (S.guess || []).map(x => rev ? x : { ti: x.ti, id: x.id }) : [], stats: phase === 'end' ? stats(S) : null,
    pts: q ? (S.pts && S.pts.qi === S.qi ? S.pts.n : S.diff) : null };
}
