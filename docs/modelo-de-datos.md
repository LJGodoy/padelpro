# **Modelo de datos: Sistema de gestión de circuitos de pádel**

Define qué guarda el sistema y qué reglas cuida la base por sí misma. Se apoya en el PRD y en el documento de arquitectura, y usa sus mismos identificadores. El script de la sección 6 es la fuente: la primera migración del sistema se crea a partir de él.

## **1\. Diagrama**

![][image1]  
El diagrama no incluye las tablas de apoyo: sesiones, tokens\_recuperacion, banners e intentos. Tampoco muestra que un partido puede pertenecer a una zona.

## **2\. Tablas**

| Tabla | Qué guarda | Requisitos |
| :---- | :---- | :---- |
| usuarios | Dueños y administrador general. Indica si la cuenta está suspendida y si es una demo. | RF-01, RF-29 |
| sesiones, tokens\_recuperacion | Sesiones abiertas y pedidos para recuperar la contraseña. | RF-01 |
| circuitos | Circuito de un dueño, con su tipo (femenino, masculino o mixto), su categoría pura o suma y la dirección de su página pública. | RF-02, RF-03, RN-04 |
| complejos, canchas | Lugares de juego de un dueño y sus canchas. | RF-04, RF-05 |
| jugadores | Listado propio de cada dueño. El DNI no se repite dentro del listado. | RF-21, RN-12 |
| cambios\_categoria | Historial de ascensos y descensos, con quién los hizo. | RF-22 |
| torneos | Sede principal (complejo\_id), tipo (el del circuito), estado, cupo, cierre de la inscripción y link público. | RF-06 a RF-09, RF-31, RF-35, RN-04 |
| torneo\_canchas, jornadas, banners | Canchas elegidas (pueden ser de varios complejos), días de juego y banner de cada torneo. | RF-07, RF-32, RF-36 |
| parejas | Inscripción de una pareja: fecha, estado y lugar en su zona. | RF-10 a RF-18, RF-30 |
| pareja\_jugadores | Los dos jugadores de cada pareja, con su pago. | RF-19, RF-20 |
| zonas | Zonas del torneo, de la A a la P. | RF-23 |
| partidos, sets | Partidos de zona y de llave, con cancha, horario y resultado. | RF-23 a RF-26, RF-33, RF-34 |
| puntajes | Puntos de cada jugador en cada torneo finalizado. | RF-26, RN-14 |
| ranking (vista) | Suma de los puntajes por circuito y año, un ranking por circuito. Se calcula al consultarla. | RF-03, RF-28, RF-40, RN-07, RN-15 |
| intentos | Cantidad de intentos por visitante en las páginas públicas. | ADR-10 |

## **3\. Estados de una pareja**

| Estado | Significado | Ocupa cupo |
| :---- | :---- | :---- |
| ANOTADA | Se inscribió y el dueño todavía no la confirmó. El orden de la lista lo da la fecha de inscripción. | No |
| CONFIRMADA | El dueño la confirmó. Juega el torneo. | Sí |
| RETIRADA | Se bajó con el torneo empezado y sin reemplazo. Pierde por W.O. los partidos que le quedan. | Sí |
| ANULADA | El dueño la dio de baja o la reemplazó antes de jugar. Sus jugadores pueden volver a inscribirse. | No |

## **4\. Cómo se guardan los casos especiales**

> * **Partidos sin parejas definidas.** Los de la llave se crean con horario y sin parejas. Cada partido indica a cuál pasan el ganador y, en las zonas de 4, también el perdedor.  
> * **Bye.** No genera un partido: la pareja se ubica directamente en la ronda siguiente.  
> * **Sorteo.** Al armar el fixture, cada pareja recibe un número al azar que se usa para todos los sorteos del torneo. Así, un recálculo da siempre el mismo resultado.  
> * **W.O. y abandono.** Se guardan con los sets completos que indica la sección 7.2 del relevamiento.  
> * **Superposición de partidos.** La base la permite, porque RF-34 pide avisar y no impedir.  
> * **Cierre de la inscripción.** Un torneo con la inscripción abierta se toma como cerrado desde que pasa su fecha de cierre, sin esperar a que cambie el estado guardado.  
> * **Ascensos y descensos en el ranking.** No se guardan. Se calculan con cambios\_categoria, comparando la categoría actual con la que tenía el jugador al terminar su primer torneo del año en ese circuito (RN-16).

