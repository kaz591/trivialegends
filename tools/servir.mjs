// Servidor local. python -m http.server rechaza conexiones cuando entran varios navegadores a la vez.
import { createSocket } from 'node:dgram'; import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname, join, normalize, sep } from 'node:path'; import { fileURLToPath } from 'node:url';
const root = normalize(fileURLToPath(new URL('..', import.meta.url))), port = +process.env.PORT || 8080;
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.woff2': 'font/woff2' };
// Dirección de esta PC en la red: el QR no puede llevar localhost, en el celular eso es el propio celular. connect() en UDP no envía nada.
const lan = () => new Promise(ok => { const s = createSocket('udp4'), end = ip => { s.close(); ok(ip); }; s.once('error', () => end('')); s.connect(53, '8.8.8.8', () => end(s.address().address)); });
createServer(async (q, r) => {
  try {
    const p = decodeURIComponent(new URL(q.url, 'http://x').pathname), f = normalize(join(root, p.endsWith('/') ? p + 'index.html' : p));
    if (!f.startsWith(root) || f.slice(root.length).split(sep).some(x => x.startsWith('.'))) throw 0;
    let b = await readFile(f); const ip = f === join(root, 'index.html') && await lan(); if (ip) b = String(b).replace('<script', `<script>window.TOL_ORIGEN='http://${ip}:${port}'</script>\n<script`);
    r.writeHead(200, { 'Content-Type': TYPE[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }).end(b);
  } catch { r.writeHead(404).end('No existe'); }
}).listen(port, () => console.log(`http://localhost:${port}`));
