// Copia de respaldo y restauración de la base, sin instalar PostgreSQL: usa las herramientas de la imagen postgres en Docker.
// Uso: node scripts/respaldo.mjs respaldar <archivo.dump> [URL]    (sin URL toma DATABASE_URL_UNPOOLED o DATABASE_URL del entorno)
//      node scripts/respaldo.mjs restaurar <archivo.dump> <URL>    (la URL de destino es obligatoria y la base debe estar vacía)
// Las URL no van en los argumentos del proceso: se pasan por variable de entorno al contenedor.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';

const [accion, archivo, urlArg] = process.argv.slice(2);
// Cliente 17 para poder leer bases 16 y 17 (pg_dump no lee una base más nueva que él).
const imagen = process.env.PG_IMAGE ?? 'postgres:18';
const comandos = {
  respaldar: 'pg_dump -Fc --no-owner --no-privileges -f "/b/$ARCHIVO" "$PGURL"',
  restaurar: 'pg_restore --no-owner --no-privileges --exit-on-error -d "$PGURL" "/b/$ARCHIVO"',
};

const url =
  urlArg ??
  (accion === 'respaldar'
    ? (process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL)
    : undefined);
if (!comandos[accion] || !archivo || !url) {
  console.error('Uso: respaldo.mjs respaldar <archivo> [URL] | restaurar <archivo> <URL>');
  process.exit(2);
}
const ruta = resolve(archivo);
if (accion === 'restaurar' && !existsSync(ruta)) {
  console.error(`No existe ${ruta}`);
  process.exit(2);
}

// Desde el contenedor, "localhost" es el propio contenedor: se apunta al host de Docker Desktop.
const pgurl = url.replace(/@(localhost|127\.0\.0\.1)([:/])/, '@host.docker.internal$2');
const r = spawnSync(
  'docker',
  [
    'run',
    '--rm',
    '-v',
    `${dirname(ruta)}:/b`,
    '-e',
    'PGURL',
    '-e',
    'ARCHIVO',
    imagen,
    'sh',
    '-c',
    comandos[accion],
  ],
  { stdio: 'inherit', env: { ...process.env, PGURL: pgurl, ARCHIVO: basename(ruta) } },
);
process.exit(r.status ?? 1);
