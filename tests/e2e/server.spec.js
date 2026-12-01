// The app running on the BDOS server: accounts, roles, shared data, merging and sync.
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
const SEED_COUNT = JSON.parse(fs.readFileSync(new URL('../../seed/opportunities.json', import.meta.url))).length;
import { VIEWS, OWNER, SETUP_PASSWORD, trackErrors, signIn, signInAs, settled, serverValue } from './helpers.js';

test.describe.configure({ mode: 'serial' });
const ctxOpts = () => ({ baseURL: test.info().project.use.baseURL });

test('asks for sign-in and rejects a wrong password', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#login-email')).toBeVisible();
  await expect(page.locator('#view-root .kpi-card')).toHaveCount(0);
  await page.fill('#login-email', 'someone@tbc.test');
  await page.fill('#login-password', 'not-the-password');
  await page.click('#login-btn');
  await expect(page.locator('#login-error')).toHaveText(/do not match/);
});

test('an owner sets up their account with the setup password, and the workspace is set up from the tracker', async ({ page, request, context }) => {
  const errors = trackErrors(page);
  await page.goto('/');
  await page.fill('#login-email', OWNER.email);
  await page.fill('#login-password', 'anything-at-all');
  await page.click('#login-btn');
  await expect(page.locator('.modal-title')).toHaveText('Set up your owner account');
  await page.fill('#setup-name', OWNER.name);
  await page.fill('#setup-key', 'wrong-setup-password');
  await page.fill('#setup-pass', OWNER.password);
  await page.fill('#setup-pass2', OWNER.password);
  await page.click('#login-btn');
  await expect(page.locator('#login-error')).toHaveText(/setup password is not right/);
  await page.fill('#setup-key', SETUP_PASSWORD);
  await page.click('#login-btn');
  await expect(page.locator('#view-root .kpi-card').first()).toBeVisible({ timeout: 20_000 });
  // The 409 (setup needed) and 401 (wrong setup password) above are expected; check from here on.
  errors.length = 0;

  await expect(page.locator('#sync-text')).toHaveText('Synced to team workspace');
  await expect(page.locator('.user-chip')).toContainText('Olivia Owner');
  await expect(page.locator('.user-chip')).toContainText('Owner');
  expect(await page.evaluate(() => state.opportunities.length)).toBe(SEED_COUNT);
  await settled(page);
  expect((await serverValue(request, context, 'bdos:opportunities')).length).toBe(SEED_COUNT);
  expect(errors).toEqual([]);
});

