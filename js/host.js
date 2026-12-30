import * as E from './engine.js';
import { DEFAULT_CARDS, ACTIONS, TYPES, normalizeDeck, normalizeCard, cardHash, durText } from './cards.js';
import * as AI from './ai.js';
import { BANK } from './bank.js';
import { stats } from './stats.js';
import { esGrupo, turnoBomba, coinciden, FALLOS } from './grupo.js';
import { GAMES, GIROS, MISIONES, CUENTA, isGame, isTurn } from './games.js';
import { openRoom, roomCode, cleanCode } from './net.js';
import { $, esc, nl, put, toast, bind, modal, closeModal, modalId, qr, link, crest, cardFace, effChip, effSentence, raceText, insightList, title, STATUS, ic, d20, runDice, landed, now } from './ui.js';

const KEY = 'tol_game_v10', store = AI.store;
let S, net, status = 'connecting', online = new Set(), deck = normalizeDeck(store.json('dnd_cards', null));
const ui = { tab: 'q', dock: store.get('tol_dock', '1') === '1', w: +store.get('tol_dockw', 340), type: 'random', n: +store.get('tol_n', 1) || 1, cat: '', busy: 0, read: 0, peek: false, dockTab: 'inv', set: 'juego' };
let misiones = store.json('tol_misiones', null) || MISIONES.map(m => ({ ...m }));
if (store.get('tol_mis_v') !== '2') { misiones.push(...MISIONES.filter(m => m.k === 'trampa' && !misiones.some(x => x.text === m.text)).map(m => ({ ...m }))); store.set('tol_misiones', JSON.stringify(misiones)); store.set('tol_mis_v', '2'); } // lista guardada antes de las trampas: las suma una vez
const C = () => ({ deck, missions: misiones, now: Date.now(), toast, reto });
function reto(no) { // reto de la reserva para el rescate, sin repetir hasta agotarla
  const id = q => JSON.stringify(q.lista[0]), all = BANK.filter(q => isTurn(q.tipo) && q.tipo !== no); let used = store.json('tol_bank', []), l = all.filter(q => !used.includes(id(q)));
  if (!l.length) { l = all; used = used.filter(u => !all.some(q => id(q) === u)); }
  const q = E.shuffle(l)[0]; store.set('tol_bank', JSON.stringify([...used, id(q)])); return E.normalizeQuestion(q);
}
const T = t => t.id ? `data-id="${t.id}" data-ti="${t.ti}"` : `data-ti="${t.ti}"`;
const tgt = d => d.id ? { ti: +d.ti, id: d.id } : { ti: +d.ti };
const css = t => `style="--c:${esc(t.color)}"`;

// Única vía de cambio: motor, guardar, publicar, pintar todo. Inventario no puede quedar viejo.
function go(t, a = {}, from = null) {
  const phase = S.qPhase, qid = E.curQ(S)?.id;
  if (!E.dispatch(S, { ...a, t }, C(), from)) return false;
  if (S.qPhase !== phase || E.curQ(S)?.id !== qid) ui.peek = false;
  sync(); return true;
}
function sync() { store.set(KEY, JSON.stringify(S)); net.publish(E.publicView(S)); render(); }

export function start() {
  document.addEventListener('pointerdown', grip); bind(acts);
  try { S = JSON.parse(store.get(KEY)); if (S?.v !== 10) S = null; S?.queue?.forEach(q => { if (!E.Q_TYPES[q.type]) { if (E.curQ(S) === q) S.mg = null; q.type = 'open'; q.solution = 'La decide el host'; } }); } catch { S = null; } // tipo desconocido: mini juego retirado con la partida guardada
  if (!S) S = E.newState(roomCode());
  S.tvOff ||= store.json('tol_tv', {});
  ui.read = S.log?.length || 0;
  net = openRoom(S.room, { role: 'host', dev: 'host', onAction: (a, from) => { if (go(a.t, a, from) && a.t === 'buzz') beep(); }, onStatus: s => { status = s; render(); }, onPresence: p => { online = p; render(); } });
  navigator.locks?.request('tol-host', { ifAvailable: true }, l => l ? new Promise(() => {}) : toast('Ya tienes otra pestaña del host abierta. Usa solo una.', true));
  setInterval(() => { if (S.mj?.on && S.mj.until <= Date.now()) { go('tick'); beep(); } if (S.timer && S.timer.until !== rang && S.timer.until <= Date.now()) { rang = S.timer.until; beep(); } if (S.effects?.some(e => e.unit === 'minutos' && !e.pending && e.until <= Date.now())) go('tick'); }, 1000);
  sync();
}
let rang = 0; // reloj que ya sonó
let audio; function beep() { try { audio ||= new AudioContext(); const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(.25, audio.currentTime); g.gain.exponentialRampToValueAtTime(.001, audio.currentTime + .5); o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + .5); } catch { /* sin audio */ } }

