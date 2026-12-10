# **API: Sistema de gestión de circuitos de pádel**

Lista las 48 operaciones que ofrece el servidor. El detalle de los datos que recibe y devuelve cada una está en el archivo openapi.yaml, en esta misma carpeta. Ese archivo es la fuente para el desarrollo.

## **1\. Convenciones**

> * Todas las direcciones empiezan con /api/v1. Los datos viajan en formato JSON.  
> * Las fechas llevan zona horaria, por ejemplo 2026-12-12T19:00:00-03:00.  
> * Las categorías son números: 1 es la más alta (1ra) y 8 la más baja (8va).  
> * El dueño envía su credencial en cada llamada. Las páginas públicas no la necesitan.  
> * Si un dato pertenece a otro dueño, la API responde que no existe.  
> * Los avisos, como partidos superpuestos, no impiden la operación.  
> * Las listas largas se piden por página, con page y pageSize.  
> * Las consultas públicas pueden mostrar datos de hasta 30 segundos antes (ADR-15).

## **2\. Operaciones**

### **2.1 Cuentas**

| Operación | Qué hace | Requisitos |
| :---- | :---- | :---- |
| POST /auth/registro | Crea la cuenta del dueño e inicia la sesión. | RF-01, RF-29 |
| POST /auth/login | Inicia la sesión. | RF-01 |
| POST /auth/refresh | Renueva la credencial con la cookie. | RF-01 |
| POST /auth/logout | Cierra la sesión. | RF-01 |
| POST /auth/recuperar | Envía el mail para recuperar la contraseña. Responde igual si el mail no existe. | RF-01 |
| POST /auth/restablecer | Guarda la contraseña nueva y cierra las demás sesiones. | RF-01 |
| POST /demo | Crea una cuenta de demostración con datos de ejemplo e inicia la sesión. | Demo |

> **Demo (7 de diciembre de 2026):**
>
> * POST /demo es pública, sin cuerpo. Responde 201 con la sesión, igual que el login, y deja la cookie de renovación. Con más de 5 pedidos por hora del mismo visitante responde 429 DEMASIADAS\_PETICIONES.
> * La cuenta trae 2 complejos de 4 canchas, unos 130 jugadores y jugadoras, y 3 circuitos con un torneo finalizado, uno en juego y uno con la inscripción abierta.
> * `usuario.demoHasta` indica cuándo se borra la cuenta: 24 horas después de crearla. Las cuentas reales lo tienen en `null`. Cada POST /demo borra antes las demos vencidas.
> * Las demos no aparecen en GET /admin/duenos.

### **2.2 Administración**

| Operación | Qué hace | Requisitos |
| :---- | :---- | :---- |
| GET /admin/duenos | Lista las cuentas de los dueños. | RF-29 |
| PUT /admin/duenos/{id}/suspension | Suspende o reactiva una cuenta. Al suspenderla, cierra sus sesiones y sus inscripciones abiertas. | RF-29 |

### **2.3 Circuitos, complejos y canchas**

| Operación | Qué hace | Requisitos |
| :---- | :---- | :---- |
| GET /circuitos | Lista los circuitos del dueño. | RF-02 |
| POST /circuitos | Crea un circuito. | RF-02, RF-03 |
| PATCH /circuitos/{id} | Cambia el nombre. | RF-02 |
| GET /circuitos/{id}/ranking | Muestra el ranking del circuito en un año. | RF-03, RF-28 |
| GET /circuitos/{id}/ranking/{jugadorId} | Muestra los torneos del año en los que el jugador sumó puntos en el circuito. | RF-03, RF-28 |
| GET /complejos | Lista los complejos del dueño, con sus canchas. | RF-04, RF-05 |
| POST /complejos | Crea un complejo. | RF-04 |
| PATCH /complejos/{id} | Cambia el nombre y la dirección. | RF-04 |
| POST /complejos/{id}/canchas | Agrega una cancha al complejo. | RF-05 |

### **2.4 Jugadores**

