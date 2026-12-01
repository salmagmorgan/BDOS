// The build served as plain files (no BDOS server): data stays in the browser, as in the artifact.
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { VIEWS, trackErrors } from './helpers.js';

async function enter(page, name = 'Static User') {
  await page.goto('/');
  await expect(page.locator('#who-name')).toBeVisible();
  await page.fill('#who-name', name);
  await page.getByRole('button', { name: 'Enter Workspace' }).click();
}

test('works without a server, saving in the browser', async ({ page }) => {
  const errors = trackErrors(page);
  await enter(page);
  await expect(page.locator('#sync-text')).toHaveText('Saved in this browser');
  for (const v of VIEWS) {
    await page.evaluate((v) => setView(v), v);
    await expect(page.locator('#view-root')).not.toBeEmpty();
  }
  // On a plain static host the app's one check for a BDOS server gets a 404, which browsers log.
  expect(errors.filter((e) => !/status of 404/.test(e))).toEqual([]);
});

test('does not wipe existing data on load', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('done')) return;
    sessionStorage.setItem('done', '1');
    localStorage.setItem('bdos-art:bdos:opportunities', JSON.stringify([{ id: 'mine', name: 'My only deal', client: 'C', stage: 'Submitted', value: 5, createdDate: '2026-02-01', expectedCloseDate: '2026-02-01', country: 'EGY' }]));
    localStorage.setItem('bdos-art:bdos:dataVersion', '3');   // an old version number used to trigger a full overwrite
  });
  await enter(page);
  // The deal is kept (2026 from the bundled tracker is added around it, nothing is removed).
  expect(await page.evaluate(() => state.opportunities.filter((o) => o.id === 'mine').map((o) => o.name))).toEqual(['My only deal']);
});

