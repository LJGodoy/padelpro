# **Diseño visual: Sistema de gestión de circuitos de pádel**

Este documento define cómo se ve el sistema. El dueño del proyecto aprobó este aspecto, "La planilla del club", el 9 de diciembre de 2026; reemplaza al del 3 de diciembre (verde y fluo, letra Archivo). Quien programe las pantallas lo tiene que respetar.

La idea: el sistema se parece a lo que el pádel ya tiene —la planilla del torneo pegada en el corcho del club, el tablero de resultados, las líneas de la cancha—. Los números (resultados, posiciones, cupos, horarios) son los protagonistas y todo lo demás se ordena alrededor.

Los colores y las letras viven en `apps/web/src/index.css`; los componentes base en `apps/web/src/components`.

## **1\. Colores**

| Color | Nombre (clase) | Para qué se usa |
| :---- | :---- | :---- |
| \#F1EEE6 | Papel (`papel`) | Fondo de todas las pantallas |
| \#FBFAF6 | Hoja (`hoja`) | Tarjetas, franjas de encabezado, barras de navegación |
| \#FFFFFF | Blanco (`blanco`) | Fondo de los campos; texto sobre tinta o azul hondo |
| \#14161A | Tinta (`tinta`) | Texto, bordes de botones, set ganado, menú lateral |
| \#57534A | Tinta suave (`tinta-2`) | Aclaraciones, rótulos y datos secundarios |
| \#D9D3C5 / \#E8E3D6 | Regla (`regla`, `regla-2`) | Líneas de tablas, bordes de tarjetas y separadores internos |
| \#77726A | Borde (`borde`) | Borde de los campos |
| \#E4DFD3 | Apagado (`apagado`) | Botones desactivados y esqueletos de carga |
| \#1D47B3 | Azul cancha (`azul`) | Lo que está en juego, parejas que clasifican, categoría del circuito |
| \#0D2560 | Azul hondo (`hondo`) | Encabezados de las páginas públicas (portada, circuito, jugador) |
| \#DCF04A | Pelota (`pelota`) | Botón principal, pelota del ganador, dato a destacar sobre fondo oscuro |
| \#EDF6A9 | Pelota suave (`pelota-suave`) | Fondo de la fila de la pareja ganadora en el marcador |
| \#B5311A | Rojo (`rojo`) | Errores, acciones que borran datos y jugadores ascendidos o descendidos en el ranking |
| \#FF9B87 | Rojo claro (`rojo-claro`) | El mismo aviso de ascenso o descenso sobre fondo de tinta (podio del ranking) |

> * El amarillo pelota lleva siempre texto o borde de tinta encima, o va sobre tinta o azul hondo. Nunca es color de texto sobre papel.
> * Un estado nunca se indica solo con el color: siempre lleva texto y una marca (punto, cuadrado, línea punteada).

## **2\. Tipografía**

Dos familias gratuitas (SIL OFL), servidas desde el propio sistema:

* **Saira**, con eje de ancho, para títulos, números y rótulos. Utilidades: `titular` (condensada al 66 %, 820, mayúsculas), `cifra` (condensada al 78 %, números del mismo ancho) y `rotulo` (versalitas chicas, espaciadas).
* **Public Sans** para leer: texto común (15 px), aclaraciones (13 px), botones (16 px, 700).

| Texto | Cómo |
| :---- | :---- |
| Título de pantalla | `text-titulo titular` (40 px; 48 px en la computadora) |
| Título de tarjeta o sección grande | `titular` entre 22 y 28 px |
| Subtítulo | `text-subtitulo` (17 px, 700) |
| Rótulo (encabezado de tabla, sección, estado) | `rotulo` |
| Resultado, posición, cupo, horario | `cifra`, de 20 a 34 px, 800 para lo que gana |

## **3\. Estructura de las pantallas**

> * **Con cuenta:** en el celular, barra superior con la marca y "Salir", y barra de pestañas abajo (Circuitos, Ranking, Agenda, Complejos, Jugadores; Cuentas para el administrador). En la computadora, riel oscuro de tinta a la izquierda con el mismo menú. Lo resuelve `Marco`.
> * Cada pantalla usa `Pantalla`: franja clara con la miga (de dónde viene: "Copa Ribera 4ta / Torneos"), el título y, a la derecha, la acción principal. No se usan enlaces "Volver a…" sueltos.
> * Dentro de un torneo, pestañas debajo del título: Resumen, Inscriptos, Fixture.
> * Formularios con ancho angosto (`max-w-xl`); listas, tablas y fixture con ancho amplio (`max-w-6xl`) y en columnas cuando hay lugar.
> * **Públicas:** encabezado en azul hondo con las líneas de la cancha de fondo (`CanchaPlano`), la marca arriba, el nombre en `titular` grande y los datos clave en franjas tipo entrada (fecha, sede).

## **4\. Partidos**

> * Cada partido es un **marcador** (`Marcador`): una fila por pareja y una columna por set. El set lo marca en tinta quien lo ganó; la pareja ganadora va en negrita, con la pelota y con su fila en pelota suave.
> * Si el partido no se jugó, el horario grande y el día ocupan el lugar de los sets; la cancha (y el complejo, si el torneo usa varios) va al pie.
> * Arriba, a la izquierda, el número o la ronda ("Partido 3", "Final"); a la derecha, día, hora y cancha.
> * Las acciones del partido (Mover, Cargar resultado, Corregir) van como una franja al pie del marcador; "Cargar resultado" en amarillo pelota.
> * La tabla de una zona es una planilla: rótulos arriba con línea de tinta, posición en `cifra` grande, las parejas que clasifican con la posición en azul y una línea punteada de corte.
> * En la página pública del torneo, cada zona muestra su tabla y deja los partidos en un desplegable cerrado ("Partidos de la zona A"), para que la página sea corta.
> * La agenda muestra los partidos de un complejo en una sola lista por horario y cancha, sin marcador completo para que entren más.
> * En el celular, la llave muestra una ronda por vez.

## **5\. Botones y campos**

> * Los botones y los campos miden 50 px de alto, con esquinas de 6 px y borde de 1,5 px.
> * **Principal** (uno por pantalla como máximo): amarillo pelota, borde de tinta y una sombra dura de tinta abajo, que se hunde al tocarlo.
> * **Secundario:** sin relleno, borde de tinta. **Navegación** (lleva a otra pantalla): tinta con texto blanco. **Peligro:** rojo.
> * En encabezados y tarjetas se usan versiones compactas (40 px) y acciones en franja al pie de la tarjeta.
> * Los estados de un torneo usan `Estado`: rótulo con su marca (punto amarillo para inscripción abierta, punto azul para en juego, cuadrado vacío para finalizado, línea punteada para borrador, cuadrado rojo para cancelado).
> * Al moverse con el teclado, el elemento elegido se marca con un anillo amarillo y tinta.
> * Los enlaces y botones de texto miden al menos 44 px de alto en el celular.
