import { expect } from '@playwright/test';

export const SERVER = 'http://127.0.0.1:8123';
export const STATIC = 'http://127.0.0.1:4174';
export const EDITOR_PASSWORD = 'e2e-editor-password';
export const VIEWER_PASSWORD = 'e2e-viewer-password';

export const VIEWS = ['dashboard', 'pipeline', 'prep', 'library', 'analytics', 'team', 'forecast', 'historical',
  'contacts', 'initiatives', 'reports', 'settings', 'datamgmt', 'audit'];

/** Collects uncaught errors and console errors on a page. */
export function trackErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  return errors;
}

export async function signIn(page, { name = 'Editor One', password = EDITOR_PASSWORD } = {}) {
  await page.goto(SERVER + '/');
  await expect(page.locator('#login-name')).toBeVisible();
  await page.fill('#login-name', name);
  await page.fill('#login-password', password);
  await page.click('#login-btn');
  await expect(page.locator('#view-root .kpi-card').first()).toBeVisible({ timeout: 20_000 });
}

/** Waits until all of this page's writes to the server have finished. */
export async function settled(page) {
  await page.waitForFunction(() => BDOS_STORE.inflight === 0 && Object.keys(BDOS_STORE.queues).length === 0);
}

export async function serverValue(request, cookieSource, key) {
  const cookies = await cookieSource.cookies();
  const r = await request.get(`${SERVER}/api/kv/${encodeURIComponent(key)}`, {
    headers: { Cookie: cookies.map((c) => `${c.name}=${c.value}`).join('; ') },
  });
  expect(r.status()).toBe(200);
  return JSON.parse((await r.json()).value);
}
