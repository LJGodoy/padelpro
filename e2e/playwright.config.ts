import { defineConfig } from '@playwright/test';

// Puertos y base propios: no chocan con el desarrollo (3000, 5173) ni con la vista previa (5273).
const PUERTO_API = 3180;
const PUERTO_WEB = 5180;
// Usuario y contraseña locales de docker-compose.yml. La base se recrea en cada corrida.
const BASE = 'postgresql://padelpro:padelpro@localhost:5440/padelpro_e2e';
const API = `pnpm --filter @padelpro/api exec`;

export default defineConfig({
  testDir: 'tests',
  // Los recorridos 2, 3 y 4 comparten datos y van en orden; con una sola base no hay carreras.
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: `http://localhost:${PUERTO_WEB}`,
    viewport: { width: 360, height: 740 },
    isMobile: true,
    hasTouch: true,
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      // Recrea y migra la base antes de levantar la API (un globalSetup correría después de los servidores).
      command: `node preparar-base.mjs && ${API} prisma migrate deploy && ${API} nest start`,
      url: `http://localhost:${PUERTO_API}/api/v1/salud`,
      reuseExistingServer: false,
      timeout: 180_000,
      env: {
        DATABASE_URL: BASE,
        DATABASE_URL_UNPOOLED: BASE,
        JWT_ACCESS_SECRET: 'secreto-solo-para-pruebas-e2e',
        PORT: String(PUERTO_API),
      },
    },
    {
      command: `pnpm --filter @padelpro/web exec vite --port ${PUERTO_WEB} --strictPort`,
      url: `http://localhost:${PUERTO_WEB}`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: { VITE_API_PROXY: `http://localhost:${PUERTO_API}` },
    },
  ],
});
