// Initiatives (plan, steps, milestones, notes, export), Historical compare, and Outlook sharing,
// run against the server (file store) and the Vercel function (Postgres).
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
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
  await page.evaluate(() => { setView('historical'); setHistoricalYear(2025); });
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

  await expect(page.locator('#mail-to')).toHaveValue('m.serag@theboardconsulting.com');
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
  expect(url.searchParams.get('to')).toBe('m.serag@theboardconsulting.com');
  expect(url.searchParams.get('cc')).toBe('y.otuzbir@theboardconsulting.com');
  expect(url.searchParams.get('subject')).toBe('Proposal to prepare: Retail Growth Strategy — Client X');

  const mailto = await page.evaluate(() => outlookLinks(shareMailRead()).app);
  expect(mailto).toMatch(/^mailto:m\.serag%40theboardconsulting\.com\?cc=y\.otuzbir%40theboardconsulting\.com&subject=/);

  // The whole queue goes to everyone with an email.
  await page.evaluate(() => closeModal());
  await page.getByRole('button', { name: 'Share list via Outlook' }).click();
  const to = await page.locator('#mail-to').inputValue();
  expect(to).toContain('m.serag@theboardconsulting.com');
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

test('Performance & Analytics exports a report and an Excel file of the numbers', async ({ page }) => {
  await signIn(page);
  await page.evaluate(() => setView('analytics'));
  const popup = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Export report' }).click();
  const report = await popup;
  await expect(report.locator('h1')).toContainText('Performance & Analytics');
  await expect(report.locator('body')).toContainText('Hit Rate Analysis');
  expect(await report.locator('button, select').count()).toBe(0);
  await report.close();

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Excel' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^BDOS_Analytics_\d{4}\.xlsx$/);
  const XLSX = await import('xlsx');
  const wb = XLSX.read(fs.readFileSync(await file.path()));
  expect(wb.SheetNames).toEqual(['Hit rate by year', 'Departments', 'Revenue by department', 'Sectors', 'Seasonality by month', 'Seasonality by quarter', 'Countries']);
  const years = XLSX.utils.sheet_to_json(wb.Sheets['Hit rate by year']);
  expect(years.map((r) => r.Year)).toEqual(expect.arrayContaining([2024, 2025]));
});

