import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  retries: 0,
  use: {
    baseURL: 'http://127.0.0.1:5173',
    viewport: { width: 375, height: 800 },
  },
  webServer: {
    command: 'pnpm -C apps/app dev --host 127.0.0.1',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: true,
    timeout: 60_000,
    env: {
      VITE_FIREBASE_API_KEY: 'fake-api-key',
      VITE_FIREBASE_AUTH_DOMAIN: 'duotidy-997d4.firebaseapp.com',
      VITE_FIREBASE_PROJECT_ID: 'duotidy-997d4',
      VITE_FIREBASE_APP_ID: '1:0:web:test',
      VITE_APP_URL: 'http://127.0.0.1:5173',
      VITE_SITE_URL: 'http://localhost:4321',
      VITE_USE_EMULATORS: 'true',
    },
  },
});
