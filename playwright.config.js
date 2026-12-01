import { defineConfig } from '@playwright/test';

// End-to-end tests run against the production build (`npm run build` first), three ways:
//   node-server      the BDOS server (`npm start`) with the file store, on port 8123
//   vercel-postgres  the Vercel function with a Postgres store, as Vercel runs it, on port 8124
//   static           the build as plain files with no server (data stays in the browser), on 4174
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  workers: 1,
  // On CI a failed test is tried once more; Playwright then reports it as flaky rather than passing silently.
  retries: process.env.CI ? 1 : 0,
  fullyParallel: false,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    viewport: { width: 1440, height: 900 },
    trace: 'off',
  },
  projects: [
    // server.spec.js starts from an empty workspace (it sets up the owner), so it runs first.
    { name: 'node-server', testMatch: 'server.spec.js', use: { baseURL: 'http://127.0.0.1:8123' } },
    { name: 'node-server-features', testMatch: 'features.spec.js', dependencies: ['node-server'], use: { baseURL: 'http://127.0.0.1:8123' } },
    { name: 'vercel-postgres', testMatch: 'server.spec.js', use: { baseURL: 'http://127.0.0.1:8124' } },
    { name: 'vercel-postgres-features', testMatch: 'features.spec.js', dependencies: ['vercel-postgres'], use: { baseURL: 'http://127.0.0.1:8124' } },
    { name: 'static', testMatch: 'static.spec.js', use: { baseURL: 'http://127.0.0.1:4174' } },
  ],
  webServer: [
    { command: 'node tests/e2e/start-server.js', url: 'http://127.0.0.1:8123/api/health', reuseExistingServer: false, timeout: 30_000 },
    { command: 'node tests/e2e/start-vercel-like.js', url: 'http://127.0.0.1:8124/api/health', reuseExistingServer: false, timeout: 30_000 },
    { command: 'npx vite preview --port 4174 --strictPort --host 127.0.0.1', url: 'http://127.0.0.1:4174/', reuseExistingServer: false, timeout: 30_000 },
  ],
});
