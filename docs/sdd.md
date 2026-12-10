# **SDD: Sistema de gestión de circuitos de pádel**

Este documento es el plan para que una IA programe el sistema. Divide el trabajo en 13 partes ordenadas y detalla cómo se calculan las reglas de competencia. No repite los otros documentos: indica qué leer de cada uno.

## **1\. Cómo se usa**

> 1. Se programa una parte por vez, en el orden de la sección 5\.  
> 2. Antes de empezar una parte, la IA lee su ficha y todo lo que la ficha cita.  
> 3. Al terminar, comprueba las pruebas de la ficha y la Definition of Done, y le informa al dueño del proyecto qué hizo y qué no pudo comprobar.  
> 4. Recién entonces pasa a la parte siguiente.

Para pedir una parte alcanza con escribir: "Programá la parte P-04 del SDD".

| Documento | Para qué se consulta |
| :---- | :---- |
| [Relevamiento v2](https://docs.google.com/document/d/1aVhprDe6KgZr6Ssc965cJ4rQKD2FkqRsaG4hyqxnfcU/edit) | Reglas de negocio (RN) y reglas de competencia |
| [PRD](https://docs.google.com/document/d/1AiqXs2NKLaQWnzX-e_eN1FFb3tdrjxkEfFGn6U9UrtQ/edit) | Requisitos (RF, RNF) y sus criterios de aceptación |
| [Arquitectura y tecnologías](https://docs.google.com/document/d/15ukwfPoCanjP2yMG1-lOhP1yQyy1i1oWtaS1E59iSIg/edit) | Decisiones técnicas (ADR) |
| [Modelo de datos](https://docs.google.com/document/d/1xcglbOHuXW-L-sH91DxSV4wKx29v9r7z4chsxnF2mH0/edit) | Tablas, estados y script de la base |
| [API](https://docs.google.com/document/d/1PLXoLC_mLsZnjS9lyO7KPAziv4UTmpruJH-e78BgJxE/edit) y [openapi.yaml](https://drive.google.com/file/d/1jF1L9e12q94yUJHBjjYL4IyN0--e9U7A/view) | Operaciones, datos y errores |
| [Casos de uso](https://docs.google.com/document/d/1DW5H_k4gM6s7iMJ1WG8sOEvpNGBB290KYEVgul2I1tQ/edit) | Pasos de cada situación (CU) y diagramas |
| [Estándares de código](https://docs.google.com/document/d/1n7CE4RNYkz55ILdU5dH8rT9744wq8lQ8Q87EfI5fWUM/edit) | Reglas para programar (EC) y Definition of Done |
| [Diseño visual](https://docs.google.com/document/d/1kUKm3tR4_2Fln4SW1zcLJlAnp-YVnTuKTSFE8ue4T1k/edit) | Colores, tipografía y pantallas de ejemplo |

Si dos documentos se contradicen, se aplica la regla EC-03. Para las reglas de negocio y de competencia vale el relevamiento.

## **2\. Pantallas**

| Dirección | Qué muestra | Parte |
| :---- | :---- | :---- |
| / | Presentación del sistema, con acceso para dueños | P-03 |
| /ingresar, /registro, /recuperar, /restablecer | Acceso del dueño y del administrador general | P-03 |
| /panel | Circuitos del dueño | P-04 |
| /complejos | Complejos y canchas | P-04 |
| /circuitos/:id | Torneos de un circuito y acceso a su página pública | P-05 |
| /torneos/nuevo | Creación de un torneo | P-05 |
| /torneos/:id | Datos del torneo, estado y link para compartir | P-05 |
| /torneos/:id/inscriptos | Parejas en orden de inscripción, con teléfonos, confirmación y pagos | P-07 |
| /jugadores | Listado de jugadores del dueño | P-08 |
| /admin | Cuentas de los dueños | P-08 |
| /torneos/:id/fixture | Zonas, llave, horarios y resultados | P-10 y P-11 |
| /agenda | Partidos de un complejo en un día, de todos los torneos, por horario y cancha, con carga de resultados | P-11 |
| /t/:codigo | Página pública del torneo | P-06 y P-12 |
| /t/:codigo/inscripcion | Formulario de inscripción | P-06 |
| /c/:slug | Página pública del circuito, con sus torneos y rankings | P-12 |

## **3\. Valores fijos**

| Dato | Valor |
| :---- | :---- |
| Duración de la sesión | 15 minutos la credencial y 30 días la cookie que la renueva |
| Enlace para recuperar la contraseña | Vence en 1 hora y sirve una sola vez |
| Búsquedas por DNI | 10 cada 15 minutos por visitante |
| Inscripciones por el link | 10 por hora por visitante |
| Ingresos, registros y pedidos de recuperación | 10 cada 15 minutos por visitante |

**Variables de entorno de la API:** DATABASE\_URL (conexión compartida), DATABASE\_URL\_UNPOOLED (migraciones, nombre que crea Neon), JWT\_ACCESS\_SECRET, APP\_URL, GMAIL\_CLIENT\_ID, GMAIL\_CLIENT\_SECRET, GMAIL\_REFRESH\_TOKEN, MAIL\_FROM y SENTRY\_DSN. **De la web:** VITE\_SENTRY\_DSN.

## **4\. Reglas de competencia en detalle**

El relevamiento dice qué reglas valen. Esta sección dice cómo se calculan. Son funciones de apps/api/src/reglas, sin acceso a la base (ADR-12). La 4.1 se programa en P-06 y el resto, en P-09.

### **4.1 Elegibilidad**

Las categorías son números: 1 es la más alta y 8 la más baja. V es el valor del circuito.

> * **Sexo:** en un torneo femenino, las dos son mujeres. En uno mixto, son un hombre y una mujer. En uno masculino puede jugar cualquiera.  
> * **Categoría pura:** la categoría de cada jugador tiene que ser igual o mayor que V. En un torneo masculino, a las mujeres se les suman 2\.  
> * **Suma:** las dos categorías reales tienen que sumar V o más.

| Circuito | Torneo | Pareja | ¿Puede? |
| :---- | :---- | :---- | :---- |
| 7ma | Masculino | Hombre de 8va y hombre de 7ma | Sí |
| 7ma | Masculino | Hombre de 7ma y hombre de 6ta | No (RN-09) |
| 7ma | Masculino | Hombre de 7ma y mujer de 5ta | Sí (RN-05) |
| 7ma | Masculino | Hombre de 7ma y mujer de 4ta | No (RN-05) |
| 7ma | Mixto | Hombre de 7ma y mujer de 5ta | No (RN-10) |
| 7ma | Femenino | Mujer de 7ma y hombre de 7ma | No (RN-13) |
| Suma 9 | Masculino | Hombre de 6ta y hombre de 3ra | Sí |
| Suma 9 | Masculino | Hombre de 4ta y mujer de 4ta | No (RN-03 y RN-06) |

### **4.2 Zonas**

> 1. Al armar el fixture, cada pareja recibe un número de sorteo.  
> 2. Las parejas se ordenan por la suma de los puntos de sus dos jugadores en el ranking del circuito, para el tipo del torneo y el año de su último día de juego. Con los mismos puntos, o sin puntos, decide el sorteo. Por eso, en el primer torneo del año se sortean todas.  
> 3. Con 3 a 5 parejas hay una zona única. Con más, la cantidad de zonas es la de parejas dividida por 4, redondeada hacia arriba.  
> 4. Se reparten en serpentina: una vuelta de la A a la última y la siguiente al revés. En la cuarta vuelta se saltean las zonas de 3, que son las primeras.

| Parejas | Reparto, por orden de ranking |
| :---- | :---- |
| 6 | A: 1, 4, 5\. B: 2, 3, 6 |
| 7 | A: 1, 4, 5\. B: 2, 3, 6, 7 |
| 8 | A: 1, 4, 5, 8\. B: 2, 3, 6, 7 |
| 9 | A: 1, 6, 7\. B: 2, 5, 8\. C: 3, 4, 9 |
| 14 | A: 1, 8, 9\. B: 2, 7, 10\. C: 3, 6, 11, 14\. D: 4, 5, 12, 13 |

**Partidos de cada zona:**

> * De 4: 1 contra 4 y 2 contra 3\. Después, ganador contra ganador y perdedor contra perdedor.  
> * De 3: 1 contra 3, 2 contra 3 y 1 contra 2, en ese orden.  
> * Única de 4 o 5 parejas: todos contra todos, en rondas donde cada pareja juega una vez como máximo.

### **4.3 Resultados**

> * **Set válido:** 6-0 a 6-4, 7-5 o 7-6. Gana quien llega a 2 sets. No se aceptan sets de más.  
> * **W.O.:** se guarda 6-0 y 6-0.  
> * **Abandono:** en el set en curso, el rival sube a 6 games, o a 7 si quien abandona ya tenía 5 o 6\. Los sets que falten para que el rival gane se guardan 6-0. Ejemplo: quien abandona ganó el primer set 6-4 y perdía 2-3 el segundo. Su resultado queda 6-4, 2-6 y 0-6.

### **4.4 Posiciones**

> 1. Puntos: 2 por ganar, 1 por perder jugando (incluye el abandono) y 0 por perder por W.O.  
> 2. Con los mismos puntos: diferencia de sets, después diferencia de games y después games a favor.  
> 3. Si siguen empatadas exactamente dos parejas que jugaron entre sí, queda arriba la que ganó ese partido.  
> 4. Si el empate sigue, decide el número de sorteo.

Una pareja que pierde por W.O. su segundo partido de la zona, o uno posterior, queda descalificada y va última.  
Para comparar parejas de distintas zonas se usa el mismo orden, sin el punto 3\.

### **4.5 Llave**

Con una zona única no hay llave, y la cantidad de partidos es 3, 6 o 10, para 3, 4 o 5 parejas. En los demás casos:

| Parejas | Zonas | 1ros y 2dos | Terceros | Bye | Llave de | Partidos en total |
| :---- | :---- | :---- | :---- | :---- | :---- | :---- |
| 6 a 8 | 2 | 4 | 0 | 0 | 4 | 9 a 11 |
| 9 a 12 | 3 | 6 | 2 | 0 | 8 | 16 a 19 |
| 13 a 16 | 4 | 8 | 0 | 0 | 8 | 20 a 23 |
| 17 a 20 | 5 | 10 | 5 | 1 | 16 | 31 a 34 |
| 21 a 24 | 6 | 12 | 4 | 0 | 16 | 36 a 39 |
| 25 a 28 | 7 | 14 | 2 | 0 | 16 | 40 a 43 |
| 29 a 32 | 8 | 16 | 0 | 0 | 16 | 44 a 47 |
| 33 a 36 | 9 | 18 | 9 | 5 | 32 | 59 a 62 |
| 37 a 40 | 10 | 20 | 10 | 2 | 32 | 66 a 69 |
| 41 a 44 | 11 | 22 | 10 | 0 | 32 | 72 a 75 |
| 45 a 48 | 12 | 24 | 8 | 0 | 32 | 76 a 79 |
| 49 a 52 | 13 | 26 | 6 | 0 | 32 | 80 a 83 |
| 53 a 56 | 14 | 28 | 4 | 0 | 32 | 84 a 87 |
| 57 a 60 | 15 | 30 | 2 | 0 | 32 | 88 a 91 |
| 61 a 64 | 16 | 32 | 0 | 0 | 32 | 92 a 95 |

Cada clasificado recibe un puesto. En la primera ronda el puesto 1 juega con el último, el 2 con el anteúltimo, y así. Los cruces se ubican en este orden:

| Llave de | Cruces, de arriba hacia abajo |
| :---- | :---- |
| 4 | 1-4, 2-3 |
| 8 | 1-8, 4-5, 2-7, 3-6 |
| 16 | 1-16, 8-9, 4-13, 5-12, 2-15, 7-10, 3-14, 6-11 |
| 32 | 1-32, 16-17, 8-25, 9-24, 4-29, 13-20, 5-28, 12-21, 2-31, 15-18, 7-26, 10-23, 3-30, 14-19, 6-27, 11-22 |

Con Z zonas, cada puesto está atado a una zona desde que se arma el fixture. Las zonas se nombran A, B, C… en su orden, y como se arman con el ranking en serpentina, la A tiene al primer cabeza de serie:

> 1. El 1ro de cada zona ocupa el puesto de su orden: el de la A, el 1; el de la B, el 2, y así hasta Z.  
> 2. El 2do de cada zona ocupa un puesto fijo de Z+1 a 2Z. Por orden de zona, cada uno toma el primer puesto libre de la mitad opuesta a la del 1ro de su zona. Con 2 zonas: A2 en el 3 y B2 en el 4. Con 3: A2 en el 6, B2 en el 4 y C2 en el 5. Con 4: A2 en el 6, B2 en el 5, C2 en el 8 y D2 en el 7. Con 8: A2 en el 10, B2 en el 9, C2 en el 12, D2 en el 11, E2 en el 14, F2 en el 13, G2 en el 16 y H2 en el 15.  
> 3. Los mejores terceros, ordenados entre zonas, ocupan los puestos siguientes. Cada uno, del mejor al peor, toma el primer puesto libre donde no se cruza con alguien de su zona, siempre que los que faltan también puedan ubicarse.  
> 4. Si el rival de un puesto no existe, esa pareja pasa directo a la ronda siguiente (bye) y no se crea un partido. Con este orden, el bye le toca al 1ro de las primeras zonas.

Apenas termina una zona, su 1ro y su 2do aparecen en la llave, sin esperar a las demás. Los terceros se ubican al terminar todas. Mientras falta la pareja, el lugar dice de dónde sale: "1ro de zona A", "2do de zona C" o "Mejor 3ro (1)", "Mejor 3ro (2)"… para los lugares de los terceros en el orden de los puestos. Si el tercero que corresponde a un lugar se cruzaría con su zona, ese lugar lo toma el siguiente.

Este método se probó con todas las cantidades de 2 a 16 zonas y cualquier grupo de zonas cuyos terceros entran, y con 6 a 64 parejas y 400 resultados al azar cada una. Siempre se pudo armar la llave sin cruces entre parejas de la misma zona en la primera ronda.

### **4.6 Horarios**

> * **Turnos:** en cada jornada y cancha, uno cada 90 minutos desde el inicio, mientras termine dentro de la franja.  
> * **Orden:** primero las zonas de todos los torneos. La llave de cada uno empieza cuando terminan sus zonas, y cada partido va después de los dos que lo definen.  
> * **Límites:** una cancha o un jugador no puede tener dos partidos a la vez, aunque sean de torneos distintos. En las zonas de 4, la segunda ronda va después de la primera y se reserva para los ocho jugadores.  
> * **Torneos que se programan juntos:** los del mismo dueño que comparten alguna cancha en horarios que se superponen, en forma directa o a través de otro torneo. No cuentan los que están en borrador, finalizados o cancelados.  
> * **Inscripciones:** todos esos torneos tienen que tenerla cerrada. Si no, la API responde INSCRIPCIONES\_ABIERTAS.  
> * **Partidos fijos:** los de torneos en juego, o de torneos que no entran en el grupo, no se mueven. Ocupan su cancha y a sus jugadores.  
> * **Volver a armar:** se sortean de nuevo solo las zonas del torneo pedido, y se arman las de los que todavía no tienen. Los demás conservan las suyas, pero sus horarios se calculan otra vez.  
> * **Sedes:** una zona se juega entera en un mismo complejo. La zona única, en la sede principal. Las primeras rondas de la llave van en el complejo que tenga lugar y, a la misma hora, se prefiere la sede principal. Las semifinales y la final van en la sede principal. Si ahí no entran, van en otro complejo con el aviso FUERA\_DE\_SEDE.  
> * **Viajes:** si un jugador puede tener que cambiar de complejo entre dos partidos del mismo día, queda un turno libre en el medio. En la llave se controla contra todos los partidos que la definen.

Se calculan varias programaciones y se elige la que ubica más partidos. Si ubican los mismos, la que tiene menos semifinales y finales fuera de la sede principal y, después, la que tiene menos esperas:

> 1. **Seguida:** las zonas de los torneos se alternan, en proporción a cuántas tiene cada uno. Cada zona va en el primer momento en que puede jugar todas sus rondas en turnos consecutivos, en el complejo menos ocupado. Si no existe, sus partidos van en el primer turno posible.  
> 2. **Compacta:** los partidos de zona van en el primer turno posible, ronda por ronda y alternando los torneos.  
> 3. **Otros órdenes:** si quedó algún partido sin horario, o alguna semifinal o final fuera de la sede principal, se repite la primera hasta 100 veces, con las zonas en un orden al azar. En la mitad de los intentos, las zonas prefieren la sede principal.

En todas, los partidos de la llave van después, en el primer turno posible, empezando por las rondas más lejanas a la final.  
Hay espera cuando pasan más de 15 minutos entre dos partidos del mismo día de una pareja, o entre un partido de la llave y los de la ronda anterior que lo definen. En ese caso se avisa con PARTIDOS\_NO\_SEGUIDOS. Los partidos que no entran quedan sin horario, con el aviso TURNOS\_INSUFICIENTES.  
Ejemplo: 8 parejas, 2 canchas y una jornada desde las 9:00. La zona A juega a las 9:00 y 10:30, la B a las 12:00 y 13:30, las semifinales son a las 15:00 y la final, a las 16:30.

Este método se probó con 6 torneos de 32 parejas en 5 complejos de 6 canchas: los 282 partidos entraron en dos días de 10 turnos. También se probó con 700 combinaciones al azar de 1 a 8 torneos y 1 a 5 complejos, y ninguna cancha ni jugador de zona quedó con dos partidos a la vez. Cuando los partidos ocupaban hasta el 70% de los turnos, entraron todos en 267 de 287 casos, sin contar los torneos que no podían terminar en un solo día.

### **4.7 Correcciones y bajas**

> * **Corrección en una zona de 4:** si cambia quién juega la segunda ronda de esa zona, se borran los resultados de esa ronda.  
> * **Corrección con la llave sin resultados:** la llave se vuelve a armar.  
> * **Zona que termina después:** sus clasificados solo completan sus lugares vacíos; no es una corrección y no borra nada.  
> * **Corrección con resultados en la llave:** si clasifican las mismas parejas, los cruces no cambian. Si clasifican otras, la llave se arma de nuevo y se borran todos sus resultados.  
> * **Corrección en la llave:** si cambia el ganador, se borran los resultados de las rondas siguientes que dependían de él.  
> * Antes de borrar algo, la API responde RESULTADOS\_AFECTADOS con la lista y espera la confirmación del dueño.  
> * **Pareja retirada o descalificada:** pierde por W.O. sus partidos pendientes y los que le toquen después. Si se cruzan dos, avanza la que figura primera en el partido.

### **4.8 Puntos del ranking**

| Instancia | Puntos |
| :---- | :---- |
| Campeón | 1000 |
| Finalista | 800 |
| Semifinal | 600 |
| Cuartos de final | 400 |
| Octavos de final | 200 |
| 16avos de final | 150 |
| Eliminado en la zona | 100 |

> * Cada jugador recibe los puntos de la instancia en la que perdió su pareja.  
> * En una zona única, el 1ro es campeón, el 2do es finalista y el resto suma 100\.  
> * No suma nada la pareja descalificada en la zona, ni la que no jugó ningún partido.

## **5\. Partes**

| Parte | Nombre | Necesita |
| :---- | :---- | :---- |
| P-01 | Base del proyecto | Ninguna |
| P-02 | Publicación | P-01 |
| P-03 | Cuentas | P-02 |
| P-04 | Circuitos, complejos y canchas | P-03 |
| P-05 | Torneos | P-04 |
| P-06 | Inscripción pública | P-05 |
| P-07 | Inscriptos, confirmación y cupo | P-06 |
| P-08 | Jugadores, inscriptos y administración | P-07 |
| P-09 | Reglas de competencia | P-01 |
| P-10 | Fixture | P-08 y P-09 |
| P-11 | Resultados y cierre | P-10 |
| P-12 | Consulta pública | P-11 |
| P-13 | Revisión final | P-12 |

### **P-01 Base del proyecto**

Deja el repositorio listo para programar, con el diseño visual aplicado.

| Qué leer | Detalle |
| :---- | :---- |
| Requisitos y reglas | RNF-01, RNF-02 |
| Operaciones | GET /salud |

**Qué incluye:**

> * Repositorio pnpm con la estructura y las revisiones automáticas de los estándares.  
> * Carpeta docs con una copia de todos los documentos y de openapi.yaml.  
> * Base local con Docker y primera migración, creada a partir del script del modelo de datos.  
> * Partes comunes de la API: validación, formato de errores, fechas y límite de intentos.  
> * Componentes comunes de las pantallas: botón, campo, diálogo y los cuatro estados de carga.  
> * Colores, tipografía y dibujos del documento de diseño visual, aplicados a esos componentes.

**Pruebas propias de esta parte:**

> * pnpm verify pasa en una instalación nueva.  
> * La base creada por la migración impide todo lo que enumera la sección 5 del modelo de datos.

### **P-02 Publicación**

Publica el sistema vacío, para descubrir temprano cualquier problema.

| Qué leer | Detalle |
| :---- | :---- |
| Requisitos y reglas | RNF-01 |

**Qué incluye:**

> * Dos proyectos en Vercel (web y API) y la base en Neon, en la misma región.  
> * La web reenvía /api/v1 a la API.  
> * Las migraciones se aplican al publicar en producción.  
> * Sentry en la web y en la API.  
> * El dueño del proyecto crea las cuentas y carga las claves. La IA le indica cada paso.

**Pruebas propias de esta parte:**

> * GET /api/v1/salud responde desde la dirección pública de la web.  
> * Un error de prueba llega a Sentry sin datos personales.

### **P-03 Cuentas**

El dueño se registra, ingresa y recupera su contraseña.

> **Desvío (5 de diciembre de 2026):** por decisión del dueño del proyecto, la recuperación de contraseña (POST /auth/recuperar, POST /auth/restablecer, el envío con Gmail y sus pantallas) queda fuera de esta entrega hasta que exista la cuenta de Gmail del sistema. El código terminado y probado está en la rama `p-03-recuperacion`.

| Qué leer | Detalle |
| :---- | :---- |
| Requisitos y reglas | RF-01, RF-29 |
| Casos de uso | CU-01 |
| Tablas | usuarios, sesiones, tokens\_recuperacion, intentos |
| Operaciones | POST /auth/registro, POST /auth/login, POST /auth/refresh, POST /auth/logout, POST /auth/recuperar, POST /auth/restablecer |

**Qué incluye:**

> * Envío de mails con Gmail, separado del resto del código.  
> * Comando para crear la cuenta del administrador general.  
> * Sesión disponible para que las partes siguientes filtren los datos por dueño.

**Pruebas propias de esta parte:**

> * Una cuenta suspendida no puede ingresar ni renovar su sesión.  
> * Pedir la recuperación responde igual exista o no el mail.  
> * Una cookie de renovación ya usada no sirve otra vez.

### **P-04 Circuitos, complejos y canchas**

El dueño carga lo necesario para crear un torneo.

| Qué leer | Detalle |
| :---- | :---- |
| Requisitos y reglas | RF-02, RF-03, RF-04, RF-05, RN-01, RN-02 |
| Casos de uso | CU-02, CU-03 |
| Tablas | circuitos, complejos, canchas |
| Operaciones | GET /circuitos, POST /circuitos, PATCH /circuitos/{id}, GET /complejos, POST /complejos, PATCH /complejos/{id}, POST /complejos/{id}/canchas |

**Qué incluye:**

> * La dirección pública del circuito se arma con su nombre. Si ya existe, se le agrega un número. No cambia al editar el nombre.

**Pruebas propias de esta parte:**

> * Un dueño no ve ni modifica circuitos, complejos ni canchas de otro.  
> * No se acepta una categoría pura fuera de 1 a 8 ni una suma fuera de 2 a 16\.

### **P-05 Torneos**

El dueño crea un torneo y abre la inscripción.

| Qué leer | Detalle |
| :---- | :---- |
| Requisitos y reglas | RF-06, RF-07, RF-08, RF-09, RF-31, RF-32, RF-35, RF-36, RF-37, RN-04 |
| Casos de uso | CU-05 |
| Tablas | torneos, torneo\_canchas, jornadas, banners |
| Operaciones | GET /torneos, POST /torneos, GET /torneos/{id}, PATCH /torneos/{id}, PUT /torneos/{id}/banner, DELETE /torneos/{id}/banner, POST /torneos/{id}/abrir-inscripcion |

**Qué incluye:**

> * Los cambios de estado se controlan en un solo lugar, según el diagrama de los casos de uso.  
> * El link público usa un código al azar que no se puede adivinar.  
> * El navegador achica el banner a 1080 píxeles de ancho y lo convierte a JPEG de hasta 500 KB antes de subirlo. La API rechaza cualquier otra cosa (ADR-16).  
> * Para avisar si alcanzan los turnos, se compara el cupo con la cantidad de partidos de la sección 4.5. Si otros torneos, también en borrador, usan esas canchas en los mismos horarios, se suman los partidos de todos y cada turno se cuenta una vez.

**Pruebas propias de esta parte:**

> * Cada cambio de estado no permitido responde ESTADO\_INVALIDO.  
> * Un torneo de 8 parejas con 10 turnos avisa. Con 11, no.  
> * No se puede usar un circuito, complejo o cancha de otro dueño.  
> * Un torneo puede usar canchas de varios complejos, pero no se guarda sin una cancha en la sede principal.

### **P-06 Inscripción pública**

Una pareja se inscribe desde el link, sin cuenta.

| Qué leer | Detalle |
| :---- | :---- |
| Requisitos y reglas | RF-09, RF-10, RF-11, RF-12, RF-13, RF-14, RF-15, RF-21, RF-36, RNF-04, RN-03, RN-05, RN-06, RN-08, RN-09, RN-10, RN-11, RN-12, RN-13 |
| Casos de uso | CU-06 |
| Tablas | jugadores, parejas, pareja\_jugadores |
| Operaciones | GET /publico/torneos/{codigo}, GET /publico/banners/{id}, POST /publico/torneos/{codigo}/buscar-jugador, POST /publico/torneos/{codigo}/parejas |

**Qué incluye:**

> * Portada del torneo con su banner completo, sin recortar. Si no tiene, muestra el dibujo de la paleta. Los datos del torneo también van como texto.  
> * Función de elegibilidad (sección 4.1).  
> * Una pareja se puede anotar aunque el cupo esté completo. La página le avisa que queda en lista de espera.  
> * Al terminar, la pantalla dice que la pareja quedó anotada y que el organizador la va a contactar.  
> * El formulario muestra el aviso sobre el uso de los datos.

**Pruebas propias de esta parte:**

> * Todos los ejemplos de la sección 4.1.  
> * La búsqueda no encuentra jugadores de otro dueño y nunca devuelve el apellido completo.  
> * Dos inscripciones a la vez con el mismo jugador: entra una sola.

### **P-07 Inscriptos, confirmación y cupo**

El dueño ve quiénes se anotaron y confirma a las parejas que juegan.

| Qué leer | Detalle |
| :---- | :---- |
| Requisitos y reglas | RF-08, RF-16, RF-19, RF-30, RF-31, RF-35, RNF-03 |
| Casos de uso | CU-07, CU-08, CU-11 |
| Tablas | parejas, pareja\_jugadores |
| Operaciones | GET /torneos/{id}/parejas, PUT /parejas/{id}/confirmacion, POST /torneos/{id}/cerrar-inscripcion |

**Qué incluye:**

> * Una única función controla el cupo, con el torneo bloqueado (ADR-11). La usan la confirmación y la carga manual.  
> * La lista va de la primera a la última pareja en inscribirse y muestra los teléfonos, para contactarlas.  
> * Cada pareja se confirma o se desmarca con un toque.  
> * Cerrar la inscripción no cambia las parejas anotadas: se pueden confirmar hasta que empieza el torneo.  
> * Pasada la fecha de cierre, la inscripción se toma como cerrada (ADR-06).

**Pruebas propias de esta parte:**

> * Con un solo lugar libre y dos parejas que se confirman a la vez, entra una y la otra responde CUPO\_COMPLETO.  
> * Una pareja desmarcada vuelve a su lugar en la lista.  
> * Pasada la fecha de cierre, el link no acepta inscripciones.

### **P-08 Jugadores, inscriptos y administración**

El dueño administra sus inscriptos, y el administrador general, las cuentas.

| Qué leer | Detalle |
| :---- | :---- |
| Requisitos y reglas | RF-10, RF-15, RF-17, RF-18, RF-19, RF-20, RF-21, RF-22, RF-29, RF-30, RF-35, RN-12 |
| Casos de uso | CU-04, CU-09, CU-10, CU-15, CU-17 |
| Tablas | jugadores, cambios\_categoria, parejas, pareja\_jugadores |
| Operaciones | GET /jugadores, PATCH /jugadores/{id}, GET /jugadores/{id}/categorias, POST /torneos/{id}/parejas, DELETE /parejas/{id}, PUT /parejas/{id}/jugadores/{jugadorId}/pago, POST /torneos/{id}/cancelar, GET /admin/duenos, PUT /admin/duenos/{id}/suspension |

**Qué incluye:**

> * Baja de parejas antes de que empiece el torneo. La baja con W.O. y el reemplazo se hacen en P-11.  
> * Una pareja cargada a mano queda confirmada si hay cupo. Si no, queda anotada al final de la lista.

**Pruebas propias de esta parte:**

> * Cambiar una categoría no cambia inscripciones ni puntos anteriores, ni al mismo DNI en otro dueño.  
> * Una baja antes de empezar libera el lugar, y el dueño puede confirmar a otra pareja.  
> * Suspender a un dueño cierra sus sesiones y sus inscripciones abiertas.  
> * Un dueño no puede usar las operaciones del administrador.

### **P-09 Reglas de competencia**

Programa los cálculos del torneo, sin pantallas ni base.

| Qué leer | Detalle |
| :---- | :---- |
| Requisitos y reglas | RF-23, RF-24, RF-25, RF-26, RF-32, RF-33, RF-37, RF-39 |

**Qué incluye:**

> * Las funciones de las secciones 4.2 a 4.8.

**Pruebas propias de esta parte:**

> * Todos los ejemplos y tablas de la sección 4\.  
> * Para cada cantidad de 6 a 64 parejas, con resultados al azar: la llave se completa, no hay cruces de la misma zona en la primera ronda, y el 1ro y el 2do de cada zona quedan en mitades opuestas.  
> * Los mismos datos y el mismo sorteo dan siempre el mismo resultado.  
> * Ninguna programación superpone una cancha o un jugador, tampoco con varios torneos y complejos.  
> * Seis torneos de 32 parejas en 5 complejos de 6 canchas entran completos en dos días de 10 turnos.

### **P-10 Fixture**

El dueño arma el fixture, lo ajusta e inicia el torneo.

| Qué leer | Detalle |
| :---- | :---- |
| Requisitos y reglas | RF-23, RF-24, RF-26, RF-32, RF-33, RF-34, RF-35, RF-37, RF-39 |
| Casos de uso | CU-12 |
| Tablas | zonas, partidos |
| Operaciones | POST /torneos/{id}/fixture, GET /torneos/{id}/fixture, POST /torneos/{id}/fixture/intercambio, PATCH /partidos/{id}, POST /torneos/{id}/iniciar |

**Qué incluye:**

> * Se guardan todos los partidos, también los de la llave, con su horario y a qué partido pasa el ganador.  
> * Volver a armar el fixture sortea de nuevo y reemplaza el anterior. La pantalla pide confirmación e indica a qué otros torneos les cambian los horarios.  
> * Mientras se arma, se bloquean todos los torneos que se programan juntos.  
> * Al intercambiar dos parejas, cada una toma la zona, el orden y los partidos de la otra.

**Pruebas propias de esta parte:**

> * Con 2 parejas confirmadas responde FALTAN\_PAREJAS.  
> * Si cambian las parejas confirmadas después de armar el fixture, el torneo no se puede iniciar hasta volver a armarlo.  
> * Con otro torneo en las mismas canchas y la inscripción abierta, responde INSCRIPCIONES\_ABIERTAS.  
> * Mover un partido sobre otro se permite y avisa.  
> * Con el torneo en juego se puede mover un partido, pero no cambiar parejas de zona.

### **P-11 Resultados y cierre**

El dueño carga los resultados y finaliza el torneo.

| Qué leer | Detalle |
| :---- | :---- |
| Requisitos y reglas | RF-17, RF-18, RF-25, RF-26, RF-35, RF-37, RF-38, RN-07, RN-14 |
| Casos de uso | CU-10, CU-13, CU-14 |
| Tablas | partidos, sets, puntajes |
| Operaciones | PUT /partidos/{id}/resultado, POST /parejas/{id}/reemplazo, POST /torneos/{id}/finalizar, GET /agenda |

**Qué incluye:**

> * Carga pensada para usar desde el celular, al lado de la cancha.  
> * Agenda de un complejo, con los torneos que ya tienen horarios, salvo los cancelados. El día va de 6:00 a 6:00, para incluir los partidos que pasan la medianoche.  
> * Cuando se define quién juega un partido de la llave, se avisa con PARTIDOS\_SUPERPUESTOS si un jugador tiene otro a la misma hora, también en otro torneo.  
> * Baja con W.O. y reemplazo de parejas (sección 4.7). La pareja que reemplaza tiene que cumplir las reglas de categoría.  
> * Los puntos se guardan al finalizar, con el año del último día de juego.

**Pruebas propias de esta parte:**

> * Un torneo completo de 14 parejas, desde las zonas hasta los puntos.  
> * Una corrección que cambia los clasificados pide confirmación y borra solo lo indicado.  
> * No se puede finalizar si falta un resultado, ni corregir después de finalizar.  
> * Una pareja que ya jugó no se puede reemplazar.

### **P-12 Consulta pública**

Cualquiera ve torneos y rankings desde el celular.

| Qué leer | Detalle |
| :---- | :---- |
| Requisitos y reglas | RF-03, RF-27, RF-28, RNF-02, RNF-04, RN-07, RN-14, RN-15 |
| Casos de uso | CU-16 |
| Tablas | ranking |
| Operaciones | GET /publico/circuitos/{slug}, GET /publico/circuitos/{slug}/ranking |

**Qué incluye:**

> * Se completa la página del torneo, hecha en P-06, con zonas, horarios, resultados y llave. El fixture se ve desde que el torneo está en juego.  
> * Respuestas con copia temporal de 30 segundos (ADR-15).  
> * Los jugadores empatados en todo comparten el puesto.

**Pruebas propias de esta parte:**

> * Ninguna respuesta pública incluye DNI ni teléfono.  
> * Un torneo en borrador no aparece.  
> * La llave de 32 se puede leer en un celular de 360 píxeles.

### **P-13 Revisión final**

Comprueba el sistema completo antes de usarlo.

| Qué leer | Detalle |
| :---- | :---- |
| Requisitos y reglas | RNF-01, RNF-02, RNF-03, RNF-04 |

**Qué incluye:**

> * Las cuatro pruebas de punta a punta de los estándares.  
> * Prueba de restauración de la base y archivo README.  
> * Revisión de seguridad, accesibilidad y velocidad de las páginas.

**Pruebas propias de esta parte:**

> * Se cumple la lista "El sistema está listo para usarse" de la Definition of Done.

## **6\. Qué hace falta del dueño del proyecto**

| Cuándo | Qué |
| :---- | :---- |
| Antes de P-01 | Elegir la carpeta del proyecto y el nombre del sistema, y tener Docker Desktop abierto |
| En P-01 | Ver los primeros componentes en el celular |
| En P-02 | Crear o conectar las cuentas de GitHub, Vercel, Neon y Sentry |
| En P-03 | Crear la cuenta de Gmail del sistema y autorizar el envío de mails |
| En P-13 | Probar el sistema desde el celular y dar el visto bueno |
| Antes de cobrarles a los dueños | Pasar Vercel al plan pago (ADR-05) |