test('BD updates meetings: notes and next steps, carried over and compared with the previous meeting', async ({ page, browser }) => {
  const errors = trackErrors(page);
  await signIn(page, { name: 'Mostafa Serag' });
  await page.locator('.nav-item', { hasText: 'BD Updates Meeting' }).click();
  await page.getByRole('button', { name: 'New meeting' }).first().click();
  await page.fill('#mt-date', '2026-11-17');
  await page.fill('#mt-attendees', 'Mostafa Serag, Youssef Ottuzbir');
  const picked = await page.locator('.mt-pick:checked').count();
  expect(picked).toBeGreaterThanOrEqual(5);
  await page.getByRole('button', { name: 'Start meeting' }).click();
  await expect(page.locator('#view-root')).toContainText('BD Updates Meeting — Nov 17, 2026');

  const first = page.locator('#view-root .meeting-item').first();
  const name = (await first.locator('.panel-title').innerText()).replace(/^1\. /, '');
  await first.locator('textarea').fill('Client wants a revised scope; decision in December.');
  await first.locator('textarea').blur();
  await first.getByRole('button', { name: 'Add next step' }).click();
  await page.locator('#view-root .meeting-item').first().getByLabel('Next step').fill('Send the revised scope');
  await page.locator('#view-root .meeting-item').first().getByLabel('Next step').blur();
  await page.locator('#view-root .meeting-item').first().getByLabel('By when').fill('2026-11-24');
  await page.locator('#view-root .meeting-item').first().getByLabel('By when').blur();
  await settled(page);

  // Next meeting: the open step carries over and last meeting's notes sit beside the new ones.
  await page.getByRole('button', { name: 'All meetings' }).click();
  await expect(page.locator('#view-root')).toContainText('Send the revised scope');   // open next steps panel
  await page.getByRole('button', { name: 'New meeting' }).first().click();
  await page.fill('#mt-date', '2026-12-01');
  await expect(page.locator('.modal')).toContainText('From last meeting');
  await page.getByRole('button', { name: 'Start meeting' }).click();
  const card = page.locator('#view-root .meeting-item', { hasText: name }).first();
  await expect(card).toContainText('Last meeting · Nov 17, 2026');
  await expect(card).toContainText('Client wants a revised scope');
  await expect(card.getByLabel('Next step')).toHaveValue('Send the revised scope');
  await card.getByLabel('Done').check();
  await settled(page);

  await page.getByRole('button', { name: 'Compare with earlier meeting' }).click();
  const cmp = page.locator('.modal');
  await expect(cmp).toContainText('Nov 17, 2026');
  await expect(cmp.locator('tr', { hasText: name })).toContainText('1/1 earlier steps done');

  const html = await page.evaluate(() => { const m = meetingsSorted()[0]; return [meetingReportHTML(m), meetingReportHTML(m, meetingsSorted()[1].id)]; });
  expect(html[0]).toContain('Send the revised scope');
  expect(html[1]).toContain('Comparison with Nov 17, 2026');
  expect(html[1]).toContain('Client wants a revised scope');
  await page.evaluate(() => closeModal());

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Excel' }).click();
  expect((await download).suggestedFilename()).toBe('BD_Meeting_2026-12-01.xlsx');

  await page.getByRole('button', { name: '✉ Share via Outlook' }).click();
  expect(await page.locator('#mail-to').inputValue()).toContain('m.serag@theboardconsulting.com');
  expect(await page.locator('#mail-body').inputValue()).toContain(name);
  expect(errors).toEqual([]);

  // Viewers can read and export, not edit.
  const ctx = await browser.newContext({ baseURL: test.info().project.use.baseURL });
  const v = await ctx.newPage();
  await signIn(v, { name: 'Viewer Vic', role: 'viewer' });
  await v.evaluate(() => setView('meetings'));
  await expect(v.getByRole('button', { name: 'New meeting' })).toHaveCount(0);
  await v.locator('tr', { hasText: 'Dec 1, 2026' }).click();
  await expect(v.locator('#view-root')).toContainText('Client wants a revised scope');
  await expect(v.locator('#view-root textarea')).toHaveCount(0);
  await expect(v.getByRole('button', { name: 'Export report' })).toBeVisible();
  await ctx.close();
});

test('the refresh button brings in other people\'s changes straight away', async ({ page, browser }) => {
  await signIn(page);
  const ctx = await browser.newContext({ baseURL: test.info().project.use.baseURL });
  const other = await ctx.newPage();
  await signIn(other, { name: 'Editor Two' });
  await other.evaluate(() => { state.contacts.push({ id: 'c-refresh', name: 'Refreshed Contact', company: 'ACME' }); saveKey('bdos:contacts', state.contacts); logActivity('create', 'contact'); });
  await settled(other);
  await page.evaluate(() => setView('contacts'));
  await expect(page.locator('#view-root')).not.toContainText('Refreshed Contact');
  await page.locator('#refresh-btn').click();
  await expect(page.locator('.toast')).toContainText('latest changes');
  await expect(page.locator('#view-root')).toContainText('Refreshed Contact');
  await page.locator('#refresh-btn').click();
  await expect(page.locator('.toast')).toContainText('up to date');
  await ctx.close();
});

test('the app can be installed with its own icon', async ({ page, request }) => {
  await page.goto('/');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  const manifest = await (await request.get(new URL(href, page.url()).toString())).json();
  expect(manifest).toMatchObject({ short_name: 'BDOS', display: 'standalone' });
  for (const icon of manifest.icons) {
    const r = await request.get(new URL(icon.src, new URL(href, page.url())).toString());
    expect(r.status(), icon.src).toBe(200);
  }
  const apple = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
  const r = await request.get(new URL(apple, page.url()).toString());
  expect(r.status()).toBe(200);
  expect(r.headers()['content-type']).toBe('image/png');
});