// ---------- pintado ----------
function render() {
  const shell = S.phase === 'play' ? 'play' : S.phase; const app = $('#app');
  if (app.dataset.shell !== shell) { app.dataset.shell = shell; app._h = null; app.innerHTML = shell === 'play' ? `<header class="top" id="top"></header><div class="board" id="board"><aside class="col" id="side"></aside><main class="col" id="main"></main><aside class="col" id="dock"></aside></div>` : `<header class="top" id="top"></header><main id="page"></main>`; }
  put('#top', topBar());
  if (shell === 'play') {
    const b = $('#board'); b.dataset.tab = ui.tab; b.classList.toggle('nodock', !ui.dock); b.style.setProperty('--dock', ui.w + 'px');
    put('#side', side()); put('#main', main()); put('#dock', dock());
  } else put('#page', { setup, lobby, end: podium }[shell]());
  put('#cargando', ui.busy ? `<span class="giro" aria-hidden="true"></span><span><b>${ui.busy === 1 ? 'Creando 1 reto' : `Creando ${ui.busy} retos`}</b><br>Sigue jugando, te aviso.</span><i aria-hidden="true"></i>` : '');
  autoModal(); runDice(id => { if (S.dice?.id === id) go('diceApply', { id }); });
}
const teamBtn = () => { const [t, i] = STATUS[status]; return `<button class="btn quiet st ${status === 'online' ? '' : status === 'connecting' ? 'connecting' : 'off'}" data-act="conn">${ic(i, 18)}<span>${t}</span></button>`; };
function topBar() {
  const n = (S.log?.length || 0) - ui.read, P = S.phase === 'play';
  return `<span class="logo ${P ? 'enjuego' : ''}">Trivia of Legends</span>${P ? `<nav class="tabs" aria-label="Secciones">${[['q', 'question', 'Pregunta'], ['teams', 'users', 'Equipos'], ['cards', 'bag', 'Cartas']].map(([k, i, n]) => `<button class="btn dot" data-act="tab" data-k="${k}" aria-current="${ui.tab === k}" aria-label="${n}" title="${n}">${ic(i)}${k === 'q' && S.props?.length ? `<i>${S.props.length}</i>` : ''}</button>`).join('')}</nav>` : ''}<span class="grow"></span>${teamBtn()}
  ${S.phase !== 'setup' ? `<button class="btn" data-act="invite" aria-label="Invitar, sala ${esc(S.room)}">${ic('qr')}<span class="lbl">Invitar</span> <span class="${P ? 'cod' : ''}">${esc(S.room)}</span></button><button class="btn" data-act="tv" aria-label="Abrir pantalla de TV">${ic('tv')}<span class="lbl">TV</span></button>` : ''}
  ${P ? `<button class="btn dot" data-act="log" aria-label="Registro, ${Math.max(0, n)} sin leer">${ic('bell')}${n > 0 ? `<i>${n > 99 ? '99' : n}</i>` : ''}</button><button class="btn" data-act="history" aria-label="Historial de preguntas">${ic('history')}</button><button class="btn" data-act="stats" aria-label="Estadísticas">${ic('stats')}</button><button class="btn" data-act="dock" aria-pressed="${ui.dock}" aria-label="Mostrar u ocultar cartas">${ic('bag')}</button>` : ''}
  <button class="btn" data-act="settings" data-to="juego" aria-label="Ajustes">${ic('gear')}</button>`;
}
const warnNet = () => status === 'denied' ? `<div class="warn"><b>Firebase bloquea la sala. Celulares y TV en otro equipo no conectan.</b><span>Sus reglas de prueba vencieron. Se arregla una vez.</span><button class="btn" data-act="conn">Ver cómo abrirlo</button></div>` : '';
function setup() {
  return `<div class="setup">${title('Crónica del saber')}${steps(0)}${warnNet()}
  <section class="marco"><h1 class="orn"><span>Arma la mesa</span></h1><div class="cfg">${stepper('Equipos', 'nt', S.teams.length, 'De 2 a 4 facciones')}${stepper('Jugadores por equipo', 'np', S.perTeam, 'Ponen su nombre desde el celular')}<div class="fila"><span><b>Dificultad</b><small>Fácil 1 punto, media 2, difícil 3</small></span>${diff()}</div></div></section>
  <h2 class="orn"><span>Estandartes</span></h2><div class="teams">${S.teams.map((t, i) => `<div class="banner" ${css(t)}><label>${crest(t)}<span>Nombre</span><input data-input="tname" data-i="${i}" data-k="tn${i}" value="${esc(t.name)}" maxlength="22"></label><div class="sw" role="group" aria-label="Color">${E.COLORS.map((c, j) => `<button style="--c:${c}" data-act="tcolor" data-i="${i}" data-c="${c}" aria-pressed="${c === t.color}" aria-label="Color ${j + 1}"></button>`).join('')}</div></div>`).join('')}</div>
  <button class="btn pri big" data-act="lobby">${ic('door')}Abrir la sala</button></div>`;
}
const steps = n => `<ol class="pasos">${['Configurar', 'Sala', 'Batalla'].map((t, i) => `<li ${i === n ? 'aria-current="step"' : ''}><i>${['I', 'II', 'III'][i]}</i>${t}</li>`).join('')}</ol>`;
const stepper = (n, k, v, sub) => `<div class="fila"><span><b>${n}</b><small>${sub}</small></span><div class="step"><button class="btn icon" data-act="step" data-f="${k}" data-n="-1" aria-label="Menos ${n}">${ic('minus')}</button><b>${v}</b><button class="btn icon" data-act="step" data-f="${k}" data-n="1" aria-label="Más ${n}">${ic('plus')}</button></div></div>`;
const diff = () => `<div class="seg">${[[1, 'Fácil'], [2, 'Media'], [3, 'Difícil']].map(([n, t]) => `<button data-act="diff" data-n="${n}" aria-pressed="${S.diff === n}">${t} ${n}</button>`).join('')}</div>`;
const inviteBox = () => `<div class="stack inv">${qr(link('player', S.room))}<div class="row"><span class="code">${esc(S.room)}</span><span class="grow"></span><button class="btn" data-act="copy" data-m="player">${ic('copy')}Copiar enlace</button></div><p class="muted">Escanea con la cámara del celular. Entra directo a esta sala.</p></div>`;
function lobby() {
  const n = S.players.filter(p => p.dev).length;
  return `${steps(1)}<div class="lobby"><div class="marco">${inviteBox()}</div><div class="stack"><h1>${n ? `${n} en la mesa` : 'Esperando jugadores'}</h1>${warnNet()}<div class="teams">${S.teams.map((t, ti) => `<div class="stack"><div class="banner" ${css(t)}><span class="nm">${crest(t)}${esc(t.name)}</span></div>${S.players.filter(p => p.ti === ti).map(p => who(p, t)).join('')}</div>`).join('')}</div>
  <div class="row"><button class="btn pri big" data-act="start">${ic('swords')}Empezar partida</button><button class="btn quiet" data-act="newgame">Cambiar equipos</button></div><p class="muted">Pueden entrar también con la partida en marcha.</p></div></div>`;
}
const who = (p, t) => `<div class="row" ${css(t)}><span class="led ${online.has(p.dev) ? 'on' : ''}" title="${online.has(p.dev) ? 'Conectado' : p.dev ? 'Desconectado' : 'Libre'}"></span><b class="grow">${esc(p.name)}</b><span class="muted">${p.dev ? '' : 'libre'}</span><button class="btn quiet icon" data-act="who" data-id="${p.id}" aria-label="Cambiar nombre de ${esc(p.name)}">${ic('pencil', 18)}</button><button class="btn quiet icon" data-act="kick" data-id="${p.id}" aria-label="Sacar a ${esc(p.name)}">${ic('x', 18)}</button></div>`;
function podium() {
  const r = S.teams.map((t, ti) => ({ t, ti })).sort((a, b) => b.t.score - a.t.score), mvp = [...S.players].sort((a, b) => b.correct - a.correct)[0], tie = r[1] && r[0].t.score === r[1].t.score;
  return `<div class="podium"><h1>${tie ? 'Empate en la cima' : `Victoria de ${esc(r[0].t.name)}`}</h1>${mvp?.correct ? `<p>Mejor guerrero: <b>${esc(mvp.name)}</b>, ${mvp.correct} aciertos</p>` : ''}${insightList(stats(S).insights)}<div class="teams">${r.map(({ t }, i) => `<div class="banner ${i ? '' : 'lead'}" ${css(t)}><span class="nm">${crest(t)}${esc(t.name)}</span><span class="pt">${t.score}</span></div>`).join('')}</div><div class="row" style="justify-content:center"><button class="btn pri big" data-act="restart">Revancha, mismos jugadores</button><button class="btn" data-act="stats">${ic('stats')}Estadísticas</button><button class="btn" data-act="newgame">Jugar otra</button><button class="btn" data-act="resume">Seguir esta partida</button></div></div>`;
}
function side() {
  const max = Math.max(...S.teams.map(t => t.score));
  return `<div class="teams">${S.teams.map((t, ti) => `<div class="stack" style="gap:6px"><div class="banner ${t.score && t.score === max ? 'lead' : ''}" ${css(t)}><span class="nm">${crest(t)}${esc(t.name)}</span><span class="pt">${t.score}</span></div><div class="row"><button class="btn grow" data-act="adj" data-ti="${ti}" data-n="-1" aria-label="Quitar 1 punto a ${esc(t.name)}">${ic('minus')}</button><button class="btn grow" data-act="adj" data-ti="${ti}" data-n="1" aria-label="Sumar 1 punto a ${esc(t.name)}">${ic('plus')}</button></div>
  ${S.players.filter(p => p.ti === ti).map(p => `<div class="row"><span class="led ${online.has(p.dev) ? 'on' : ''}" title="${online.has(p.dev) ? 'Conectado' : 'Sin celular'}"></span><button class="btn quiet grow" style="justify-content:space-between;color:var(--text)" data-act="who" data-id="${p.id}" title="Cambiar nombre y más"><span>${esc(p.name)} ${ic('pencil', 14)}</span><span class="muted">${p.correct} ${ic('check', 16)}</span></button></div>`).join('')}</div>`).join('')}</div>
  <div class="stack inv"><h2>Entrar a la sala</h2>${qr(link('player', S.room))}<span class="code" style="font-size:26px;text-align:center">${esc(S.room)}</span></div>`;
}
function options(q, showRight) {
  const L = 'ABCDEF';
  if (q.left) return `<ul class="opts">${q.left.map((x, i) => `<li><b>${i + 1}</b>${esc(x)}</li><li><b>${L[i]}</b>${esc(q.right[i])}</li>`).join('')}</ul>`;
  return q.options ? `<ul class="opts ${q.type === 'order' ? 'one' : ''}">${q.options.map((o, i) => `<li class="${q.gone?.includes(i) ? 'gone' : ''} ${showRight && q.answer?.includes?.(i) ? 'right' : ''}"><b>${q.type === 'truefalse' ? 'VF'[i] : L[i]}</b>${esc(o)}</li>`).join('')}</ul>` : '';
}
function main() {
  const q = E.curQ(S), ph = S.qPhase, rest = Math.max(0, S.queue.length - S.qi - 1), rev = ph === 'revealed';
  let h = warnNet();
  if (S.draw) h += `<div class="warn" style="background:var(--rail2);border-color:var(--brass);justify-items:center">${cardFace(S.draw)}<b>¿Qué haces con esta carta?</b><div class="row"><button class="btn pri" data-act="play" data-uid="${S.draw.uid}">${ic('swords')}Usarla ya</button><button class="btn" data-act="drop">Descartar</button></div><div class="row"><span>Dar a</span>${everyone('giveDraw')}</div></div>`;
  for (const x of S.props || []) h += propBox(x);
  for (const p of S.players) for (const m of E.misl(p)) if (m.claim) h += `<div class="warn"><b>Misión secreta</b>${misBox(p, m, true)}</div>`;
  if (S.race) h += `<p class="race">${raceText(S)}</p>`;
  if (S.pick) h += pickBox();
  if (S.ask) h += `<div class="first"><span><strong>${esc(S.ask.who)}</strong><br>elige el tipo de la próxima pregunta</span><select data-change="asktype" aria-label="Tipo" style="width:auto"><option value="">Elegir tipo</option>${typeOpts()}</select><button class="btn quiet" data-act="dismiss">Omitir</button></div>`;
  if (S.event?.giro) h += `<div class="warn"><b><span class="grab" aria-hidden="true">${esc(S.event.icon)}</span> ${esc(S.event.by)} ${esc(S.event.name)}</b><span>${esc(S.event.text)}</span></div>`;
  if (ph === 'none' || !q) h += `<section class="leaf stack"><h2 class="cat">${S.history.length ? 'Ronda terminada' : 'Primera ronda'}</h2><p>Elige qué jugar y cuántas quieres. La categoría que escribas vale solo para la primera.</p>${genForm()}</section>`;
  else {
    h += `<section class="leaf stack"><div class="row"><h2 class="cat grow">${esc(q.cat)}</h2><b>${isGame(q.type) ? GAMES[q.type].icon + ' ' : ''}${E.Q_TYPES[q.type]}, ${isTurn(q.type) ? `${E.gamePts(S)} pt por acierto` : `${S.pts?.qi === S.qi ? S.pts.n : S.diff} pt`}</b></div>`;
    if (ph === 'category') h += `<p>TV muestra solo la categoría. Tú puedes leer la pregunta antes.</p><div class="row"><button class="btn pri big" data-act="showQ">${ic('eye')}Revelar pregunta</button>${tip(`${esc(q.text)}${isTurn(q.type) ? '<br>' + nl(E.answerText(q)) : ''}`, 'Leer antes', 'question')}${regenBtn(rest)}</div>`;
    else if (isTurn(q.type)) h += turnGame(q, rev, rest);
    else if (q.type === 'precio') h += priceGame(q, rev, rest);
    else if (esGrupo(q.type)) h += groupGame(q, rev, rest);
    else {
      h += `<p class="q">${nl(q.type === 'lightning' ? q.list[q.li].p : q.text)}</p>`;
      if (q.imageUrl) h += `<img class="pic" src="${esc(q.imageUrl)}" alt="Imagen de la pregunta">`; else if (q.type === 'image') h += `<div class="row"><p class="grow">Falta la imagen. Pega una dirección:</p><input data-change="img" data-id="${q.id}" placeholder="https://" aria-label="Dirección de imagen"></div>`;
      h += options(q, rev);
      if (['audio', 'song', 'letra'].includes(q.type)) h += media(q);
      if (q.type === 'letra' && !rev) h += `<p><b>${esc(q.expl)}</b> Solo tú ves la canción. La IA a veces confunde letras: si dudas, búscala o regenera.</p>`;
      if (GAMES[q.type]?.secs) h += clockRow(GAMES[q.type].secs);
      if (q.type === 'lightning') h += lightning(q);
      if (S.hint) h += `<div class="hint"><b>Pista. </b>${esc(S.hint)}</div>`;
      if (rev && !q.answer) h += `<div class="ans">${nl(E.answerText(q))}</div>`;
      if (rev && q.expl) h += `<p>${esc(q.expl)}</p>`;
      if (!rev) h += `<div class="row"><button class="btn parch" data-act="hint" ${ui.hinting ? 'disabled' : ''}>${ic('bulb')}${ui.hinting ? 'Buscando' : S.hint ? 'Quitar pista' : 'Pista'}</button>${tip(nl(E.answerText(q)), 'Mostrar respuesta', 'eye', 'reveal')}<button class="btn parch" data-act="peek" aria-pressed="${ui.peek}">${ui.peek ? 'Ocultar' : 'Ver solo yo'}</button><button class="btn parch" data-act="next">${ic('next')}Pasar</button>${regenBtn(rest)}</div>${ui.peek ? `<div class="ans">${nl(E.answerText(q))}</div>` : ''}`;
      else h += (E.noBuzz(q) || q.type === 'lightning' || S.won === q.id ? '' : `<div class="stack"><b>¿Quién la ganó? Toca al ganador, o sigue si nadie</b><div class="row">${everyone('award')}</div></div>`) + `<div class="row"><button class="btn pri big" data-act="next">${ic('next')}${rest ? `Siguiente, quedan ${rest}` : 'Cerrar ronda'}</button></div>`;
    }
    h += '</section>';
    if (!rev && !E.noBuzz(q)) h += buzzer(); else if (!rev && !esGrupo(q.type) && !(isTurn(q.type) && ph !== 'category')) h += `<section class="sec">${campeones()}</section>`;
  }
  h += `<section class="sec"><h2>Robar carta</h2><div class="row">${Object.entries(TYPES).map(([k, v]) => `<button class="btn t-${k}" style="border-left:6px solid var(--k)" data-act="draw" data-type="${k}">${v}</button>`).join('')}<button class="btn" data-act="diceMenu">${ic('dice')}Lanzar D20</button><button class="btn" data-act="write">${ic('pencil')}Escribir pregunta</button></div></section>`;
  if (q && ph !== 'none') h += `<details ${ui.genOpen ?? (rev && !rest) ? 'open' : ''}><summary class="btn quiet" data-act="genOpen">${ic('wand')}Generar más preguntas</summary>${genForm()}</details>`;
  return h;
}
const tip = (text, label, icon, act = 'tip') => `<span class="tip"><button class="btn parch" data-act="${act}">${ic(icon)}${label}</button><span role="tooltip">${text}</span></span>`;
const mias = () => store.json('trivia_custom_categories', []);
const typeOpts = v => [['Preguntas', t => !isGame(t)], ['Mini juegos', isGame]].map(([n, f]) => `<optgroup label="${n}">${Object.entries(E.Q_TYPES).filter(([k]) => f(k)).map(([k, t]) => `<option value="${k}" ${v === k ? 'selected' : ''}>${isGame(k) ? GAMES[k].icon + ' ' : ''}${t}</option>`).join('')}</optgroup>`).join('');
const regenBtn = rest => `<button class="btn parch" data-act="regen" ${ui.busy ? 'disabled' : ''}>${ic('rotate')}${ui.busy ? 'Creando' : 'Regenerar esta'}</button>${rest ? `<button class="btn parch" data-act="regenRest" ${ui.busy ? 'disabled' : ''}>${ic('rotate')}Regenerar las ${rest} que faltan</button>` : ''}`;
const clockRow = s => `<div class="row">${S.timer ? `<div class="count" style="font-size:56px;color:var(--ink);text-shadow:none" data-count="${S.timer.until}"></div><button class="btn parch" data-act="timer" data-stop="1">Parar reloj</button>` : `<button class="btn parch" data-act="timer" data-s="${s}">${ic('timer')}Iniciar ${s + S.bonusTime} segundos</button>`}</div>`;
// Mini juegos de grupo: el host arranca, juzga y cierra. Los secretos los ve solo él, y solo al final.
function groupGame(q, rev, rest) {
  const m = S.mj, g = GAMES[q.type], op = (o, t, cls = 'parch', x = '') => `<button class="btn ${cls}" data-act="mj" data-op="${o}" ${x}>${t}</button>`, nom = id => esc(E.player(S, id)?.name || '?'), con = S.players.filter(p => p.dev).length;
  let h = `<p class="q">${nl(q.text)}</p><p>${g.regla}</p>`; if (!m) return h;
  const sig = `<div class="row"><button class="btn pri big" data-act="next">${ic('next')}${rest ? `Siguiente, quedan ${rest}` : 'Cerrar ronda'}</button></div>`, pie = `<button class="btn parch" data-act="next">${ic('next')}Pasar</button>${regenBtn(rest)}`;
  const eq = (o, on) => `<div class="row">${S.teams.map((t, ti) => `<button class="pl" ${css(t)} data-act="mj" data-op="${o}" data-ti="${ti}" aria-pressed="${ti === on}">${crest(t, 18)}${esc(t.name)}</button>`).join('')}</div>`;
  if (q.type === 'cien') {
    const rival = S.teams[(m.ti + 1) % S.teams.length].name;
    if (rev) return h + `<div class="ans">${m.open.length ? `${esc(S.teams[m.win ?? m.ti].name)} suma ${m.open.length}` : 'Nadie suma'}<br>${nl(E.answerText(q))}</div>${sig}`;
    return h + (m.open.length || m.x ? '' : `<b>¿Qué equipo empieza?</b>${eq('quien', m.ti)}`) + `<p><b>${m.steal ? `¡Roba ${esc(rival)}! Tienen un solo intento.` : `Juega ${esc(S.teams[m.ti].name)}. Fallos: ${m.x} de ${FALLOS}`}</b></p><p>Toca la respuesta que digan. Solo tú las ves.</p><div class="tab100">${q.list.map((s, i) => `<button class="btn ${m.open.includes(i) ? 'ok' : 'parch'}" data-act="mj" data-op="esta" data-i="${i}" ${m.open.includes(i) ? 'disabled' : ''}>${esc(s.p)} <b>${s.n}</b></button>`).join('')}</div><div class="row">${op('no', `${ic('x')}No está`, 'no big')}${pie}</div>`;
  }
  if (q.type === 'bomba') {
    if (rev) return h + `<div class="ans">💥 ${m.out ? `Le explotó a ${esc(E.targetName(S, m.out))}` : 'No explotó'}</div>${sig}`;
    const o = turnoBomba(m); return h + `<p><b>${m.on ? `La tiene ${esc(E.targetName(S, o))}, ${esc(S.teams[o.ti].name)}` : `Empieza ${esc(E.targetName(S, o))}`}</b></p><div class="row">${m.on ? op('pasa', `${ic('next')}Vale, pasa la bomba`, 'ok big') : op('inicia', '💣 Encender la mecha', 'pri big')}${pie}</div>${m.on ? '<p>Cada quien la pasa desde su celular, o tú aquí. Explota entre 20 y 55 segundos.</p>' : ''}`;
  }
  const clock = clockRow(g.secs);
  if (q.type === 'probable') {
    if (rev) return h + `<div class="ans">${m.votes.map(v => `${nom(v.id)} votó por ${nom(v.v)}`).join('<br>') || 'Nadie votó'}</div>${sig}`;
    return h + clock + `<p><b>${m.votes.length} de ${con} votos</b></p><div class="row">${op('cierra', `${ic('eye')}Mostrar resultado`, 'pri big')}${pie}</div>`;
  }
  if (q.type === 'verdades') {
    if (rev) return h + `<div class="ans">Mentira de ${nom(m.id)}: ${esc(m.items?.[m.lie] || '')}<br>${m.votes.map(v => `${nom(v.id)} ${v.v === m.lie ? 'acertó' : 'cayó'}`).join('<br>')}</div>${sig}`;
    if (!m.items) return h + `<b>¿Quién cuenta?</b>${eq('quien', m.ti)}<div class="row">${S.players.filter(p => p.ti === m.ti && p.dev).map(p => `<button class="pl" ${css(S.teams[p.ti])} data-act="mj" data-op="quien" data-ti="${p.ti}" data-id="${p.id}" aria-pressed="${p.id === m.id}">${esc(p.name)}</button>`).join('') || '<span>Ese equipo no tiene celulares conectados.</span>'}</div>${m.id ? `<p>${nom(m.id)} está escribiendo en su celular.</p>` : ''}<div class="row">${pie}</div>`;
    return h + clock + `<p>${m.items.map((x, i) => `${i + 1}. ${esc(x)}`).join('<br>')}</p><p><b>${m.votes.length} votos de los rivales</b></p><div class="row">${op('cierra', `${ic('eye')}Mostrar la mentira`, 'pri big')}${pie}</div>`;
  }
  return h + (rev ? '' : clock) + S.teams.map((t, ti) => { const d = m.duo[ti], w = id => m.words.find(x => x.id === id); return `<p><b>${esc(t.name)}:</b> ${d.length ? d.map(id => `${nom(id)}${rev ? `: ${w(id)?.w.map(esc).join(', ') || 'no escribió'}` : w(id) ? ' ✓' : ' escribe'}`).join(rev ? '<br>' : ' y ') : 'necesita dos celulares'}${rev ? `<br>Coinciden: ${coinciden(m, ti).length}` : d.length ? ` ${op('duo', 'Otra pareja', 'parch', `data-ti="${ti}"`)}` : ''}</p>`; }).join('') + (rev ? sig : `<div class="row">${op('cierra', `${ic('eye')}Mostrar palabras`, 'pri big')}${pie}</div>`);
}
// Cada quien escribe su precio en el celular; el host cierra y el motor busca al ganador.
function priceGame(q, rev, rest) {
  const l = S.guess || [], quien = g => esc(g.id ? E.player(S, g.id)?.name || '?' : S.teams[g.ti].name); let h = `<p class="q">${nl(q.text)}</p>`;
  if (rev) return h + `<div class="ans"><b>${esc(q.solution)}</b> aproximado en Medellín<br>${[...l].sort((a, b) => a.v - b.v).map(g => `${g.win ? '🏆 ' : ''}${quien(g)}: ${E.cop(g.v)}`).join('<br>') || 'Nadie dijo un precio'}</div><div class="row"><button class="btn pri big" data-act="next">${ic('next')}${rest ? `Siguiente, quedan ${rest}` : 'Cerrar ronda'}</button></div>`;
  return h + clockRow(GAMES.precio.secs) + `<div class="row"><label>Precio real, solo lo ves tú. Corrígelo si no te suena<input data-change="setPrice" inputmode="numeric" value="${esc(q.solution)}"></label></div><p><b>${l.length} ${l.length === 1 ? 'respuesta' : 'respuestas'}</b>${l.length ? ': ' + l.map(quien).join(', ') : ''}</p><form class="row" data-submit="guessFor"><input name="v" inputmode="numeric" placeholder="Precio de un equipo sin celular" aria-label="Precio de un equipo sin celular" class="grow" style="width:auto"><select name="ti" aria-label="Equipo" style="width:auto">${S.teams.map((t, i) => `<option value="${i}">${esc(t.name)}</option>`).join('')}</select><button class="btn parch">Anotar</button></form><div class="row"><button class="btn pri big" data-act="priceEnd">${ic('eye')}Mostrar precio y ganador</button><button class="btn parch" data-act="next">${ic('next')}Pasar</button>${regenBtn(rest)}</div>`;
}
// Mini juego por turnos: el host arranca el reloj y cuenta aciertos.
function turnGame(q, rev, rest) {
  const m = S.mg, t = m && S.teams[m.ti], p = m?.id && E.player(S, m.id), g = GAMES[q.type]; let h = `<p class="q">${esc(q.text)}</p>`;
  if (!m) return h;
  if (rev) return h + `<div class="ans">${esc(t.name)}: ${m.hits} de ${q.list.length}<br>${nl(E.answerText(q))}</div><div class="row"><button class="btn pri big" data-act="next">${ic('next')}${rest ? `Siguiente, quedan ${rest}` : 'Cerrar ronda'}</button></div>`;
  if (!m.on) return h + `<p><b>¿Quién juega?</b> ${g.ve === 'actor' ? 'Solo su celular mostrará el reto.' : g.ve === 'todos' ? 'El reto sale en la TV.' : 'Tú le lees las preguntas.'}</p><div class="row">${S.teams.map((x, ti) => `<button class="pl" ${css(x)} data-act="mgWho" data-ti="${ti}" aria-pressed="${ti === m.ti}">${crest(x, 18)}${esc(x.name)}</button>`).join('')}</div><div class="row">${S.players.filter(x => x.ti === m.ti).map(x => `<button class="pl" ${css(t)} data-act="mgWho" data-ti="${m.ti}" data-id="${x.id}" aria-pressed="${x.id === m.id}">${esc(x.name)}${x.dev ? '' : ' (sin celular)'}</button>`).join('')}</div><div class="row"><button class="btn pri big" data-act="mgStart">${ic('timer')}Empezar, ${g.secs + S.bonusTime} segundos</button><button class="btn parch" data-act="next">${ic('next')}Pasar</button>${regenBtn(rest)}</div>`;
  const x = q.list[m.i];
  return h + `<div class="row"><div class="count" style="font-size:56px;color:var(--ink);text-shadow:none" data-count="${S.timer?.until || 0}"></div><b class="grow">${esc(p?.name || t.name)}: ${m.hits} ${m.hits === 1 ? 'acierto' : 'aciertos'}. Reto ${m.i + 1} de ${q.list.length}</b></div><div class="ans">${esc(x.p)}${x.no?.length ? `<br><small>Prohibido: ${x.no.map(esc).join(', ')}</small>` : ''}</div>${g.ve === 'actor' && !p?.dev ? '<p>No tiene celular: muéstrale el reto sin que lo vea su equipo.</p>' : ''}<div class="row"><button class="btn ok big" data-act="mgNext" data-ok="1">${ic('check')}¡Logrado!</button><button class="btn no big" data-act="mgNext">${ic('next')}Saltar</button><button class="btn parch" data-act="mgEnd">Terminar turno</button></div>`;
}
const genForm = () => `<form class="stack" data-submit="gen"><div class="f2"><label>Tipo<select data-change="gtype">${Object.entries(AI.MIXES).map(([k, v]) => `<option value="${k}" ${ui.type === k ? 'selected' : ''}>${v}</option>`).join('')}${typeOpts(ui.type)}</select></label><label>Categoría de la primera<input data-input="gcat" data-k="gcat" list="cats" value="${esc(ui.cat)}" placeholder="Al azar" maxlength="60"></label></div><div class="row"><button type="button" class="btn parch" data-act="saveCat">${ic('plus')}Guardar categoría</button>${mias().map(c => `<button type="button" class="btn parch" data-act="useCat" data-c="${esc(c)}">${esc(c)}</button>`).join('')}${mias().length ? `<button type="button" class="btn parch" data-act="ownCats" aria-pressed="${!!ui.own}">Usar solo las mías: ${ui.own ? 'sí' : 'no'}</button>` : ''}</div><datalist id="cats">${AI.allCats().map(c => `<option value="${esc(c)}">`).join('')}</datalist><div class="row"><b>¿Cuántas?</b><div class="seg">${[1, 2, 3, 5, 10].map(n => `<button type="button" data-act="gn" data-n="${n}" aria-pressed="${ui.n === n}" aria-label="Generar ${n}">${n}</button>`).join('')}</div></div>${diff()}<button type="button" class="btn parch" data-act="giros" aria-pressed="${S.giros !== false}">${ic('sparkles')}Sorpresas entre preguntas: ${S.giros === false ? 'apagadas' : 'encendidas'}</button><p><small>Con sorpresas, a veces el juego te propone algo al azar: puntos gratis, un rayo, cartas para todos. Tú apruebas.</small> <button type="button" class="lk" data-act="girosInfo">Ver todas</button></p><div class="row"><button class="btn pri big" ${ui.busy ? 'disabled' : ''}>${ic('wand')}${ui.busy ? 'Creando' : AI.hasKey() ? `Generar ${ui.n} con IA` : `Usar ${ui.n} de reserva`}</button>${AI.hasKey() ? '' : '<button type="button" class="btn parch" data-act="settings" data-to="ia">Poner clave de Gemini</button>'}</div></form>`;
// Un toque elige campeón; otro toque al mismo, o al equipo, y responden todos. Se queda para las siguientes.
const campeones = () => `<h2>Campeones: quién responde</h2>${S.teams.map((t, ti) => { const eq = S.players.filter(p => p.ti === ti), on = eq.filter(p => S.selected.includes(p.id)); return `<div class="row"><button class="pl" ${css(t)} data-act="select" data-ti="${ti}" aria-pressed="${eq.length > 0 && on.length === eq.length}">${crest(t, 18)}Todos</button>${eq.map(p => `<button class="pl" ${css(t)} data-act="select" data-id="${p.id}" data-k="s${p.id}" aria-pressed="${on.length < eq.length && on.includes(p)}">${esc(p.name)}</button>`).join('')}</div>`; }).join('')}`;
function buzzer() {
  const b = S.buzz, f = b.first; let h = '';
  if (f) {
    const t = S.teams[f.ti], p = f.id && E.player(S, f.id);
    h += `<div class="first" ${css(t)}>${ic('bell', 34)}<div class="grow"><strong>${esc(p?.name || t.name)}</strong><br><span>${p ? esc(t.name) + ', ' : ''}tiene la palabra por ${E.points(S, f.ti, f.id)} pt</span></div><button class="btn ok big" data-act="mark" data-ok="1">${ic('check')}Correcta</button><button class="btn no big" data-act="mark">${ic('x')}Incorrecta</button><button class="btn quiet" data-act="buzzClose">Anular</button></div>`;
  }
  return h + `<section class="sec">${campeones()}
  <button class="btn ${b.open || f ? '' : 'pri'} big wide" data-act="${b.open ? 'buzzClose' : 'buzzOpen'}" ${S.selected.length ? '' : 'disabled'}>${ic('bell')}${b.open ? 'Timbre abierto. Tocar para cerrar' : f ? 'Abrir timbre otra vez' : 'Habilitar timbre'}</button>
  <div class="row"><span class="muted">Sin celular, dar la palabra a</span>${S.teams.map((t, ti) => `<button class="pl" ${css(t)} data-act="word" data-ti="${ti}">${esc(t.name)}</button>`).join('')}</div>${S.failed.length ? `<p class="muted">Ya fallaron: ${S.failed.map(i => esc(S.teams[i].name)).join(', ')}. Los demás pueden robar.</p>` : ''}</section>`;
}
function media(q) {
  const id = AI.ytId(q.url || ''); const s = q.search || `${q.text} sonido`;
  return `<div class="stack"><div class="row"><a class="btn parch" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent(s)}">${ic('search')}Buscar en YouTube</a><input class="grow" style="width:auto" data-change="yt" data-id="${q.id}" value="${esc(q.url || '')}" placeholder="Pega aquí el enlace" aria-label="Enlace de YouTube"></div>${id ? `<iframe width="100%" height="180" src="https://www.youtube-nocookie.com/embed/${id}?start=${AI.ytStart(q.url)}&rel=0" title="Audio de la pregunta" allow="autoplay; encrypted-media" style="border:0"></iframe>` : ''}</div>`;
}
const lightning = q => `<div class="stack">${S.timer ? `<div class="count" style="font-size:56px;color:var(--ink);text-shadow:none" data-count="${S.timer.until}"></div>` : ''}<div class="ans">${esc(q.list[q.li].r)}</div><div class="row">${S.timer ? `<button class="btn parch" data-act="timer" data-stop="1">Parar reloj</button>` : `<button class="btn pri" data-act="timer" data-s="60">${ic('timer')}Iniciar ${60 + S.bonusTime} segundos</button>`}${S.teams.map((t, ti) => `<button class="pl" ${css(t)} aria-pressed="true" data-act="light" data-ti="${ti}">+1 ${esc(t.name)}</button>`).join('')}<button class="btn parch" data-act="light">Nadie, siguiente</button></div></div>`;
const everyone = (act, extra = '', kinds = ['team', 'player'], skip) => S.teams.map((t, ti) => (kinds.includes('team') && skip !== ti ? `<button class="pl" ${css(t)} aria-pressed="true" data-act="${act}" ${extra} data-ti="${ti}">${crest(t, 18)}${esc(t.name)}</button>` : '') + (kinds.includes('player') ? S.players.filter(p => p.ti === ti).map(p => `<button class="pl" ${css(t)} data-act="${act}" ${extra} data-ti="${ti}" data-id="${p.id}">${esc(p.name)}</button>`).join('') : '')).join('');
function pickBox() { const f = E.findCard(S, S.pick.uid); if (!f) return ''; const p = S.pick.id && E.player(S, S.pick.id); return `<div class="warn"><b><span class="grab" aria-hidden="true">${esc(f.card.icon)}</span> ${esc(f.card.name)}: elige a quién le cae</b>${p ? `<span>${esc(p.name)} también elige en su celular. El primero decide.</span>` : ''}<div class="row">${everyone('target', `data-uid="${S.pick.uid}"`, E.targetKinds(f.card))}</div><button class="btn quiet" data-act="cancelPick">Cancelar</button></div>`; }
function dock() {
  const mini = c => `<button class="mini t-${c.type}" data-act="card" data-uid="${c.uid}" data-k="c${c.uid}"><span aria-hidden="true">${esc(c.icon)}</span>${esc(c.name)}${c.secret ? ' 🤫' : ''}</button>`;
  const fx = S.effects;
  return `<button id="grip" data-grip aria-label="Cambiar ancho. Usa flechas" title="Arrastra para cambiar ancho"></button>
  <section class="sec"><h2>Efectos activos</h2>${fx.length ? fx.map(e => `<div>${effSentence(S, e)}. <span class="muted">Por ${esc(e.by)}${e.secret ? '. En secreto' : ''}</span></div>${effChip(S, e)}`).join('') : '<p class="muted">Nadie tiene cartas activas.</p>'}</section>
  <section class="sec"><h2>Misiones secretas</h2>${misForm()}${S.players.flatMap(p => E.misl(p).map(m => misBox(p, m))).join('') || '<p class="muted">También se ganan acertando en Difícil.</p>'}</section>
  <section class="sec"><h2>Cartas en mano</h2>${S.teams.map((t, ti) => `<div class="own" ${css(t)}><h3>${crest(t, 20)}<span class="grow">${esc(t.name)}</span><button class="btn quiet icon" data-act="give" data-ti="${ti}" aria-label="Dar carta a ${esc(t.name)}">${ic('plus')}</button></h3>${t.hand.map(mini).join('')}${S.players.filter(p => p.ti === ti).map(p => `<div class="who"><span>${esc(p.name)}</span><button class="btn quiet icon" data-act="give" data-ti="${ti}" data-id="${p.id}" aria-label="Dar carta a ${esc(p.name)}">${ic('plus')}</button></div>${p.hand.map(mini).join('')}`).join('')}</div>`).join('')}</section>`;
}
function diceModal() {
  const d = S.dice, w = d.who.host ? null : d.who;
  return `<header><h2>${esc(d.label)}</h2></header>${d20(d)}<p class="dice-msg ${landed(d.id) ? 'on' : ''}">${esc(d.msg || '')}</p>${d.result == null ? `<button class="btn pri big" data-act="roll" data-id="${d.id}">${ic('dice')}Lanzar</button>${w ? `<p class="muted">${esc(E.targetName(S, w))} puede lanzarlo desde su celular.</p>` : ''}<button class="btn quiet" data-act="diceClose">Cancelar</button>` : `<button class="btn pri" data-act="diceClose" ${d.done ? '' : 'disabled'}>${S.diceQ.length ? 'Siguiente dado' : 'Cerrar'}</button>`}`;
}
let diceShown = false;
function autoModal() {
  if (S.dice) { diceShown = true; modal(diceModal(), { soft: false, id: 'dice' }); } else if (diceShown) { diceShown = false; closeModal(); }
  const id = modalId(); if (id === 'log') openLog(); else if (id === 'stats') openStats(); else if (id?.startsWith('p:')) openWho(id.slice(2)); else if (id?.startsWith('c:') && !E.findCard(S, id.slice(2))) closeModal(); else if (id === 'conn') openConn();
}
// ---------- ventanas ----------
const head = t => `<header><h2>${t}</h2><button class="btn quiet icon" data-act="close" aria-label="Cerrar">${ic('x')}</button></header>`;
function openLog() { ui.read = S.log.length; modal(`${head('Registro de la partida')}<ul class="log">${S.log.map(l => `<li>${ic(l.icon, 18)}<span>${esc(l.text)}</span><time>${new Date(l.ts).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}</time></li>`).join('') || '<li>Aún no pasa nada.</li>'}</ul><button class="btn" data-act="history">${ic('history')}Preguntas jugadas</button><button class="btn" data-act="stats">${ic('stats')}Estadísticas</button>`, { cls: 'md', id: 'log' }); put('#top', topBar()); }
// Partes de la TV que el host puede apagar
const TV = { qr: ['QR y código', 'En la sala de espera siempre salen'], teams: ['Equipos y puntos'], fx: ['Cartas activas'], who: ['Campeones'], opts: ['Opciones de respuesta', 'Para que las leas tú'], clock: ['Reloj'], cards: ['Anuncios de cartas y sorpresas'], pts: ['Cuánto vale la pregunta'], net: ['Estado de conexión'], velas: ['Velas flotando'] };
// Todo lo que sale al azar pasa por aquí: el host lo ve, lo cambia y toca a quién le cae.
function propBox(x) {
  const g = x.giro && GIROS[x.k], kinds = E.propKinds(x), a = `data-p="${x.id}"`, tit = g ? `Sorpresa: ${g[1]}` : x.mis ? 'Misión secreta' : x.k === 'rescate' ? `Rescate para ${S.teams[x.to.ti].name}` : TYPES[x.k];
  return `<section class="prop"><b>${g ? esc(g[0]) + ' ' : ''}${esc(tit)}. Espera tu aprobación</b>${x.why ? `<span class="muted">${esc(x.why)}</span>` : ''}${g ? `<span>${esc(g[2].replace('{x}', 'Quien elijas'))}</span>` : ''}${x.k === 'rescate' ? `<span><b>${GAMES[x.q.type].icon} ${esc(GAMES[x.q.type].name)}.</b> Juega solo ese equipo, después de esta pregunta.</span>` : ''}${x.card ? `<span><b>${esc(x.card.icon)} ${esc(x.card.name)}.</b> ${esc(x.card.effect)}</span>` : ''}${x.mis ? `<label>${x.mis.k === 'trampa' ? `🪤 Carta trampa: quien caiga pierde ${x.mis.pts}` : `Da ${x.mis.pts} puntos`}<select data-change="propMis" data-p="${x.id}">${misiones.map((m, i) => m.text ? `<option value="${i}" ${m.text === x.mis.text ? 'selected' : ''}>${m.k === 'trampa' ? '🪤 ' : ''}${esc(m.text)}</option>` : '').join('')}</select></label>` : ''}
  ${kinds.length ? `<span>Toca a quién se le aplica${x.to ? `. Sugerido: <b>${esc(E.targetName(S, x.to))}</b>` : ''}</span><div class="row">${x.k === 'lluvia' ? `<button class="btn ok" data-act="propOk" ${a}>Todos los equipos</button>` : ''}${everyone('propOk', a, kinds)}</div>` : ''}
  <div class="row">${kinds.length ? '' : `<button class="btn ok" data-act="propOk" ${a}>${ic('check', 18)}Aprobar</button>`}<button class="btn" data-act="propNew" ${a}>${ic('rotate', 18)}Cambiar por otra</button><button class="btn quiet" data-act="propNo" ${a}>Descartar</button></div></section>`;
}
function openStats() {
  const s = stats(S);
  modal(`${head('Estadísticas')}${s.total ? '' : '<p class="muted">Aún no hay respuestas. Se llena sola mientras juegan.</p>'}<div class="tabla"><table><thead><tr><th>Jugador</th><th>Puntos</th><th>Aciertos</th><th>Fallos</th><th>Puntería</th><th>Racha</th><th>Timbre</th><th>Cartas</th><th>Misiones</th></tr></thead><tbody>${s.rows.map(r => `<tr ${css(S.teams[r.ti])}><th>${esc(r.name)}</th><td><b>${r.pts}</b></td><td>${r.ok}</td><td>${r.bad}</td><td>${r.n ? r.pct + ' %' : '–'}</td><td>${r.streak}</td><td>${r.ms ? (r.ms / 1000).toFixed(1).replace('.', ',') + ' s' : '–'}</td><td>${r.used}</td><td>${r.mis}</td></tr>`).join('')}</tbody></table></div><div class="row">${s.teams.map(t => `<span class="pl" aria-pressed="true" ${css(S.teams[t.ti])}>${esc(S.teams[t.ti].name)}: ${t.ok} de ${t.n}</span>`).join('')}</div>${insightList(s.insights)}<p class="muted">Respuestas dadas sin celular cuentan para el equipo, no para un jugador.</p>`, { cls: 'xl', id: 'stats' });
}
// Dar misiones a mano: una de la lista, o las que quiera al azar. id: jugador ya elegido.
const misForm = id => `<form class="stack misform" data-submit="misGive">${id ? `<input type="hidden" name="who" value="${id}">` : `<label>Para<select name="who" data-change="misF" data-f="misW"><option value="todos">Todos los jugadores</option>${S.players.map(p => `<option value="${p.id}" ${ui.misW === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>`}<label>Misión<select name="m" ${id ? '' : 'data-change="misF" data-f="misM"'}><option value="">🎲 Al azar</option>${misiones.map((m, i) => m.text ? `<option value="${i}" ${!id && ui.misM === String(i) ? 'selected' : ''}>${esc(m.text)}</option>` : '').join('')}</select></label><label>Cuántas al azar para cada uno<input name="n" type="number" min="1" max="50" value="${id ? 1 : esc(ui.misN || 1)}" ${id ? '' : 'data-input="misF" data-f="misN" data-k="misN"'}></label><button class="btn">${ic('send')}Asignar</button></form>`;
const misBox = (p, m, big) => { const tr = m.k === 'trampa'; return `<div class="mis" ${css(S.teams[p.ti])}><span><b>${esc(p.name)}</b>${big ? tr ? ' activa su trampa' : ' dice que cumplió' : tr ? ' 🪤 trampa' : ''}: ${esc(m.text)}${big && tr ? ` Cayó <b>${esc(E.targetName(S, m.victim))}</b>.` : ''}${tr ? big ? '' : ' <span class="muted">Se activa desde su celular</span>' : m.k ? ` <span class="muted">Va ${m.n} de ${m.goal}, se cuenta sola</span>` : ''}</span><div class="row">${tr && !m.victim ? '' : `<button class="btn ok" data-act="misOk" data-id="${p.id}" data-uid="${m.uid}">${ic('check', 18)}${tr ? `Cayó −${m.pts}` : `Cumplida +${m.pts}`}</button>`}${big ? `<button class="btn" data-act="misNo" data-id="${p.id}" data-uid="${m.uid}">${tr ? 'No cayó' : 'Todavía no'}</button>` : ''}<button class="btn no" data-act="misLeak" data-id="${p.id}" data-uid="${m.uid}">La contó −2</button><button class="btn quiet" data-act="misDrop" data-id="${p.id}" data-uid="${m.uid}">Quitar</button></div></div>`; };
function openWho(id) { const p = E.player(S, id); if (!p) return closeModal(); const fx = [...E.effectsOn(S, { ti: p.ti, id }), ...E.effectsOn(S, { ti: p.ti })]; modal(`${head(esc(p.name))}<p>${esc(S.teams[p.ti].name)}. ${p.correct} aciertos. ${online.has(p.dev) ? 'Celular conectado.' : p.dev ? 'Celular desconectado.' : 'Sin celular.'}</p><div class="row">${fx.map(e => effChip(S, e)).join('') || '<span class="muted">Sin efectos activos.</span>'}</div>${S.phase === 'play' ? misForm(id) : ''}<form class="row" data-submit="rename" data-id="${id}"><input class="grow" style="width:auto" name="n" value="${esc(p.name)}" maxlength="20" aria-label="Nombre"><button class="btn">Cambiar nombre</button></form><div class="row">${S.phase === 'play' ? `<button class="btn" data-act="give" data-ti="${p.ti}" data-id="${id}">${ic('plus')}Dar carta</button><button class="btn" data-act="diceFor" data-ti="${p.ti}" data-id="${id}">${ic('dice')}Darle el dado</button>` : ''}<button class="btn no" data-act="kick" data-id="${id}">${ic('door')}Sacar de la partida</button></div>`, { id: 'p:' + id }); }
const RULES = () => fetch('database.rules.json').then(r => r.text());
let rules = '';
function openConn() {
  const ok = status === 'online';
  modal(`${head('Conexión')}<p class="st ${ok ? '' : 'off'}">${ic(STATUS[status][1])}${STATUS[status][0]}</p>${status === 'denied' ? `<div class="warn"><b>Abre la base de datos una sola vez</b><ol><li>Entra a <a href="https://console.firebase.google.com/project/trivia-3b9fd/database/trivia-3b9fd-default-rtdb/rules" target="_blank" rel="noopener">reglas de Firebase</a> con tu cuenta de Google.</li><li>Borra todo y pega estas reglas.</li><li>Pulsa Publicar. Esta pantalla cambia sola a En línea.</li></ol><button class="btn pri" data-act="copyRules">${ic('copy')}Copiar reglas</button><pre>${esc(rules)}</pre></div><p>Mientras tanto, la TV funciona si la abres en este mismo navegador.</p>` : ok ? `<p>Host, TV y celulares hablan por Firebase, proyecto trivia-3b9fd, sala ${esc(S.room)}.</p>` : '<p>Revisa tu internet. Reconecta solo, sin perder la partida.</p>'}`, { cls: 'md', id: 'conn' });
  if (!rules) RULES().then(t => { rules = t; if (modalId() === 'conn') openConn(); });
}
function openSettings() {
  const t = ui.set, tabs = [['juego', 'Partida'], ['tv', 'TV'], ['ia', 'IA'], ['mis', 'Misiones'], ['bad', 'Problemas'], ['good', 'Benditas'], ['player', 'Guerrero'], ['dice', 'Dado'], ['cats', 'Categorías']];
  let b;
  if (t === 'juego') b = S.phase === 'setup' ? '<p>Aún no hay partida. Arma los equipos y abre la sala.</p>' : `<div class="menu"><button class="btn pri" data-act="restart">${ic('rotate')}Reiniciar partida</button><small>Puntos, cartas, misiones y preguntas a cero. Se quedan los jugadores.</small><button class="btn" data-act="newgame">${ic('door')}Empezar desde cero</button><small>Mesa nueva: eliges otra vez equipos y jugadores.</small>${S.phase === 'play' ? `<button class="btn" data-act="finish">${ic('crown')}Terminar partida</button><small>Muestra al ganador.</small>` : ''}</div><hr style="border-color:var(--line)"><div class="row"><button class="btn" data-act="stats">${ic('stats')}Estadísticas</button><button class="btn" data-act="history">${ic('history')}Preguntas jugadas</button><button class="btn" data-act="log">${ic('bell')}Registro</button></div>`;
  else if (t === 'tv') b = `<p class="muted">Toca para mostrar u ocultar. Cambia en la TV al instante.</p><div class="menu">${Object.entries(TV).map(([k, [n, s]]) => { const on = !S.tvOff?.[k]; return `<button class="btn sw2" data-act="tvPart" data-p="${k}" role="switch" aria-checked="${on}"><span class="grow">${n}${s ? `<small>${s}</small>` : ''}</span><b>${on ? 'Se ve' : 'Oculto'}</b></button>`; }).join('')}</div>`;
  else if (t === 'mis') b = `<p class="muted">Se guardan en este navegador, para esta partida y las siguientes.</p><div class="deck">${misiones.map((m, i) => `<details ${ui.openCard === 'mis' + i ? 'open' : ''}><summary><span class="grow">${m.k === 'trampa' ? '🪤 ' : ''}${esc(m.text || 'Sin texto, no saldrá')}</span><span class="muted">${m.k === 'trampa' ? '−' : '+'}${m.pts}</span></summary><label>Qué debe hacer<textarea data-change="mf" data-f="text" data-i="${i}" maxlength="160">${esc(m.text)}</textarea></label><div class="f2"><label>Puntos<input type="number" min="1" max="20" data-change="mf" data-f="pts" data-i="${i}" value="${m.pts}"></label><label>Tipo<select data-change="mf" data-f="k" data-i="${i}"><option value="">Misión: tú decides si la cumplió</option><option value="trampa" ${m.k === 'trampa' ? 'selected' : ''}>Carta trampa: quien caiga pierde los puntos</option>${Object.entries(CUENTA).map(([k, n]) => `<option value="${k}" ${m.k === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>${m.k && m.k !== 'trampa' ? `<label>Cuántas veces<input type="number" min="1" max="20" data-change="mf" data-f="goal" data-i="${i}" value="${m.goal || 1}"></label>` : ''}</div><button class="btn quiet" data-act="delMis" data-i="${i}">${ic('trash', 18)}Borrar misión</button></details>`).join('') || '<p>No hay misiones. Sin ellas, el juego no reparte ninguna.</p>'}</div><div class="row"><button class="btn pri" data-act="addMis">${ic('plus')}Agregar misión</button><button class="btn quiet" data-act="resetMis">Restaurar originales</button></div>`;
  else if (t === 'ia') { const n = AI.pendingCards(deck).length; b = `<label>Clave de Gemini<small>Se guarda solo en este navegador. Consíguela en aistudio.google.com</small><input type="password" autocomplete="off" data-change="key" value="${esc(store.get('gemini_api_key', ''))}"></label><div class="row"><button class="btn" data-act="testKey">Probar clave</button><span id="keymsg" role="status"></span></div><p>Modelo en uso: ${esc(store.get('gemini_model', 'automático'))}</p><hr style="border-color:var(--line)"><p>${n ? `${n} cartas tuyas aún sin efecto automático.` : 'Todas las cartas ya saben qué hacer.'} La IA lee cada carta una sola vez.</p>${n ? '<button class="btn" data-act="interpret">Enseñar cartas al juego</button>' : ''}`; }
  else if (t === 'cats') b = `<form class="row" data-submit="addCat"><input class="grow" style="width:auto" name="c" placeholder="Nueva categoría" maxlength="40" aria-label="Nueva categoría"><button class="btn pri">Agregar</button></form><div class="row">${store.json('trivia_custom_categories', []).map((c, i) => `<button class="chip good" data-act="delCat" data-i="${i}" aria-label="Quitar ${esc(c)}">${esc(c)} ${ic('x', 16)}</button>`).join('') || '<span class="muted">Sin categorías propias.</span>'}</div>`;
  else b = `<div class="deck">${deck[t].map((c, i) => `<details ${ui.openCard === t + i ? 'open' : ''}><summary><span aria-hidden="true">${esc(c.icon)}</span><span class="grow">${esc(c.name)}</span><span class="muted">${durText(c.dur)}</span></summary>${cardForm(t, i, c)}</details>`).join('')}</div><div class="row"><button class="btn pri" data-act="addCard">${ic('plus')}Agregar carta</button><button class="btn quiet" data-act="resetDeck">Restaurar estas cartas</button></div>`;
  modal(`${head('Ajustes')}<div class="tabbar">${tabs.map(([k, v]) => `<button class="btn ${t === k ? 'pri' : 'quiet'}" data-act="setTab" data-to="${k}">${v}</button>`).join('')}</div>${b}`, { cls: 'xl', id: 'set' });
}
const sel = (f, o, v, a) => `<select data-change="cf" data-f="${f}" ${a}>${o.map(([k, n]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
const cardForm = (t, i, c) => { const a = `data-t="${t}" data-i="${i}"`; return `<div class="f2"><label>Icono<input data-change="cf" data-f="icon" ${a} value="${esc(c.icon)}" maxlength="4"></label><label>Nombre<input data-change="cf" data-f="name" ${a} value="${esc(c.name)}" maxlength="40"></label></div><label>Qué dice<textarea data-change="cf" data-f="effect" ${a} maxlength="240">${esc(c.effect)}</textarea></label><div class="f2"><label>Qué ejecuta${sel('action', [['', 'Que la IA decida'], ...Object.entries(ACTIONS)], c.action || '', a)}</label><label>Cae sobre${sel('target', [['self', 'Quien la usa'], ['team', 'Un equipo'], ['player', 'Un jugador'], ['any', 'Equipo o jugador']], c.target, a)}</label><label>Dura${sel('unit', [['preguntas', 'Preguntas'], ['minutos', 'Minutos'], ['uso', 'Un uso']], c.dur.unit, a)}</label><label>Cantidad${sel('n', [['d20', 'La decide el D20'], ...[1, 2, 3, 4, 5, 10].map(n => [String(n), n])], String(c.dur.n), a)}</label><label>¿Secreta?${sel('secret', [['', 'No'], ['1', 'Sí, no se puede revelar']], c.secret ? '1' : '', a)}</label>${['points', 'stealpoints', 'time'].includes(c.action) ? `<label>Valor<input type="number" data-change="cf" data-f="val" ${a} value="${c.val}"></label>` : ''}</div><button class="btn quiet" data-act="delCard" ${a}>${ic('trash')}Borrar carta</button>`; };
const saveMis = () => store.set('tol_misiones', JSON.stringify(misiones));
const saveDeck = () => store.set('dnd_cards', JSON.stringify({ ...deck, v: 2 }));

async function gen(opts) {
  if (ui.busy) return; const n = ui.busy = opts.n || 1; render();
  try {
    let list;
    if (AI.hasKey()) list = await AI.generate({ ...opts, diff: S.diff });
    else { let used = store.json('tol_bank', []); const id = q => q.pregunta || JSON.stringify(q.lista[0]), fits = BANK.filter(q => AI.typeFits(opts.type, q.tipo)), all = fits.length ? fits : BANK; let pool = all.filter(q => !used.includes(id(q))); if (pool.length < n) { used = []; pool = all; } if (!fits.length || all.length < n) toast('La reserva tiene pocas de ese tipo. Con clave de Gemini hay más.', true); const c = opts.cat?.trim().toLowerCase(); const first = c && pool.find(q => q.categoria.toLowerCase() === c); const pick = E.shuffle(pool.filter(q => q !== first)).slice(0, n - (first ? 1 : 0)); if (first) pick.unshift(first); if (c && !first && !opts.done) toast('Reserva sin esa categoría. Con clave de Gemini sí se puede.', true); store.set('tol_bank', JSON.stringify([...used, ...pick.map(id)])); list = pick.map(E.normalizeQuestion).filter(Boolean); }
    if (!AI.hasKey()) list = await AI.conImagen(list);
    ui.busy = 0; toast(list.length === 1 ? 'Reto listo' : `${list.length} retos listos`);
    if (opts.done) opts.done(list); else if (opts.insert) go('insert', { q: list[0] }); else { ui.cat = ''; go('queue', { list }); }
  } catch (e) { toast(e.message, true); } finally { ui.busy = 0; render(); }
}
function grip(e) {
  if (!e.target.closest('[data-grip]')) return; e.preventDefault();
  const mv = v => { ui.w = Math.round(Math.min(620, Math.max(260, innerWidth - v.clientX))); $('#board').style.setProperty('--dock', ui.w + 'px'); }, up = () => { removeEventListener('pointermove', mv); store.set('tol_dockw', ui.w); };
  addEventListener('pointermove', mv); addEventListener('pointerup', up, { once: true });
}
document.addEventListener('keydown', e => { if (e.target.matches?.('[data-grip]') && /Arrow(Left|Right)/.test(e.key)) { ui.w = Math.min(620, Math.max(260, ui.w + (e.key === 'ArrowLeft' ? 20 : -20))); store.set('tol_dockw', ui.w); render(); } });
const copy = (t, m) => navigator.clipboard.writeText(t).then(() => toast(m), () => toast('El navegador no dejó copiar', true));

const acts = {
  close: closeModal, conn: openConn, settings(d) { ui.set = d.to || ui.set; openSettings(); },
  mj(d) { go('mj', { op: d.op, ti: d.ti, id: d.id, i: d.i }); }, propOk(d) { go('propOk', { id: d.p, target: d.ti == null ? null : tgt(d) }); }, propNew(d) { go('propNew', { id: d.p }); }, propNo(d) { go('propNo', { id: d.p }); }, misDrop(d) { go('misDrop', { id: d.id, uid: d.uid }); },
  tvPart(d) { go('tvPart', { k: d.p }); store.set('tol_tv', JSON.stringify(S.tvOff)); openSettings(); }, propMis(d, el) { go('propMis', { id: d.p, i: +el.value }); },
  mf(d, el) { const m = misiones[d.i]; if (d.f === 'text') m.text = el.value.trim(); else if (d.f === 'k') { m.k = el.value || undefined; m.goal ||= 1; } else m[d.f] = Math.min(20, Math.max(1, Math.round(+el.value) || 1)); ui.openCard = 'mis' + d.i; saveMis(); if (d.f !== 'text') openSettings(); },
  addMis() { misiones.push({ text: '', pts: 3 }); ui.openCard = 'mis' + (misiones.length - 1); saveMis(); openSettings(); $('.modal details[open] textarea')?.focus(); }, delMis(d) { if (confirm('¿Borrar esta misión?')) { misiones.splice(d.i, 1); ui.openCard = null; saveMis(); openSettings(); } },
  resetMis() { if (confirm('¿Restaurar las misiones originales? Se pierden las tuyas.')) { misiones = MISIONES.map(m => ({ ...m })); saveMis(); openSettings(); } },
  step(d) { if (d.f === 'nt') { const n = Math.min(4, Math.max(2, S.teams.length + +d.n)); while (S.teams.length < n) S.teams.push({ ...E.TEAM_DEFS[S.teams.length] }); S.teams.length = n; } else S.perTeam = Math.min(6, Math.max(1, S.perTeam + +d.n)); sync(); },
  diff(d) { S.phase === 'setup' ? (S.diff = +d.n, sync()) : go('setDiff', { n: d.n }); },
  tname(d, el) { S.teams[d.i].name = el.value; store.set(KEY, JSON.stringify(S)); }, tcolor(d) { S.teams[d.i].color = d.c; sync(); },
  lobby() { S.teams.forEach((t, i) => { t.name = t.name.trim() || E.TEAM_DEFS[i].name; }); E.newGame(S); ui.read = 0; net.wipe(); sync(); },
  start() { go('start'); }, resume() { S.phase = 'play'; sync(); },
  newgame() { if (S.phase === 'lobby' && !S.players.some(p => p.dev) || confirm('Empieza mesa nueva. Salen todos los jugadores y se borran puntos. ¿Seguir?')) { closeModal(); S.phase = 'setup'; S.gameId = E.uid(); sync(); } },
  finish() { if (confirm('¿Terminar partida y mostrar ganador?')) { closeModal(); go('end'); } },
  invite() { modal(`${head('Entrar a la sala')}${inviteBox()}<div class="row"><button class="btn grow" data-act="copy" data-m="tv">${ic('tv')}Copiar enlace de TV</button></div>`, { id: 'inv' }); },
  copy(d) { copy(link(d.m, S.room), d.m === 'tv' ? 'Enlace de TV copiado' : 'Enlace de jugadores copiado'); },
  copyRules() { copy(rules, 'Reglas copiadas'); }, tv() { window.open(link('tv', S.room), 'tol-tv'); },
  tab(d) { ui.tab = d.k; render(); scrollTo(0, 0); }, dock() { if (innerWidth <= 1080) ui.tab = 'cards'; else ui.dock = !ui.dock; store.set('tol_dock', ui.dock ? '1' : '0'); render(); },
  log: openLog, history() { modal(`${head('Preguntas jugadas')}<ul class="log">${S.history.map(h => `<li>${ic(h.ok ? 'check' : 'x', 18)}<span><b>${esc(h.text)}</b><br>${nl(h.answer)}<br><span class="muted">${esc(h.who || S.teams[h.ti].name)}${h.ok ? `, +${h.pts}` : ', falló'}</span></span></li>`).join('') || '<li>Aún no hay preguntas jugadas.</li>'}</ul>`, { cls: 'md' }); },
  gtype(d, el) { ui.type = el.value; }, gcat(d, el) { ui.cat = el.value; }, gen() { gen({ type: ui.type, cat: ui.cat, n: ui.n, own: ui.own }); ui.genOpen = undefined; },
  genOpen(d, el, e) { e.preventDefault(); ui.genOpen = !el.parentElement.open; render(); },
  saveCat() { const c = ui.cat.trim(); if (!c) return toast('Escribe primero la categoría', true); store.set('trivia_custom_categories', JSON.stringify([...new Set([...mias(), c])])); toast(`${c} guardada. Se borra en Ajustes`); render(); }, useCat(d) { ui.cat = d.c; render(); }, ownCats() { ui.own = !ui.own; render(); },
  girosInfo() { modal(`${head('Sorpresas entre preguntas')}<p>Más o menos 1 de cada 3 veces, al pasar de pregunta cae una de estas. Primero la ves tú: la apruebas, la cambias o eliges a quién le cae. Solo entonces sale en la TV.</p>${insightList(Object.values(GIROS).map(([i, n, t]) => [i, n, t.replace('{x}', 'Alguien')]))}`, { cls: 'md' }); },
  stats: openStats, misF(d, el) { ui[d.f] = el.value; }, misGive(d, f) { if (!misiones.some(m => m.text)) return toast('No hay misiones. Agrégalas en Ajustes', true); go('misGive', { id: f.who.value, i: f.m.value, n: f.n.value }); closeModal(); toast('Misión asignada'); }, award(d) { go('award', tgt(d)); }, misOk(d) { go('misOk', { id: d.id, uid: d.uid }); }, misNo(d) { go('misNo', { id: d.id, uid: d.uid }); }, misLeak(d) { if (confirm('¿Contó su misión? La pierde y su equipo pierde 2 puntos.')) go('misLeak', { id: d.id, uid: d.uid }); },
  setPrice(d, el) { if (!E.price(el.value)) return toast('Ese precio no se entiende', true); go('setPrice', { v: el.value }); }, guessFor(d, f) { if (!E.price(f.v.value)) return toast('Ese precio no se entiende', true); go('guessFor', { ti: f.ti.value, v: f.v.value }); }, priceEnd() { go('priceEnd'); }, gn(d) { ui.n = +d.n; store.set('tol_n', ui.n); render(); }, giros() { go('giros'); },
  regen() { const q = E.curQ(S); gen({ type: q.type, cat: q.cat, n: 1, done: l => go('swap', { qid: q.id, q: l[0] }) }); },
  regenRest() { gen({ type: ui.type, own: ui.own, n: S.queue.length - S.qi - 1, done: list => go('queue', { list, replace: true }) }); },
  mgWho(d) { go('mgWho', { ti: d.ti, id: d.id }); }, mgStart() { go('mgStart'); }, mgNext(d) { go('mgNext', { ok: !!d.ok }); }, mgEnd() { go('mgEnd'); },
  asktype(d, el) { if (el.value) gen({ type: el.value, n: 1, insert: true }); }, dismiss() { go('dismissAsk'); },
  showQ() { go('showQ'); }, reveal() { go('reveal'); }, next() { go('next'); }, peek() { ui.peek = !ui.peek; render(); }, tip(d, el) { el.parentElement.classList.toggle('on'); },
  async hint() { if (S.hint) return go('hideHint'); const q = E.curQ(S); if (q.hint || !AI.hasKey()) { go('hint'); if (!S.hint) toast('Esta pregunta no trae pista. Pon clave de Gemini para crearla.', true); return; } ui.hinting = true; render(); try { const text = await AI.makeHint(q, E.answerText(q)); if (E.curQ(S) === q) go('hint', { text }); } catch (e) { toast(e.message, true); } ui.hinting = false; render(); },
  img(d, el) { go('image', { qid: d.id, url: el.value.trim() }); }, yt(d, el) { const q = S.queue.find(x => x.id === d.id); if (!AI.ytId(el.value)) return toast('Ese enlace no es de YouTube', true); q.url = el.value.trim(); sync(); },
  timer(d) { go('timer', { s: d.s, stop: d.stop }); }, light(d) { go('lightNext', { ti: d.ti }); },
  select(d) { go('select', { ...d }); }, buzzOpen() { go('buzzOpen'); }, buzzClose() { go('buzzClose'); }, word(d) { go('word', { ti: d.ti }); }, mark(d) { go('mark', { ok: !!d.ok }); },
  adj(d) { go('adjust', { ti: d.ti, n: d.n }); }, who(d) { openWho(d.id); }, rename(d, f) { const name = f.n.value.trim(); if (!name) return toast('Escribe un nombre', true); go('rename', { id: d.id, name }); toast('Nombre cambiado'); closeModal(); },
  restart() { if (confirm('¿Reiniciar la partida? Puntos, cartas y preguntas vuelven a cero. Los jugadores se quedan.')) { ui.read = 0; closeModal(); go('restart'); } },
  kick(d) { const p = E.player(S, d.id); if (!p.dev || confirm(`¿Sacar a ${p.name}? Pierde sus cartas.`)) go('kick', { id: d.id }); },
  draw(d) { go('drawCard', { type: d.type }); if (!S.draw) toast('No hay cartas de ese tipo', true); $('#main').scrollTo?.(0, 0); }, drop() { go('dropDraw'); go('cancelPick'); }, giveDraw(d) { go('giveDraw', { target: tgt(d) }); go('cancelPick'); },
  play(d) { closeModal(); go('play', { uid: d.uid }); if (S.pick) { ui.tab = 'q'; render(); $('#main').scrollTo?.(0, 0); } }, target(d) { go('play', { uid: d.uid, target: tgt(d) }); }, cancelPick() { go('cancelPick'); },
  card(d) { const f = E.findCard(S, d.uid); if (f) modal(`${head(`Carta de ${esc(E.targetName(S, f.owner))}`)}${cardFace(f.card)}<div class="row"><button class="btn pri grow" data-act="play" data-uid="${d.uid}">${ic('swords')}Usar carta</button><button class="btn" data-act="discard" data-uid="${d.uid}">${ic('trash')}${f.card.secret ? 'La reveló: la pierde' : 'Descartar'}</button></div>`, { id: 'c:' + d.uid }); },
  discard(d) { go('discard', { uid: d.uid }); },
  give(d) { modal(`${head(`Dar carta a ${esc(E.targetName(S, tgt(d)))}`)}<div class="row">${Object.entries(TYPES).map(([k, v]) => `<button class="btn t-${k}" style="border-left:6px solid var(--k)" data-act="giveRnd" data-t="${k}" ${T(tgt(d))}>${v} al azar</button>`).join('')}</div><div class="deck">${Object.keys(TYPES).flatMap(t => deck[t].map((c, i) => `<button class="mini t-${t}" data-act="giveOne" data-t="${t}" data-i="${i}" ${T(tgt(d))}><span aria-hidden="true">${esc(c.icon)}</span>${esc(c.name)}</button>`)).join('')}</div>`, { id: 'give' }); },
  giveOne(d) { go('giveCard', { card: normalizeCard(deck[d.t][d.i], d.t), target: tgt(d) }); toast(`${deck[d.t][d.i].name} para ${E.targetName(S, tgt(d))}`); closeModal(); }, giveRnd(d) { if (deck[d.t].length) acts.giveOne({ ...d, i: Math.floor(Math.random() * deck[d.t].length) }); },
  effect(d) { const e = S.effects.find(x => x.id === d.id); if (e) modal(`${head(`<span class="grab" aria-hidden="true">${esc(e.icon)}</span> ${esc(e.name)}`)}<p>${esc(e.text)}</p><p>${effSentence(S, e)}. Por ${esc(e.by)}.</p><form class="f2" data-submit="setEff" data-id="${e.id}"><label>Cantidad<input type="number" name="n" min="1" max="60" value="${e.unit === 'preguntas' ? e.left || 1 : 3}"></label><label>Unidad<select name="u"><option value="preguntas">Preguntas</option><option value="minutos" ${e.unit === 'minutos' ? 'selected' : ''}>Minutos</option></select></label><button class="btn" style="align-self:end">Cambiar duración</button></form><button class="btn no" data-act="delEff" data-id="${e.id}">Quitar efecto</button>`); },
  setEff(d, f) { go('setEffect', { id: d.id, n: Math.max(1, +f.n.value || 1), unit: f.u.value }); closeModal(); }, delEff(d) { go('removeEffect', { id: d.id }); closeModal(); },
  diceMenu() { modal(`${head('¿Quién lanza el D20?')}<p>Dado sale en la TV. 15 o más: carta bendita. 10 a 14: carta de dado. Menos: carta problema.</p><div class="row"><button class="btn pri" data-act="diceFor" data-host="1">Lo lanzo yo</button>${everyone('diceFor')}</div>`); }, diceFor(d) { closeModal(); go('dice', { who: d.host ? null : tgt(d) }); }, roll(d) { go('diceRoll', { id: d.id }); }, diceClose() { go('diceClose'); },
  setTab(d) { ui.set = d.to; ui.openCard = null; openSettings(); }, key(d, el) { store.set('gemini_api_key', el.value.trim()); render(); },
  async testKey() { put('#keymsg', 'Probando'); try { put('#keymsg', `Clave sirve. ${(await AI.listModels()).length} modelos disponibles.`); } catch (e) { put('#keymsg', esc(e.message)); } },
  async interpret(d, el) { if (!AI.hasKey()) return toast('Falta clave de Gemini', true); el.disabled = true; el.textContent = 'Leyendo cartas'; try { await AI.interpretCards(deck); saveDeck(); toast('Cartas listas'); } catch (e) { toast(e.message, true); } openSettings(); },
  cf(d, el) { const c = deck[d.t][d.i]; const v = el.value; if (d.f === 'unit') c.dur.unit = v; else if (d.f === 'n') c.dur.n = v === 'd20' ? v : +v; else if (d.f === 'val') c.val = +v; else if (d.f === 'secret') c.secret = !!v; else c[d.f] = v || (d.f === 'action' ? undefined : v); if (d.f === 'action' && v) c.actionFor = cardHash(c); if (c.action === 'restrict' && c.target === 'self') c.target = 'any'; ui.openCard = d.t + d.i; saveDeck(); if (d.f === 'action') openSettings(); },
  addCard() { const t = ui.set; deck[t].push(normalizeCard({ id: E.uid(), icon: '🃏', name: 'Carta nueva', effect: '', dur: { n: 1, unit: 'preguntas' } }, t)); ui.openCard = t + (deck[t].length - 1); saveDeck(); openSettings(); }, delCard(d) { if (confirm(`¿Borrar ${deck[d.t][d.i].name}?`)) { deck[d.t].splice(d.i, 1); ui.openCard = null; saveDeck(); openSettings(); } },
  resetDeck() { if (confirm('¿Restaurar estas cartas a las originales? Se pierden tus cambios en esta pestaña.')) { deck[ui.set] = DEFAULT_CARDS[ui.set].map(c => normalizeCard(c, ui.set)); saveDeck(); openSettings(); } },
  addCat(d, f) { const c = f.c.value.trim(); if (c) { store.set('trivia_custom_categories', JSON.stringify([...new Set([...store.json('trivia_custom_categories', []), c])])); openSettings(); } }, delCat(d) { const l = store.json('trivia_custom_categories', []); l.splice(d.i, 1); store.set('trivia_custom_categories', JSON.stringify(l)); openSettings(); },
  write() { modal(`${head('Escribir pregunta')}<form class="stack" data-submit="wsave"><div class="f2"><label>Tipo<select name="t"><option value="multiple">Selección múltiple</option><option value="truefalse">Verdadero o falso</option><option value="order">Ordenar</option><option value="open">Abierta</option><option value="audio">Sonido</option>${Object.entries(GAMES).filter(([k]) => k !== 'tabu').map(([k, g]) => `<option value="${k}">${g.icon} ${g.name}</option>`).join('')}</select></label><label>Categoría<input name="c" required maxlength="60"></label></div><label>Pregunta<textarea name="p"></textarea></label><label>Respuesta<small>Múltiple: una opción por línea, la primera es la correcta. Ordenar: una por línea, en orden correcto. Verdadero o falso: V o F. Mini juegos por turnos: un reto por línea, y deja la pregunta vacía. 100 personas dijeron: una por línea con sus puntos, como Café 30.</small><textarea name="r" required></textarea></label><label>Pista<input name="h"></label><button class="btn pri">Poner como siguiente</button></form>`, { cls: 'md', soft: false }); },
  wsave(d, f) { const l = f.r.value.split('\n').map(x => x.trim()).filter(Boolean); const q = E.normalizeQuestion({ tipo: f.t.value, categoria: f.c.value, pregunta: f.p.value, pista: f.h.value, opciones: l, correcta: l[0] }); if (!q) return toast('Falta la pregunta o faltan opciones para ese tipo', true); go('insert', { q }); closeModal(); },
};
