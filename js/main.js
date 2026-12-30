import { $ } from './ui.js';
const mode = new URLSearchParams(location.search).get('mode');
const file = { tv: './tv.js', player: './player.js' }[mode] || './host.js';
document.body.dataset.mode = mode === 'tv' || mode === 'player' ? mode : 'host';
import(file).then(m => m.start()).catch(e => { console.error(e); if (!window.refresca?.()) $('#app').innerHTML = '<div class="center"><h1>No cargó el juego</h1><p>Revisa tu internet y recarga la página.</p></div>'; });
