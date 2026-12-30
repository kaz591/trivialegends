import { canBuzz, targetName, leftText } from './engine.js';
import { cop, champs } from './engine.js';
import { GAMES } from './games.js';
import { esGrupo, FALLOS } from './grupo.js';
import { openRoom, cleanCode } from './net.js';
import { $, esc, nl, put, qr, link, crest, cardFace, until, now, setSkew, ic, d20, runDice, landed, wake, raceText, insightList, title, STATUS, alDia } from './ui.js';
const room = cleanCode(new URLSearchParams(location.search).get('room')); let S = null, status = 'connecting', seenEv, seenScore, showEv = null, goal = null, golpe = null; const L = 'ABCDEF';
export function start() {
  if (!room) { put('#app', '<div class="center"><h1>Falta la sala</h1><p>Abre la TV con el botón TV del host.</p></div>'); return; }
  let first = true;
  openRoom(room, { role: 'tv', dev: 'tv', onStatus: s => { status = s; render(); }, onState: s => { alDia(s.ver); setSkew(s.now); if (S) tablero(S, s); S = s;
    if (first) { seenEv = s.event?.id; seenScore = s.lastScore?.id; first = false; }
    const fresh = s.event && s.event.id !== seenEv;
    if (fresh) { seenEv = s.event.id; showEv = s.event; setTimeout(() => { showEv = null; render(); }, 5500); }
    if (s.lastScore && s.lastScore.id !== seenScore) { seenScore = s.lastScore.id; if (s.lastScore.pts > 0) { goal = s.lastScore; if (!fresh) showEv = null; setTimeout(() => { goal = null; render(); }, golpe ? 4600 : 2600); } }
    render(); } });
  velas(); document.addEventListener('click', () => document.documentElement.requestFullscreen?.().catch(() => {})); addEventListener('resize', fit); document.fonts?.ready.then(fit); wake(); render();
}
const css = t => `style="--c:${esc(t.color)}"`;
const fx = (ti) => S.effects.filter(e => e.target.ti === ti && !e.secret).map(e => `<div class="${e.good ? 'good' : ''}"><span aria-hidden="true">${esc(e.icon)}</span><span>${esc(e.name)}${e.target.id ? ` <b>${esc(targetName(S, e.target))}</b>` : ''}</span><span class="left"${until(e)}>${leftText(e, now())}</span></div>`).join('');
const ban = ti => { const t = S.teams[ti]; if (!t) return ''; const max = Math.max(...S.teams.map(x => x.score)); return `<div class="tm"><div class="banner ${t.score && t.score === max ? 'lead' : ''}" ${css(t)}><span class="nm">${crest(t, 26)}${esc(t.name)}</span><span class="pt">${t.score}</span></div>${ve('fx') ? `<div class="efs">${fx(ti)}</div>` : ''}</div>`; };
function render() {
  if (!S || S.phase === 'setup') return put('#app', `<div class="center">${title('Crónica del saber', 'h1')}<p>${S ? 'Host arma los equipos.' : status === 'denied' ? 'Firebase bloquea la sala. Mira Conexión en la pantalla del host.' : status === 'offline' ? 'Sin conexión. Reintentando.' : `Buscando sala ${esc(room)}`}</p></div>`);
  if (S.phase === 'lobby') put('#app', `<div class="tvlobby">${qr(link('player', room))}<div><h1>Escanea y elige tu equipo</h1><p class="code" style="margin-top:2vh">${esc(room)}</p><div class="teams">${S.teams.map((t, ti) => `<div class="banner" ${css(t)}><span class="nm">${crest(t, 28)}${esc(t.name)}</span><ul>${S.players.filter(p => p.ti === ti && p.dev).map(p => `<li>${esc(p.name)}</li>`).join('') || '<li>Sin jugadores aún</li>'}</ul></div>`).join('')}</div></div></div>`);
  else if (S.phase === 'end') { const r = [...S.teams].sort((a, b) => b.score - a.score), mvp = [...S.players].sort((a, b) => b.correct - a.correct)[0]; put('#app', `<div class="podium" style="min-height:100dvh;align-content:center;max-width:80vw"><h1 style="font-size:6vw">${r[1] && r[0].score === r[1].score ? 'Empate en la cima' : `Victoria de ${esc(r[0].name)}`}</h1><div class="teams">${r.map((t, i) => `<div class="banner ${i ? '' : 'lead'}" ${css(t)}><span class="nm">${crest(t, 28)}${esc(t.name)}</span><span class="pt">${t.score}</span></div>`).join('')}</div>${mvp?.correct ? `<h2>Mejor guerrero: ${esc(mvp.name)}</h2>` : ''}${insightList((S.stats?.insights || []).slice(0, 6))}</div>`); }
  else {
    if (!$('.tv')) { $('#app')._h = null; $('#app').innerHTML = '<div class="tv"><div class="sidebar" id="tl"></div><main class="mid" id="mid"></main><div class="sidebar" id="tr"></div></div>'; }
    $('.tv').classList.toggle('sola', !ve('teams')); put('#tl', ban(0) + ban(2)); put('#tr', ban(1) + ban(3)); if (put('#mid', mid())) fit();
  }
  document.body.classList.toggle('sinvelas', !ve('velas')); over();
}
// Mini juego por turnos. El reto secreto nunca se pinta aquí, solo el que es para todos.
function juego(q) {
  const m = S.mg, t = S.teams[m.ti], rev = S.qPhase === 'revealed';
  return `<section class="leaf"><h2 class="cat">${GAMES[q.type].icon} ${esc(GAMES[q.type].name)}</h2><p class="q">${m.ve === 'todos' && m.item ? esc(m.item.p) : esc(q.text)}</p>${S.timer && ve('clock') ? `<div class="count" style="color:#8b1a10;text-shadow:none" data-count="${S.timer.until}"></div>` : ''}<p class="q"><b>${m.on || rev ? `${m.hits} ${m.hits === 1 ? 'acierto' : 'aciertos'}` : 'Prepárense'}</b></p>${rev ? `<div class="ans">${nl(q.answer)}</div>` : ''}</section>`;
}
const ve = k => !S.tv?.[k]; // lo que el host no apagó
const listos = () => { const l = ve('who') ? champs(S) : []; return l.length ? `<div class="first camp">${S.teams.map((t, ti) => { const n = l.filter(p => p.ti === ti); return n.length ? `<span ${css(t)}>${crest(t, 30)}<strong>${n.length === S.players.filter(p => p.ti === ti).length ? esc(t.name) : n.map(p => esc(p.name)).join(', ')}</strong></span>` : ''; }).join('')}</div>` : ''; };
// Velas del gran salón: cerca, grandes y arriba; lejos, chicas y al fondo. Viven en #ambiente, que nunca se repinta.
function velas() {
  let x = 7; const r = () => (x = x * 16807 % 2147483647) / 2147483647; // siempre el mismo salón
  $('#ambiente').insertAdjacentHTML('beforeend', `<div class="cielo"></div><div class="velas">${Array.from({ length: 17 }, (_, i) => { // 6 a la izquierda, 6 a la derecha y 5 arriba, una por casilla para que no se amontonen
    const lado = i < 12, n = lado ? i % 6 : i - 12, d = lado ? [.95, .3, .7, .15, .85, .45][i < 6 ? n : 5 - n] : [.25, .75, .4, .9, .3][n];
    const izq = lado ? (i < 6 ? 1.5 : 82) + (n % 2) * 8.5 + r() * 5 : 22 + n * 12.5 + r() * 6, top = lado ? 27 + n * 6.6 + r() * 3 : (n % 2 ? -1 : 2) + r() * 4; return `<span class="${d > .55 ? 'cerca' : ''}" style="left:${izq.toFixed(1)}%;top:${top.toFixed(1)}%;width:${(.8 + d * 1.7).toFixed(2)}vw;opacity:${(.6 + d * .4).toFixed(2)};animation-duration:${(6 + r() * 6).toFixed(1)}s;animation-delay:-${(r() * 12).toFixed(1)}s"><i style="animation-delay:-${(r() * 2).toFixed(2)}s"></i></span>`; }).join('')}</div>`);
}
function grupo(q) {
  const m = S.mj, g = GAMES[q.type], rev = S.qPhase === 'revealed', nom = id => esc(targetName(S, { id })), li = (b, t, c = '') => `<li class="${c}"><b>${b}</b>${t}</li>`; let h = '';
  if (q.type === 'probable') { const n = {}; m.votes.forEach(v => { if (v.v) n[v.v] = (n[v.v] || 0) + 1; }); h = rev ? `<ul class="opts">${Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id, k]) => li(k, nom(id), m.top.includes(id) ? 'right' : '')).join('') || li('–', 'Nadie votó')}</ul>` : `<p class="q"><b>${m.votes.length} ${m.votes.length === 1 ? 'voto' : 'votos'}</b></p>`; }
  if (q.type === 'verdades') h = m.items ? `<p><b>${nom(m.id)}</b> dice:</p><ul class="opts one">${m.items.map((x, i) => li(i + 1, esc(x), rev ? i === m.lie ? 'right' : 'gone' : '')).join('')}</ul><p><b>${rev ? `La mentira es la ${m.lie + 1}. ${m.votes.filter(v => v.v !== m.lie).length} engañados` : `¿Cuál es mentira? ${m.votes.length} ${m.votes.length === 1 ? 'voto' : 'votos'}`}</b></p>` : `<p class="q"><b>${m.id ? `${nom(m.id)} está escribiendo` : 'Elijan quién cuenta'}</b></p>`;
  if (q.type === 'bomba') h = `<div class="bomba ${m.on ? 'viva' : ''}">${rev ? '💥' : '💣'}</div><p class="q"><b>${m.out ? `¡Boom! ${esc(targetName(S, m.out))}` : `${m.on ? 'La tiene' : 'Empieza'} ${esc(targetName(S, m.turno))}`}</b></p>`;
  if (q.type === 'telepatia') h = `<ul class="opts one">${S.teams.map((t, ti) => m.duo[ti].length ? li(rev ? m.hits[ti].length : '🧠', m.duo[ti].map(id => { const w = m.words.find(x => x.id === id); return `${nom(id)}${rev ? `: ${w ? w.w.map(esc).join(', ') : 'nada'}` : w ? ' ✓' : ''}`; }).join(rev ? '<br>' : ' y '), rev && m.hits[ti].length ? 'right' : '') : '').join('')}</ul>`;
  if (q.type === 'cien') h = `<ul class="opts cien" style="--f:${Math.ceil(m.slots.length / 2)}">${m.slots.map((s, i) => s ? li(s.n, esc(s.p), s.ok ? 'right' : 'tarde') : li(i + 1, '', 'tapa')).join('')}</ul><p class="fallos"><b>${m.win != null ? `Gana ${esc(S.teams[m.win].name)}` : m.steal ? `¡Roba ${esc(S.teams[(m.ti + 1) % S.teams.length].name)}!` : `Juega ${esc(S.teams[m.ti].name)}`}</b> <span aria-label="${m.x} fallos">${Array.from({ length: FALLOS }, (_, i) => `<i class="${i < m.x ? 'si' : ''}">✕</i>`).join('')}</span></p>`;
  return `<section class="leaf"><h2 class="cat">${g.icon} ${esc(g.name)}</h2><p class="q">${nl(q.text)}</p>${S.timer && ve('clock') ? `<div class="count" style="color:#8b1a10;text-shadow:none" data-count="${S.timer.until}"></div>` : ''}${h}</section>`;
}
function mid() {
  const q = S.q, f = S.buzz.first; let h = '';
  if (f) { const t = S.teams[f.ti]; h += `<div class="first" ${css(t)}>${ic('bell', 40)}<strong>${esc(f.id ? targetName(S, f) : t.name)}</strong>${f.id ? `<span>${esc(t.name)}</span>` : ''}</div>`; }
  else if (S.buzz.open) h += `<div class="first" style="--c:#ff6a55">${ic('bell', 40)}<strong>Timbre abierto</strong><span>${S.players.filter(p => canBuzz(S, p)).map(p => esc(p.name)).join(', ')}</span></div>`;
  if (S.mg) { const t = S.teams[S.mg.ti]; h += `<div class="first" ${css(t)}>${ic('drama', 40)}<strong>${esc(S.mg.id ? targetName(S, S.mg) : t.name)}</strong>${S.mg.id ? `<span>juega por ${esc(t.name)}</span>` : ''}</div>`; }
  if (!f && !S.buzz.open && !S.mg && S.qPhase !== 'revealed') h += listos();
  if (!q) h += '<section class="leaf only"><h2 class="cat">Prepárense</h2><p class="q">Viene la próxima ronda</p></section>';
  else if (!q.text) h += `<section class="leaf only"><p class="q">${q.para != null ? `Rescate para ${esc(S.teams[q.para].name)}: ${GAMES[q.type].icon} ${esc(GAMES[q.type].name)}` : GAMES[q.type] ? `Mini juego: ${GAMES[q.type].icon} ${esc(GAMES[q.type].name)}` : 'Próxima categoría'}</p><h2 class="cat">${esc(q.cat)}</h2></section>`;
  else if (S.mg) h += juego(q);
  else if (S.mj && esGrupo(q.type)) h += grupo(q);
  else {
    h += `<section class="leaf"><h2 class="cat">${GAMES[q.type] ? `${GAMES[q.type].icon} ${esc(GAMES[q.type].name)}: ` : ''}${esc(q.cat)}</h2>${GAMES[q.type] ? `<p>${esc(GAMES[q.type].regla)}</p>` : ''}${q.imageUrl ? `<img class="pic" src="${esc(q.imageUrl)}" alt="">` : ''}<p class="q ${q.type === 'emojis' ? 'emo' : ''}">${nl(q.text)}</p>`;
    if (S.timer && ve('clock')) h += `<div class="count" style="color:#8b1a10;text-shadow:none" data-count="${S.timer.until}"></div>`;
    if (q.left) h += `<ul class="opts">${q.left.map((x, i) => `<li><b>${i + 1}</b>${esc(x)}</li><li><b>${L[i]}</b>${esc(q.right[i])}</li>`).join('')}</ul>`;
    else if (q.options && (ve('opts') || q.answer) && !(q.answer && q.type === 'order')) h += `<ul class="opts ${q.type === 'order' ? 'one' : ''}">${q.options.map((o, i) => `<li class="${q.gone.includes(i) ? 'gone' : ''} ${q.ok?.includes(i) ? 'right' : ''}"><b>${q.type === 'truefalse' ? 'VF'[i] : L[i]}</b>${esc(o)}</li>`).join('')}</ul>`;
    if (q.type === 'precio') h += q.answer ? `<ul class="opts">${[...S.guess].sort((a, b) => a.v - b.v).slice(0, 12).map(g => `<li class="${g.win ? 'right' : ''}"><b>${g.win ? '🏆' : '$'}</b>${esc(targetName(S, g))}: ${cop(g.v)}</li>`).join('')}</ul>` : `<p><b>${S.guess.length} ${S.guess.length === 1 ? 'precio recibido' : 'precios recibidos'}</b></p>`;
    if (S.hint) h += `<div class="hint"><b>Pista. </b>${esc(S.hint)}</div>`;
    if (q.answer && !q.ok) h += `<div class="ans">${nl(q.answer)}</div>`;
    h += '</section>';
  }
  return h + `<div class="foot"><span>${q && ve('pts') ? S.mg ? `${S.mg.pts} ${S.mg.pts === 1 ? 'punto' : 'puntos'} por acierto` : `Vale ${S.pts} ${S.pts === 1 ? 'punto' : 'puntos'}` : ''}${S.race ? ` ${raceText(S)}` : ''}</span>${ve('net') || status !== 'online' ? `<span class="st ${status === 'online' ? '' : 'off'}">${ic(STATUS[status][1], 18)}${STATUS[status][0]}</span>` : ''}${ve('qr') ? `<span class="join"><span>Únete</span><span class="code">${esc(room)}</span><span class="mqr">${qr(link('player', room))}</span></span>` : ''}</div>`;
}
// Opciones SIEMPRE visibles: baja el tamaño hasta que quepa todo.
function fit() { const l = $('.tv .leaf'); if (!l || innerWidth <= 800) return; l.querySelectorAll('img').forEach(i => { i.style.display = i.complete ? '' : 'none'; i.onload = fit; i.onerror = () => { i.remove(); fit(); }; }); /* foto a medio bajar desbordaba la hoja */ let s = 1.45; l.style.setProperty('--s', s); while (l.scrollHeight > l.clientHeight + 1 && s > .35) { s -= .05; l.style.setProperty('--s', s); } }
// 100 personas dijeron: cada respuesta que atinan, o cada fallo, sale en grande
let quita;
function tablero(a, b) {
  if (a.q?.id !== b.q?.id || a.q?.type !== 'cien' || !a.mj || !b.mj) return;
  const i = b.mj.slots.findIndex((s, i) => s?.ok && !a.mj.slots[i]?.ok), no = b.mj.x > a.mj.x || (a.mj.steal && a.qPhase !== b.qPhase && i < 0); if (i < 0 && !no) return;
  golpe = i < 0 ? { no } : b.mj.slots[i]; clearTimeout(quita); quita = setTimeout(() => { golpe = null; render(); }, 2000);
}
function over() {
  let h = ''; const d = S.dice?.secret ? null : S.dice;
  if (d && S.phase === 'play') h = `<div class="over"><h2>${esc(d.label)}</h2>${d20(d)}<p class="dice-msg ${landed(d.id) ? 'on' : ''}">${esc(d.msg || (d.result == null ? '' : ''))}</p>${d.result == null ? `<h2>${d.who.host ? 'Lanza el host' : `Lanza ${esc(targetName(S, d.who))}`}</h2>` : ''}</div>`;
  else if (golpe) h = `<div class="over hit100 ${golpe.no ? 'no' : ''}">${golpe.no ? '<b>✕</b><h2>No está</h2>' : `<h2>¡Sí está!</h2><b>${esc(golpe.p)}</b><p>${golpe.n} de 100 lo dijeron</p>`}</div>`;
  else if (goal) { const t = S.teams[goal.ti]; h = `<div class="over goal" ${css(t)}><h2>${esc(t.name)}</h2><b>+${goal.pts}</b><p>${esc(goal.who)}</p></div>`; }
  else if (showEv && ve('cards')) h = `<div class="over"><h2>${esc(showEv.by)} ${showEv.giro ? '' : showEv.to ? `contra ${esc(showEv.to)}` : 'usa carta'}</h2>${cardFace({ icon: showEv.icon, name: showEv.name, effect: showEv.text, type: showEv.bad ? 'bad' : 'good', dur: null }).replace(/<footer>.*<\/footer>/, '')}</div>`;
  put('#layer', h); runDice();
}