| Operación | Qué hace | Requisitos |
| :---- | :---- | :---- |
| GET /jugadores | Busca en el listado del dueño por nombre, apellido o DNI. | RF-21 |
| PATCH /jugadores/{id} | Corrige los datos del jugador. Si cambia la categoría, lo guarda en el historial. | RF-22 |
| GET /jugadores/{id}/categorias | Muestra el historial de categorías. | RF-22 |

### **2.5 Torneos**

| Operación | Qué hace | Requisitos |
| :---- | :---- | :---- |
| GET /torneos | Lista los torneos del dueño. | RF-06, RF-35 |
| POST /torneos | Crea el torneo en borrador, con el tipo de su circuito. Avisa si los turnos no alcanzan. | RF-06, RF-07, RF-08, RF-31, RF-32 |
| GET /torneos/{id} | Muestra un torneo. | RF-35 |
| PATCH /torneos/{id} | Cambia los datos del torneo. El circuito, solo en borrador, y el torneo toma su tipo. El resto, hasta que empieza. El cupo no puede quedar por debajo de las parejas confirmadas. | RF-07, RF-08, RF-31, RF-32 |
| PUT /torneos/{id}/banner | Sube o cambia el banner. Es una imagen JPEG de hasta 500 KB. | RF-36 |
| DELETE /torneos/{id}/banner | Quita el banner. | RF-36 |
| POST /torneos/{id}/abrir-inscripcion | Abre la inscripción y crea el link público. También la reabre, con otra fecha de cierre, y en ese caso borra el fixture. | RF-09, RF-31, RF-35 |
| POST /torneos/{id}/cerrar-inscripcion | Cierra la inscripción antes de la fecha. | RF-31, RF-35 |
| POST /torneos/{id}/iniciar | Pasa el torneo a "en juego". Necesita el fixture armado con todas las parejas confirmadas. | RF-35 |
| POST /torneos/{id}/finalizar | El dueño confirma el cierre. Necesita todos los resultados. Suma los puntos al ranking. | RF-26, RF-35 |
| POST /torneos/{id}/cancelar | Cancela el torneo. Nadie suma puntos. | RF-35 |

> **Precisiones de P-05 (5 de diciembre de 2026):**
>
> * La fecha de cierre de la inscripción se cambia con PATCH solo en borrador o con la inscripción abierta. Con la inscripción cerrada, se cambia reabriéndola con POST /torneos/{id}/abrir-inscripcion, para no saltear los cambios de estado.
> * La fecha de cierre tiene que ser futura al crear el torneo, al cambiarla y al abrir la inscripción.
> * POST /torneos/{id}/abrir-inscripcion necesita un cuerpo, aunque sea `{}`.
> * Un banner rechazado (no es JPEG, pesa más de 500 KB o mide más de 1080 píxeles de ancho) responde 400 VALIDACION con el campo `banner`.

### **2.6 Inscriptos y pagos**

| Operación | Qué hace | Requisitos |
| :---- | :---- | :---- |
| GET /torneos/{id}/parejas | Lista las parejas por orden de inscripción, con el teléfono de cada jugador, la confirmación y los pagos. | RF-19, RF-30 |
| POST /torneos/{id}/parejas | Inscribe una pareja y la deja confirmada. Con el cupo completo, queda anotada al final de la lista. | RF-10, RF-15, RF-17 |
| DELETE /parejas/{id} | Da de baja una pareja. Si ya jugó, o si el torneo empezó, pierde por W.O. los partidos que le quedan. Si no, libera el lugar y, si había fixture, hay que volver a armarlo. | RF-18, RF-30 |
| POST /parejas/{id}/reemplazo | Pone otra pareja en el lugar de una que todavía no jugó. | RF-17, RF-18 |
| PUT /parejas/{id}/confirmacion | Marca o desmarca una pareja como confirmada, hasta que empieza el torneo. Si había fixture, hay que volver a armarlo. | RF-08, RF-16, RF-30 |
| PUT /parejas/{id}/jugadores/{jugadorId}/pago | Marca si un jugador pagó. | RF-20 |