test('an owner invites someone from Team Access, and the invite link lets them in with the right access', async ({ page, browser }) => {
  await signInAs(page, OWNER);
  await expect(page.locator('.nav-item', { hasText: 'Team Access' })).toBeVisible();
  await page.locator('.nav-item', { hasText: 'Team Access' }).click();
  await expect(page.locator('#view-root')).toContainText('owner@tbc.test');
  await page.fill('#acc-name', 'Nadia New');
  await page.fill('#acc-email', 'nadia.new@tbc.test');
  await page.selectOption('#acc-role', 'viewer');
  await page.getByRole('button', { name: 'Add' }).click();
  const link = await page.locator('#invite-url').inputValue();
  expect(link).toMatch(/#invite=/);

  // The email to send it is prepared for Outlook.
  await page.getByRole('button', { name: 'Send via Outlook' }).click();
  await expect(page.locator('#mail-to')).toHaveValue('nadia.new@tbc.test');
  expect(await page.locator('#mail-body').inputValue()).toContain(link);
  await page.evaluate(() => closeModal());
  await expect(page.locator('#view-root')).toContainText('Invite sent');

  const ctx = await browser.newContext(ctxOpts());
  const p2 = await ctx.newPage();
  await p2.goto(link);
  await expect(p2.locator('.modal-title')).toHaveText('Welcome, Nadia');
  await expect(p2.locator('.modal')).toContainText('view-only');
  await p2.fill('#invite-pass', 'nadia-password-1');
  await p2.fill('#invite-pass2', 'nadia-password-1');
  await p2.click('#login-btn');
  await expect(p2.locator('#view-root .kpi-card').first()).toBeVisible({ timeout: 20_000 });
  await expect(p2.locator('.user-chip')).toContainText('Viewer');
  await expect(p2.locator('.nav-item', { hasText: 'Team Access' })).toHaveCount(0);

  // The owner makes her an editor; it applies without signing in again.
  await page.reload();
  await page.evaluate(() => setView('access'));
  await page.locator('tr', { hasText: 'nadia.new@tbc.test' }).locator('select').selectOption('editor');
  await expect(page.locator('.toast')).toContainText('now Editor');
  expect(await p2.evaluate(async () => (await BDOS_STORE.api('PUT', 'api/kv/bdos:highPotentialThreshold', { value: '1000000', baseRev: null })).status)).toBe(200);

  // Removing her signs her out.
  page.once('dialog', (d) => d.accept());
  await page.locator('tr', { hasText: 'nadia.new@tbc.test' }).getByRole('button', { name: 'Remove' }).click();
  await expect(page.locator('#view-root')).not.toContainText('nadia.new@tbc.test');
  await p2.evaluate(() => saveKey('bdos:highPotentialThreshold', 1000000));
  await expect(p2.locator('#login-password')).toBeVisible();
  await ctx.close();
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

  // A reload stays on the page it was on, and the new proposal is there.
  const before = await page.evaluate(() => [location.hash, state.view]);
  await page.reload();
  await page.waitForFunction((v) => state.view === v && state.opportunities.length > 0, before[1]);
  expect(await page.evaluate(() => [location.hash, state.view])).toEqual(before);
  expect(await page.evaluate(() => state.opportunities.some((o) => o.name === 'E2E Market Entry Study'))).toBe(true);

  // The audit trail records who did it.
  await page.evaluate(() => setView('audit'));
  await expect(page.locator('#view-root')).toContainText('E2E Market Entry Study');
  await expect(page.locator('#view-root')).toContainText('Editor One');

  // A second person sees it after signing in.
  const other = await browser.newContext(ctxOpts());
  const p2 = await other.newPage();
  await signIn(p2, { name: 'Editor Two' });
  expect(await p2.evaluate(() => state.opportunities.some((o) => o.name === 'E2E Market Entry Study'))).toBe(true);
  await other.close();
});

test('two editors saving at the same time keep both changes, and each sees the other\'s', async ({ browser, request }) => {
  const ca = await browser.newContext(ctxOpts()), cb = await browser.newContext(ctxOpts());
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
  expect(stored.length).toBe(SEED_COUNT + 1);
  const activity = (await serverValue(request, ca, 'bdos:activity')).map((x) => x.text);
  expect(activity).toEqual(expect.arrayContaining(['Alice edit', 'Bassem edit']));

  // Bassem's browser already holds the merged list; Alice's picks it up on the next sync.
  expect(await b.evaluate((id) => state.opportunities.find((o) => o.id === id).notes, id1)).toBe('edited by Alice');
  await a.evaluate(async () => { await BDOS_STORE.pull(); bdosRefreshIfIdle(); });
  expect(await a.evaluate((id) => state.opportunities.find((o) => o.id === id).notes, id2)).toBe('edited by Bassem');
  await ca.close(); await cb.close();
});

test('viewers can look around but cannot change anything', async ({ browser, request }) => {
  const ctx = await browser.newContext(ctxOpts());
  const page = await ctx.newPage();
  await signIn(page, { name: 'Viewer Vee', role: 'viewer' });
  await page.evaluate(() => setView('pipeline'));
  await expect(page.getByRole('button', { name: 'New Proposal' })).toHaveCount(0);

  // The UI blocks edit actions…
  await page.evaluate(() => openOppModal());
  await expect(page.locator('.toast')).toContainText('View-only access');
  // …and the server refuses writes even if the UI is bypassed.
  const status = await page.evaluate(async () => (await BDOS_STORE.api('PUT', 'api/kv/bdos:team', { value: '[]', baseRev: null })).status);
  expect(status).toBe(403);
  expect((await serverValue(request, ctx, 'bdos:team')).length).toBeGreaterThan(0);
  await ctx.close();
});

test('people can change their own password', async ({ page }) => {
  await signIn(page, { name: 'Pat Password' });
  await page.locator('.user-chip').click();
  await page.fill('#pw-current', 'editor-pass-12x');
  await page.fill('#pw-next', 'a-new-password-1');
  await page.fill('#pw-next2', 'a-new-password-1');
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.locator('.toast')).toContainText('Password changed');
  await page.locator('.user-chip').click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.locator('#login-password')).toBeVisible();
  await page.fill('#login-email', 'pat.password@tbc.test');
  await page.fill('#login-password', 'a-new-password-1');
  await page.click('#login-btn');
  await expect(page.locator('.user-chip')).toContainText('Pat Password');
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
