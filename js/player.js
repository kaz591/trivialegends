import { byDev, canBuzz, targetKinds, needsTarget, targetName, effectsOn, player } from './engine.js';
import { cop, price } from './engine.js';
import { GAMES } from './games.js';
import { esGrupo } from './grupo.js';
import { openRoom, cleanCode } from './net.js';
import { $, esc, put, toast, bind, modal, closeModal, modalId, crest, cardFace, effChip, effSentence, until, now, setSkew, ic, d20, runDice, landed, wake, title, STATUS, alDia } from './ui.js';
import { leftText } from './engine.js';
const ls = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* privado */ } } };
const params = new URLSearchParams(location.search);
// ?dev= permite varios jugadores en un mismo navegador al probar
const dev = params.get('dev') || ls.get('tol_dev') || (() => { const d = [...crypto.getRandomValues(new Uint32Array(3))].map(n => n.toString(36)).join(''); ls.set('tol_dev', d); return d; })();
let room = cleanCode(params.get('room')), net, S = null, status = 'connecting', me = null, ti = null, name = ls.get('tol_name') || '', slot = null, joining = false, err = '', prev = null, game = null, notes = new Set(), sheets = [], used = new Set(), guess = '', guessQ = null, slow = false, bye = 0;
export function start() { bind(acts); if (room) connect(); render(); }
function connect() { net?.close(); S = null; slow = false; status = 'connecting'; net = openRoom(room, { role: 'player', dev, onState, onStatus: s => { status = s; render(); } }); setTimeout(() => { if (!S) { slow = true; render(); } }, 6000); }
const send = (t, a = {}) => net.send({ ...a, t, g: S?.gameId });
function onState(s) {
  alDia(s.ver);
  setSkew(s.now); if (s.gameId !== game) { game = s.gameId; prev = null; sheets = []; used.clear(); if (me) { ti = null; closeModal(); } me = null; joining = false; }
  S = s; const was = me; me = s.players ? byDev(s, dev) || null : null;
  if (was && !me && s.phase !== 'setup') { ti = null; prev = null; sheets = []; closeModal(); if (Date.now() - bye > 5000) toast('El host te sacó de la partida', true); }
  if (me) { if (joining) { joining = false; wake(); } diff(); }
  render();
}
const mine = () => [...effectsOn(S, { ti: me.ti, id: me.id }), ...effectsOn(S, { ti: me.ti })];
// Compara con lo anterior: carta nueva, aflicción nueva, dado, timbre. Salen a pantalla completa.
function diff() {
  const fx = mine(), hand = [...me.hand, ...S.teams[me.ti].hand], cur = { fx: new Map(fx.map(e => [e.id, e])), hand: new Set(hand.map(c => c.uid)), buzz: canBuzz(S, me) && S.buzz.id, mis: new Set((me.mis || []).map(m => m.uid)) };
  if (prev) {
    for (const e of fx) { const o = prev.fx.get(e.id); if ((!o && !e.pending) || (o?.pending && !e.pending)) { sheets.push({ k: 'fx', id: e.id }); navigator.vibrate?.(e.good ? 80 : [120, 60, 120]); } }
    for (const c of hand) if (!prev.hand.has(c.uid) && !used.has(c.uid)) { sheets.push({ k: 'card', uid: c.uid }); navigator.vibrate?.(60); }
    for (const [id, e] of prev.fx) if (!cur.fx.has(id)) toast(`Terminó ${e.name}`);
    const nm = [...cur.mis].filter(x => !prev.mis.has(x)); if (nm.length) { sheets.push(nm.length === 1 ? { k: 'mis', uid: nm[0] } : { k: 'note', n: { icon: '📜', text: `Te llegaron ${nm.length} misiones secretas. Ábrelas a solas.` } }); navigator.vibrate?.([60, 40, 60]); }
    if (cur.buzz && cur.buzz !== prev.buzz) navigator.vibrate?.(200);
  }
  for (const n of S.notes || []) if (!notes.has(n.id)) { notes.add(n.id); if (prev && n.to && (n.to.id ? n.to.id === me.id : n.to.ti === me.ti)) sheets.push({ k: 'note', n }); }
  for (const u of [...used]) if (!cur.hand.has(u)) used.delete(u);
  prev = cur;
}
const css = t => `style="--c:${esc(t.color)}"`;
function render() {
  let h;
  if (!room) h = `<form class="ph" data-submit="code"><div class="in">${title('Crónica del saber', 'h1')}<label>Código de la sala<input class="big" name="c" maxlength="8" autocomplete="off" autocapitalize="characters" required data-k="code"></label><button class="btn pri big wide">Entrar</button><p class="muted">Lo ves en la TV o en la pantalla del host.</p></div></form>`;
  else if (!S || S.phase === 'setup') h = `<div class="center"><h1>${S ? 'Casi listo' : `Sala ${esc(room)}`}</h1><p>${S ? 'Host arma los equipos. Espera aquí.' : status === 'denied' ? 'La sala está bloqueada. Dile al host que abra Conexión.' : slow ? 'No aparece esa sala. Revisa el código o pide al host que la abra.' : 'Conectando'}</p><button class="btn" data-act="recode">Cambiar código</button></div>`;
  else if (!me && S.phase === 'end') h = `<div class="center"><h1>Partida terminada</h1><p>Espera la siguiente.</p></div>`;
  else if (!me && ti == null) h = `<div class="ph"><div class="in"><h1>Elige tu equipo</h1>${S.teams.map((t, i) => `<button class="banner tpick" ${css(t)} data-act="team" data-i="${i}"><span class="nm">${crest(t, 26)}${esc(t.name)}</span><span>${S.players.filter(p => p.ti === i && p.dev).map(p => esc(p.name)).join(', ') || 'Nadie aún'}</span></button>`).join('')}</div></div>`;
  else if (!me) { const t = S.teams[ti], free = S.players.filter(p => p.ti === ti && !p.dev); h = `<form class="ph" data-submit="join"><div class="banner" ${css(t)}><span class="nm">${crest(t, 26)}${esc(t.name)}</span></div><label>Tu nombre<input name="n" data-input="name" data-k="name" value="${esc(name)}" maxlength="20" autocomplete="nickname" required style="min-height:56px;font-size:20px"></label>${err ? `<p class="err" role="alert">${esc(err)}</p>` : ''}${free.length ? `<div class="stack"><b>O toma un puesto libre</b><div class="row">${free.map(p => `<button type="button" class="pl" ${css(t)} data-act="slot" data-id="${p.id}" aria-pressed="${slot === p.id}">${esc(p.name)}</button>`).join('')}</div></div>` : ''}<button class="btn pri big wide" ${joining ? 'disabled' : ''}>${joining ? 'Entrando' : 'Entrar a la batalla'}</button><button type="button" class="btn quiet" data-act="team" data-i="">Cambiar de equipo</button></form>`; }
  else h = gameView();
  put('#app', h); sheet(); runDice();
}
function gameView() {
  const t = S.teams[me.ti], fx = mine(), sent = S.effects.filter(e => !e.good && e.from && (e.from.id ? e.from.id === me.id : e.from.ti === me.ti) && !fx.includes(e)), f = S.buzz.first; let mid;
  if (S.phase === 'end') { const r = [...S.teams].sort((a, b) => b.score - a.score); mid = `<div class="wait ${r[0] === t ? 'win' : ''}">${r[0] === t ? 'Ganaron la partida' : `Victoria de ${esc(r[0].name)}`}</div>`; }
  else if (S.mg && S.qPhase === 'question') mid = juego(S.mg);
  else if (S.mj && S.qPhase === 'question' && esGrupo(S.q?.type)) mid = grupo(S.mj);
  else if (S.q?.type === 'precio' && S.qPhase === 'question' && S.selected.includes(me.id)) mid = precio();
  else if (canBuzz(S, me)) mid = `<button class="dome" data-act="buzz">${ic('bell', 44)}Timbrar</button>`;
  else if (f?.id === me.id) mid = '<div class="wait win">Tienes la palabra. Responde.</div>';
  else if (f) mid = `<div class="wait">${esc(f.id ? targetName(S, f) : S.teams[f.ti].name)} timbró primero</div>`;
  else mid = `<div class="wait">${S.phase === 'lobby' ? 'Ya estás dentro. Espera el inicio.' : S.buzz.open || (S.q?.type === 'precio' && S.qPhase === 'question') ? 'Esta ronda no participas' : 'Mira la TV. El timbre sale aquí.'}</div>`;
  const mini = c => `<button class="mini t-${c.type}" data-act="open" data-uid="${c.uid}" data-k="${c.uid}" ${used.has(c.uid) ? 'disabled style="opacity:.5"' : ''}><span aria-hidden="true">${esc(c.icon)}</span><span class="grow">${esc(c.name)}${c.secret ? ' 🤫' : ''}</span>${used.has(c.uid) ? 'Usando' : ic('next', 18)}</button>`;
  const hand = (title, l, empty) => `<section class="sec"><h2>${title}</h2><div class="hand">${l.map(mini).join('') || `<p class="muted">${empty}</p>`}</div></section>`;
  return `<div class="ph"><div class="banner" ${css(t)}><span><span class="nm">${crest(t)}${esc(t.name)}</span><b style="font-size:20px">${esc(me.name)}</b></span><span class="pt" aria-label="${t.score} puntos">${t.score}</span></div>
  <p class="st ${status === 'online' ? '' : status === 'connecting' ? 'connecting' : 'off'}">${ic(STATUS[status][1], 18)}${STATUS[status][0]}</p>
  ${fx.length ? `<div class="row" aria-label="Efectos sobre ti">${fx.map(e => effChip(S, e)).join('')}</div>` : ''}
  <div class="foes">${S.teams.map((x, i) => i === me.ti ? '' : `<span ${css(x)}>${crest(x, 18)}${esc(x.name)}<b>${x.score}</b></span>`).join('')}</div>${mid}
  ${S.phase === 'play' ? (me.mis || []).map(m => `<button class="mini mision" data-act="mis" data-uid="${m.uid}" data-k="${m.uid}"><span aria-hidden="true">📜</span><span class="grow">Carta secreta. Tócala a solas</span>${m.claim ? 'En revisión' : m.k === 'trampa' ? '' : `+${m.pts}`}</button>`).join('') : ''}
  ${hand('Mis cartas', me.hand, 'Con dos aciertos puedes ganar una carta.')}${t.hand.length ? hand(`Cartas de ${esc(t.name)}`, t.hand, '') : ''}
  ${sent.length ? `<section class="sec"><h2>Tus cartas problema en juego</h2>${sent.map(e => `<div>${effSentence(S, e)}, <span${until(e)}>${leftText(e, now())}</span></div>`).join('')}</section>` : ''}
  <button class="btn quiet" data-act="leave">Salir de la sala</button></div>`;
}
let borr = { w: ['', '', ''] }; // lo que se va escribiendo sobrevive a cada repintado
function grupo(m) {
  const q = S.q, g = GAMES[q.type]; if (borr.q !== q.id) borr = { q: q.id, w: ['', '', ''], lie: null, v: null };
  const caja = (x, win = true) => `<div class="wait ${win ? 'win' : ''}"><h2>${g.icon} ${g.name}</h2>${S.timer ? `<div class="count" data-count="${S.timer.until}"></div>` : ''}<p>${esc(q.text)}</p>${x}</div>`, nom = id => esc(targetName(S, { id }));
  const tres = n => [0, 1, 2].map(i => `<input data-input="borr" data-i="${i}" data-k="b${i}" value="${esc(borr.w[i])}" maxlength="${n}" autocomplete="off" required aria-label="${n > 40 ? 'Frase' : 'Palabra'} ${i + 1}" placeholder="${n > 40 ? 'Frase' : 'Palabra'} ${i + 1}">`);
  const ya = l => l.some(x => x.id === me.id);
  if (q.type === 'probable') return caja(`<div class="row">${S.players.filter(p => p.dev).map(p => `<button class="pl" style="--c:${esc(S.teams[p.ti].color)}" data-act="vota" data-v="${p.id}" aria-pressed="${borr.v === p.id}">${esc(p.name)}</button>`).join('')}</div>${ya(m.votes) ? '<p>Voto enviado. Puedes cambiarlo.</p>' : ''}`);
  if (q.type === 'bomba') return !m.on ? caja('<p>Prepárate. El host enciende la mecha.</p>', false) : m.turno.id === me.id ? caja('<div class="bomba viva">💣</div><p>¡La tienes tú! Di una y pásala.</p><button class="btn pri big wide" data-act="pasa">¡Pasar la bomba!</button>') : caja(`<p>La tiene ${esc(targetName(S, m.turno))}</p>`, false);
  if (q.type === 'cien') return caja(`<p>${m.steal ? `¡Roba ${esc(S.teams[(m.ti + 1) % S.teams.length].name)}! Un solo intento.` : m.ti === me.ti ? 'Juega tu equipo. Digan respuestas en voz alta.' : `Juega ${esc(S.teams[m.ti].name)}. A los 3 fallos pueden robar.`}</p>`, m.steal ? me.ti === (m.ti + 1) % S.teams.length : m.ti === me.ti);
  if (q.type === 'telepatia') return !m.duo[me.ti].includes(me.id) ? caja('<p>Esta vez juega otra pareja. No les ayudes.</p>', false) : caja(`<form class="stack" data-submit="palabras"><p>Con ${nom(m.duo[me.ti].find(id => id !== me.id))}, sin hablarse</p>${tres(30).join('')}<button class="btn pri big wide">${ya(m.words) ? 'Cambiar palabras' : 'Enviar'}</button>${ya(m.words) ? '<p>Enviadas.</p>' : ''}</form>`);
  if (!m.items) return m.id !== me.id ? caja(`<p>${m.id ? `${nom(m.id)} está escribiendo` : 'Espera al host'}</p>`, false) : caja(`<form class="stack" data-submit="frases"><p>Escribe tres y marca la mentira</p>${tres(90).map((x, i) => `<div class="frase">${x}<button type="button" class="btn" data-act="miente" data-i="${i}" aria-pressed="${borr.lie === i}">Mentira</button></div>`).join('')}<button class="btn pri big wide">Enviar</button></form>`);
  return m.ti === me.ti ? caja('<p>Pon cara de póker. Votan los rivales.</p>', false) : caja(`<p>¿Cuál es mentira?</p>${m.items.map((x, i) => `<button class="btn wide" data-act="vota" data-v="${i}" data-n="1" aria-pressed="${borr.v === i}">${i + 1}. ${esc(x)}</button>`).join('')}${ya(m.votes) ? '<p>Voto enviado. Puedes cambiarlo.</p>' : ''}`);
}
function precio() {
  if (guessQ !== S.q.id) { guessQ = S.q.id; guess = ''; }
  const ya = S.guess.some(g => g.id === me.id), clock = S.timer ? `<div class="count" data-count="${S.timer.until}"></div>` : '';
  return `<form class="wait win" data-submit="guess"><h2>${GAMES.precio.icon} ${GAMES.precio.name}</h2>${clock}<p>${esc(S.q.text)}</p><label>Tu precio en pesos<input inputmode="numeric" name="v" data-input="guess" data-k="guess" value="${esc(guess)}" placeholder="$" maxlength="13" autocomplete="off" required style="min-height:56px;font-size:26px;text-align:center"></label><button class="btn pri big wide">${ya ? 'Cambiar mi precio' : 'Enviar precio'}</button>${ya ? '<p>Enviado. Puedes cambiarlo hasta que el host cierre.</p>' : ''}</form>`;
}
const misSheet = (id, o = {}) => {
  const m = (me.mis || []).find(m => m.uid === id), tr = m?.k === 'trampa'; if (!m) return;
  const como = m.claim ? '<p>El host la está revisando.</p>' : tr ? `<p><b>¿Ya cayó alguien? Toca quién:</b></p><div class="row">${S.players.filter(p => p.ti !== me.ti).map(p => `<button class="pl" style="--c:${esc(S.teams[p.ti].color)}" data-act="misClaim" data-uid="${m.uid}" data-id="${p.id}">${esc(p.name)}</button>`).join('')}</div>` : m.k ? `<p>El juego la cuenta solo. Vas ${m.n} de ${m.goal}.</p>` : `<button class="btn ok big wide" data-act="misClaim" data-uid="${m.uid}">¡La cumplí!</button>`;
  modal(`<h2>${tr ? '🪤 Carta trampa' : '📜 Misión secreta'}</h2><p class="reto">${esc(m.text)}</p><p>${tr ? `Cuando pase, actívala: su equipo pierde <b>${m.pts} ${m.pts === 1 ? 'punto' : 'puntos'}</b>.` : `Vale <b>${m.pts} puntos</b> para tu equipo.`} No se la cuentes a nadie: si la revelas, la pierdes y tu equipo pierde 2 puntos.</p>${como}<button class="btn wide" data-act="close">Guardar en secreto</button>`, { id: 'mis', ...o });
};
// Solo quien actúa ve el reto. Su equipo y los rivales ven qué les toca hacer.
function juego(m) {
  const g = GAMES[S.q.type], quien = m.id ? esc(targetName(S, m)) : esc(S.teams[m.ti].name), clock = S.timer ? `<div class="count" data-count="${S.timer.until}"></div>` : '';
  if (m.id !== me.id) return `<div class="wait ${m.ti === me.ti ? 'win' : ''}"><h2>${g.icon} ${g.name}</h2>${clock}<p>${m.ti === me.ti ? (m.ve === 'actor' ? `Adivina lo que hace ${quien}.` : `Juega ${quien} por tu equipo.`) : `Juega ${quien}. Vigila que no haga trampa.`}</p></div>`;
  return `<div class="wait win"><h2>${g.icon} ${g.name}</h2>${clock}${m.ve === 'actor' && m.item ? `<p>Solo tú lo ves:</p><p class="reto">${esc(m.item.p)}</p>${m.item.no?.length ? `<p>No digas: <b>${m.item.no.map(esc).join(', ')}</b></p>` : ''}` : `<p><b>Te toca.</b> ${g.regla}</p>${m.on ? `<p>${m.ve === 'todos' ? 'Mira la TV.' : 'Contesta al host.'}</p>` : '<p>Espera a que arranque el reloj.</p>'}`}</div>`;
}
let forced = '';
function sheet() {
  const d = S?.dice, mineDice = me && d && S.phase === 'play' && (d.who.id ? d.who.id === me.id : d.who.ti === me.ti);
  if (mineDice) { forced = 'dice'; return modal(`<h2>${esc(d.label)}</h2>${d20(d)}<p class="dice-msg ${landed(d.id) ? 'on' : ''}">${esc(d.msg || '')}</p>${d.result == null ? `<button class="btn pri big" data-act="roll" data-id="${d.id}">${ic('dice')}Lanzar D20</button>` : ''}`, { soft: false, id: 'dice' }); }
  if (forced === 'dice') { forced = ''; closeModal(); }
  const id = modalId() || ''; if (me && S.pick?.id === me.id && id !== 'pick') { const c = [...me.hand, ...S.teams[me.ti].hand].find(x => x.uid === S.pick.uid); if (c && used.has(c.uid)) return pick(c); }
  if (id === 'pick' && !(S.pick && me)) { if (!waitPick) closeModal(); }
  if (id.startsWith('o:') && ![...(me?.hand || []), ...(S?.teams?.[me?.ti]?.hand || [])].some(c => 'o:' + c.uid === id)) closeModal();
  if (modalId() || !me) return; const s = sheets.shift(); if (!s) return;
  const nextUp = { soft: false, close: () => setTimeout(render) }, ok = '<button class="btn pri big wide" data-act="close">Entendido</button>';
  if (s.k === 'mis') return me.mis?.some(m => m.uid === s.uid) ? misSheet(s.uid, nextUp) : sheet();
  if (s.k === 'note') return modal(`<h2><span class="grab" aria-hidden="true">${esc(s.n.icon)}</span> Solo para ustedes</h2><p style="font-size:21px">${esc(s.n.text)}</p>${ok}`, nextUp);
  if (s.k === 'card') { const c = [...me.hand, ...S.teams[me.ti].hand].find(x => x.uid === s.uid); return c ? modal(`<h2>${me.hand.includes(c) ? 'Carta nueva' : 'Carta para tu equipo'}</h2>${cardFace(c)}${c.secret ? '<p><b>🤫 Es secreta.</b> No la muestres ni la cuentes. Si la revelas, la pierdes.</p>' : ''}${ok}`, nextUp) : sheet(); }
  const e = S.effects.find(x => x.id === s.id); return e ? fxSheet(e, nextUp) : sheet();
}
const fxSheet = (e, o = {}) => modal(`<h2>${e.good ? 'Tienes a favor' : e.target.id ? 'Te cayó una carta problema' : 'Carta problema para tu equipo'}</h2>${cardFace({ icon: e.icon, name: e.name, effect: e.text, type: e.good ? 'good' : 'bad', dur: null }).replace(/<footer>.*<\/footer>/, `<footer><span>Dura</span><span${until(e)}>${leftText(e, now())}</span></footer>`)}<p>Enviada por <b>${esc(e.by)}</b>${e.secret ? '. Es secreta: no sale en la TV.' : ''}</p><button class="btn pri big wide" data-act="close">Entendido</button>`, o);
let waitPick = false;
function pick(c) { const k = targetKinds(c); waitPick = false; modal(`<h2><span class="grab" aria-hidden="true">${esc(c.icon)}</span> ¿A quién le cae ${esc(c.name)}?</h2><p class="muted">Host también puede elegir. El primero decide.</p>${S.teams.map((t, i) => (k.includes('team') && i !== me.ti ? `<button class="pl" ${css(t)} aria-pressed="true" data-act="hit" data-uid="${c.uid}" data-ti="${i}">${crest(t, 18)}${esc(t.name)}</button>` : '') + (k.includes('player') ? S.players.filter(p => p.ti === i && p.id !== me.id).map(p => `<button class="pl" ${css(t)} data-act="hit" data-uid="${c.uid}" data-ti="${i}" data-id="${p.id}">${esc(p.name)}</button>`).join('') : '')).join('')}<button class="btn quiet" data-act="nopick" data-uid="${c.uid}">Cancelar</button>`, { soft: false, id: 'pick' }); }
const markUsed = u => { used.add(u); setTimeout(() => { used.delete(u); render(); }, 6000); };
const acts = {
  close() { closeModal(); }, mis(d) { misSheet(d.uid); }, misClaim(d) { send('misClaim', { uid: d.uid, target: d.id ? { id: d.id } : null }); closeModal(); toast('El host la revisa'); },
  borr(d, el) { borr.w[d.i] = el.value; }, miente(d) { borr.lie = +d.i; render(); }, pasa() { send('mj', {}); }, vota(d) { borr.v = d.n ? +d.v : d.v; send('mj', { v: borr.v }); render(); },
  palabras() { const l = borr.w.map(x => x.trim().toLowerCase()); if (new Set(l).size < 3) return toast('Escribe tres palabras distintas', true); send('mj', { w: borr.w }); toast('Palabras enviadas'); },
  frases() { if (borr.lie == null) return toast('Marca cuál es la mentira', true); send('mj', { items: borr.w, lie: borr.lie }); toast('Enviado'); },
  guess(d, el) { if (el.name === 'v') { const n = +el.value.replace(/\D/g, ''); el.value = guess = n ? cop(n) : ''; return; } if (!price(guess)) return toast('Escribe un precio en pesos', true); send('guess', { v: guess }); toast(`Enviaste ${guess}`); }, code(d, f) { room = cleanCode(f.c.value); if (room.length < 4) return toast('Código incompleto', true), room = ''; history.replaceState(null, '', `?mode=player&room=${room}`); connect(); render(); },
  recode() { net?.close(); room = ''; S = null; render(); }, team(d) { ti = d.i === '' ? null : +d.i; slot = null; err = ''; render(); }, name(d, el) { name = el.value; }, slot(d) { slot = d.id; const p = player(S, d.id); if (!name.trim()) name = p.name; render(); },
  join(d, f) { name = f.n.value.trim(); if (!name) return; ls.set('tol_name', name); joining = true; err = ''; send('join', { ti, name, slot }); render(); setTimeout(() => { if (joining && !me) { joining = false; err = 'El host no respondió. Revisa que su pantalla siga abierta e intenta otra vez.'; render(); } }, 7000); },
  buzz(d, el) { el.disabled = true; el.innerHTML = 'Enviado'; navigator.vibrate?.(40); send('buzz', { id: S.buzz.id }); },
  open(d) { const c = [...me.hand, ...S.teams[me.ti].hand].find(x => x.uid === d.uid); if (c) modal(`${cardFace(c)}<button class="btn pri big wide" data-act="use" data-uid="${c.uid}" ${S.phase === 'play' ? '' : 'disabled'}>${ic('swords')}Usar carta</button><button class="btn quiet" data-act="close">Guardar</button>`, { id: 'o:' + c.uid }); },
  use(d) { const c = [...me.hand, ...S.teams[me.ti].hand].find(x => x.uid === d.uid); if (!c) return; markUsed(c.uid); if (needsTarget(c) && !(targetKinds(c).join() === 'team' && S.teams.length === 2)) waitPick = true; send('play', { uid: c.uid }); waitPick ? pick(c) : closeModal(); render(); },
  hit(d) { send('play', { uid: d.uid, target: d.id ? { ti: +d.ti, id: d.id } : { ti: +d.ti } }); waitPick = false; markUsed(d.uid); S.pick = null; closeModal(); }, nopick(d) { used.delete(d.uid); send('unpick', { uid: d.uid }); S.pick = null; closeModal(); render(); },
  effect(d) { const e = S.effects.find(x => x.id === d.id); if (e) fxSheet(e); }, roll(d, el) { el.disabled = true; send('diceRoll', { id: d.id }); }, leave() { if (confirm('¿Salir de la sala? Tu puesto queda libre.')) { bye = Date.now(); send('leave'); ti = null; prev = null; me = null; } },
};