test('text people type is shown as text, never run as code', async ({ page }) => {
  const pay = (tag) => `X<img src=x onerror="(window.__xss=window.__xss||[]).push('${tag}')">`;
  const read = (f) => JSON.parse(fs.readFileSync(new URL(`../../seed/${f}.json`, import.meta.url)));
  const poison = (list, coll) => list.slice(0, 30).map((r) => {
    const o = { ...r };
    for (const k of Object.keys(o)) {
      if (typeof o[k] === 'string' && !/id$|Id$|Date$|^stage$|^outcome$|^serviceLine$|^tier$/.test(k)) o[k] = pay(`${coll}.${k}`);
      if (k === 'tags') o[k] = [pay(`${coll}.tags`)];
    }
    return o;
  }).concat(list.slice(30));
  const data = {
    'bdos:opportunities': poison(read('opportunities'), 'opp'),
    'bdos:proposals': poison(read('proposals'), 'prop'),
    'bdos:team': poison(read('team'), 'team'),
    'bdos:dataVersion': 9,
    'bdos:contacts': [{ id: 'c1', name: pay('contact.name'), company: pay('contact.company'), title: pay('contact.title'), industry: pay('contact.industry'), email: pay('contact.email'), notes: pay('contact.notes') }],
    'bdos:initiatives': [{ id: 'i1', name: pay('init.name'), owner: pay('init.owner'), supporting: pay('init.team'), task: pay('init.task'), plan: pay('init.plan'), status: 'Not Started', notes: pay('init.notes'), startDate: '2026-01-01', dueDate: '2026-12-31',
      steps: [{ id: 's1', title: pay('step.title'), owner: pay('step.owner'), start: '2026-01-01', due: '2026-02-01', status: 'In Progress' }],
      milestones: [{ id: 'm1', title: pay('ms.title'), owner: pay('ms.owner'), due: '2026-03-01', done: false }],
      notesLog: [{ id: 'n1', ts: 1764000000000, author: pay('note.author'), text: pay('note.text') }] }],
    'bdos:prepItems': [{ id: 'p1', name: pay('prep.name'), client: pay('prep.client'), owner: pay('prep.owner'), sector: 'Other', serviceLine: 'Consulting', dueDate: '2026-01-01', notes: pay('prep.notes') }],
    'bdos:meetings': [
      { id: 'mt1', date: '2026-11-17', createdAt: 1, attendees: pay('meet.attendees'), notes: pay('meet.notes'), decisions: pay('meet.decisions'), createdBy: pay('meet.by'),
        items: [{ id: 'mi1', oppId: 'opp_2024_1', name: pay('meetitem.name'), client: pay('meetitem.client'), owner: pay('meetitem.owner'), snap: { stage: 'Submitted', value: 5, probability: 50 }, discussion: pay('meetitem.discussion'), nextSteps: [{ id: 'ns1', text: pay('step.text'), owner: pay('step.owner'), due: '2026-11-20', done: false }] }] },
      { id: 'mt2', date: '2026-12-01', createdAt: 2, attendees: '', notes: '', decisions: '',
        items: [{ id: 'mi2', oppId: 'opp_2024_1', name: pay('meetitem2.name'), client: '', owner: '', snap: { stage: 'Won', value: 9, probability: 100 }, discussion: pay('meetitem2.discussion'), nextSteps: [{ id: 'ns2', text: pay('step2.text'), owner: '', due: '', done: true, carried: true }] }] },
    ],
    'bdos:manualInputs': [{ id: 'm1', kind: 'one-off', desc: pay('manual.desc'), value: 1000, serviceLine: 'Consulting', date: '2026-03-01' }],
  };
  await page.addInitScript((d) => {
    if (sessionStorage.getItem('seeded')) return;
    for (const [k, v] of Object.entries(d)) localStorage.setItem('bdos-art:' + k, JSON.stringify(v));
    sessionStorage.setItem('seeded', '1');
  }, data);
  await enter(page, pay('username'));

  for (const v of VIEWS) {
    await page.evaluate((v) => setView(v), v);
    for (const t of (await page.$$('[data-tip]')).slice(0, 40)) await t.hover({ timeout: 500 }).catch(() => {});
  }
  const actions = [
    'openOppDrawer(state.opportunities[0].id)', 'openOppModal(state.opportunities[0].id)',
    'openProposalDrawer(state.proposals[0].id)', 'openProposalModal(state.proposals[0].id)',
    'openTeamModal(state.team[0].id)', 'openContactModal("c1")', 'openInitiativeModal("i1")', 'openPrepItemModal("p1")',
    'openFeesModal(state.proposals[0].id)', 'openPhasingModal(state.opportunities[0].id)', 'openTargetBreakdownModal("All")',
    'openManualInputModal()', 'openStartYearModal()', '(state.search="X", state.searchOpen=true, renderTopbar())', 'openCopilot()',
    'openInitiativeView("i1")', 'openInitiativeModal("i1")', 'shareInitiative("i1")', 'sharePrepItem("p1")', 'sharePrepQueue()',
    '(setView("historical"), openHistoricalCompare())',
    '(setView("historical"), setHistoricalYear(2024))', '(setHistView("group","sector"), render())', '(setHistView("group","month"), setHistCell(1, state.opportunities[0].sector))',
    '(setView("meetings"), openMeeting("mt2"))', 'openMeetingCompare("mt2","mt1")', 'shareMeeting("mt2")', '(setView("meetings"), closeMeeting())', 'openNewMeetingModal()', 'openAddMeetingItemModal("mt2")', '(setView("historical"), openHistoricalCompare(), setCmp("by","client"))',
  ];
  for (const js of actions) {
    await page.evaluate(js);
    await page.waitForTimeout(100);
    await page.evaluate(() => closeModal());
  }
  for (const q of ['who owns the biggest deal', 'how are we doing this year', 'find X']) {
    await page.evaluate((q) => copilotAsk(q), q);
    await page.waitForTimeout(200);
  }
  const exportLeaks = await page.evaluate(() => {
    const out = [];
    for (const t of ['Snapshot Summary', 'QBR', 'Half-Year Review', 'Annual Operating Plan', 'Full Year Review']) {
      openNewReportModal(t); createReport();
      const r = state.reports[0];
      if (/<img src=x/.test(buildReportHTML(r))) out.push(t);
      state.view = 'reportEditor'; state.editingReportId = r.id; render();
      closeModal();
    }
    return out;
  });
  if (/<img src=x/.test(await page.evaluate(() => buildInitiativesReportHTML(['i1'])))) exportLeaks.push('initiative report');
  if (/<img src=x/.test(await page.evaluate(() => meetingReportHTML(meetingById('mt2')) + meetingReportHTML(meetingById('mt2'), 'mt1')))) exportLeaks.push('meeting report');
  await page.waitForTimeout(200);
  expect(exportLeaks).toEqual([]);
  expect(await page.evaluate(() => window.__xss || [])).toEqual([]);
});