## **5\. Qué controla cada parte**

**La base de datos impide:**

> * Dos jugadores con el mismo DNI en el listado de un dueño.  
> * Un jugador en dos parejas activas del mismo torneo (RN-08).  
> * Cupos fuera de 3 a 64 parejas y categorías fuera de rango.  
> * Un circuito sin tipo, y un torneo de un tipo distinto al de su circuito (fk\_torneos\_circuito\_tipo).  
> * Mezclar en un partido o una zona parejas de otro torneo.  
> * Cargar un resultado sin las dos parejas.

**La API controla:**

> * Que cada dato pertenezca al dueño de la sesión (ADR-09).  
> * Las reglas de categoría y de sexo (RN-03 a RN-06, RN-09, RN-10 y RN-13).  
> * Que cada pareja tenga exactamente dos jugadores.  
> * El cupo, con el bloqueo del torneo (ADR-11).  
> * Que los sets formen un resultado válido.

El script se probó en PostgreSQL 17 con 19 casos, entre ellos los de la primera lista y el desempate del ranking.

## **6\. Script de la base**

\-- Sistema de circuitos de pádel: esquema de base de datos (PostgreSQL 16\)  
CREATE EXTENSION IF NOT EXISTS citext;  
\-- Tipos  
CREATE TYPE rol\_usuario    AS ENUM ('DUENO', 'ADMIN');  
CREATE TYPE tipo\_categoria  AS ENUM ('PURA', 'SUMA');  
CREATE TYPE sexo            AS ENUM ('FEMENINO', 'MASCULINO');  
CREATE TYPE tipo\_torneo    AS ENUM ('FEMENINO', 'MASCULINO', 'MIXTO');  
CREATE TYPE estado\_torneo  AS ENUM ('BORRADOR', 'INSCRIPCION\_ABIERTA', 'INSCRIPCION\_CERRADA',  
                                     'EN\_JUEGO', 'FINALIZADO', 'CANCELADO');  
CREATE TYPE origen\_pareja  AS ENUM ('LINK', 'MANUAL');  
CREATE TYPE estado\_pareja  AS ENUM ('ANOTADA', 'CONFIRMADA', 'RETIRADA', 'ANULADA');  
CREATE TYPE ronda\_llave    AS ENUM ('DIECISEISAVOS', 'OCTAVOS', 'CUARTOS', 'SEMIFINAL', 'FINAL');  
CREATE TYPE tipo\_resultado  AS ENUM ('NORMAL', 'WO', 'ABANDONO');  
CREATE TYPE instancia      AS ENUM ('CAMPEON', 'FINALISTA', 'SEMIFINAL', 'CUARTOS', 'OCTAVOS',  
                                     'DIECISEISAVOS', 'ZONA');  
