// Initiatives (plan, steps, milestones, notes, export), Historical compare, and Outlook sharing,
// run against the server (file store) and the Vercel function (Postgres).
import { test, expect } from '@playwright/test';
import { signIn, settled, serverValue, trackErrors } from './helpers.js';

test.describe.configure({ mode: 'serial' });

test('an initiative is saved with its plan, steps, milestones and notes, and exports as a report', async ({ page, request, context }) => {
  const errors = trackErrors(page);
  await signIn(page, { name: 'Mostafa Serag' });
  await page.evaluate(() => setView('initiatives'));
  await page.evaluate(() => openInitiativeModal());
  await page.fill('#i-name', 'Banking Sector Push');
  await page.fill('#i-task', 'Win 3 banking clients by Q3');
  await page.fill('#i-start', '2026-11-01');
  await page.fill('#i-due', '2027-06-30');
  await page.fill('#i-owner', 'Mostafa Serag');
  await page.fill('#i-supporting', 'Youssef Ottuzbir, Hazem Hamdy');
  await page.fill('#i-plan', 'Target the top 20 banks, newsletter first, then calls.');
  await page.fill('#init-steps .st-title', 'Build the target list');
  await page.fill('#init-steps .st-owner', 'Hazem Hamdy');
  await page.fill('#init-steps .st-due', '2026-11-20');
  await page.getByRole('button', { name: 'Add step' }).click();
  const step2 = page.locator('#init-steps .init-step').nth(1);
  await step2.locator('.st-title').fill('Send the newsletter');
  await step2.locator('.st-owner').fill('Youssef Ottuzbir');
  await step2.locator('.st-start').fill('2026-12-01');
  await step2.locator('.st-due').fill('2026-12-15');
  await page.fill('#init-ms .ms-title', 'First 5 meetings booked');
  await page.fill('#init-ms .ms-owner', 'Mostafa Serag');
  await page.fill('#init-ms .ms-due', '2027-01-31');
  await page.fill('#i-firstnote', 'Kick-off agreed with the partners.');
  await page.getByRole('button', { name: 'Add Initiative' }).click();

  // The detail view opens with everything in it.
  const modal = page.locator('.modal');
  await expect(modal.locator('.modal-title')).toHaveText('Banking Sector Push');
  for (const text of ['Target the top 20 banks', 'Build the target list', 'Hazem Hamdy', 'Send the newsletter', 'First 5 meetings booked', 'Kick-off agreed']) {
    await expect(modal).toContainText(text);
  }

  // Notes, step status and milestones are updated from the view.
  await page.fill('#init-note', 'Met Bank A; they want a proposal in January.');
  await page.getByRole('button', { name: 'Save note' }).click();
  await expect(modal).toContainText('Met Bank A');
  await modal.getByLabel('Status of Build the target list').selectOption('Done');
  await modal.getByLabel('First 5 meetings booked reached').check();
  await expect(modal).toContainText('Steps (1/2 done)');
  await expect(modal).toContainText('Key milestones (1/1 reached)');
  await settled(page);

  const saved = (await serverValue(request, context, 'bdos:initiatives')).find((i) => i.name === 'Banking Sector Push');
  expect(saved).toMatchObject({ task: 'Win 3 banking clients by Q3', startDate: '2026-11-01', dueDate: '2027-06-30', owner: 'Mostafa Serag', supporting: 'Youssef Ottuzbir, Hazem Hamdy' });
  expect(saved.steps.map((s) => [s.title, s.owner, s.status])).toEqual([['Build the target list', 'Hazem Hamdy', 'Done'], ['Send the newsletter', 'Youssef Ottuzbir', 'Not Started']]);
  expect(saved.milestones[0]).toMatchObject({ title: 'First 5 meetings booked', owner: 'Mostafa Serag', due: '2027-01-31', done: true });
  expect(saved.notesLog.map((n) => n.text)).toEqual(['Kick-off agreed with the partners.', 'Met Bank A; they want a proposal in January.']);
  expect(saved.notesLog[1].author).toBe('Mostafa Serag');

  // The report has every part of it.
  const html = await page.evaluate((id) => buildInitiativesReportHTML([id]), saved.id);
  for (const text of ['Banking Sector Push — Initiative Report', 'Target the top 20 banks', 'Build the target list', 'Send the newsletter', 'First 5 meetings booked', 'Met Bank A', 'Youssef Ottuzbir']) {
    expect(html).toContain(text);
  }
  const popup = page.waitForEvent('popup');
  await modal.getByRole('button', { name: 'Export report' }).click();
  const report = await popup;
  await expect(report.locator('h1')).toHaveText('Banking Sector Push — Initiative Report');
  await report.close();

  const download = page.waitForEvent('download');
  await modal.getByRole('button', { name: 'Excel' }).click();
  expect((await download).suggestedFilename()).toMatch(/^Banking_Sector_Push_.*\.xlsx$/);

  // The list shows progress and the next milestone.
  await page.evaluate(() => closeModal());
  const row = page.locator('tr', { hasText: 'Banking Sector Push' });
  await expect(row).toContainText('1/2 steps');
  await expect(row).toContainText('Nov 1, 2026 – Jun 30, 2027');
  expect(errors).toEqual([]);
});

