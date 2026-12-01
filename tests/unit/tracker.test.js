// The proposal tracker import (src/lib/tracker.js), on a small workbook shaped like
// Proposal_Tracking.xlsx.
import { describe, it, expect } from 'vitest';
import { parseTracker, planTrackerSync, applyTrackerSync, trackerSheets, mapSector, makeOwnerResolver } from '../../src/lib/tracker.js';

const CONSULTING_HEAD = ['Proposal Name', 'Month', 'Client', 'Category/ Industry', 'Department', 'Value EGP', 'Value $ ', 'Execution Fees', 'Status', 'Country ', 'Contract Status & Formulation', 'Responsible Person', 'Consulting share', 'Pulse Share'];
const PULSE_HEAD = ['Proposal Name', 'Month', 'Client', 'Category/ Industry', 'Value EGP', 'Value $ ', 'Status', 'Country ', 'Contract Status & Formulation', 'Responsible Person'];
const sheets = {
  '2026 Consulting': [
    CONSULTING_HEAD,
    ['Alpha Strategy', 'January', 'Alpha Co', 'Real Estate', 'Pulse & Consulting', 1800000, '-', '-', 'Lost', 'EGY', '', 'Mostafa Serag', 1600000, 200000],
    ['Beta Market Entry', 'March ', 'Beta', 'Banking', 'Consulting', '', 55000, '', 'Pending', 'KSA', '', 'Youssef ', '', ''],
    ['Gamma Retainer', 'February', 'Gamma', 'Entertainment', 'Consulting & Pulse', 2500000, '', '', 'Commissioned', 'EGY', 'Retainer fees 5 months', 'Hazem', 2000000, 500000],
    ['', '', '', '', '', '', '', '', '', '', '', '', '', ''],
    ['Pending', 'Due Date', 'Responsible Person', 'Notes'],
    ['Delta to prepare', '', '', ''],
  ],
  '2026 Pulse': [
    PULSE_HEAD,
    ['East Cairo MSS', 'June', 'ECG', 'Real Estate', 200000, '', 'Commissioned', 'EGY', '', 'Seif'],
    ['East Cairo MSS', 'July', 'Horizon', 'Real Estate', 760000, '', 'Commissioned', 'EGY', '', 'Roshan'],
    ['Hotel Scan', 'May', 'NA ', 'Hospitality', 300000, '', 'Lost', 'EGY', '', 'Youssef Ottozbir'],
  ],
};
const team = ['Mostafa Serag', 'Youssef Ottuzbir', 'Hazem Hamdy', 'Roshan Hassan'];
const others = ['Seif Tohamy', 'Youssef Omara'];

describe('reading the tracker', () => {
  const { records } = parseTracker(sheets, 2026, { teamNames: team, otherNames: others });

  it('reads the year\'s sheets and stops at the Pending to-do block', () => {
    expect(trackerSheets(['2023', '2024 Analysis', '2026 Consulting', '2026 Pulse', ' 2026 Analysis', '2025 Initiatives'], 2026)).toEqual(['2026 Consulting', '2026 Pulse']);
    expect(records.map((r) => r.name)).toEqual(['Alpha Strategy', 'Beta Market Entry', 'Gamma Retainer', 'East Cairo MSS', 'East Cairo MSS', 'Hotel Scan']);
  });

  it('maps statuses, departments, dates, dollars and splits the way BDOS records them', () => {
    const [a, b, g, e1, , h] = records;
    expect(a).toMatchObject({ stage: 'Lost', serviceLine: 'Cross-Practice', value: 1800000, valueUSD: 0, consultingSplitValue: 1600000, pulseSplitValue: 200000, createdDate: '2026-01-01', country: 'EGY' });
    expect(b).toMatchObject({ stage: 'Submitted', serviceLine: 'Consulting', value: 0, valueUSD: 55000, createdDate: '2026-03-01', country: 'KSA', sector: 'Financial Services' });
    expect(b.consultingSplitValue).toBeUndefined();
    expect(g).toMatchObject({ stage: 'Won', serviceLine: 'Cross-Practice', contractStatus: 'Retainer fees 5 months', sector: 'Hospitality & Leisure' });
    expect(e1).toMatchObject({ serviceLine: 'Pulse', value: 200000 });
    expect(h).toMatchObject({ client: '', sector: 'Hospitality & Leisure' });
  });

  it('turns short names into the full team names', () => {
    expect(records.map((r) => r.owner)).toEqual(['Mostafa Serag', 'Youssef Ottuzbir', 'Hazem Hamdy', 'Seif Tohamy', 'Roshan Hassan', 'Youssef Ottuzbir']);
    expect(makeOwnerResolver(team, others)('Somebody New')).toBe('Somebody New');
  });

  it('puts "Hospitality" under Hospitality & Leisure, not Healthcare', () => {
    expect(mapSector('Hospitality').sector).toBe('Hospitality & Leisure');
    expect(mapSector('Medical').sector).toBe('Healthcare');
    expect(mapSector('Select Industry').sector).toBe('Other');
  });
});