\-- Cuentas (RF-01, RF-29)  
CREATE TABLE usuarios (  
  id            UUID PRIMARY KEY DEFAULT gen\_random\_uuid(),  
  rol            rol\_usuario NOT NULL DEFAULT 'DUENO',  
  nombre        VARCHAR(100) NOT NULL,  
  apellido      VARCHAR(100) NOT NULL,  
  email          CITEXT NOT NULL UNIQUE,  
  telefono      VARCHAR(30),  
  password\_hash  TEXT NOT NULL,  
  suspendido\_en  TIMESTAMPTZ,              \-- con valor: cuenta suspendida  
  demo\_hasta    TIMESTAMPTZ,              \-- con valor: cuenta de demostración, se borra en esa fecha  
  creado\_en      TIMESTAMPTZ NOT NULL DEFAULT now()  
);  
CREATE TABLE sesiones (  
  id          UUID PRIMARY KEY DEFAULT gen\_random\_uuid(),  
  usuario\_id  UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,  
  token\_hash  TEXT NOT NULL UNIQUE,  
  vence\_en    TIMESTAMPTZ NOT NULL,  
  revocada\_en  TIMESTAMPTZ  
);  
CREATE INDEX ix\_sesiones\_usuario ON sesiones (usuario\_id);  
CREATE TABLE tokens\_recuperacion (  
  id          UUID PRIMARY KEY DEFAULT gen\_random\_uuid(),  
  usuario\_id  UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,  
  token\_hash  TEXT NOT NULL UNIQUE,  
  vence\_en    TIMESTAMPTZ NOT NULL,  
  usado\_en    TIMESTAMPTZ  
);  
\-- Circuitos, complejos y canchas (RF-02, RF-04, RF-05)  
CREATE TABLE circuitos (  
  id              UUID PRIMARY KEY DEFAULT gen\_random\_uuid(),  
  dueno\_id        UUID NOT NULL REFERENCES usuarios(id),  
  nombre          VARCHAR(100) NOT NULL,  
  slug            VARCHAR(120) NOT NULL UNIQUE,  \-- dirección de la página pública  
  tipo\_categoria  tipo\_categoria NOT NULL,  
  valor\_categoria  SMALLINT NOT NULL,              \-- pura: 1 a 8; suma: 2 a 16  
  creado\_en        TIMESTAMPTZ NOT NULL DEFAULT now(),  
  CHECK ((tipo\_categoria \= 'PURA' AND valor\_categoria BETWEEN 1 AND 8\)  
      OR (tipo\_categoria \= 'SUMA' AND valor\_categoria BETWEEN 2 AND 16))  
);  
CREATE INDEX ix\_circuitos\_dueno ON circuitos (dueno\_id);  
CREATE TABLE complejos (  
  id        UUID PRIMARY KEY DEFAULT gen\_random\_uuid(),  
  dueno\_id  UUID NOT NULL REFERENCES usuarios(id),  
  nombre    VARCHAR(100) NOT NULL,  
  direccion  VARCHAR(200) NOT NULL  
);  
CREATE INDEX ix\_complejos\_dueno ON complejos (dueno\_id);  
CREATE TABLE canchas (  
  id          UUID PRIMARY KEY DEFAULT gen\_random\_uuid(),  
  complejo\_id  UUID NOT NULL REFERENCES complejos(id),  
  nombre      VARCHAR(50) NOT NULL,  
  UNIQUE (complejo\_id, nombre)  
);  
\-- Jugadores: listado propio de cada dueño (RF-21, RF-22, RN-12)  
CREATE TABLE jugadores (  
  id        UUID PRIMARY KEY DEFAULT gen\_random\_uuid(),  
  dueno\_id  UUID NOT NULL REFERENCES usuarios(id),  
  dni        VARCHAR(9) NOT NULL CHECK (dni \~ '^\[0-9\]{6,9}\$'),  
  nombre    VARCHAR(100) NOT NULL,  
  apellido  VARCHAR(100) NOT NULL,  
  sexo      sexo NOT NULL,  
  categoria  SMALLINT NOT NULL CHECK (categoria BETWEEN 1 AND 8),  
  telefono  VARCHAR(30) NOT NULL,  
  creado\_en  TIMESTAMPTZ NOT NULL DEFAULT now(),  
  UNIQUE (dueno\_id, dni)  
);  
CREATE TABLE cambios\_categoria (  
  id                  UUID PRIMARY KEY DEFAULT gen\_random\_uuid(),  
  jugador\_id          UUID NOT NULL REFERENCES jugadores(id),  
  categoria\_anterior  SMALLINT NOT NULL CHECK (categoria\_anterior BETWEEN 1 AND 8),  
  categoria\_nueva    SMALLINT NOT NULL CHECK (categoria\_nueva BETWEEN 1 AND 8),  
  cambiada\_por        UUID NOT NULL REFERENCES usuarios(id),  
  cambiada\_en        TIMESTAMPTZ NOT NULL DEFAULT now(),  
  CHECK (categoria\_anterior \<\> categoria\_nueva)  
);  
CREATE INDEX ix\_cambios\_jugador ON cambios\_categoria (jugador\_id);  
\-- Torneos (RF-06 a RF-09, RF-31, RF-32, RF-35)  
CREATE TABLE torneos (  
  id                    UUID PRIMARY KEY DEFAULT gen\_random\_uuid(),  
  circuito\_id            UUID NOT NULL REFERENCES circuitos(id),  
  complejo\_id            UUID NOT NULL REFERENCES complejos(id),  
  nombre                VARCHAR(100) NOT NULL,  
  tipo                  tipo\_torneo NOT NULL,  
  estado                estado\_torneo NOT NULL DEFAULT 'BORRADOR',  
  cupo\_parejas          SMALLINT NOT NULL CHECK (cupo\_parejas BETWEEN 3 AND 64),  
  inscripcion\_cierra\_en  TIMESTAMPTZ NOT NULL,  
  codigo\_publico        VARCHAR(20) UNIQUE,      \-- parte final del link; se crea al abrir la inscripción  
  finalizado\_en          TIMESTAMPTZ,  
  creado\_en              TIMESTAMPTZ NOT NULL DEFAULT now(),  
  CHECK (estado IN ('BORRADOR', 'CANCELADO') OR codigo\_publico IS NOT NULL),  
  CHECK ((estado \= 'FINALIZADO') \= (finalizado\_en IS NOT NULL))  
);  
CREATE INDEX ix\_torneos\_circuito ON torneos (circuito\_id);  
CREATE TABLE torneo\_canchas (  
  torneo\_id  UUID NOT NULL REFERENCES torneos(id) ON DELETE CASCADE,  
  cancha\_id  UUID NOT NULL REFERENCES canchas(id),  
  PRIMARY KEY (torneo\_id, cancha\_id)  
);  
\-- Días de juego. Fecha y hora completas, para admitir jornadas que pasan la medianoche.  
CREATE TABLE jornadas (  
  id        UUID PRIMARY KEY DEFAULT gen\_random\_uuid(),  
  torneo\_id  UUID NOT NULL REFERENCES torneos(id) ON DELETE CASCADE,  
  inicio    TIMESTAMPTZ NOT NULL,  
  fin        TIMESTAMPTZ NOT NULL,  
  CHECK (fin \>= inicio \+ INTERVAL '90 minutes'),  
  UNIQUE (torneo\_id, inicio)  
);  
\-- Banner del torneo, en JPEG (RF-36). El id cambia con cada imagen nueva.  
CREATE TABLE banners (  
  torneo\_id  UUID PRIMARY KEY REFERENCES torneos(id) ON DELETE CASCADE,  
  id        UUID NOT NULL UNIQUE DEFAULT gen\_random\_uuid(),  
  imagen    BYTEA NOT NULL CHECK (octet\_length(imagen) BETWEEN 1 AND 512000\)  
);  
\-- Zonas (RF-23)  
CREATE TABLE zonas (  
  id        UUID PRIMARY KEY DEFAULT gen\_random\_uuid(),  
  torneo\_id  UUID NOT NULL REFERENCES torneos(id) ON DELETE CASCADE,  
  letra      CHAR(1) NOT NULL CHECK (letra ~ '^[A-P]$'),  
  UNIQUE (torneo\_id, letra),  
  UNIQUE (id, torneo\_id)  
);  
\-- Parejas inscriptas (RF-10 a RF-18, RF-30)  
CREATE TABLE parejas (  
  id            UUID PRIMARY KEY DEFAULT gen\_random\_uuid(),  
  torneo\_id      UUID NOT NULL REFERENCES torneos(id),  
  origen        origen\_pareja NOT NULL,  
  estado        estado\_pareja NOT NULL,  
  activa        BOOLEAN NOT NULL DEFAULT true,  \-- siempre coincide con el estado (ver CHECK)  
  inscripta\_en  TIMESTAMPTZ NOT NULL DEFAULT now(),  \-- define el orden de la lista  
  sorteo        INTEGER,                        \-- número al azar para ordenar y desempatar  
  zona\_id        UUID,  
  orden\_en\_zona  SMALLINT CHECK (orden\_en\_zona BETWEEN 1 AND 5),  
  FOREIGN KEY (zona\_id, torneo\_id) REFERENCES zonas (id, torneo\_id),  
  CHECK (activa \= (estado \<\> 'ANULADA')),  
  CHECK ((zona\_id IS NULL) \= (orden\_en\_zona IS NULL)),  
  UNIQUE (zona\_id, orden\_en\_zona),  
  UNIQUE (id, torneo\_id),  
  UNIQUE (id, torneo\_id, activa)  
);  
CREATE INDEX ix\_parejas\_torneo ON parejas (torneo\_id, inscripta\_en);  
\-- Los dos jugadores de cada pareja, con su pago  
CREATE TABLE pareja\_jugadores (  
  pareja\_id      UUID NOT NULL,  
  jugador\_id    UUID NOT NULL REFERENCES jugadores(id),  
  torneo\_id      UUID NOT NULL,  
  activa        BOOLEAN NOT NULL DEFAULT true,  \-- la actualiza sola la base cuando cambia la pareja  
  posicion      SMALLINT NOT NULL CHECK (posicion IN (1, 2)),  
  pago          BOOLEAN NOT NULL DEFAULT false,  
  PRIMARY KEY (pareja\_id, jugador\_id),  
  UNIQUE (pareja\_id, posicion),  
  FOREIGN KEY (pareja\_id, torneo\_id, activa)  
    REFERENCES parejas (id, torneo\_id, activa) ON UPDATE CASCADE  
);  
\-- RN-08: un jugador no puede estar en más de una pareja del mismo torneo  
CREATE UNIQUE INDEX ux\_jugador\_por\_torneo ON pareja\_jugadores (torneo\_id, jugador\_id) WHERE activa;  
\-- Partidos (RF-23 a RF-26, RF-33, RF-34)  
CREATE TABLE partidos (  
  id                UUID PRIMARY KEY DEFAULT gen\_random\_uuid(),  
  torneo\_id        UUID NOT NULL REFERENCES torneos(id) ON DELETE CASCADE,  
  numero            SMALLINT NOT NULL,            \-- orden dentro del torneo  
  zona\_id          UUID,                          \-- partido de zona  
  ronda            ronda\_llave,                  \-- partido de la llave  
  pareja1\_id        UUID,                          \-- vacía hasta que se conoce el clasificado  
  pareja2\_id        UUID,  
  cancha\_id        UUID REFERENCES canchas(id),  
  inicio            TIMESTAMPTZ,  
  resultado        tipo\_resultado,                \-- vacío: todavía no se jugó  
  ganador          SMALLINT CHECK (ganador IN (1, 2)),  
  ganador\_pasa\_a    UUID REFERENCES partidos(id) DEFERRABLE INITIALLY DEFERRED,  
  ganador\_lado      SMALLINT CHECK (ganador\_lado IN (1, 2)),  
  perdedor\_pasa\_a  UUID REFERENCES partidos(id) DEFERRABLE INITIALLY DEFERRED,  
  perdedor\_lado    SMALLINT CHECK (perdedor\_lado IN (1, 2)),  
  FOREIGN KEY (zona\_id, torneo\_id) REFERENCES zonas (id, torneo\_id),  
  FOREIGN KEY (pareja1\_id, torneo\_id) REFERENCES parejas (id, torneo\_id),  
  FOREIGN KEY (pareja2\_id, torneo\_id) REFERENCES parejas (id, torneo\_id),  
  CHECK ((zona\_id IS NULL) \<\> (ronda IS NULL)),  
  CHECK (pareja1\_id \<\> pareja2\_id),  
  CHECK ((resultado IS NULL) \= (ganador IS NULL)),  
  CHECK (resultado IS NULL OR (pareja1\_id IS NOT NULL AND pareja2\_id IS NOT NULL)),  
  CHECK ((ganador\_pasa\_a IS NULL) \= (ganador\_lado IS NULL)),  
  CHECK ((perdedor\_pasa\_a IS NULL) \= (perdedor\_lado IS NULL)),  
  UNIQUE (torneo\_id, numero)  
);  
\-- Sirve para avisar superposiciones. No las impide: RF-34 pide avisar.  
CREATE INDEX ix\_partidos\_cancha ON partidos (cancha\_id, inicio);  
CREATE TABLE sets (  
  partido\_id  UUID NOT NULL REFERENCES partidos(id) ON DELETE CASCADE,  
  numero      SMALLINT NOT NULL CHECK (numero BETWEEN 1 AND 3),  
  games1      SMALLINT NOT NULL CHECK (games1 BETWEEN 0 AND 7),  
  games2      SMALLINT NOT NULL CHECK (games2 BETWEEN 0 AND 7),  
  PRIMARY KEY (partido\_id, numero),  
  CHECK (games1 \<\> games2)  
);  
\-- Puntos de cada jugador en cada torneo finalizado (RF-26, RN-07, RN-14, RN-15)  
CREATE TABLE puntajes (  
  torneo\_id  UUID NOT NULL REFERENCES torneos(id),  
  jugador\_id  UUID NOT NULL REFERENCES jugadores(id),  
  anio        SMALLINT NOT NULL,                  \-- año del último día de juego  
  instancia  instancia NOT NULL,  
  puntos      SMALLINT NOT NULL CHECK (puntos \> 0),  
  PRIMARY KEY (torneo\_id, jugador\_id)  
);  
CREATE INDEX ix\_puntajes\_jugador ON puntajes (jugador\_id);  
\-- Ranking anual: no se guarda, se calcula (ADR-13)  
CREATE VIEW ranking AS  
SELECT t.circuito\_id, t.tipo, p.anio, p.jugador\_id,  
       SUM(p.puntos)::INTEGER AS puntos,  
       COUNT(\*) FILTER (WHERE p.instancia \= 'CAMPEON')::INTEGER AS titulos,  
       COUNT(\*) FILTER (WHERE p.instancia IN ('CAMPEON', 'FINALISTA'))::INTEGER AS finales,  
       RANK() OVER (  
         PARTITION BY t.circuito\_id, t.tipo, p.anio  
         ORDER BY SUM(p.puntos) DESC,  
                  COUNT(\*) FILTER (WHERE p.instancia \= 'CAMPEON') DESC,  
                  COUNT(\*) FILTER (WHERE p.instancia IN ('CAMPEON', 'FINALISTA')) DESC  
       )::INTEGER AS puesto  
