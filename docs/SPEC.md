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
6. Host renombra y saca jugadores. Partida nueva borra a todos.

## Preguntas
- Tandas de 5 con Gemini. Categoría escrita vale solo para la primera; las otras 4, categorías distintas al azar.
- Dificultad por aciertos esperados: fácil 7 de cada 10 personas, media la mitad, difícil 3 de cada 10. Ninguna regalada ni imposible. Público: Latinoamérica, de 25 a 70 años, la mayoría cerca de 35.
- Tipos: múltiple, V/F, ordenar, varias correctas, emparejar, abierta, imagen, completar, numérica, relámpago, mímica, sonido, cadena, canción.
- Ordenar y emparejar se muestran desordenados. Respuesta muestra el orden correcto.
- Sonido y canción: botón abre búsqueda de YouTube ya escrita; host pega enlace y suena en la app. No escribir letras de canciones.
- Primero se ve la categoría. Botón "Revelar pregunta" muestra el resto.
- Pista: 1 o 2 frases completas, sin la respuesta. Sale bajo la pregunta y en TV.
- Respuesta: al pasar el cursor por el botón la ve solo el host. Clic la muestra a todos.
- Sin clave de IA: banco de reserva. No repetir las últimas 100. Host puede escribir preguntas.

## Timbre
- Host elige participantes y habilita. Solo ellos ven un botón rojo grande: gema de rubí en aro de bronce, realista.
- Primero en tocar tiene la palabra. Host y TV muestran nombre y equipo con brillo.
- Empate: Timbre VIP gana si toca hasta medio segundo después del primero.
- No vence solo. Se reinicia al pasar de pregunta. Si falla, los otros equipos pueden robar.

## Puntos
- Fácil 1, media 2, difícil 3. Botones + y − por equipo. TV anima quién ganó puntos.
- Cada 2 aciertos de un jugador: carta de guerrero. Al cruzar múltiplos de 5: líder único recibe maldición, si no lidera recibe bendición. Cuenta con aciertos, relámpago y cartas de puntos; el ajuste manual del host no.

## Cartas
- Tipos: maldición, bendición, guerrero, dado. Manos de equipo y de jugador, máximo 10.
- Al dar o usar una carta, desaparece o aparece al instante en host y celular, sin abrir ni cerrar nada.
- Celular: carta nueva sale a pantalla completa. Tocar carta muestra detalle y "Usar carta".
- Usarla ejecuta su efecto de verdad (lista en `ACTIONS`). Si no puede aplicarse, vuelve a la mano. Decreto del Dragón lleva la cuenta de aciertos y anuncia quién gana la ronda.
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
- Tirada libre: 15 a 20 bendición, 10 a 14 carta de dado, 1 a 9 maldición.

## Registro
Campana con contador. Guarda todo lo ocurrido, con hora y desplazamiento, sin borrar. Historial de preguntas oculto hasta tocar su botón.

## Conexión
Estado siempre visible. Si Firebase bloquea, la app dice la causa y cómo arreglarla. Reconecta sola. TV en el mismo navegador funciona sin Firebase.
