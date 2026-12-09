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
  // VITE_API_PROXY lo usa e2e para apuntar a su propia API.
  // changeOrigin para poder apuntar a una API publicada (Vercel enruta por el Host).
  server: {
    proxy: {
      '/api/v1': {
        target: process.env.VITE_API_PROXY ?? 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
  test: { environment: 'jsdom', setupFiles: ['./src/pruebas.ts'], include: ['src/**/*.test.tsx'] },
});