describe('bringing BDOS in line', () => {
  const { records } = parseTracker(sheets, 2026, { teamNames: team, otherNames: others });
  const opps = [
    { id: 'o1', name: 'Alpha Strategy', client: 'Alpha Co', sector: 'Real Estate', serviceLine: 'Cross-Practice', stage: 'Submitted', value: 1800000, valueUSD: 0, executionFees: 0, country: 'EGY', contractStatus: '', owner: 'Mostafa Serag', createdDate: '2026-01-01', expectedCloseDate: '2026-01-01', consultingSplitValue: 1600000, pulseSplitValue: 200000, probability: 80, notes: 'Team note', phasing: [{ q: 1, year: 2026, pct: 100 }] },
    { id: 'o2', name: 'East Cairo MSS', client: 'Horizon', sector: 'Real Estate', serviceLine: 'Pulse', stage: 'Won', value: 760000, valueUSD: 0, executionFees: 0, country: 'EGY', contractStatus: '', owner: 'Roshan Hassan', createdDate: '2026-07-01', expectedCloseDate: '2026-07-01', probability: 100 },
    { id: 'o3', name: 'Added in BDOS', client: 'Zeta', stage: 'Submitted', value: 1, createdDate: '2026-11-01', expectedCloseDate: '2026-11-01' },
    { id: 'o4', name: 'Alpha Strategy', client: 'Alpha Co', stage: 'Won', value: 5, createdDate: '2025-01-01', expectedCloseDate: '2025-01-01' },
  ];
  const props = [{ id: 'p1', opportunityId: 'o1', title: 'Alpha Strategy', outcome: 'Submitted', summary: 'kept' }, { id: 'p3', opportunityId: 'o3', title: 'Added in BDOS' }];
  const plan = planTrackerSync(opps, records, 2026);

  it('matches by name, client and month, and only within the year', () => {
    expect(plan.changes.map((c) => c.opp.id)).toEqual(['o1']);
    expect(plan.changes[0].fields).toEqual([{ field: 'stage', from: 'Submitted', to: 'Lost' }]);
    expect(plan.unchanged).toBe(1);
    expect(plan.adds.map((r) => `${r.name}/${r.client}`)).toEqual(['Beta Market Entry/Beta', 'Gamma Retainer/Gamma', 'East Cairo MSS/ECG', 'Hotel Scan/']);
    expect(plan.missing.map((o) => o.id)).toEqual(['o3']);
  });

  it('keeps ids, notes, phasing and the proposal summary, and adds new records with proposals', () => {
    let n = 0;
    const res = applyTrackerSync({ opportunities: opps, proposals: props }, plan, { newId: (k) => `${k}_new${++n}`, sourceName: 'Proposal_Tracking.xlsx' });
    const o1 = res.opportunities.find((o) => o.id === 'o1');
    expect(o1).toMatchObject({ stage: 'Lost', probability: 0, notes: 'Team note', phasing: [{ q: 1, year: 2026, pct: 100 }] });
    expect(res.proposals.find((p) => p.id === 'p1')).toMatchObject({ outcome: 'Lost', summary: 'kept' });
    expect(res.opportunities).toHaveLength(8);
    const beta = res.opportunities.find((o) => o.name === 'Beta Market Entry');
    expect(beta.notes).toMatch(/Industry: Banking\. Value on record in USD only: \$55,000/);
    expect(res.proposals.filter((p) => p.opportunityId === beta.id)).toHaveLength(1);
    expect(res.opportunities.some((o) => o.id === 'o3')).toBe(true);   // kept unless asked
    expect(opps[0].stage).toBe('Submitted');                            // inputs untouched
  });

  it('removes records missing from the tracker only when asked, with their proposals', () => {
    const res = applyTrackerSync({ opportunities: opps, proposals: props }, plan, { removeMissing: true, newId: (k) => k + Math.random() });
    expect(res.removed).toBe(1);
    expect(res.opportunities.some((o) => o.id === 'o3')).toBe(false);
    expect(res.proposals.some((p) => p.opportunityId === 'o3')).toBe(false);
    expect(res.opportunities.some((o) => o.id === 'o4')).toBe(true);   // other years untouched
  });

  it('finds nothing to do a second time', () => {
    let n = 0;
    const res = applyTrackerSync({ opportunities: opps, proposals: props }, plan, { newId: (k) => `${k}_x${++n}` });
    const again = planTrackerSync(res.opportunities, records, 2026);
    expect([again.changes.length, again.adds.length, again.unchanged]).toEqual([0, 0, 6]);
  });
});
