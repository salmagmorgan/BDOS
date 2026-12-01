// The app running on the BDOS server: sign-in, roles, shared data, merging and sync.
import { test, expect } from '@playwright/test';
import { VIEWS, VIEWER_PASSWORD, trackErrors, signIn, settled, serverValue } from './helpers.js';

test.describe.configure({ mode: 'serial' });

test('asks for sign-in and rejects a wrong password', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#login-name')).toBeVisible();
  await expect(page.locator('#view-root .kpi-card')).toHaveCount(0);
  await page.fill('#login-name', 'Someone');
  await page.fill('#login-password', 'not-the-password');
  await page.click('#login-btn');
  await expect(page.locator('#login-error')).toHaveText(/not right/);
});

test('first editor sign-in sets up the workspace from the tracker', async ({ page, request, context }) => {
  const errors = trackErrors(page);
  await signIn(page);
  await expect(page.locator('#sync-text')).toHaveText('Synced to team workspace');
  await expect(page.locator('.user-chip')).toContainText('Editor One');
  expect(await page.evaluate(() => state.opportunities.length)).toBe(571);
  await settled(page);
  expect((await serverValue(request, context, 'bdos:opportunities')).length).toBe(571);
  expect(errors).toEqual([]);
});

test('every view renders without errors', async ({ page }) => {
  const errors = trackErrors(page);
  await signIn(page);
  for (const v of VIEWS) {
    await page.evaluate((v) => setView(v), v);
    await expect(page.locator('#view-root')).not.toBeEmpty();
  }
  expect(errors).toEqual([]);
});

test('a proposal added in the form is saved for everyone and survives a reload', async ({ page, browser, request, context }) => {
  await signIn(page);
  await page.evaluate(() => setView('pipeline'));
  await page.getByRole('button', { name: 'New Proposal' }).click();
  await page.fill('#f-name', 'E2E Market Entry Study');
  await page.fill('#f-client', 'E2E Client');
  await page.fill('#f-value', '250000');
  await page.locator('.modal-foot .btn-primary').click();
  await settled(page);
  const saved = (await serverValue(request, context, 'bdos:opportunities')).find((o) => o.name === 'E2E Market Entry Study');
  expect(saved).toMatchObject({ client: 'E2E Client', value: 250000 });

  await page.reload();
  await expect(page.locator('#view-root .kpi-card').first()).toBeVisible();
  expect(await page.evaluate(() => state.opportunities.some((o) => o.name === 'E2E Market Entry Study'))).toBe(true);

  // The audit trail records who did it.
  await page.evaluate(() => setView('audit'));
  await expect(page.locator('#view-root')).toContainText('E2E Market Entry Study');
  await expect(page.locator('#view-root')).toContainText('Editor One');

  // A second person sees it after signing in.
  const other = await browser.newContext({ baseURL: test.info().project.use.baseURL });
  const p2 = await other.newPage();
  await signIn(p2, { name: 'Editor Two' });
  expect(await p2.evaluate(() => state.opportunities.some((o) => o.name === 'E2E Market Entry Study'))).toBe(true);
  await other.close();
});

test('two editors saving at the same time keep both changes, and each sees the other\'s', async ({ browser, request }) => {
  const opts = { baseURL: test.info().project.use.baseURL };
  const ca = await browser.newContext(opts), cb = await browser.newContext(opts);
  const a = await ca.newPage(), b = await cb.newPage();
  await signIn(a, { name: 'Alice' });
  await signIn(b, { name: 'Bassem' });
  const [id1, id2] = await a.evaluate(() => [state.opportunities[0].id, state.opportunities[1].id]);

  // Both edit from the same starting point, different records.
  await a.evaluate((id) => { state.opportunities.find((o) => o.id === id).notes = 'edited by Alice'; saveKey('bdos:opportunities', state.opportunities); logActivity('edit', 'Alice edit'); }, id1);
  await settled(a);
  await b.evaluate((id) => { state.opportunities.find((o) => o.id === id).notes = 'edited by Bassem'; saveKey('bdos:opportunities', state.opportunities); logActivity('edit', 'Bassem edit'); }, id2);
  await settled(b);

  const stored = await serverValue(request, ca, 'bdos:opportunities');
  expect(stored.find((o) => o.id === id1).notes).toBe('edited by Alice');
  expect(stored.find((o) => o.id === id2).notes).toBe('edited by Bassem');
  expect(stored.length).toBe(572);
  const activity = (await serverValue(request, ca, 'bdos:activity')).map((x) => x.text);
  expect(activity).toEqual(expect.arrayContaining(['Alice edit', 'Bassem edit']));

  // Bassem's browser already holds the merged list; Alice's picks it up on the next sync.
  expect(await b.evaluate((id) => state.opportunities.find((o) => o.id === id).notes, id1)).toBe('edited by Alice');
  await a.evaluate(async () => { await BDOS_STORE.pull(); bdosRefreshIfIdle(); });
  expect(await a.evaluate((id) => state.opportunities.find((o) => o.id === id).notes, id2)).toBe('edited by Bassem');
  await ca.close(); await cb.close();
});

test('viewers can look around but cannot change anything', async ({ browser, request }) => {
  const ctx = await browser.newContext({ baseURL: test.info().project.use.baseURL });
  const page = await ctx.newPage();
  await signIn(page, { name: 'Viewer Vee', password: VIEWER_PASSWORD });
  await page.evaluate(() => setView('pipeline'));
  await expect(page.getByRole('button', { name: 'New Proposal' })).toHaveCount(0);

  // The UI blocks edit actions…
  await page.evaluate(() => openOppModal());
  await expect(page.locator('.toast')).toContainText('Viewer mode');
  // …and the server refuses writes even if the UI is bypassed.
  const status = await page.evaluate(async () => (await BDOS_STORE.api('PUT', 'api/kv/bdos:team', { value: '[]', baseRev: null })).status);
  expect(status).toBe(403);
  expect((await serverValue(request, ctx, 'bdos:team')).length).toBeGreaterThan(0);
  await ctx.close();
});

test('an expired session asks the person to sign in again', async ({ page, context }) => {
  await signIn(page);
  await context.clearCookies();
  await page.evaluate(() => { saveKey('bdos:highPotentialThreshold', 1000000); });
  await expect(page.locator('#login-password')).toBeVisible();
  await expect(page.locator('.modal')).toContainText('session has ended');
});

test('signing out returns to the sign-in screen', async ({ page }) => {
  await signIn(page);
  await page.locator('.user-chip').click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.locator('#login-password')).toBeVisible();
});
