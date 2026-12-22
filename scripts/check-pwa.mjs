import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const root = resolve(import.meta.dirname, '..');
const dist = resolve(root, 'apps/app/dist');

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const manifest = JSON.parse(readFileSync(resolve(dist, 'manifest.webmanifest'), 'utf8'));
assert(manifest.display === 'standalone', 'manifest must be standalone');
assert(manifest.id === '/', 'manifest id must be /');
for (const icon of manifest.icons) {
  assert(existsSync(resolve(dist, `.${icon.src}`)), `missing icon ${icon.src}`);
}
assert(
  manifest.icons.some((icon) => icon.purpose === 'maskable'),
  'manifest needs a maskable icon',
);

const sw = readFileSync(resolve(dist, 'sw.js'), 'utf8');
assert(sw.includes('SKIP_WAITING'), 'service worker must listen for SKIP_WAITING');
assert(
  !/"use strict"[,;]\s*self\.skipWaiting\(\)/.test(sw),
  'service worker must not skipWaiting unconditionally',
);
assert(sw.includes('index.html'), 'service worker must precache the shell');

const indexHtml = readFileSync(resolve(dist, 'index.html'), 'utf8');
assert(!indexHtml.includes('registerSW.js'), 'old auto-register script must not be injected');
assert(indexHtml.includes('manifest.webmanifest'), 'manifest link missing');

const server = spawn(
  'pnpm',
  ['-C', 'apps/app', 'exec', 'vite', 'preview', '--host', '127.0.0.1', '--port', '4175', '--strictPort'],
  { stdio: 'ignore' },
);
const baseUrl = 'http://127.0.0.1:4175';
for (let attempt = 0; attempt < 50; attempt += 1) {
  try {
    const response = await fetch(baseUrl);
    if (response.ok) break;
  } catch {
    await new Promise((done) => setTimeout(done, 100));
  }
}

const browser = await chromium.launch();
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`${baseUrl}/login`);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((resolve) => {
        navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true });
        setTimeout(resolve, 3000);
      });
    }
  });
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('heading', { name: 'Sign in' }).waitFor({ timeout: 10_000 });
  console.log('PWA check OK: manifest, SW prompt mode, offline shell');
} finally {
  await browser.close();
  server.kill('SIGTERM');
}
