// Mini juegos de grupo: se juegan desde todos los celulares o contra un tablero. Estado en S.mj. Reglas puras, como engine.js.
import { GAMES } from './games.js';
import { uid, player, curQ, score, milestone, log, plain, targetName } from './engine.js';

export const esGrupo = t => !!GAMES[t]?.grupo;
export const FALLOS = 3; // 100 personas: a los tres, roba el rival
const con = (S, ti) => S.players.filter(p => p.ti === ti && p.dev);
const raiz = w => plain(w).replace(/(es|s)$/, ''); // "playas" y "Playa" coinciden
const cuenta = l => l.reduce((m, x) => m.set(x, (m.get(x) || 0) + 1), new Map());
const hist = (S, ti, p, ok, pts, answer) => { const q = curQ(S); S.history.unshift({ text: q.text, cat: q.cat, type: q.type, id: p?.id || null, ms: null, ti, who: p?.name || '', ok, pts, answer }); if (ok && p) p.correct++; };
const suma = (S, C, ti, n) => { if (n > 0) { milestone(S, C, ti, score(S, C, ti, n, GAMES[curQ(S).type].name)); log(S, 'crown', `${GAMES[curQ(S).type].name}: +${n} para ${S.teams[ti].name}`, C.now); } };
const fin = S => { S.qPhase = 'revealed'; S.timer = null; S.mj.done = true; };

export function abre(S, C) {
  const t = curQ(S).type, T = S.teams.length, ti = S.mjTi = S.mjTi == null ? 0 : (S.mjTi + 1) % T;
  if (t === 'probable') S.mj = { votes: [] };
  else if (t === 'verdades') { S.mj = { ti, id: null, items: null, lie: null, votes: [] }; autor(S, ti); }
  else if (t === 'telepatia') { S.mj = { duo: S.teams.map(() => []), words: [] }; S.teams.forEach((_, i) => duo(S, i)); }
  else if (t === 'cien') S.mj = { ti, open: [], x: 0, steal: false, win: null };
  else { // bomba: un equipo y otro, y dentro de cada uno se turnan
    const l = S.teams.map((_, i) => { const on = con(S, i); return on.length ? on : S.players.filter(p => p.ti === i); }), L = Math.max(...l.map(x => x.length));
    S.mj = { order: Array.from({ length: L * T }, (_, n) => { const i = (n + ti) % T, x = l[i]; return { ti: i, id: x.length ? x[Math.floor(n / T) % x.length].id : null }; }), i: 0, on: false, until: null, out: null };
  }
}
const menos = l => [...l].sort((a, b) => (a.acts || 0) - (b.acts || 0));
function autor(S, ti, id) { const l = con(S, ti), p = l.find(x => x.id === id) || menos(l)[0]; S.mj.ti = ti; S.mj.id = p?.id || null; }
function duo(S, ti) { // la pareja siguiente: quienes menos han jugado
  const l = menos(con(S, ti)), d = l.length < 2 ? [] : l.slice(0, 2); d.forEach(p => { p.acts = (p.acts || 0) + 1; }); S.mj.words = S.mj.words.filter(w => player(S, w.id)?.ti !== ti); S.mj.duo[ti] = d.map(p => p.id);
}
export const turnoBomba = m => m.order[m.i % m.order.length];
const pasa = (S, C) => { S.mj.i++; S.mj.at = C.now; };
export function coinciden(m, ti) { const [a, b] = m.duo[ti].map(id => m.words.find(w => w.id === id)?.w || []); return a && b ? a.filter(x => b.some(y => raiz(x) === raiz(y))) : []; }
export const masVotados = m => { const c = cuenta(m.votes.map(v => v.v)), max = Math.max(0, ...c.values()); return max < 2 ? [] : [...c].filter(([, n]) => n === max).map(([id]) => id); }; // hace falta coincidir al menos con otro