> **Precisiones de P-08 (6 de diciembre de 2026):**
>
> * GET /jugadores: cada palabra de `buscar` tiene que aparecer en el nombre o el apellido (sin distinguir mayúsculas), o ser el comienzo del DNI. La lista va por apellido y nombre.
> * PATCH /jugadores/{id} no cambia el DNI. Solo un cambio real de categoría se guarda en el historial.
> * GET /jugadores/{id}/categorias va del cambio más reciente al más viejo. `cambiadaPor` es el nombre y el apellido de quien lo hizo.
> * POST /torneos/{id}/parejas se puede usar hasta que empieza el torneo, aunque la inscripción esté cerrada. Después responde 409 ESTADO\_INVALIDO. Un `jugadorId` que no está en el listado del dueño responde 404 NO\_ENCONTRADO en el campo `jugadores.N.jugadorId`. Los demás errores van en los mismos campos que la inscripción pública.
> * DELETE /parejas/{id} por ahora funciona solo antes de que empiece el torneo: la pareja queda ANULADA y deja de figurar en la lista. Repetirla responde 204 igual. Con el torneo empezado responde 409 ESTADO\_INVALIDO hasta que P-11 agregue la baja con W.O.
> * PUT /parejas/{id}/jugadores/{jugadorId}/pago responde 404 NO\_ENCONTRADO si el jugador no es de esa pareja.
> * POST /torneos/{id}/cancelar no necesita cuerpo. Las parejas quedan como estaban.
> * GET /admin/duenos lista solo las cuentas de dueños, por apellido y nombre. PUT /admin/duenos/{id}/suspension con el id del administrador responde 404 NO\_ENCONTRADO.
> * Suspender (`suspendida: true`) borra las sesiones del dueño y pasa sus torneos con la inscripción abierta a "inscripción cerrada". La credencial que ya tenía sigue valiendo hasta que vence, 15 minutos como máximo (ADR-08). Repetirlo conserva la fecha de la primera suspensión.
> * Reactivar es el mismo PUT con `suspendida: false`. Las inscripciones siguen cerradas: el dueño las vuelve a abrir.

### **2.7 Fixture y resultados**

| Operación | Qué hace | Requisitos |
| :---- | :---- | :---- |
| POST /torneos/{id}/fixture | Arma, o vuelve a armar, las zonas, la llave y los horarios. Reparte las canchas entre todos los torneos que las comparten. Solo antes de que empiece el torneo. | RF-23, RF-24, RF-32, RF-33, RF-37, RF-39 |
| GET /torneos/{id}/fixture | Muestra las zonas, las posiciones y los partidos. | RF-23, RF-26 |
| POST /torneos/{id}/fixture/intercambio | Intercambia de zona dos parejas, antes de que empiece el torneo. | RF-34 |
| PATCH /partidos/{id} | Cambia la cancha o el horario. Avisa si se superpone con otro partido, aunque sea de otro torneo. | RF-34, RF-37 |
| PUT /partidos/{id}/resultado | Carga o corrige un resultado. Actualiza las posiciones y la llave. Si la corrección borra resultados posteriores, pide confirmación. | RF-25, RF-26 |
| GET /agenda | Muestra los partidos de un complejo en un día, de todos los torneos, en una sola lista por horario y cancha. | RF-38 |

