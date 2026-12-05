import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { proxy: { '/api/v1': 'http://localhost:3000' } },
  test: { environment: 'jsdom', setupFiles: ['./src/pruebas.ts'], include: ['src/**/*.test.tsx'] },
});
