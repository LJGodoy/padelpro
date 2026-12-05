import { defineConfig } from '@playwright/test';

export default defineConfig({
  use: {
    baseURL: 'http://localhost:5173',
    viewport: { width: 360, height: 740 },
    isMobile: true,
    hasTouch: true,
  },
});
