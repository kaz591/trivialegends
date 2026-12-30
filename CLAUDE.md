# Trivia of Legends

Trivia por equipos con host, TV y celulares en vivo. Web estática, sin compilación. Todo texto visible en español neutro.
Especificación completa de producto: `docs/SPEC.md`. Léela antes de cambiar comportamiento.

## Dónde vive
- Sitio: https://kaz591.github.io/trivialegends/ (GitHub Pages, rama `main` de `kaz591/trivialegends`). No usa Cloudflare ni Netlify.
- Tiempo real: Firebase Realtime Database, proyecto `trivia-3b9fd`. Reglas en `database.rules.json`.
- Clave de Gemini: solo en `localStorage` del host. Nunca en el repo.

## Comandos
- `npm run dev` y abrir http://localhost:8080
- `npm test` prueba motor e IA. Obligatorio antes de cada commit.
- Antes de publicar: `npm run version`. Cambia la dirección de cada archivo (`?v=`) para que la caché no mezcle versiones, y TV y celulares abiertos se recargan solos. Módulo nuevo en `js/`: también correrlo.
- `npm install`, luego `npm run rtdb` + `npm run dev` + `npm run e2e`: partida completa con 5 navegadores y revisión a 1440, 1280x720 y 390 px (pide Python con Playwright; `CANAL=chrome` usa el Chrome instalado).
- `npm run rules` publica reglas de Firebase (pide `npx firebase-tools login`).

## Mapa
| Archivo | Qué hace |
|---|---|
| `js/engine.js` | Motor puro. Reglas del juego. Sin DOM ni red |
| `js/cards.js` | Mazo, acciones, migración de cartas viejas |
| `js/games.js` | Mini juegos, sorpresas y misiones, como datos |
| `js/grupo.js` | Mini juegos de grupo: reglas y vista pública |
| `js/stats.js` | Estadísticas, puro |
| `js/net.js` | Firebase + BroadcastChannel. Estado, acciones, presencia |
| `js/host.js` `js/tv.js` `js/player.js` | Una vista por modo (`?mode=tv`, `?mode=player`) |
| `js/ai.js` | Gemini: preguntas, pistas, lectura de cartas |
| `js/ui.js` | Pintado, modales, QR local, D20 |
| `css/app.css` | Tokens y estilos |

## Reglas que no se rompen
1. Host manda. Celular manda acción, `dispatch()` valida, `publish()` reparte. Celular nunca escribe estado.
2. En host todo cambio pasa por `go()`: motor, guardar, publicar, pintar. No llamar pintados sueltos. Así el inventario nunca queda viejo.
3. Cartas se identifican por `uid`, jugadores por `id`. Nunca por posición ni nombre.
4. `publicView()` no envía pregunta oculta ni respuesta antes de revelar. Única excepción: el reto en curso de un mini juego (`mg.item`), y las misiones ya aprobadas (`players[].mis`), que la TV y los demás celulares no deben pintar.
5. Estado viaja como texto JSON: Firebase borra arreglos vacíos.
6. Todo texto de usuario pasa por `esc()`.
7. Pistas: no bajar `maxOutputTokens`. Los modelos gastan tokens pensando y cortan la frase.
8. Regla nueva del juego = test nuevo en `tests/engine.test.mjs`.

## Diseño
Gran salón de noche: negro, oro viejo, cuero, velas. Realista, nada de caricatura. Pergamino (`--parch`) para pregunta, cartas y avisos; estandarte de tela teñido con el color del equipo. Título en Cinzel Decorative (`Deco`), títulos en Cinzel, frases en IM Fell (`Fell`), lectura en Alegreya, interfaz en Alegreya Sans.
- Imágenes en `img/`, hechas con `python tools/arte.py CARPETA_ORIGINALES`. No editar a mano.
- Movimiento de ambiente solo en `#ambiente` y `body::before`: `put()` repinta lo demás y reiniciaría la animación. Animar solo `transform` y `opacity`.
- Emoji solo como dibujo de carta, con filtro de grabado. Iconos de interfaz en SVG (`ic()`). QR siempre oscuro sobre blanco.
- Botones de 44 px mínimo, contraste 4.5:1, foco visible, `prefers-reduced-motion`. En TV las opciones siempre caben: `fit()` ajusta el tamaño.