test('Data Management updates a year from the proposal tracker: preview first, then apply', async ({ page, request, context }) => {
  const XLSX = (await import('xlsx')).default || (await import('xlsx'));
  await signIn(page);
  const existing = await page.evaluate(() => state.opportunities.find((o) => o.id === 'opp_2026_1'));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
    ['Proposal Name', 'Month', 'Client', 'Category/ Industry', 'Department', 'Value EGP', 'Value $ ', 'Execution Fees', 'Status', 'Country ', 'Contract Status & Formulation', 'Responsible Person', 'Consulting share', 'Pulse Share'],
    [existing.name, 'January', existing.client, 'Real Estate', 'Pulse & Consulting', existing.value, '', '', 'Commissioned', 'EGY', '', 'Mostafa Serag', existing.consultingSplitValue, existing.pulseSplitValue],
    ['E2E Tracker Newcomer', 'November', 'Tracker Client', 'Banking', 'Consulting', 990000, '', '', 'Pending', 'EGY', '', 'Hazem', '', ''],
  ]), '2026 Consulting');
  const file = { name: 'Proposal_Tracking.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })) };

  await page.evaluate(() => setView('datamgmt'));
  await page.fill('#import-year', '2026');
  await page.setInputFiles('#import-file', file);
  await page.getByRole('button', { name: 'Preview changes' }).click();
  const results = page.locator('#import-results');
  await expect(results).toContainText('Will be updated');
  await expect(results).toContainText(existing.name);
  await expect(results).toContainText('E2E Tracker Newcomer');
  // nothing saved yet
  expect((await serverValue(request, context, 'bdos:opportunities')).find((o) => o.id === 'opp_2026_1').stage).toBe(existing.stage);

  await results.getByRole('button', { name: /^Apply/ }).click();
  await expect(page.locator('.toast')).toContainText('updated from the tracker');
  await settled(page);
  const saved = await serverValue(request, context, 'bdos:opportunities');
  expect(saved.find((o) => o.id === 'opp_2026_1')).toMatchObject({ stage: 'Won', notes: existing.notes });
  expect(saved.find((o) => o.name === 'E2E Tracker Newcomer')).toMatchObject({ client: 'Tracker Client', sector: 'Financial Services', owner: 'Hazem Hamdy', stage: 'Submitted', createdDate: '2026-11-01' });
  expect(saved.filter((o) => String(o.createdDate).startsWith('2026')).length).toBeGreaterThan(150);   // others kept
  // Put the record back as it was for the tests that follow.
  await page.evaluate((o) => { const i = state.opportunities.findIndex((x) => x.id === o.id); state.opportunities[i] = o; state.opportunities = state.opportunities.filter((x) => x.name !== 'E2E Tracker Newcomer'); saveKey('bdos:opportunities', state.opportunities); }, existing);
  await settled(page);
});

test('meeting picker sorts by latest added (or any of six orders, with a second sort) and filters in layers', async ({ page }) => {
  await signIn(page);
  await page.evaluate(() => { localStorage.removeItem('bdos-ui:meetingView'); setView('meetings'); });
  await page.getByRole('button', { name: 'New meeting' }).first().click();
  const names = () => page.locator('#mt-list label b').allInnerTexts();
  // default: latest added first
  const latest = await page.evaluate(() => state.opportunities.filter((o) => OPEN_STAGES.includes(o.stage)).sort((a, b) => addedRank(b) - addedRank(a))[0].name);
  expect((await names())[0]).toBe(latest);
  await page.getByLabel('Sort by').selectOption('fee');
  const byFee = await page.evaluate(() => state.opportunities.filter((o) => OPEN_STAGES.includes(o.stage)).sort((a, b) => (b.value || 0) - (a.value || 0))[0].name);
  expect((await names())[0]).toBe(byFee);
  // two filters at once
  const ticked = await page.locator('.mt-pick:checked').count();
  await page.getByLabel('Department').selectOption('Consulting');
  await page.getByLabel('Owner').selectOption('Mostafa Serag');
  const shown = await page.evaluate(() => [...document.querySelectorAll('.mt-pick')].map((el) => state.opportunities.find((o) => o.id === el.value)));
  expect(shown.length).toBeGreaterThan(0);
  expect(shown.every((o) => o.serviceLine === 'Consulting' && o.owner === 'Mostafa Serag')).toBe(true);
  await expect(page.locator('#mt-count')).toContainText(`${ticked} proposals ticked`);   // ticks survive filtering
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.getByRole('button', { name: 'Clear filters' })).toHaveCount(0);
  await page.evaluate(() => { localStorage.removeItem('bdos-ui:meetingView'); closeModal(); });
});