FROM puntajes p  
JOIN torneos t ON t.id \= p.torneo\_id  
GROUP BY t.circuito\_id, t.tipo, p.anio, p.jugador\_id;  
\-- Límite de intentos en las páginas públicas (ADR-10)  
CREATE TABLE intentos (  
  clave    TEXT NOT NULL,                        \-- operación y visitante, sin guardar su IP en claro  
  ventana  TIMESTAMPTZ NOT NULL,  
  cantidad  INTEGER NOT NULL DEFAULT 1,  
  PRIMARY KEY (clave, ventana)  
);

## **6.1 Cambio posterior: tipo de circuito**

La migración 20261210000000\_circuito\_con\_tipo agrega el tipo a cada circuito. Sobre el script anterior, agrega:

> * **Columna circuitos.tipo** (tipo\_torneo, NOT NULL). Es el tipo del circuito, que sus torneos heredan. No cambia después de crear el circuito.  
> * **Restricción ux\_circuitos\_id\_tipo**, UNIQUE (id, tipo) en circuitos. Es el destino de la FK de torneos.  
> * **FK fk\_torneos\_circuito\_tipo**, de torneos (circuito\_id, tipo) a circuitos (id, tipo). Como el par debe existir, la base no acepta un torneo de otro tipo que el de su circuito.

Los torneos de un circuito que tenía varios tipos pasan a un circuito nuevo por tipo, con el mismo dueño, categoría y fecha de creación. Sus parejas, partidos y puntajes siguen al torneo. El circuito original queda con el tipo de la mayoría de sus torneos (en empate, el primero en el orden femenino, masculino, mixto) y conserva nombre y dirección pública. Los nuevos agregan el tipo al nombre y a la dirección (por ejemplo, norte-6ta-mixto). Un circuito sin torneos queda como masculino.

La vista ranking no cambia en la migración. Como todos los torneos de un circuito son de su tipo, cada circuito tiene un solo ranking por año.

[image1]: img/modelo-de-datos-image1.png