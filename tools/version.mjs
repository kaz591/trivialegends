// Sube la versión en js/engine.js y en index.html. Correr antes de cada publicación: npm run version
import { readFileSync as lee, writeFileSync as pon, readdirSync } from 'node:fs';
const d = new Date(), hoy = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-'), eng = lee('js/engine.js', 'utf8'), [, dia, n] = eng.match(/VER = '([\d-]+)\.(\d+)'/);
const v = `${dia >= hoy ? dia : hoy}.${String(dia >= hoy ? +n + 1 : 1).padStart(2, '0')}`; // dos cifras: se compara como texto
pon('js/engine.js', eng.replace(/VER = '[^']*'/, `VER = '${v}'`));
const mapa = JSON.stringify({ imports: Object.fromEntries(readdirSync('js').filter(f => f !== 'main.js').map(f => [`./js/${f}`, `./js/${f}?v=${v}`])) });
pon('index.html', lee('index.html', 'utf8').replace(/<script type="importmap">.*<\/script>/, `<script type="importmap">${mapa}</script>`).replace(/((?:css\/\w+\.css|js\/main\.js))(\?v=[^"]*)?"/g, `$1?v=${v}"`));
console.log(v);