test('Executive Center: company target hidden until turned on in Settings; summary collapses', async ({ page }) => {
  await signIn(page);
  await page.evaluate(() => setView('dashboard'));
  await expect(page.locator('#view-root')).not.toContainText('Company Target');
  await expect(page.locator('.hero-banner')).not.toContainText('Target Progress');
  await expect(page.locator('.hero-banner')).toContainText('Won in');
  await page.getByRole('button', { name: /Hide summary/ }).click();
  await expect(page.locator('.hero-banner')).toHaveClass(/collapsed/);
  await page.reload();
  await expect(page.locator('.hero-banner')).toHaveClass(/collapsed/);   // remembered
  await page.getByRole('button', { name: /Show summary/ }).click();
  await page.evaluate(() => setView('settings'));
  await page.locator('#set-show-target').check();
  await page.evaluate(() => setView('dashboard'));
  await expect(page.locator('#view-root')).toContainText('Company Target');
  await page.evaluate(() => setView('settings'));
  await page.locator('#set-show-target').uncheck();
  await settled(page);
});

test('the light view can be switched on and is remembered', async ({ page }) => {
  await signIn(page);
  await page.getByRole('button', { name: 'Switch theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  const bg = await page.evaluate(() => getComputedStyle(document.querySelector('.panel')).backgroundColor);
  expect(bg).toBe('rgb(255, 255, 255)');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('button', { name: 'Switch theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('Historical Business shows proposals by year, month and sector, and lists any cell', async ({ page }) => {
  await signIn(page);
  await page.evaluate(() => setView('historical'));
  await page.getByText('2025', { exact: true }).click();
  const grid = page.locator('.ms-grid');
  await expect(grid).toContainText('Real Estate');
  // the grid's numbers add up to the year's proposals
  const counts = await page.evaluate(() => {
    const y = 2025, list = state.opportunities.filter((o) => oppYear(o) === y);
    const re = list.filter((o) => o.sector === 'Real Estate' && oppMonth(o) === 3).length;
    return { total: list.length, re };
  });
  await expect(grid.locator('tr', { hasText: 'Total' }).last()).toContainText(String(counts.total));
  // click a cell: the list shows exactly that month and sector
  await grid.locator('tr', { hasText: 'Real Estate' }).locator('td').nth(3).click();
  const rows = page.locator('#hist-proposals tbody tr.row');
  await expect(rows).toHaveCount(counts.re);
  await expect(page.locator('#hist-proposals')).toContainText(`${counts.re} shown`);
  await page.getByLabel('Group by').selectOption('sector');
  await expect(page.locator('#hist-proposals tbody')).toContainText('Real Estate ·');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await page.getByLabel('Group by').selectOption('month');
  await expect(page.locator('#hist-proposals tbody')).toContainText('Jan 2025 ·');
  const download = page.waitForEvent('download');
  await page.locator('#hist-proposals').getByRole('button', { name: 'Excel' }).click();
  expect((await download).suggestedFilename()).toBe('BDOS_2025_by_month_and_sector.xlsx');
  await page.evaluate(() => { state.histView = null; });
});

test('numbers open the proposals behind them, and a proposal leads back to its list', async ({ page }) => {
  const errors = trackErrors(page);
  await signIn(page);
  await page.evaluate(() => setView('dashboard'));
  const won = await page.evaluate(() => state.opportunities.filter((o) => oppYear(o) === CURRENT_YEAR() && o.stage === 'Won').length);
  await page.locator('.kpi-card', { hasText: 'Total Won' }).click();
  const list = page.locator('.drill-modal');
  await expect(list.locator('.modal-title')).toHaveText(/^Won in \d{4}$/);
  await expect(list.locator('tbody tr.row')).toHaveCount(won);
  // a row opens the proposal, which shows who owns it and links back to the list
  const first = await list.locator('tbody tr.row').first().locator('td').first().innerText();
  await list.locator('tbody tr.row').first().click();
  await expect(page.locator('.drawer .modal-title')).toHaveText(first.trim());
  await expect(page.locator('.drawer')).toContainText('Discussed in BD meetings');
  await page.locator('.drawer-back').click();
  await expect(list.locator('tbody tr.row')).toHaveCount(won);
  const download = page.waitForEvent('download');
  await list.getByRole('button', { name: 'Export to Excel' }).click();
  expect((await download).suggestedFilename()).toMatch(/^BDOS_Won_in_\d{4}\.xlsx$/);
  await list.locator('.close-x').click();

  // a client name in a proposal opens every proposal for that client
  const client = await page.evaluate(() => {
    const o = state.opportunities.find((x) => x.client && state.opportunities.filter((y) => y.client === x.client).length > 1);
    openOppDrawer(o.id);
    return { name: o.client, n: drillList({ client: o.client }).length };
  });
  await page.locator('.drawer .drill-link', { hasText: client.name }).first().click();
  await expect(list.locator('tbody tr.row')).toHaveCount(client.n);
  await list.locator('.close-x').click();

  // chart marks open their lists too
  await page.evaluate(() => setView('analytics'));
  const pending = await page.evaluate(() => { const y = analyticsFocusYear(); return state.opportunities.filter((o) => oppYear(o) === y && o.stage === 'Submitted').length; });
  await page.locator('[data-drill]', { hasText: 'Pending' }).first().click();
  await expect(list.locator('tbody tr.row')).toHaveCount(pending);
  await list.locator('.close-x').click();
  expect(errors).toEqual([]);
});

test('each page has its own address, and Back returns to the previous page', async ({ page }) => {
  await signIn(page);
  await page.evaluate(() => setView('dashboard'));
  await expect(page).toHaveURL(/#\/dashboard$/);
  await page.locator('.nav-item', { hasText: 'Proposal Pipeline' }).click();
  await expect(page).toHaveURL(/#\/pipeline$/);
  await page.evaluate(() => { state.historicalYear = 2025; setView('historical'); });
  await expect(page).toHaveURL(/#\/historical\/2025$/);
  await page.getByText('2024', { exact: true }).click();
  await expect(page).toHaveURL(/#\/historical\/2024$/);
  await page.goBack();
  await expect(page).toHaveURL(/#\/historical\/2025$/);
  await page.goBack();
  await expect(page).toHaveURL(/#\/pipeline$/);
  await expect(page.locator('.topbar')).toContainText('Proposal Pipeline');
  await page.goBack();
  await expect(page).toHaveURL(/#\/dashboard$/);
  // a link opens the page it names
  await page.goto('/#/historical/2025');
  await expect(page.locator('#view-root .chip.active', { hasText: '2025' })).toBeVisible();
  await page.goto('/#/historical/compare');
  await expect(page.locator('#view-root')).toContainText('Change in won value');
});

test('on a phone, tapping Won opens every won proposal', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await signIn(page);
  const won = await page.evaluate(() => state.opportunities.filter((o) => oppYear(o) === CURRENT_YEAR() && o.stage === 'Won').length);
  for (const target of [page.locator('.hero-stat', { hasText: 'Won in' }), page.locator('.kpi-card', { hasText: 'Total Won' })]) {
    await target.tap();
    await expect(page.locator('.drill-modal tbody tr.row')).toHaveCount(won);
    await expect(page.locator('#chart-tip')).toHaveCSS('opacity', '0');
    await page.locator('.drill-modal .close-x').tap();
  }
  await context.close();
});

test('a retainer client is added with start and end months, its value split equally across them', async ({ page, request, context }) => {
  const errors = trackErrors(page);
  await signIn(page);
  const before = await page.evaluate(() => hitStats(state.opportunities.filter((o) => oppYear(o) === 2026)));
  await page.evaluate(() => setView('pipeline'));
  await page.getByRole('button', { name: 'New Proposal' }).click();
  await page.locator('.kind-opt', { hasText: 'Retainer client' }).click();
  await expect(page.locator('#opp-modal-title')).toHaveText('New Retainer Client');
  await page.locator('.modal .close-x').click();
  await page.locator('.topbar .btn-retainer').click();   // the button beside New Proposal
  await expect(page.locator('#opp-modal-title')).toHaveText('New Retainer Client');
  await expect(page.locator('#f-stage')).toHaveValue('Won');
  await expect(page.locator('#close-field')).toBeHidden();
  await page.fill('#f-name', 'E2E Monthly Advisory');
  await page.fill('#f-client', 'E2E Retainer Co');
  await page.fill('#f-ret-start', '2026-07');
  await page.fill('#f-ret-end', '2027-06');
  await page.fill('#f-value', '1200000');
  await expect(page.locator('#ret-preview')).toContainText('12 months');
  await expect(page.locator('#ret-preview')).toContainText('2026: £600K');
  await page.locator('.modal-foot').getByRole('button', { name: 'Add Retainer' }).click();
  await settled(page);

  const saved = (await serverValue(request, context, 'bdos:opportunities')).find((o) => o.name === 'E2E Monthly Advisory');
  expect(saved).toMatchObject({ kind: 'retainer', retainerStart: '2026-07', retainerEnd: '2027-06', value: 1200000, stage: 'Won', expectedCloseDate: '2026-07-01' });
  const r = await page.evaluate((id) => {
    const o = state.opportunities.find((x) => x.id === id);
    return { y26: oppValueInYear(o, 2026), y27: oppValueInYear(o, 2027), monthly: retainerMonthly(o),
      hs: hitStats(state.opportunities.filter((x) => oppYear(x) === 2026)), split: kindSplitStats(2026).map((k) => [k.kind, k.hs.sent, k.hs.won]) };
  }, saved.id);
  expect(r).toMatchObject({ y26: 600000, y27: 600000, monthly: 100000 });
  expect(r.hs.sent).toBe(before.sent + 1);
  expect(r.hs.won).toBe(before.won + 1);
  expect(r.split.find((k) => k[0] === 'retainer')).toEqual(['retainer', 1, 1]);

  // the pipeline marks it and can show retainers alone
  await page.locator('select[aria-label="Proposals or retainers"]').selectOption('retainer');
  await expect(page.locator('#view-root tbody tr.row')).toHaveCount(1);
  await expect(page.locator('#view-root tbody tr.row')).toContainText('retainer');
  await page.locator('select[aria-label="Proposals or retainers"]').selectOption('All');

  // the comparison panel on the Executive Center opens the retainers behind its numbers
  await page.evaluate(() => setView('dashboard'));
  const panel = page.locator('.kind-split');
  await expect(panel).toContainText('Proposals vs. Retainers');
  await panel.locator('tbody tr', { hasText: 'Won' }).first().locator('td').nth(2).click();
  await expect(page.locator('.drill-modal tbody tr.row')).toHaveCount(1);
  await page.locator('.drill-modal .close-x').click();

  // months can be adjusted by hand; the total becomes their sum
  await page.evaluate((id) => openOppModal(id), saved.id);
  await expect(page.locator('#ret-schedule input')).toHaveCount(12);
  await expect(page.locator('#ret-schedule input').first()).toBeDisabled();
  await page.locator('#f-ret-manual').check();
  await expect(page.locator('#f-value')).toHaveJSProperty('readOnly', true);
  await page.getByLabel('Amount for Dec 2026').fill('250000');
  await expect(page.locator('#f-value')).toHaveValue('1350000');
  await expect(page.locator('#ret-preview')).toContainText('2026: £750K');
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await settled(page);
  const manual = (await serverValue(request, context, 'bdos:opportunities')).find((o) => o.id === saved.id);
  expect(manual).toMatchObject({ retainerManual: true, value: 1350000 });
  expect(manual.retainerAmounts['2026-12']).toBe(250000);
  expect(manual.retainerAmounts['2027-01']).toBe(100000);
  expect(await page.evaluate((id) => { const o = state.opportunities.find((x) => x.id === id); return [oppValueInYear(o, 2026), oppValueInYear(o, 2027)]; }, saved.id)).toEqual([750000, 600000]);
  // "Split equally again" spreads the current total evenly
  await page.evaluate((id) => openOppModal(id), saved.id);
  await expect(page.locator('#f-ret-manual')).toBeChecked();
  await page.getByRole('button', { name: 'Split equally again' }).click();
  await expect(page.getByLabel('Amount for Dec 2026')).toHaveValue('112500');
  await page.locator('#f-ret-manual').uncheck();
  await page.fill('#f-value', '1200000');

  // editing keeps it a retainer, and keeps fields the form doesn't show
  await page.evaluate((id) => { state.opportunities.find((x) => x.id === id).addedAt = 123; }, saved.id);
  await expect(page.locator('input[name="f-kind"][value="retainer"]')).toBeChecked();
  await page.fill('#f-ret-end', '2026-12');
  await page.getByRole('button', { name: 'Save Changes' }).click();
  expect(await page.evaluate((id) => { const o = state.opportunities.find((x) => x.id === id); return [oppValueInYear(o, 2026), o.addedAt]; }, saved.id)).toEqual([1200000, 123]);
  await page.evaluate((id) => deleteOpp(id), saved.id);
  await settled(page);
  expect(errors).toEqual([]);
});

test('Proposal Pipeline and Library split by department and status; Historical Business shows past years only', async ({ page }) => {
  const errors = trackErrors(page);
  await signIn(page);
  // the menu: Proposal Pipeline, and the library before Historical Business
  const nav = await page.locator('.nav-item').allInnerTexts();
  expect(nav.some((t) => t.includes('Proposal Pipeline'))).toBe(true);
  expect(nav.findIndex((t) => t.includes('Proposal Library'))).toBeLessThan(nav.findIndex((t) => t.includes('Historical Business')));

  await page.evaluate(() => { state.pipelineFilters = { stage: 'All', sector: 'All', owner: 'All', serviceLine: 'All', potential: 'All' }; setView('pipeline'); });
  const n = await page.evaluate(() => {
    const y = currentYearOpps(), w = (l) => l.filter((o) => o.stage === 'Won');
    const pulse = y.filter((o) => o.serviceLine === 'Pulse');
    return { all: y.length, won: w(y).length, pulse: pulse.length, pulseWon: w(pulse).length, pulseWonVal: fmtMoney(w(pulse).reduce((s, o) => s + (Number(o.value) || 0), 0)) };
  });
  const total = page.locator('.dept-card[data-dept="All"]');
  await expect(total.locator('.dept-line').first()).toContainText(String(n.all));
  await expect(total.locator('.dept-line.won')).toContainText(String(n.won));
  const hit = await page.evaluate(() => ['All', 'Consulting', 'Pulse', 'Cross-Practice'].map((d) => hitStats(currentYearOpps().filter((o) => d === 'All' || o.serviceLine === d)).vol));
  for (const [i, d] of ['All', 'Consulting', 'Pulse', 'Cross-Practice'].entries()) {
    await expect(page.locator(`.dept-card[data-dept="${d}"] .dept-line.hit b`)).toHaveText(`${hit[i]}%`);
  }
  await page.locator('.dept-card[data-dept="Pulse"]').click();
  await expect(page.locator('.dept-card[data-dept="Pulse"] .dept-line.won')).toContainText(n.pulseWonVal);
  await expect(page.locator('#view-root tbody tr.row')).toHaveCount(n.pulse);
  await page.locator('.status-chips .chip', { hasText: 'Commissioned' }).click();
  await expect(page.locator('#view-root tbody tr.row')).toHaveCount(n.pulseWon);
  await expect(page.locator('.dept-vs')).toHaveCount(0);   // nothing to share out for one department
  await expect(page.locator('.status-chips')).toContainText('Status in Pulse');
  await page.locator('.status-chips .chip', { hasText: 'All statuses' }).click();
  await page.locator('.dept-card[data-dept="Cross-Practice"]').click();
  await expect(page.locator('.dept-vs')).toContainText('Commissioned Cross-Practice work');
  await page.locator('.dept-card[data-dept="All"]').click();
  await expect(page.locator('.dept-vs')).toContainText('All commissioned work');

  // the library opens on this year and splits the same way
  await page.evaluate(() => setView('library'));
  const lib = await page.evaluate(() => ({ y: currentYearProps().length, cons: currentYearProps().filter((p) => p.serviceLine === 'Consulting').length }));
  await expect(page.locator('.dept-card[data-dept="All"] .dept-line').first()).toContainText(String(lib.y));
  await page.locator('.dept-card[data-dept="Consulting"]').click();
  await expect(page.locator('.prop-card')).toHaveCount(lib.cons);
  await page.locator('.dept-card[data-dept="All"]').click();
  await page.locator('.chip', { hasText: 'By month and sector' }).click();
  await expect(page.locator('.ms-grid')).toBeVisible();
  await page.locator('.chip', { hasText: 'Proposal cards' }).click();

  // Historical Business lists only years before the one being viewed
  await page.evaluate(() => setView('historical'));
  const chips = await page.locator('#view-root .filter-bar .chip').allInnerTexts();
  const cur = await page.evaluate(() => CURRENT_YEAR());
  expect(chips.length).toBeGreaterThan(0);
  for (const c of chips) expect(Number(c.trim())).toBeLessThan(cur);
  expect(errors).toEqual([]);
});