> **Precisiones de P-10 (6 de diciembre de 2026):**
>
> * GET /torneos/{id}/fixture sin fixture armado responde 200 con `zonas` y `partidos` vacíos. Las posiciones se ordenan por el número de sorteo mientras no haya resultados, y `clasifica` es null.
> * El Fixture suma tres campos: `desactualizado` (cambiaron las parejas confirmadas después de armarlo), `torneosAfectados` (en GET, a qué otros torneos les cambiarían los horarios al volver a armarlo; en POST, a cuáles les cambiaron) y `canchas` (las del torneo, para mover partidos). El Partido suma `origen1` y `origen2`, que dicen de dónde sale cada pareja mientras falta: "Ganador del partido 9", "Perdedor del partido 1", "1ro de zona A", "2do de zona C" o "Mejor 3ro (1)", según los puestos de la sección 4.5 de la SDD.
> * POST /torneos/{id}/fixture vuelve a sortear el torneo pedido y arma también los torneos del grupo que todavía no tienen fixture. Los avisos de la respuesta son los del cálculo de horarios. En GET se recalculan solo TURNOS\_INSUFICIENTES, FUERA\_DE\_SEDE y PARTIDOS\_SUPERPUESTOS.
> * Mientras se arma, se bloquean todos los torneos del dueño, siempre en el mismo orden.
> * El detalle de INSCRIPCIONES\_ABIERTAS y de FALTAN\_PAREJAS trae un elemento por torneo: `field` es el id del torneo y `message` lo nombra. Con el torneo pedido en borrador, en juego, finalizado o cancelado responde 409 ESTADO\_INVALIDO.
> * Las zonas se ordenan por los puntos del ranking (vista ranking) del circuito y el año de la última jornada. Mientras no haya torneos finalizados, todas suman 0 y decide el sorteo.
> * POST /torneos/{id}/fixture/intercambio responde 404 NO\_ENCONTRADO si una pareja no es del torneo, 400 VALIDACION si son la misma y 409 ESTADO\_INVALIDO si alguna no está en el fixture o el torneo ya empezó.
> * PATCH /partidos/{id} necesita `canchaId` o `inicio`. La cancha tiene que ser del torneo (si no, 400 VALIDACION en `canchaId`). Se puede usar hasta que el torneo finaliza o se cancela. Avisa PARTIDOS\_SUPERPUESTOS si queda a menos de 90 minutos de otro partido en la misma cancha o con algún jugador en común, aunque sea de otro torneo del dueño.
> * POST /torneos/{id}/iniciar responde 409 ESTADO\_INVALIDO sin fixture o con el fixture desactualizado.

> **Precisiones de P-11 (7 de diciembre de 2026):**
>
> * PUT /partidos/{id}/resultado: los games van desde la pareja 1. Normal manda solo `sets`; W.O. manda solo `ganador` (la pareja que se presentó) y se guarda 6-0 y 6-0; abandono manda `ganador` (la que no abandonó) y los sets jugados, con el que estaba en curso al final, y la API los completa según la sección 4.3 de la SDD. Un set inválido responde 400 VALIDACION en `sets.N`; una combinación inválida, en `sets`; W.O. o abandono sin ganador, en `ganador`. Responde el Fixture.
> * Se carga solo con el torneo en juego y con las dos parejas definidas; si no, 409 ESTADO\_INVALIDO. Repetir el mismo resultado no cambia nada.
> * RESULTADOS\_AFECTADOS trae un elemento por resultado que se borraría: `field` es el id del partido y `message`, por ejemplo "Partido 11 (final): 6-3 6-4". Repetir el pedido con `confirmarBorrado: true` borra solo esos y recalcula posiciones y llave.
> * Si al cargar un resultado se define quién juega un partido y algún jugador tiene otro a menos de 90 minutos (también de otro torneo) o la cancha está ocupada, el primer aviso de la respuesta es PARTIDOS\_SUPERPUESTOS con los números de esos partidos.
> * En el Fixture, `clasifica` vale true o false cuando la zona terminó (el 3ro, cuando terminaron todas). En la zona única queda vacío.
> * DELETE /parejas/{id} con el torneo en juego deja la pareja RETIRADA (sigue en la lista y en el cupo) y le carga W.O. en los partidos pendientes y en los que le toquen después; si se cruzan dos retiradas, gana la que figura primera. Una pareja anotada solo se anula. Con el torneo finalizado o cancelado responde 409 ESTADO\_INVALIDO.
> * POST /parejas/{id}/reemplazo recibe lo mismo que POST /torneos/{id}/parejas y responde 201 con la pareja nueva, confirmada, con el lugar en la lista, la zona y los partidos de la vieja, que queda ANULADA. Uno de los jugadores puede repetirse. La vieja tiene que estar confirmada y sin resultados (si no, 409 ESTADO\_INVALIDO), y el torneo, sin finalizar ni cancelar. La Pareja suma `jugo`: true si ya tiene algún resultado cargado.
> * POST /torneos/{id}/finalizar no necesita cuerpo. Si falta algún resultado responde 409 ESTADO\_INVALIDO con un elemento por partido (`field` es su id). Guarda en puntajes los puntos de cada jugador con el año de la última jornada (hora argentina); la pareja descalificada o que no jugó (solo perdió por W.O.) no suma.
> * GET /agenda: `fecha` es AAAA-MM-DD y abarca de las 6:00 de ese día a las 6:00 del siguiente, en hora argentina. Trae los partidos con horario en canchas del complejo, de todos los torneos del dueño salvo los cancelados, por horario, cancha y número. Un complejo de otro dueño responde 404 NO\_ENCONTRADO.

