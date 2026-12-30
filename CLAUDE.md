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
- `npm install`, luego `npm run rtdb` + `npm run dev` + `npm run e2e`: partida completa con 5 navegadores (pide Python con Playwright).
- `npm run rules` publica reglas de Firebase (pide `npx firebase-tools login`).

## Mapa
| Archivo | Qué hace |
|---|---|
| `js/engine.js` | Motor puro. Reglas del juego. Sin DOM ni red |
| `js/cards.js` | Mazo, acciones, migración de cartas viejas |
| `js/net.js` | Firebase + BroadcastChannel. Estado, acciones, presencia |
| `js/host.js` `js/tv.js` `js/player.js` | Una vista por modo (`?mode=tv`, `?mode=player`) |
| `js/ai.js` | Gemini: preguntas, pistas, lectura de cartas |
| `js/ui.js` | Pintado, modales, QR local, D20 |
| `css/app.css` | Tokens y estilos |

## Reglas que no se rompen
1. Host manda. Celular manda acción, `dispatch()` valida, `publish()` reparte. Celular nunca escribe estado.
2. En host todo cambio pasa por `go()`: motor, guardar, publicar, pintar. No llamar pintados sueltos. Así el inventario nunca queda viejo.
3. Cartas se identifican por `uid`, jugadores por `id`. Nunca por posición ni nombre.
4. `publicView()` no envía pregunta oculta ni respuesta antes de revelar.
5. Estado viaja como texto JSON: Firebase borra arreglos vacíos.
6. Todo texto de usuario pasa por `esc()`.
7. Pistas: no bajar `maxOutputTokens`. Los modelos gastan tokens pensando y cortan la frase.
8. Regla nueva del juego = test nuevo en `tests/engine.test.mjs`.

## Diseño
Fieltro verde (`--felt`), latón (`--brass`), pergamino (`--parch`) solo para la pregunta, estandarte por equipo. Cinzel títulos, Alegreya lectura, Alegreya Sans interfaz. Iconos de interfaz en SVG (`ic()`); emoji solo como dibujo de carta. Botones de 44 px mínimo, contraste 4.5:1, foco visible, `prefers-reduced-motion`. En TV las opciones siempre caben: `fit()` ajusta el tamaño.
