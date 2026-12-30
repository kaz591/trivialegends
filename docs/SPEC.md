# Especificación

## Tres vistas
- **Host** (`/`): controla todo. Reabre la partida al recargar.
- **TV** (`?mode=tv&room=CÓDIGO`): se proyecta. Sin controles.
- **Celular** (`?mode=player&room=CÓDIGO`): llega por QR. Nunca muestra la pregunta.

## Entrada
1. Host elige 2 a 4 equipos (nombre, color), jugadores por equipo, dificultad. Abre sala.
2. QR y código visibles en: sala de espera del host, botón Invitar, columna izquierda durante el juego, TV en espera, esquina de la TV durante el juego. QR se genera en local.
3. QR lleva el código. Celular pide equipo, luego nombre.
4. Puestos nacen "Jugador 1", "Jugador 2". Nombre nuevo reemplaza el primer puesto libre. Sin puestos libres, se suma como jugador extra. También puede elegir puesto libre.
5. Host recibe aviso con nombre y equipo. Se puede entrar con la partida en marcha.
6. Host renombra (lápiz junto al nombre, en la sala y jugando) y saca jugadores. Reiniciar partida (Ajustes, Partida) o Revancha: a cero, con los mismos jugadores, vuelve a la sala. Partida nueva borra a todos.

## Preguntas
- Host elige cuántas generar (1, 2, 3, 5 o 10; empieza en 1) y qué: mezcla mitad mini juegos, solo mini juegos, solo preguntas o un tipo. Categoría escrita vale solo para la primera; las otras, categorías distintas al azar. Generar con una pregunta en juego suma a la cola.
- Categorías propias: se guardan junto al campo de categoría y se puede jugar solo con ellas.
- Regenerar: cambia la pregunta en juego por otra del mismo tipo y categoría, o todas las que faltan.
- Dificultad por aciertos esperados: fácil 7 de cada 10 personas, media la mitad, difícil 3 de cada 10. Ninguna regalada ni imposible. Público: Latinoamérica, de 25 a 70 años, la mayoría cerca de 35.
- Tipos: múltiple, V/F, ordenar, varias correctas, emparejar, abierta, imagen, completar, numérica, relámpago, sonido, cadena, sigue cantando. Más los mini juegos.
- Ordenar y emparejar se muestran desordenados. Respuesta muestra el orden correcto.
- Sonido y canción: botón abre búsqueda de YouTube ya escrita; host pega enlace y suena en la app. Letra solo en "Llena la letra": un verso corto por reto. El banco usa solo canciones de dominio público.
- Primero se ve la categoría. Botón "Revelar pregunta" muestra el resto.
- Pista: 1 o 2 frases completas, sin la respuesta. Sale bajo la pregunta y en TV.
- Respuesta: al pasar el cursor por el botón la ve solo el host. Clic la muestra a todos.
- Sin clave de IA: banco de reserva. No repetir las últimas 100. Host puede escribir preguntas.

## Mini juegos
Fiesta tipo Bamboozled: pasan cosas, no solo preguntas. Lista y reglas en `js/games.js`.
- Por turnos (audífonos locos, mímica, palabra prohibida, tararea, imitador, dibujo a ciegas, tres en diez): juega un equipo, rota solo, el host puede cambiar equipo y jugador antes de arrancar. Reloj, varios retos, 1 punto por logrado. El reto secreto lo ven solo el host y el celular de quien actúa, y solo con el reloj andando. Al terminar, todos ven la lista.
- Para todos con timbre: descifra los emojis, llena la letra, reto en vivo (host da la palabra al ganador).
- Sorpresas: entre preguntas, 1 de cada 3 veces pasa algo (doble, cartas para todos, rayo, puntos gratis, estatua, dado, impuesto al líder, trueque de cartas). Host las apaga con un botón.

- El precio es correcto: artículo o servicio de Medellín, precio en COP. Cada jugador lo escribe en su celular; gana el más cercano sin pasarse, y si todos se pasan, el más cercano. Nadie ve precios ajenos hasta cerrar. El host puede corregir el precio real y anotar por equipos sin celular.

