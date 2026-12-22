import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: null,
      manifest: {
        id: '/',
        name: 'DuoTidy',
        short_name: 'DuoTidy',
        description: 'Share the home, not the mental load.',
        lang: 'en',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        categories: ['productivity', 'lifestyle'],
        background_color: '#FFFFFF',
        theme_color: '#BE123C',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,ico,webmanifest}'],
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/^\/__\//],
        skipWaiting: false,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    globals: true,
    env: {
      VITE_FIREBASE_API_KEY: 'test-api-key',
      VITE_FIREBASE_AUTH_DOMAIN: 'duotidy-test.firebaseapp.com',
      VITE_FIREBASE_PROJECT_ID: 'duotidy-test',
      VITE_FIREBASE_APP_ID: '1:0:web:test',
      VITE_APP_URL: 'http://localhost:5173',
      VITE_SITE_URL: 'http://localhost:4321',
    },
  },
});
