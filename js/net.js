// Transporte. Dos caminos a la vez: Firebase (otros equipos) y BroadcastChannel (misma máquina).
// Estado viaja como texto JSON: Firebase borra arreglos vacíos y nulos si va como objeto.
export const FIREBASE = { apiKey: 'AIzaSyArQjBJp6qCUkvstXFG0bCDzwTXulbm48g', authDomain: 'trivia-3b9fd.firebaseapp.com', projectId: 'trivia-3b9fd',
  databaseURL: 'https://trivia-3b9fd-default-rtdb.firebaseio.com', appId: '1:226437330827:web:067ed1d480426b026ca18e' };

export const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
export function roomCode() { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; const r = crypto.getRandomValues(new Uint32Array(5)); return [...r].map(n => A[n % A.length]).join(''); }

export function openRoom(room, { role, dev, onState, onAction, onStatus, onPresence }) {
  let status = 'connecting', lastRev = 0, lastJson = '', closed = false; const seen = new Set();
  const setStatus = s => { if (s !== status) { status = s; onStatus?.(s); } };
  const takeState = j => { try { const m = JSON.parse(j); if (m.rev > lastRev) { lastRev = m.rev; onState?.(m.s); } } catch { /* mensaje roto: esperar siguiente */ } };
  const takeAction = m => { if (!m?.id || seen.has(m.id)) return; seen.add(m.id); if (seen.size > 2000) seen.clear(); onAction?.(m.a, { dev: m.dev }); };

  const bc = 'BroadcastChannel' in window ? new BroadcastChannel('tol_' + room) : null;
  if (bc) bc.onmessage = e => { const m = e.data; if (role === 'host') { if (m.k === 'hi' && lastJson) bc.postMessage({ k: 's', j: lastJson }); if (m.k === 'a') takeAction(m.m); } else if (m.k === 's') takeState(m.j); };
  if (role !== 'host') bc?.postMessage({ k: 'hi' });

  let base = null, retry; const offs = [];
  const denied = e => { if (/permission/i.test(e?.code + e?.message)) { setStatus('denied'); clearTimeout(retry); if (!closed) retry = setTimeout(listen, 8000); } else if (e) setStatus('offline'); };
  const on = (ref, ev, cb) => { ref.on(ev, cb, denied); offs.push(() => ref.off(ev, cb)); };
  function listen() {
    offs.splice(0).forEach(f => f());
    let up = false; const ok = () => { if (up) setStatus('online'); };
    on(base.root.child('.info/connected'), 'value', s => {
      up = !!s.val(); if (!up) { if (status !== 'connecting') setStatus('offline'); return; }
      if (role === 'player') { const p = base.child('presence/' + dev); p.onDisconnect().remove(); p.set(true).then(ok, denied); }
      if (role === 'host') { if (lastJson) push(lastJson); base.child('host').set(Date.now()).then(ok, denied); }
    });
    if (role === 'host') {
      on(base.child('actions'), 'child_added', s => { const v = s.val(); s.ref.remove(); try { takeAction(JSON.parse(v)); } catch { /* ignorar */ } });
      on(base.child('presence'), 'value', s => onPresence?.(new Set(Object.keys(s.val() || {}))));
    } else on(base.child('state'), 'value', s => { ok(); if (s.val()) takeState(s.val()); });
  }
  const push = j => base?.child('state').set(j).then(() => setStatus('online'), denied);
  try {
    if (!window.firebase) throw 0;
    const app = firebase.apps[0] || firebase.initializeApp({ ...FIREBASE, ...(window.TOL_FIREBASE || {}) });
    base = app.database().ref('rooms/' + room); listen();
    setTimeout(() => status === 'connecting' && setStatus('offline'), 7000);
  } catch { setStatus('offline'); }

  return {
    publish(s) { lastRev = Math.max(Date.now(), lastRev + 1); lastJson = JSON.stringify({ rev: lastRev, s }); bc?.postMessage({ k: 's', j: lastJson }); push(lastJson); },
    send(a) { const m = { id: dev + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), dev, a }; bc?.postMessage({ k: 'a', m }); base?.child('actions').push(JSON.stringify(m)).catch(denied); },
    get status() { return status; },
    async wipe() { try { await base?.child('actions').remove(); } catch { /* sin permiso */ } },
    close() { closed = true; clearTimeout(retry); offs.splice(0).forEach(f => f()); if (role === 'player') base?.child('presence/' + dev).remove().catch(() => {}); bc?.close(); },
  };
}
