-- Sistema de circuitos de pádel: esquema de base de datos (PostgreSQL 16)
CREATE EXTENSION IF NOT EXISTS citext;
-- Tipos
CREATE TYPE rol_usuario    AS ENUM ('DUENO', 'ADMIN');
CREATE TYPE tipo_categoria  AS ENUM ('PURA', 'SUMA');
CREATE TYPE sexo            AS ENUM ('FEMENINO', 'MASCULINO');
CREATE TYPE tipo_torneo    AS ENUM ('FEMENINO', 'MASCULINO', 'MIXTO');
CREATE TYPE estado_torneo  AS ENUM ('BORRADOR', 'INSCRIPCION_ABIERTA', 'INSCRIPCION_CERRADA',
                                     'EN_JUEGO', 'FINALIZADO', 'CANCELADO');
CREATE TYPE origen_pareja  AS ENUM ('LINK', 'MANUAL');
CREATE TYPE estado_pareja  AS ENUM ('ANOTADA', 'CONFIRMADA', 'RETIRADA', 'ANULADA');
CREATE TYPE ronda_llave    AS ENUM ('DIECISEISAVOS', 'OCTAVOS', 'CUARTOS', 'SEMIFINAL', 'FINAL');
CREATE TYPE tipo_resultado  AS ENUM ('NORMAL', 'WO', 'ABANDONO');
CREATE TYPE instancia      AS ENUM ('CAMPEON', 'FINALISTA', 'SEMIFINAL', 'CUARTOS', 'OCTAVOS',
                                     'DIECISEISAVOS', 'ZONA');