## Mini juegos de grupo (`js/grupo.js`, estado `S.mj`)
- Más probable: todos votan por alguien; suma 1 cada voto con la mayoría (mínimo 2 iguales).
- Dos verdades y una mentira: un jugador escribe y marca la mentira; votan los rivales; 1 punto por engañado.
- La bomba: turnos alternados por equipo, mecha secreta de 20 a 55 s; quien la tiene al explotar resta el valor de la dificultad.
- Telepatía: una pareja por equipo escribe 3 palabras; 1 punto por coincidencia, sin contar tildes ni plural.
- 100 personas dijeron: tablero tapado, el host toca lo que digan; a los 3 fallos el equipo siguiente roba con un intento; gana 1 punto por respuesta destapada.
- `vista()` tapa votos, mentira, palabras, tablero y mecha hasta revelar.

## Preguntas de imagen
- `conImagen()`: ninguna entra al juego sin su foto cargada. La foto sale del artículo exacto de Wikipedia y Gemini la mira para confirmar que corresponde; si no hay, no corresponde o no se pudo revisar, se cambia por una de la reserva (22 revisadas a mano) y sin internet por una de selección múltiple.

## Misiones y ganador
- Cada jugador puede tener misiones sin límite (`p.mis` es lista). El host las da directo desde la ventana de dar carta (+ del jugador o equipo): una elegida o varias al azar, a uno o a todos.
- Revelada sin ganador por timbre, el host toca quién la ganó (`award`); suma una vez por pregunta.

## Fila de preguntas
- El host ve lo que viene, lo reordena (`qMove`) o lo saca (`qDel`), y agrega más mientras se juega. Nunca llega a TV ni celulares.

## Rescate
- A las 2 erradas acumuladas de un equipo (no tienen que ser seguidas), el host recibe un mini juego de un solo equipo (susurro, mímica, tabú, tararea, imita, dibujo, tres) para aprobar, cambiar o descartar. Aprobado, sale después de la pregunta actual y juega ese equipo; la cuenta vuelve a 0.
- Esos juegos ya no salen en "Mezcla de todo" ni en "Solo mini juegos"; el host puede elegirlos por nombre.

## Aprobación del host
- Sorpresas, misiones, carta por 2 aciertos y carta por múltiplo de 5 no se aplican solas: quedan en `S.props` y solo las ve el host. Las aprueba eligiendo a quién, las cambia por otra o las descarta. Hasta entonces no salen en TV ni celulares.

## Misiones secretas
- El host las agrega, edita y borra en Ajustes, Misiones. Se guardan en su navegador (`tol_misiones`).
- Se ganan acertando una pregunta en Difícil, con Contrato Secreto, con la sorpresa Mensajero nocturno o de mano del host. Una a la vez por jugador. Lista en `js/games.js`.
- Unas las cuenta el motor; otras las reclama el jugador y las juzga el host. Cumplida: suma puntos y se anuncia. Si la cuenta: la pierde y su equipo pierde 2 puntos, lo marca el host.
- Solo las ven su dueño y el host.

- Cartas trampa: misión con `k: 'trampa'`. Su dueño la activa desde el celular tocando al rival que cayó; el host confirma y el equipo de ese rival pierde los puntos.

## Campeones
- En cada equipo responden todos o una persona. Un toque la elige, otro toque vuelve a todos. Sirve en preguntas, mini juegos y precio, y se queda para las siguientes. El duelo la cambia solo por una pregunta. Si el campeón sale, responde todo su equipo.

## TV
- Ajustes, TV: el host apaga por separado QR, equipos, cartas activas, campeones, opciones, reloj, anuncios, valor, conexión y velas (`S.tvOff`, se guarda en su navegador). En la sala de espera el QR siempre sale; sin conexión, el aviso siempre sale.
- Velas flotando y cielo (`img/cielo.webp`, hecho con `tools/cielo.py`) viven en `#ambiente`.

