// Estadísticas de la partida, a partir del historial y los jugadores. Puro: lo usan host y TV.
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const group = (l, k) => l.reduce((m, x) => { (m[k(x)] ||= []).push(x); return m; }, {});
export function stats(S) {
  const h = [...(S.history || [])].reverse(), rows = (S.players || []).map(p => {
    const l = h.filter(x => x.id === p.id), ok = l.filter(x => x.ok), ms = l.map(x => x.ms).filter(x => x > 0); let run = 0, best = 0;
    for (const x of l) { run = x.ok ? run + 1 : 0; best = Math.max(best, run); }
    return { id: p.id, ti: p.ti, name: p.name, n: l.length, ok: ok.length, bad: l.length - ok.length, pct: pct(ok.length, l.length), pts: l.reduce((s, x) => s + x.pts, 0) + (p.mpts || 0), ms: ms.length ? Math.round(ms.reduce((a, b) => a + b) / ms.length) : null, streak: best, used: p.used || 0, mis: p.mok || 0 };
  }).sort((a, b) => b.pts - a.pts || b.ok - a.ok);
  const teams = S.teams.map((t, ti) => { const l = h.filter(x => x.ti === ti), ok = l.filter(x => x.ok).length; return { ti, n: l.length, ok, pct: pct(ok, l.length) }; });
  const out = [], top = (f, min, txt) => { const r = [...rows].filter(x => f(x) >= min).sort((a, b) => f(b) - f(a)); if (r.length && (r.length < 2 || f(r[0]) > f(r[1]))) out.push(txt(r[0])); }; // empate: no se anuncia
  top(x => x.pts, 1, x => ['👑', 'Más puntos', `${x.name}, ${x.pts}`]);
  top(x => x.n >= 3 ? x.pct : 0, 1, x => ['🎯', 'Mejor puntería', `${x.name}, ${x.pct} %`]);
  top(x => x.ms ? 1e7 - x.ms : 0, 1, x => ['⚡', 'Dedo más rápido', `${x.name}, ${(x.ms / 1000).toFixed(1).replace('.', ',')} s`]);
  top(x => x.streak, 2, x => ['🔥', 'Mejor racha', `${x.name}, ${x.streak} seguidas`]);
  top(x => x.used, 1, x => ['🃏', 'Más cartas usadas', `${x.name}, ${x.used}`]);
  top(x => x.mis, 1, x => ['📜', 'Agente secreto', `${x.name}, ${x.mis} ${x.mis === 1 ? 'misión' : 'misiones'}`]);
  top(x => x.bad, 2, x => ['🙈', 'Más valiente que certero', `${x.name}, ${x.bad} fallos`]);
  const cats = Object.entries(group(h, x => x.cat)).map(([c, l]) => ({ c, n: l.length, p: pct(l.filter(x => x.ok).length, l.length) })).filter(x => x.n >= 2).sort((a, b) => a.p - b.p);
  if (cats.length && cats[0].p < 50) out.push(['🧗', 'Categoría más dura', `${cats[0].c}, ${cats[0].p} % de aciertos`]);
  if (cats.length && cats.at(-1).p > 50) out.push(['🍰', 'Categoría más fácil', `${cats.at(-1).c}, ${cats.at(-1).p} % de aciertos`]);
  return { rows, teams, insights: out, total: h.length };
}