-- Cuentas (RF-01, RF-29)
CREATE TABLE usuarios (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rol            rol_usuario NOT NULL DEFAULT 'DUENO',
  nombre        VARCHAR(100) NOT NULL,
  apellido      VARCHAR(100) NOT NULL,
  email          CITEXT NOT NULL UNIQUE,
  telefono      VARCHAR(30),
  password_hash  TEXT NOT NULL,
  suspendido_en  TIMESTAMPTZ,              -- con valor: cuenta suspendida
  creado_en      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE sesiones (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id  UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  token_hash  TEXT NOT NULL UNIQUE,
  vence_en    TIMESTAMPTZ NOT NULL,
  revocada_en  TIMESTAMPTZ
);
CREATE INDEX ix_sesiones_usuario ON sesiones (usuario_id);
CREATE TABLE tokens_recuperacion (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id  UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  token_hash  TEXT NOT NULL UNIQUE,
  vence_en    TIMESTAMPTZ NOT NULL,
  usado_en    TIMESTAMPTZ
);
-- Circuitos, complejos y canchas (RF-02, RF-04, RF-05)
CREATE TABLE circuitos (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dueno_id        UUID NOT NULL REFERENCES usuarios(id),
  nombre          VARCHAR(100) NOT NULL,
  slug            VARCHAR(120) NOT NULL UNIQUE,  -- dirección de la página pública
  tipo_categoria  tipo_categoria NOT NULL,
  valor_categoria  SMALLINT NOT NULL,              -- pura: 1 a 8; suma: 2 a 16
  creado_en        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((tipo_categoria = 'PURA' AND valor_categoria BETWEEN 1 AND 8)
      OR (tipo_categoria = 'SUMA' AND valor_categoria BETWEEN 2 AND 16))
);
CREATE INDEX ix_circuitos_dueno ON circuitos (dueno_id);
CREATE TABLE complejos (
  id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dueno_id  UUID NOT NULL REFERENCES usuarios(id),
  nombre    VARCHAR(100) NOT NULL,
  direccion  VARCHAR(200) NOT NULL
);
CREATE INDEX ix_complejos_dueno ON complejos (dueno_id);
CREATE TABLE canchas (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  complejo_id  UUID NOT NULL REFERENCES complejos(id),
  nombre      VARCHAR(50) NOT NULL,
  UNIQUE (complejo_id, nombre)
);
-- Jugadores: listado propio de cada dueño (RF-21, RF-22, RN-12)
CREATE TABLE jugadores (
  id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dueno_id  UUID NOT NULL REFERENCES usuarios(id),
  dni        VARCHAR(9) NOT NULL CHECK (dni ~ '^[0-9]{6,9}$'),
  nombre    VARCHAR(100) NOT NULL,
  apellido  VARCHAR(100) NOT NULL,
  sexo      sexo NOT NULL,
  categoria  SMALLINT NOT NULL CHECK (categoria BETWEEN 1 AND 8),
  telefono  VARCHAR(30) NOT NULL,
  creado_en  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (dueno_id, dni)
);
CREATE TABLE cambios_categoria (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  jugador_id          UUID NOT NULL REFERENCES jugadores(id),
  categoria_anterior  SMALLINT NOT NULL CHECK (categoria_anterior BETWEEN 1 AND 8),
  categoria_nueva    SMALLINT NOT NULL CHECK (categoria_nueva BETWEEN 1 AND 8),
  cambiada_por        UUID NOT NULL REFERENCES usuarios(id),
  cambiada_en        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (categoria_anterior <> categoria_nueva)
);
CREATE INDEX ix_cambios_jugador ON cambios_categoria (jugador_id);
-- Torneos (RF-06 a RF-09, RF-31, RF-32, RF-35)
CREATE TABLE torneos (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  circuito_id            UUID NOT NULL REFERENCES circuitos(id),
  complejo_id            UUID NOT NULL REFERENCES complejos(id),
  nombre                VARCHAR(100) NOT NULL,
  tipo                  tipo_torneo NOT NULL,
  estado                estado_torneo NOT NULL DEFAULT 'BORRADOR',
  cupo_parejas          SMALLINT NOT NULL CHECK (cupo_parejas BETWEEN 3 AND 64),
  inscripcion_cierra_en  TIMESTAMPTZ NOT NULL,
  codigo_publico        VARCHAR(20) UNIQUE,      -- parte final del link; se crea al abrir la inscripción
  finalizado_en          TIMESTAMPTZ,
  creado_en              TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (estado IN ('BORRADOR', 'CANCELADO') OR codigo_publico IS NOT NULL),
  CHECK ((estado = 'FINALIZADO') = (finalizado_en IS NOT NULL))
);
CREATE INDEX ix_torneos_circuito ON torneos (circuito_id);
CREATE TABLE torneo_canchas (
  torneo_id  UUID NOT NULL REFERENCES torneos(id) ON DELETE CASCADE,
  cancha_id  UUID NOT NULL REFERENCES canchas(id),
  PRIMARY KEY (torneo_id, cancha_id)
);
-- Días de juego. Fecha y hora completas, para admitir jornadas que pasan la medianoche.
CREATE TABLE jornadas (
  id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  torneo_id  UUID NOT NULL REFERENCES torneos(id) ON DELETE CASCADE,
  inicio    TIMESTAMPTZ NOT NULL,
  fin        TIMESTAMPTZ NOT NULL,
  CHECK (fin >= inicio + INTERVAL '90 minutes'),
  UNIQUE (torneo_id, inicio)
);
-- Banner del torneo, en JPEG (RF-36). El id cambia con cada imagen nueva.
CREATE TABLE banners (
  torneo_id  UUID PRIMARY KEY REFERENCES torneos(id) ON DELETE CASCADE,
  id        UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  imagen    BYTEA NOT NULL CHECK (octet_length(imagen) BETWEEN 1 AND 512000)
);
-- Zonas (RF-23)
CREATE TABLE zonas (
  id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  torneo_id  UUID NOT NULL REFERENCES torneos(id) ON DELETE CASCADE,
  letra      CHAR(1) NOT NULL CHECK (letra ~ '^[A-P]$'),
  UNIQUE (torneo_id, letra),
  UNIQUE (id, torneo_id)
);
-- Parejas inscriptas (RF-10 a RF-18, RF-30)
CREATE TABLE parejas (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  torneo_id      UUID NOT NULL REFERENCES torneos(id),
  origen        origen_pareja NOT NULL,
  estado        estado_pareja NOT NULL,
  activa        BOOLEAN NOT NULL DEFAULT true,  -- siempre coincide con el estado (ver CHECK)
  inscripta_en  TIMESTAMPTZ NOT NULL DEFAULT now(),  -- define el orden de la lista
  sorteo        INTEGER,                        -- número al azar para ordenar y desempatar
  zona_id        UUID,
  orden_en_zona  SMALLINT CHECK (orden_en_zona BETWEEN 1 AND 5),
  FOREIGN KEY (zona_id, torneo_id) REFERENCES zonas (id, torneo_id),
  CHECK (activa = (estado <> 'ANULADA')),
  CHECK ((zona_id IS NULL) = (orden_en_zona IS NULL)),
  UNIQUE (zona_id, orden_en_zona),
  UNIQUE (id, torneo_id),
  UNIQUE (id, torneo_id, activa)
);
CREATE INDEX ix_parejas_torneo ON parejas (torneo_id, inscripta_en);
-- Los dos jugadores de cada pareja, con su pago
CREATE TABLE pareja_jugadores (
  pareja_id      UUID NOT NULL,
  jugador_id    UUID NOT NULL REFERENCES jugadores(id),
  torneo_id      UUID NOT NULL,
  activa        BOOLEAN NOT NULL DEFAULT true,  -- la actualiza sola la base cuando cambia la pareja
  posicion      SMALLINT NOT NULL CHECK (posicion IN (1, 2)),
  pago          BOOLEAN NOT NULL DEFAULT false,
  PRIMARY KEY (pareja_id, jugador_id),
  UNIQUE (pareja_id, posicion),
  FOREIGN KEY (pareja_id, torneo_id, activa)
    REFERENCES parejas (id, torneo_id, activa) ON UPDATE CASCADE
);
-- RN-08: un jugador no puede estar en más de una pareja del mismo torneo
CREATE UNIQUE INDEX ux_jugador_por_torneo ON pareja_jugadores (torneo_id, jugador_id) WHERE activa;
-- Partidos (RF-23 a RF-26, RF-33, RF-34)
CREATE TABLE partidos (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  torneo_id        UUID NOT NULL REFERENCES torneos(id) ON DELETE CASCADE,
  numero            SMALLINT NOT NULL,            -- orden dentro del torneo
  zona_id          UUID,                          -- partido de zona
  ronda            ronda_llave,                  -- partido de la llave
  pareja1_id        UUID,                          -- vacía hasta que se conoce el clasificado
  pareja2_id        UUID,
  cancha_id        UUID REFERENCES canchas(id),
  inicio            TIMESTAMPTZ,
  resultado        tipo_resultado,                -- vacío: todavía no se jugó
  ganador          SMALLINT CHECK (ganador IN (1, 2)),
  ganador_pasa_a    UUID REFERENCES partidos(id) DEFERRABLE INITIALLY DEFERRED,
  ganador_lado      SMALLINT CHECK (ganador_lado IN (1, 2)),
  perdedor_pasa_a  UUID REFERENCES partidos(id) DEFERRABLE INITIALLY DEFERRED,
  perdedor_lado    SMALLINT CHECK (perdedor_lado IN (1, 2)),
  FOREIGN KEY (zona_id, torneo_id) REFERENCES zonas (id, torneo_id),
  FOREIGN KEY (pareja1_id, torneo_id) REFERENCES parejas (id, torneo_id),
  FOREIGN KEY (pareja2_id, torneo_id) REFERENCES parejas (id, torneo_id),
  CHECK ((zona_id IS NULL) <> (ronda IS NULL)),
  CHECK (pareja1_id <> pareja2_id),
  CHECK ((resultado IS NULL) = (ganador IS NULL)),
  CHECK (resultado IS NULL OR (pareja1_id IS NOT NULL AND pareja2_id IS NOT NULL)),
  CHECK ((ganador_pasa_a IS NULL) = (ganador_lado IS NULL)),
  CHECK ((perdedor_pasa_a IS NULL) = (perdedor_lado IS NULL)),
  UNIQUE (torneo_id, numero)
);
-- Sirve para avisar superposiciones. No las impide: RF-34 pide avisar.
CREATE INDEX ix_partidos_cancha ON partidos (cancha_id, inicio);
CREATE TABLE sets (
  partido_id  UUID NOT NULL REFERENCES partidos(id) ON DELETE CASCADE,
  numero      SMALLINT NOT NULL CHECK (numero BETWEEN 1 AND 3),
  games1      SMALLINT NOT NULL CHECK (games1 BETWEEN 0 AND 7),
  games2      SMALLINT NOT NULL CHECK (games2 BETWEEN 0 AND 7),
  PRIMARY KEY (partido_id, numero),
  CHECK (games1 <> games2)
);
-- Puntos de cada jugador en cada torneo finalizado (RF-26, RN-07, RN-14, RN-15)
CREATE TABLE puntajes (
  torneo_id  UUID NOT NULL REFERENCES torneos(id),
  jugador_id  UUID NOT NULL REFERENCES jugadores(id),
  anio        SMALLINT NOT NULL,                  -- año del último día de juego
  instancia  instancia NOT NULL,
  puntos      SMALLINT NOT NULL CHECK (puntos > 0),
  PRIMARY KEY (torneo_id, jugador_id)
);
CREATE INDEX ix_puntajes_jugador ON puntajes (jugador_id);
-- Ranking anual: no se guarda, se calcula (ADR-13)
CREATE VIEW ranking AS
SELECT t.circuito_id, t.tipo, p.anio, p.jugador_id,
       SUM(p.puntos)::INTEGER AS puntos,
       COUNT(*) FILTER (WHERE p.instancia = 'CAMPEON')::INTEGER AS titulos,
       COUNT(*) FILTER (WHERE p.instancia IN ('CAMPEON', 'FINALISTA'))::INTEGER AS finales,
       RANK() OVER (
         PARTITION BY t.circuito_id, t.tipo, p.anio
         ORDER BY SUM(p.puntos) DESC,
                  COUNT(*) FILTER (WHERE p.instancia = 'CAMPEON') DESC,
                  COUNT(*) FILTER (WHERE p.instancia IN ('CAMPEON', 'FINALISTA')) DESC
       )::INTEGER AS puesto
FROM puntajes p
JOIN torneos t ON t.id = p.torneo_id
GROUP BY t.circuito_id, t.tipo, p.anio, p.jugador_id;
-- Límite de intentos en las páginas públicas (ADR-10)
CREATE TABLE intentos (
  clave    TEXT NOT NULL,                        -- operación y visitante, sin guardar su IP en claro
  ventana  TIMESTAMPTZ NOT NULL,
  cantidad  INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (clave, ventana)
);