test('viewers can open an initiative and export it, but not edit it', async ({ page }) => {
  await signIn(page, { name: 'Viewer Vic', role: 'viewer' });
  await page.evaluate(() => setView('initiatives'));
  await page.locator('tr', { hasText: 'Banking Sector Push' }).click();
  const modal = page.locator('.modal');
  await expect(modal).toContainText('Met Bank A');
  await expect(modal.getByRole('button', { name: 'Edit' })).toHaveCount(0);
  await expect(modal.getByRole('button', { name: 'Save note' })).toHaveCount(0);
  await expect(modal.getByRole('button', { name: 'Export report' })).toBeVisible();
});

test('Historical Business compares two years by sector and by client', async ({ page }) => {
  await signIn(page);
  await page.evaluate(() => setView('historical'));
  await page.getByRole('button', { name: 'Compare years' }).click();
  await expect(page.locator('.panel-title')).toContainText('Sectors: 2024 vs 2025');
  await expect(page.locator('#view-root')).toContainText('Real Estate');

  // The totals agree with the app's own won-revenue figures.
  const check = await page.evaluate(() => {
    const total = compareData().reduce((s, r) => s + r.b.wonVal, 0);
    const expected = wonRevenueOpps(state.cmp.b).reduce((s, x) => s + x.value, 0);
    const sent = compareData().reduce((s, r) => s + r.b.sent, 0);
    return { total, expected, sent, sentExpected: state.opportunities.filter((o) => oppYear(o) === state.cmp.b).length };
  });
  expect(check.total).toBeCloseTo(check.expected, 0);
  expect(check.sent).toBe(check.sentExpected);

  await page.getByText('By client', { exact: true }).click();
  await expect(page.locator('.panel-title')).toContainText('Clients: 2024 vs 2025');
  expect(await page.evaluate(() => compareData().some((r) => r.label === 'TAQA' && r.a.sent > 0))).toBe(true);
  // The search box narrows the comparison.
  await page.fill('.search-input', 'taqa');
  await expect(page.locator('#view-root tbody tr').first()).toContainText('TAQA');
  await page.evaluate(() => clearSearch());

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Excel' }).click();
  expect((await download).suggestedFilename()).toBe('BDOS_2024_vs_2025_by_client.xlsx');

  await page.getByRole('button', { name: /Back to/ }).click();
  await expect(page.getByRole('button', { name: 'Compare years' })).toBeVisible();
});

test('a proposal in preparation is shared via Outlook with the responsible person and the team', async ({ page, browser }) => {
  await signIn(page);
  await page.evaluate(() => setView('prep'));
  await page.evaluate(() => openPrepItemModal());
  await page.fill('#pi-name', 'Retail Growth Strategy');
  await page.fill('#pi-client', 'Client X');
  await page.fill('#pi-owner', 'Mostafa Serag');
  await page.fill('#pi-due', '2027-01-10');
  await page.getByRole('button', { name: 'Add to Preparation' }).click();
  await page.locator('tr', { hasText: 'Retail Growth Strategy' }).getByRole('button', { name: '✉ Share' }).click();

  await expect(page.locator('#mail-to')).toHaveValue('mostafa.serag@theboardconsulting.com');
  await expect(page.locator('#mail-cc')).toHaveValue('y.otuzbir@theboardconsulting.com');
  await expect(page.locator('#mail-subject')).toHaveValue('Proposal to prepare: Retail Growth Strategy — Client X');
  expect(await page.locator('#mail-body').inputValue()).toContain('Due: Jan 10, 2027');

  // Capture what the app opens (the test machine has no internet, so the page itself can't load).
  await page.evaluate(() => { window.__opened = []; window.open = (u, t, f) => { window.__opened.push([u, t, f]); return null; }; });
  await page.getByRole('button', { name: 'Open in Outlook on the web' }).click();
  const [[opened, target, features]] = await page.evaluate(() => window.__opened);
  expect([target, features]).toEqual(['_blank', 'noopener']);
  const url = new URL(opened);
  expect(url.origin + url.pathname).toBe('https://outlook.office.com/mail/deeplink/compose');
  expect(url.searchParams.get('to')).toBe('mostafa.serag@theboardconsulting.com');
  expect(url.searchParams.get('cc')).toBe('y.otuzbir@theboardconsulting.com');
  expect(url.searchParams.get('subject')).toBe('Proposal to prepare: Retail Growth Strategy — Client X');

  const mailto = await page.evaluate(() => outlookLinks(shareMailRead()).app);
  expect(mailto).toMatch(/^mailto:mostafa\.serag%40theboardconsulting\.com\?cc=y\.otuzbir%40theboardconsulting\.com&subject=/);

  // The whole queue goes to everyone with an email.
  await page.evaluate(() => closeModal());
  await page.getByRole('button', { name: 'Share list via Outlook' }).click();
  const to = await page.locator('#mail-to').inputValue();
  expect(to).toContain('mostafa.serag@theboardconsulting.com');
  expect(to).toContain('y.otuzbir@theboardconsulting.com');
  expect(await page.locator('#mail-body').inputValue()).toContain('Retail Growth Strategy');
});

test('team members carry an email address used for sharing', async ({ page }) => {
  await signIn(page);
  await page.evaluate(() => setView('team'));
  await page.evaluate(() => openTeamModal(state.team.find((t) => t.name === 'Hazem Hamdy').id));
  await page.fill('#t-email', 'not-an-email');
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await expect(page.locator('.toast')).toContainText("doesn't look right");
  await page.fill('#t-email', 'Hazem.Hamdy@theboardconsulting.com');
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await settled(page);
  expect(await page.evaluate(() => teamEmail('Hazem Hamdy'))).toBe('hazem.hamdy@theboardconsulting.com');
  await expect(page.locator('#view-root')).toContainText('hazem.hamdy@theboardconsulting.com');
});
