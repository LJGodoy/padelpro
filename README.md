# PadelPro

Sistema web para dueños de circuitos de pádel. Permite crear circuitos por categoría, organizar torneos, abrir inscripciones públicas, armar el fixture por zonas y llave eliminatoria, cargar resultados y llevar un ranking anual por circuito y por jugador. El público consulta torneos y rankings, y los jugadores se inscriben desde un link, sin cuenta. Se usa sobre todo desde el celular. Más detalle en [docs/prd.md](docs/prd.md).

## Requisitos

- Node 22 (ver `.nvmrc`)
- pnpm 9.15 (`corepack enable` alcanza)
- Docker Desktop, para la base PostgreSQL local

## Instalar y correr

```bash
pnpm install          # también compila packages/shared y genera el cliente de Prisma
cp .env.example .env  # y completá las variables (abajo)
pnpm db:up            # levanta Postgres 16 en el puerto 5440 (bases padelpro y padelpro_test)
pnpm db:migrate       # aplica las migraciones a la base de desarrollo
pnpm dev              # API y web juntas
```

- Web: http://localhost:5173 (Vite; reenvía `/api/v1` a la API)
- API: http://localhost:3000 (`PORT` la cambia), prefijo `/api/v1`

Para crear la primera cuenta de administrador: `pnpm --filter @padelpro/api crear-admin` (la contraseña se toma de `ADMIN_PASSWORD` o se pide por teclado).

### Variables de entorno

Van en `.env` en la raíz (lo usan la API y el script de migraciones). En producción se cargan en Vercel.

| Variable | Para qué |
| --- | --- |
| `DATABASE_URL` | Conexión de la API a PostgreSQL (en Neon, la compartida o pooled). |
| `DATABASE_URL_UNPOOLED` | Conexión directa, la usa Prisma para migrar. Localmente es igual a la anterior. |
| `JWT_ACCESS_SECRET` | Secreto para firmar sesiones y las huellas del límite de intentos. Obligatorio. |
| `APP_URL` | URL pública de la web, para armar links en los mails. |
| `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN` | Credenciales OAuth de la cuenta de Gmail que envía mails. |
| `MAIL_FROM` | Remitente de los mails. |
| `SENTRY_DSN` | Errores de la API en Sentry (opcional en local). |
| `VITE_SENTRY_DSN` | Errores de la web en Sentry (opcional en local). |
| `ADMIN_PASSWORD` | Solo para `crear-admin`, si no querés que la pida por teclado. |

La recuperación de contraseña por mail (la que usa Gmail) está postergada: vive en la rama `p-03-recuperacion` y no está en `main`.

## Estructura

```
apps/api       API NestJS + Prisma (migraciones en apps/api/prisma)
apps/web       Web React + Vite + Tailwind
packages/shared  Esquemas y tipos compartidos (Zod)
e2e            Pruebas de punta a punta (Playwright)
scripts        Utilidades (respaldo de la base)
docs           Documentación del proyecto
```

## Pruebas

- `pnpm verify`: lo que debe pasar antes de integrar. Corre typecheck, lint, tests unitarios de la API, tests de la web, tests de integración y build.
- `pnpm test:int`: necesita la base de Docker levantada (`pnpm db:up`); usa la base `padelpro_test` y le aplica las migraciones.
- `pnpm test:e2e`: pruebas Playwright con tamaño de celular, sobre una base propia `padelpro_e2e` (también requiere `pnpm db:up`). Ver [e2e/](e2e/).

## Publicar

Todo lo que llega a `main` se publica solo en Vercel, en dos proyectos:

- `padelpro` (web): https://padelpro-lac.vercel.app. Reenvía `/api/v1` a la API.
- `padelpro-api` (API): https://padelpro-api.vercel.app, en la región `gru1` (San Pablo).

Las migraciones se aplican solo en el deploy de producción: el comando de build de la API (`apps/api/vercel.json`) corre `prisma migrate deploy` si `VERCEL_ENV` es `production` y después `pnpm build`. Los previews no tocan la base (ADR-04 en [docs/arquitectura.md](docs/arquitectura.md)). Una migración que falla frena el deploy.

Las variables de entorno de producción viven en Vercel (no en el repositorio), igual que las claves de Sentry y de Gmail. La base de producción es Neon.

## Respaldo y restauración

La base de producción es Neon (plan gratuito). Hay dos caminos, usá los dos:

**1. Restauración de Neon.** Neon guarda historial y permite volver a un momento anterior creando una rama desde esa fecha (Console > Branches > Restore, o "Instant restore"). La ventana del plan gratuito es corta y puede cambiar: confirmala en la [documentación de Neon](https://neon.com/docs/introduction/branch-restore) y en [los límites del plan](https://neon.com/faqs/free-plan-limits-and-quotas). Eso es lo que `docs/arquitectura.md` (sección 7) dejó pendiente de revisar.

**2. Copia propia con `pnpm respaldo`.** Usa `pg_dump`/`pg_restore` de la imagen `postgres` de Docker, así que no hace falta instalar PostgreSQL.

```bash
# Respaldar (sin URL usa DATABASE_URL_UNPOOLED, o DATABASE_URL, del entorno)
pnpm respaldo respaldar copia.dump "<URL directa de Neon>"

# Restaurar en una base VACÍA (la URL de destino es obligatoria, para no pisar nada por error)
pnpm respaldo restaurar copia.dump "<URL de la base nueva>"
```

- Usá la URL directa (unpooled) de Neon. Guardá el `.dump` fuera del repositorio: contiene todos los datos, incluidos usuarios y hashes.
- Los clientes de la imagen tienen que ser de la misma versión que la base o más nuevos. Por defecto usa `postgres:18`, la versión de Neon; si la base es 16 (como la local de Docker), corré con `PG_IMAGE=postgres:16`.
- Para restaurar en producción: creá una rama o base vacía en Neon, restaurá ahí, verificá y recién después apuntá `DATABASE_URL` y `DATABASE_URL_UNPOOLED` en Vercel a la nueva.
- Simulacro hecho el 7/12/2026 en la base local: se respaldó `padelpro`, se restauró en `padelpro_restaurada` y las filas coincidieron en usuarios (2), circuitos (3), torneos (3), parejas (14), partidos (11), puntajes (16), jugadores (27) y la vista `ranking` (16).
- Prueba con producción hecha el 7/12/2026: se respaldó la base de Neon (PostgreSQL 18), se restauró en una base temporal con `postgres:18` y las 20 tablas y la vista `ranking` coincidieron fila por fila con producción. La base temporal y la copia se borraron después.

## Documentación

En [docs/](docs/): [prd](docs/prd.md) (visión y requerimientos), [relevamiento](docs/relevamiento.md) (fuente de reglas), [casos-de-uso](docs/casos-de-uso.md), [sdd](docs/sdd.md) (diseño), [arquitectura](docs/arquitectura.md) (decisiones ADR), [modelo-de-datos](docs/modelo-de-datos.md), [api](docs/api.md) y [openapi.yaml](docs/openapi.yaml), [diseno-visual](docs/diseno-visual.md), [pantallas](docs/pantallas.html) y [estandares](docs/estandares.md) (criterios de calidad y definición de terminado).
