// Servidor local. python -m http.server rechaza conexiones cuando entran varios navegadores a la vez.
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname, join, normalize, sep } from 'node:path'; import { fileURLToPath } from 'node:url';
const root = normalize(fileURLToPath(new URL('..', import.meta.url))), port = +process.env.PORT || 8080;
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.woff2': 'font/woff2' };
createServer(async (q, r) => {
  try {
    const p = decodeURIComponent(new URL(q.url, 'http://x').pathname), f = normalize(join(root, p.endsWith('/') ? p + 'index.html' : p));
    if (!f.startsWith(root) || f.slice(root.length).split(sep).some(x => x.startsWith('.'))) throw 0;
    const b = await readFile(f); r.writeHead(200, { 'Content-Type': TYPE[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }).end(b);
  } catch { r.writeHead(404).end('No existe'); }
}).listen(port, () => console.log(`http://localhost:${port}`));
