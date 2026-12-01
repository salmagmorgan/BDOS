import { test, expect, request as pwRequest } from '@playwright/test';

export const SETUP_PASSWORD = 'e2e-setup-password';
export const OWNER = { email: 'owner@tbc.test', name: 'Olivia Owner', password: 'owner-password-1' };

export const VIEWS = ['dashboard', 'pipeline', 'prep', 'library', 'analytics', 'team', 'forecast', 'historical',
  'contacts', 'initiatives', 'reports', 'settings', 'datamgmt', 'audit'];

/** Collects uncaught errors and console errors on a page. */
export function trackErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  return errors;
}

const H = { 'Content-Type': 'application/json', 'X-BDOS': '1' };

/** An API session for the owner, setting the owner up first if needed. */
async function ownerApi(baseURL) {
  const api = await pwRequest.newContext({ baseURL });
  let r = await api.post('/api/login', { headers: H, data: { email: OWNER.email, password: OWNER.password } });
  if (r.status() === 409) r = await api.post('/api/setup-owner', { headers: H, data: { ...OWNER, setupPassword: SETUP_PASSWORD } });
  expect(r.status(), await r.text()).toBe(200);
  return api;
}

/** Makes sure an account exists (through the owner's invite + accept flow) and returns its sign-in. */
export async function account(baseURL, { name, role = 'editor' }) {
  const email = `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@tbc.test`;
  const password = `${role}-pass-${name.length}x`;
  const api = await ownerApi(baseURL);
  const added = await api.post('/api/users', { headers: H, data: { email, name, role } });
  if (added.status() === 200) {
    const { token } = await added.json();
    const ok = await api.post('/api/accept-invite', { headers: H, data: { token, password } });
    expect(ok.status()).toBe(200);
  } else {
    expect(added.status()).toBe(409);   // already exists from an earlier test
  }
  await api.dispose();
  return { email, password, name };
}

export async function signInAs(page, { email, password }) {
  await page.goto('/');
  await expect(page.locator('#login-email')).toBeVisible();
  await page.fill('#login-email', email);
  await page.fill('#login-password', password);
  await page.click('#login-btn');
  await expect(page.locator('#view-root .kpi-card').first()).toBeVisible({ timeout: 20_000 });
}

/** Signs in as a person with the given name and role, creating the account if needed. */
export async function signIn(page, { name = 'Editor One', role = 'editor' } = {}) {
  await signInAs(page, await account(test.info().project.use.baseURL, { name, role }));
}

/** Waits until all of this page's writes to the server have finished. */
export async function settled(page) {
  await page.waitForFunction(() => BDOS_STORE.inflight === 0 && Object.keys(BDOS_STORE.queues).length === 0);
}

export async function serverValue(request, cookieSource, key) {
  const cookies = await cookieSource.cookies();
  const r = await request.get(`/api/kv/${encodeURIComponent(key)}`, {
    headers: { Cookie: cookies.map((c) => `${c.name}=${c.value}`).join('; ') },
  });
  expect(r.status()).toBe(200);
  return JSON.parse((await r.json()).value);
}
