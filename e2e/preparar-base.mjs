import { execFileSync } from 'node:child_process';

// Deja vacía la base padelpro_e2e (solo esa) en el Postgres de docker-compose.yml.
// No usa "prisma migrate reset": Prisma lo bloquea cuando lo corre un agente de IA.
const psql = (sql) =>
  execFileSync(
    'docker',
    ['exec', 'padelpro-db', 'psql', '-U', 'padelpro', '-d', 'postgres', '-c', sql],
    {
      stdio: 'inherit',
    },
  );
psql('DROP DATABASE IF EXISTS padelpro_e2e WITH (FORCE)');
psql('CREATE DATABASE padelpro_e2e');
