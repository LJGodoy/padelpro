import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // shared compila a CommonJS para la API; la web toma el código fuente para que Vite lo empaquete.
  resolve: {
    alias: {
      '@padelpro/shared': fileURLToPath(
        new URL('../../packages/shared/src/index.ts', import.meta.url),
      ),
    },
  },
  server: { proxy: { '/api/v1': 'http://localhost:3000' } },
  test: { environment: 'jsdom', setupFiles: ['./src/pruebas.ts'], include: ['src/**/*.test.tsx'] },
});
