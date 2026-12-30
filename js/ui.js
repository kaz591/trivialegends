import { ic } from './icons.js';
import { leftText, targetName, VER } from './engine.js';
import { TYPES, durText } from './cards.js';
export { ic };
export const $ = (s, r = document) => r.querySelector(s);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const nl = s => esc(s).replace(/\n/g, '<br>');
// Pinta solo si cambió. Conserva foco, scroll y animaciones del resto.
export function put(sel, html) { const el = typeof sel === 'string' ? $(sel) : sel; if (!el || el._h === html) return false; const a = document.activeElement, k = el.contains(a) && a.dataset?.k, at = k && a.selectionStart; el._h = html; el.innerHTML = html; el.querySelectorAll('.banner').forEach(b => b.getAnimations?.({ subtree: true }).forEach(a => { if (/^(tela|num)-/.test(a.animationName)) a.startTime = 0; })); /* la tela sigue donde iba, no salta al repintar */ if (k) { const n = $(`[data-k="${CSS.escape(k)}"]`, el); n?.focus(); if (at != null) try { n.setSelectionRange(at, at); } catch { /* sin cursor */ } } return true; }
export function toast(t, bad) { const d = document.createElement('div'); d.className = 'toast' + (bad ? ' bad' : ''); d.textContent = t; $('#toasts').append(d); while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove(); setTimeout(() => d.remove(), 4200); }
// Un solo oyente: <button data-act="x" data-…> llama a acts.x(dataset, el, ev)
export function bind(acts) {
  document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) { acts[b.dataset.act]?.(b.dataset, b, e); return; } if (e.target.classList?.contains('scrim') && e.target.dataset.soft != null) closeModal(); });
  for (const ev of ['change', 'input']) document.addEventListener(ev, e => { const b = e.target.closest(`[data-${ev}]`); if (b) acts[b.dataset[ev]]?.(b.dataset, b, e); });
  document.addEventListener('submit', e => { const f = e.target.closest('[data-submit]'); if (f) { e.preventDefault(); acts[f.dataset.submit]?.(f.dataset, f, e); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('.scrim[data-soft]')) closeModal(); });
}
let back = null, onClose = null;
export function modal(html, { cls = '', soft = true, id = '', close } = {}) { if (!$('#layer .modal')) back = document.activeElement; onClose = close; const same = id && $('#layer .modal')?.dataset.id === id; const body = `<div class="scrim" ${soft ? 'data-soft' : ''}><div class="modal ${cls} ${same ? 'still' : ''}" role="dialog" aria-modal="true" tabindex="-1" data-id="${id}">${html}</div></div>`; const y = same ? $('#layer .modal').scrollTop : 0; if (put('#layer', body)) { const m = $('#layer .modal'); m.scrollTop = y; if (!m.contains(document.activeElement)) m.focus({ preventScroll: true }); } }
export function closeModal() { put('#layer', ''); back?.isConnected && back.focus?.(); const f = onClose; onClose = null; f?.(); }
export const modalId = () => $('#layer .modal')?.dataset.id;
export function qr(text) { const q = qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(); let d = ''; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`; return `<svg class="qr" viewBox="-3 -3 ${n + 6} ${n + 6}" role="img" aria-label="Código QR para entrar a la sala" shape-rendering="crispEdges"><rect x="-3" y="-3" width="${n + 6}" height="${n + 6}" fill="#fff"/><path d="${d}" fill="#120a04"/></svg>`; }
// TOL_ORIGEN lo pone tools/servir.mjs al jugar en red local
export const link = (mode, room) => `${mode === 'player' && window.TOL_ORIGEN || location.origin}${location.pathname}?mode=${mode}&room=${room}`;
export const crest = (t, s = 22) => `<img class="crest" src="img/${esc(t.crest)}.webp" width="${Math.round(s * 1.6)}" height="${Math.round(s * 1.6)}" alt="">`;
const candle = '<span class="vela" aria-hidden="true"><i></i></span>';
export const title = (sub, tag = 'p') => `<div class="titulo">${candle}<div><${tag} class="marca">Trivia of Legends</${tag}><p class="lema">${sub}</p></div>${candle}</div>`;
export const cardFace = (c, extra = '') => `<article class="card t-${c.type}"><span class="card-ico" aria-hidden="true">${esc(c.icon)}</span><h3>${esc(c.name)}</h3><p>${esc(c.effect)}</p><footer><span>${TYPES[c.type]}${c.secret ? ', secreta' : ''}</span><span>${durText(c.dur)}</span></footer>${extra}</article>`;
export const insightList = l => `<ul class="insights">${l.map(([i, n, t]) => `<li><span class="grab" aria-hidden="true">${i}</span><span><b>${esc(n)}</b><br>${esc(t)}</span></li>`).join('')}</ul>`;
export const until = e => e.unit === 'minutos' && !e.pending ? ` data-until="${e.until}"` : '';
export const effChip = (S, e, act = 'effect') => `<button class="chip ${e.good ? 'good' : 'bad'}" data-act="${act}" data-id="${e.id}" data-k="e${e.id}"><span aria-hidden="true">${esc(e.icon)}</span><b>${esc(e.name)}</b><span class="left"${until(e)}>${leftText(e, now())}</span></button>`;
export const effSentence = (S, e) => `${esc(targetName(S, e.target))} ${e.good ? 'tiene a favor' : 'sufre'} <b>${esc(e.name)}</b>`;
export const raceText = S => `Gana la ronda quien llegue a <b>${S.race.n}</b>. ${S.teams.map((t, i) => `${esc(t.name)} ${S.race.hits[i]}`).join(', ')}`;
let skew = 0; export const setSkew = n => { skew = n - Date.now(); }; export const now = () => Date.now() + skew;
setInterval(() => { for (const el of document.querySelectorAll('[data-until]')) { const t = leftText({ unit: 'minutos', until: +el.dataset.until }, now()); if (el.textContent !== t) el.textContent = t; } for (const el of document.querySelectorAll('[data-count]')) { const s = Math.max(0, Math.ceil((+el.dataset.count - now()) / 1000)); if (el.textContent !== String(s)) { el.textContent = s; el.classList.toggle('low', s <= 10); } } }, 250);
export const STATUS = { connecting: ['Conectando', 'wifi'], online: ['En línea', 'wifi'], offline: ['Sin conexión', 'wifioff'], denied: ['Firebase cerrado', 'wifioff'] };
// D20: gira 1,4 s y cae en el resultado
const spun = new Set();
export function d20(d) { return `<div class="d20 ${d.result != null ? 'has' : 'idle'}" data-d20="${d.id}" data-r="${d.result ?? ''}"><i aria-hidden="true"></i><b>${d.result != null && spun.has(d.id) ? d.result : d.result != null ? '' : '20'}</b></div>`; }
export function runDice(done) { for (const el of document.querySelectorAll('[data-d20]')) { const r = el.dataset.r, id = el.dataset.d20, b = $('b', el); if (!r || el._run) continue; el._run = 1; if (spun.has(id)) { b.textContent = r; continue; } el.classList.add('roll'); const t = setInterval(() => { b.textContent = 1 + Math.floor(Math.random() * 20); }, 70); setTimeout(() => { clearInterval(t); spun.add(id); el.classList.remove('roll'); el.classList.add('land'); b.textContent = r; document.querySelectorAll('.dice-msg').forEach(x => x.classList.add('on')); done?.(id); }, 1400); } }
export const landed = id => spun.has(id);
export async function wake() { try { await navigator.wakeLock?.request('screen'); } catch { /* batería baja */ } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && document.body.dataset.mode !== 'host') wake(); });
// Pestaña abierta desde antes de publicar: si el host ya tiene versión más nueva, baja los archivos y recarga. Una vez por minuto como máximo.
export function alDia(ver) {
  if (!ver || ver <= VER || Date.now() - (+sessionStorage.tol_ver || 0) < 60000) return; sessionStorage.tol_ver = Date.now();
  const l = performance.getEntriesByType('resource').map(r => r.name).filter(u => u.startsWith(location.origin) && /\.(js|css)(\?|$)/.test(u));
  Promise.allSettled(l.map(u => fetch(u, { cache: 'reload' }))).then(() => location.reload());
}