test('a BDOS server that is not set up says so instead of quietly keeping data in the browser', async ({ page }) => {
  await page.route('**/api/session', (route) => route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'BDOS is not configured yet: DATABASE_URL is not set.' }) }));
  await page.goto('/');
  await expect(page.locator('#view-root')).toContainText('BDOS is not set up on this server yet');
  await expect(page.locator('#view-root')).toContainText('DATABASE_URL is not set');
  await expect(page.locator('#who-name')).toHaveCount(0);
});

test('Team Access is listed and explains how to turn it on when there is no server', async ({ page }) => {
  await enter(page);
  await page.locator('.nav-item', { hasText: 'Team Access' }).click();
  await expect(page.locator('#view-root')).toContainText('Team Access is off in this copy');
  await expect(page.locator('#view-root')).toContainText('BDOS_SETUP_PASSWORD');
});

test('every page fits an iPhone screen, with the menu behind a button', async ({ browser }) => {
  const { devices } = await import('@playwright/test');
  const ctx = await browser.newContext({ ...devices['iPhone 13'], baseURL: test.info().project.use.baseURL });
  const page = await ctx.newPage();
  await page.goto('/');
  await page.fill('#who-name', 'Phone User');
  await page.getByRole('button', { name: 'Enter Workspace' }).click();
  await expect(page.locator('.sidebar')).not.toBeInViewport();
  for (const v of VIEWS.concat(['meetings', 'access'])) {
    await page.evaluate((v) => setView(v), v);
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width, v).toBeLessThanOrEqual(390);
  }
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(page.locator('.sidebar')).toBeInViewport();
  await page.locator('.nav-item', { hasText: 'Contacts' }).click();
  await expect(page.locator('.sidebar')).not.toBeInViewport();
  await expect(page.locator('.page-title')).toHaveText('Contacts');
  await ctx.close();
});

test('a workspace set up from older data is brought in line with the bundled 2026 tracker once', async ({ page }) => {
  const read = (f) => JSON.parse(fs.readFileSync(new URL(`../../seed/${f}.json`, import.meta.url)));
  const seedOpps = read('opportunities'), seedProps = read('proposals');
  // What a workspace from the previous version looks like: no Oct/Nov additions, Keystone still won.
  const added = new Set(seedOpps.filter((o) => /^opp_2026_(15[3-9]|16\d|170)$/.test(o.id)).map((o) => o.id));
  expect(added.size).toBe(18);
  const oldOpps = seedOpps.filter((o) => !added.has(o.id)).map((o) => (o.name === 'Keystone Project Strategy' ? { ...o, stage: 'Won', probability: 100, notes: 'team note' } : o));
  const oldProps = seedProps.filter((p) => !added.has(p.opportunityId));
  await page.addInitScript(({ opps, props }) => {
    if (sessionStorage.getItem('done')) return;
    sessionStorage.setItem('done', '1');
    localStorage.setItem('bdos-art:bdos:opportunities', JSON.stringify(opps));
    localStorage.setItem('bdos-art:bdos:proposals', JSON.stringify(props));
    localStorage.setItem('bdos-art:bdos:team', JSON.stringify([{ id: 't1', name: 'Mostafa Serag', tier: 'core' }]));
    localStorage.setItem('bdos-art:bdos:dataVersion', '9');
  }, { opps: oldOpps, props: oldProps });
  await enter(page);
  const after = await page.evaluate(() => ({
    total: state.opportunities.length, props: state.proposals.length,
    y2026: state.opportunities.filter((o) => oppYear(o) === 2026).length,
    keystone: state.opportunities.find((o) => o.name === 'Keystone Project Strategy'),
    ids: new Set(state.opportunities.map((o) => o.id)).size,
    version: JSON.parse(localStorage.getItem('bdos-art:bdos:dataVersion')),
    log: state.activity.filter((a) => /brought in line with the proposal tracker/.test(a.text)).map((a) => a.text),
  }));
  expect(after).toMatchObject({ total: seedOpps.length, props: seedProps.length, y2026: 170, ids: seedOpps.length, version: 10 });
  expect(after.keystone).toMatchObject({ stage: 'Lost', notes: 'team note' });
  expect(after.log).toEqual([expect.stringContaining('1 updated, 18 added')]);
  // Opening BDOS again changes nothing.
  await page.reload();
  await page.fill('#who-name', 'Static User');
  await page.getByRole('button', { name: 'Enter Workspace' }).click();
  expect(await page.evaluate(() => [state.opportunities.length, state.activity.filter((a) => /brought in line/.test(a.text)).length])).toEqual([seedOpps.length, 1]);
});