### **2.8 Páginas públicas**

| Operación | Qué hace | Requisitos |
| :---- | :---- | :---- |
| GET /publico/circuitos/{slug} | Muestra un circuito y sus torneos, sin los borradores. | RF-28, RF-27 |
| GET /publico/circuitos/{slug}/ranking | Muestra el ranking del circuito en un año. | RF-03, RF-28 |
| GET /publico/circuitos/{slug}/ranking/{jugadorId} | Muestra los torneos del año en los que el jugador sumó puntos en el circuito. | RF-03, RF-28 |
| GET /publico/torneos/{codigo} | Muestra el torneo, sus zonas y su llave. | RF-09, RF-27 |
| GET /publico/banners/{id} | Devuelve la imagen del banner. Cada imagen nueva tiene otra dirección. | RF-36 |
| POST /publico/torneos/{codigo}/buscar-jugador | Busca un DNI en el listado del dueño. Devuelve el nombre y la inicial del apellido. | RF-12 |
| POST /publico/torneos/{codigo}/parejas | Inscribe una pareja, que queda anotada y sin confirmar. | RF-10, RF-13, RF-15 |

> **Precisiones de P-06 (5 de diciembre de 2026):**
>
> * Las rutas públicas de un torneo en borrador responden 404 NO\_ENCONTRADO, igual que un código inexistente.
> * GET /publico/banners/{id} se sirve con caché inmutable de un año, porque cada imagen nueva tiene otro id.
> * POST buscar-jugador con un DNI que no está en el listado responde 404 NO\_ENCONTRADO con el detalle en el campo `dni`. Sin ese detalle, lo que no existe es el torneo.
> * POST parejas responde `listaDeEspera: true` si el cupo ya estaba completo.
> * POST parejas con "Ya jugué" y un DNI que no está en el listado responde 400 VALIDACION en el campo `jugadores.N.dni`.
> * Los detalles de los errores van en estos campos: DNI\_EN\_LISTADO en `jugadores.N.dni`; JUGADOR\_YA\_INSCRIPTO y NO\_CUMPLE\_REGLAS en `jugadores.N` si es un jugador, o en `jugadores` si es la pareja.

> **Precisiones de P-12 (7 de diciembre de 2026):**
>
> * GET /publico/circuitos/{slug}, GET /publico/circuitos/{slug}/ranking y GET /publico/torneos/{codigo} se sirven con `Cache-Control: public, max-age=0, s-maxage=30` (ADR-15).
> * GET /publico/torneos/{codigo} trae el fixture desde que el torneo está en juego, y `null` antes. En la consulta pública, `avisos`, `canchas` y `torneosAfectados` van vacíos y `desactualizado` es `false`.
> * GET /publico/circuitos/{slug}/ranking sin `anio` usa el año en curso. `aniosRanking` lista, de mayor a menor, los años con puntos.
> * Un circuito cuyo dueño está suspendido sigue visible (CU-17).