export function host(S, a, C) {
  const m = S.mj, q = curQ(S), t = q?.type; if (!m || S.qPhase !== 'question') return;
  if (t === 'probable' && a.op === 'cierra') {
    const top = masVotados(m), n = S.teams.map(() => 0), quien = top.map(id => targetName(S, { id })).join(' y ') || 'Nadie coincidió';
    for (const v of m.votes) { const p = player(S, v.id), ok = top.includes(v.v); if (!p) continue; hist(S, p.ti, p, ok, ok ? 1 : 0, quien); if (ok) n[p.ti]++; }
    fin(S); n.forEach((x, ti) => suma(S, C, ti, x));
  } else if (t === 'verdades') {
    if (a.op === 'quien' && !m.items && S.teams[a.ti]) autor(S, +a.ti, a.id);
    if (a.op === 'cierra' && m.items) { const p = player(S, m.id), n = m.votes.filter(v => v.v !== m.lie).length; for (const v of m.votes) { const x = player(S, v.id); if (x) hist(S, x.ti, x, v.v === m.lie, 0, m.items[m.lie]); } hist(S, m.ti, p, n > 0, n, m.items[m.lie]); fin(S); suma(S, C, m.ti, n); }
  } else if (t === 'telepatia') {
    if (a.op === 'duo' && m.duo[a.ti]) duo(S, +a.ti);
    if (a.op === 'cierra') { const n = m.duo.map((_, ti) => coinciden(m, ti)); fin(S); n.forEach((l, ti) => { m.duo[ti].forEach((id, k) => { const p = player(S, id); if (p) hist(S, ti, p, l.length > 0, k ? 0 : l.length, l.join(', ') || 'Ninguna coincidió'); }); suma(S, C, ti, l.length); }); }
  } else if (t === 'bomba') {
    if (a.op === 'inicia' && !m.on) { m.on = true; m.at = C.now; m.until = C.now + 20000 + Math.floor(C.rnd() * 35000); }
    if (a.op === 'pasa' && m.on) pasa(S, C);
  } else if (t === 'cien') {
    const rival = (m.ti + 1) % S.teams.length, cierra = win => { m.win = win; const n = m.open.length; hist(S, win, null, n > 0, n, q.solution); fin(S); suma(S, C, win, n); };
    if (a.op === 'quien' && !m.open.length && !m.x && S.teams[a.ti]) m.ti = +a.ti;
    if (a.op === 'esta' && q.list[a.i] && !m.open.includes(+a.i)) { m.open.push(+a.i); if (m.steal) cierra(rival); else if (m.open.length === q.list.length) cierra(m.ti); }
    if (a.op === 'no') { if (m.steal) cierra(m.ti); else if (++m.x >= FALLOS) m.steal = true; }
  }
}
export function celular(S, a, C, me) {
  const m = S.mj, t = curQ(S)?.type; if (!m || !me || S.qPhase !== 'question') return;
  const vota = v => { m.votes = [...m.votes.filter(x => x.id !== me.id), { id: me.id, v }]; };
  if (t === 'probable' && player(S, a.v)) vota(a.v);
  if (t === 'verdades' && me.id === m.id && !m.items) { const l = (Array.isArray(a.items) ? a.items : []).map(x => String(x ?? '').trim().slice(0, 90)); if (l.length === 3 && l.every(Boolean) && [0, 1, 2].includes(a.lie)) { m.items = l; m.lie = a.lie; } }
  else if (t === 'verdades' && m.items && me.ti !== m.ti && [0, 1, 2].includes(a.v)) vota(a.v);
  if (t === 'telepatia' && m.duo[me.ti].includes(me.id)) { const w = (Array.isArray(a.w) ? a.w : []).map(x => String(x ?? '').trim().slice(0, 30)); if (w.length === 3 && w.every(x => raiz(x)) && new Set(w.map(raiz)).size === 3) m.words = [...m.words.filter(x => x.id !== me.id), { id: me.id, w }]; }
  if (t === 'bomba' && m.on && turnoBomba(m).id === me.id && C.now - m.at > 600) pasa(S, C); // 600 ms: un doble toque no pasa dos veces
}
export function tic(S, C) {
  const m = S.mj; if (!m?.on || C.now < m.until || S.qPhase !== 'question') return;
  const o = turnoBomba(m), n = S.diff, p = player(S, o.id); m.on = false; m.out = o; hist(S, o.ti, p, false, 0, 'Le explotó la bomba'); fin(S); score(S, C, o.ti, -n, 'La bomba');
  S.event = { id: uid(), icon: '💣', name: '¡Boom!', text: `Le explotó a ${targetName(S, o)}. ${S.teams[o.ti].name} pierde ${n} ${n === 1 ? 'punto' : 'puntos'}.`, by: 'La bomba:', to: '', bad: true, giro: true }; log(S, 'x', S.event.text, C.now);
}
// Lo que pueden ver TV y celulares: votos, mentira, palabras, tablero y mecha van tapados hasta revelar.
export function vista(S) {
  const m = S.mj, q = curQ(S), rev = S.qPhase === 'revealed'; if (!m || !esGrupo(q?.type)) return null;
  const tapa = l => rev ? l : l.map(x => ({ id: x.id }));
  if (q.type === 'probable') return { votes: tapa(m.votes), top: rev ? masVotados(m) : [] };
  if (q.type === 'verdades') return { ti: m.ti, id: m.id, items: m.items, lie: rev ? m.lie : null, votes: tapa(m.votes) };
  if (q.type === 'telepatia') return { duo: m.duo, words: tapa(m.words), hits: rev ? m.duo.map((_, ti) => coinciden(m, ti)) : [] };
  if (q.type === 'bomba') return { on: m.on, out: m.out, turno: turnoBomba(m) };
  return { ti: m.ti, x: m.x, steal: m.steal, win: m.win, slots: q.list.map((s, i) => rev || m.open.includes(i) ? { ...s, ok: m.open.includes(i) } : null) };
}