## Estadísticas
Botón en la barra del host y al final. Por jugador: puntos, aciertos, fallos, puntería, racha, rapidez de timbre, cartas y misiones. Datos curiosos también en la TV al final. Se calculan en `js/stats.js` del historial.

## Carga
Mientras la IA crea retos sale un aviso flotante que no bloquea nada.

## Timbre
- Host elige participantes y habilita. Solo ellos ven un botón rojo grande: gema de rubí en aro de bronce, realista.
- Primero en tocar tiene la palabra. Host y TV muestran nombre y equipo con brillo.
- Empate: Timbre VIP gana si toca hasta medio segundo después del primero.
- No vence solo. Se reinicia al pasar de pregunta. Si falla, los otros equipos pueden robar.

## Puntos
- Fácil 1, media 2, difícil 3. Botones + y − por equipo. TV anima quién ganó puntos.
- Cada 2 aciertos de un jugador: carta de guerrero. Al cruzar múltiplos de 5: líder único recibe carta problema, si no lidera recibe carta bendita. Cuenta con aciertos, relámpago y cartas de puntos; el ajuste manual del host no.

## Cartas
- Tipos: carta problema, carta bendita, guerrero, dado. No llamarlas maldición ni bendición. Manos de equipo y de jugador, máximo 10.
- Al dar o usar una carta, desaparece o aparece al instante en host y celular, sin abrir ni cerrar nada.
- Celular: carta nueva sale a pantalla completa. Tocar carta muestra detalle y "Usar carta".
- Usarla ejecuta su efecto de verdad (lista en `ACTIONS`). Si no puede aplicarse, vuelve a la mano. Decreto del Dragón lleva la cuenta de aciertos y anuncia quién gana la ronda.
- Carta usada contra una persona es secreta: se enteran solo quien la usa, el host y esa persona. La TV no muestra carta, dado ni efecto. Contra un equipo sí es pública.
- Cartas marcadas secretas: no se pueden revelar (si lo hace, el host se la quita), no salen en la TV y no firman. Se marcan en el editor.
- Con objetivo: jugador y host pueden elegir; el primero decide.
- Editor: icono, nombre, texto, acción, objetivo (equipo, jugador, ambos), duración en preguntas o minutos, fija o por D20.
- IA lee solo cartas sin acción, una vez, y guarda el resultado.

## Efectos activos
- Host ve "X sufre Y" o "X tiene a favor Y", quién la envió y cuánto falta. Puede quitarlos o cambiar duración.
- Afectado: carta a pantalla completa (qué hacer, cuánto dura, quién la envió), luego chip tocable arriba.
- Quien la envió ve cuánto le queda. TV la muestra bajo el marcador del equipo.
- Bajan por pregunta o por reloj y avisan al terminar.

## D20
- Lo lanza host, equipo o jugador elegido desde su celular. TV muestra la animación y el resultado, y la quita al cerrar.
- Tirada libre: 15 a 20 carta bendita, 10 a 14 carta de dado, 1 a 9 carta problema.

## Registro
Campana con contador. Guarda todo lo ocurrido, con hora y desplazamiento, sin borrar. Historial de preguntas oculto hasta tocar su botón.

## Conexión
Estado siempre visible. Si Firebase bloquea, la app dice la causa y cómo arreglarla. Reconecta sola. TV en el mismo navegador funciona sin Firebase.

## Estandartes
- Salen de los GIF originales con `python tools/estandartes.py CARPETA`: una hoja de 54 cuadros por color y `css/estandartes.css`. El número copia el movimiento medido en la tela, con el mismo reloj; `put()` conserva la fase al repintar.

## Aciertos en la TV y versión
- 100 personas dijeron: cada acierto o fallo sale en grande 2 s en la TV y queda en el tablero.
- `publicView().ver`: TV y celulares con versión anterior bajan los archivos y recargan solos (`alDia`).
- Cada archivo se pide con `?v=VER` (import map en `index.html`). Si la caché mezcla versiones, `refresca()` baja todo y recarga, una vez por minuto como máximo.