> **Precisiones del ranking por circuito (9 de diciembre de 2026):**
>
> * Cada circuito tiene un `tipo` (FEMENINO, MASCULINO o MIXTO) que se elige al crearlo y no cambia; sus torneos lo heredan. Circuito y CircuitoPublico lo devuelven.
> * Por eso el ranking de un circuito es uno solo por año. GET /circuitos/{id}/ranking (dueño) y GET /publico/circuitos/{slug}/ranking responden lo mismo: `{ anio, anios, filas }`. Sin `anio` usan el año en curso en Argentina; `anios` lista, de mayor a menor, los años con puntos; las filas van por puesto, apellido y nombre. Un circuito de otro dueño o inexistente responde 404 NO\_ENCONTRADO.
> * Cada fila trae `jugadorId` y `cambio`: se compara la categoría que el jugador tenía al finalizar su primer torneo del año en el circuito (reconstruida con el historial de categorías) con la de hoy. Si bajó el número, `{ sentido: "ASCENDIDO", categoria }`; si subió, `"DESCENDIDO"`; si es la misma, `null`.
> * GET .../ranking/{jugadorId}?anio= devuelve `{ anio, nombre, apellido, puntos, torneos }`: los torneos finalizados del circuito y el año donde sumó puntos, del más viejo al más nuevo, con `nombre`, `codigo`, `finalizadoEn`, `instancia` y `puntos`; `puntos` es la suma. Si el jugador no sumó puntos ese año en ese circuito responde 404 NO\_ENCONTRADO.
> * La versión pública se sirve con el mismo `Cache-Control` que el resto de /publico, y nunca lleva DNI ni teléfono (RNF-04).

> **Precisiones de P-13 (7 de diciembre de 2026):**
>
> * Todas las respuestas llevan `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`, `X-Frame-Options: DENY` y `Referrer-Policy: no-referrer`, y no llevan `X-Powered-By`.
> * Salvo las tres consultas públicas (s-maxage de 30 segundos) y los banners (inmutables), toda respuesta lleva `Cache-Control: private, no-store`, incluidas las que fijan la cookie de sesión.
> * Un `codigo` de torneo o un `slug` de circuito con formato imposible responde 404 NO\_ENCONTRADO, igual que uno inexistente.

### **2.9 Sistema**

| Operación | Qué hace | Requisitos |
| :---- | :---- | :---- |
| GET /salud | Indica que la API funciona, sin consultar la base. | RNF-01 |

RF-11 y RF-14 se resuelven en la pantalla y no necesitan una operación.

## **3\. Errores**

Todos los errores tienen el mismo formato: un código, un mensaje en español y el detalle de cada campo. Las pantallas usan el código para decidir qué mostrar.

| Código | Estado HTTP | Cuándo ocurre |
| :---- | :---- | :---- |
| VALIDACION | 400 | Hay datos que faltan o no son válidos. El detalle indica cuáles. |
| NO\_AUTENTICADO | 401 | Falta la sesión o venció. |
| CREDENCIALES\_INVALIDAS | 401 | El mail o la contraseña no son correctos. |
| SIN\_PERMISO | 403 | La operación es solo para el administrador general. |
| CUENTA\_SUSPENDIDA | 403 | El administrador general suspendió la cuenta. |
| NO\_ENCONTRADO | 404 | No existe, o pertenece a otro dueño. |
| EMAIL\_EN\_USO | 409 | Ya hay una cuenta con ese mail. |
| ESTADO\_INVALIDO | 409 | La operación no corresponde al estado actual del torneo, la pareja o el partido. |
| INSCRIPCION\_CERRADA | 409 | El torneo no tiene la inscripción abierta. |
| DNI\_EN\_LISTADO | 409 | El DNI de un jugador nuevo ya está en el listado. La pantalla ofrece seguir con "Ya jugué". |
| JUGADOR\_YA\_INSCRIPTO | 409 | El jugador ya está en otra pareja del torneo (RN-08). |
| NO\_CUMPLE\_REGLAS | 409 | La pareja no cumple las reglas de categoría o de sexo. El detalle indica la regla. |
| CUPO\_COMPLETO | 409 | El torneo ya tiene todas sus parejas confirmadas. Hay que dar de baja a una o subir el cupo. |
| FALTAN\_PAREJAS | 409 | Hay menos de 3 parejas confirmadas. El detalle indica en qué torneo. |
| INSCRIPCIONES\_ABIERTAS | 409 | Hay que cerrar antes la inscripción de otros torneos que comparten canchas. El detalle los enumera. |
| RESULTADOS\_AFECTADOS | 409 | La corrección borraría resultados posteriores. El detalle los enumera. |
| ENLACE\_VENCIDO | 410 | El enlace para recuperar la contraseña venció o ya se usó. |
| DEMASIADAS\_PETICIONES | 429 | Demasiados intentos. Hay que esperar. |
| ERROR\_INTERNO | 500 | Error inesperado. |

