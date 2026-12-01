// Reads the TBC proposal tracker (Proposal_Tracking.xlsx) and works out how to bring BDOS in line
// with it for one year. Shared by the app (Data Management → Update from the proposal tracker)
// and scripts/import-tracker.mjs (which refreshes the seed data).
//
// The tracker has one sheet per department and year, e.g. "2026 Consulting" and "2026 Pulse":
//   Proposal Name | Month | Client | Category/ Industry | [Department] | Value EGP | Value $ |
//   [Execution Fees] | Status | Country | Contract Status & Formulation | Responsible Person |
//   [Consulting share] | [Pulse Share]
// Rows stop at the "Pending | Due Date | …" block at the bottom of a sheet (a to-do list).
//
// Only the fields the tracker owns are updated. Notes, fee phasing, attachments, links from
// meetings and initiatives (record ids) stay as they are in BDOS.

const MONTHS = { january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
  jan: 1, feb: 2, mar: 3, apr: 4, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };

// Tracker industries → BDOS sectors (the same mapping the original data used).
const SECTOR_MAP = [
  [/^real estate|co-?working|property/i, 'Real Estate'],
  [/^fmcg|food|beverage/i, 'FMCG'],
  [/retail|cosmetic|consumer|fashion/i, 'Retail & Consumer'],
  [/bank|financ|fintech|private equity|insurance|invest/i, 'Financial Services'],
  [/hospitality|entertain|leisure|touris|hotel/i, 'Hospitality & Leisure'],   // before Healthcare: "hospitality" contains "hospital"
  [/health|medical|pharma|\bhospitals?\b/i, 'Healthcare'],
  [/tech|telecom|software|digital/i, 'Technology'],
  [/educat|school|universit/i, 'Education'],
  [/industr|energy|manufactur|construction|automotive/i, 'Industrial & Energy'],
  [/ngo|non.?profit|charity|foundation/i, 'NGO / Nonprofit'],
];
export function mapSector(raw) {
  const s = String(raw || '').trim();
  if (!s || /^select/i.test(s)) return { sector: 'Other', industry: '' };
  const hit = SECTOR_MAP.find(([re]) => re.test(s));
  const sector = hit ? hit[1] : 'Other';
  return { sector, industry: sector.toLowerCase() === s.toLowerCase() ? '' : s };
}

const num = (v) => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  const n = Number(String(v || '').replace(/[^0-9.-]/g, ''));
  return Number.isFinite(n) ? n : 0;
};
const clean = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
export const normKey = (v) => clean(v).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

function monthOf(v) {
  if (typeof v === 'number' && v > 20000) {            // an Excel date serial
    const d = new Date(Math.round((v - 25569) * 864e5));
    return d.getUTCMonth() + 1;
  }
  const s = clean(v).toLowerCase();
  if (MONTHS[s]) return MONTHS[s];
  const n = parseInt(s, 10);
  return n >= 1 && n <= 12 ? n : null;
}

/**
 * Full name for a tracker name ("Hazem" → "Hazem Hamdy"). Looks in the current team first, then
 * in everyone who has owned a proposal, and uses known spellings from the tracker.
 */
export function makeOwnerResolver(teamNames = [], otherNames = []) {
  const team = [...new Set(teamNames.map(clean).filter(Boolean))];
  const others = [...new Set(otherNames.map(clean).filter(Boolean))].filter((n) => !team.includes(n));
  const aliases = { 'youssef ottozbir': 'Youssef Ottuzbir' };
  const find = (k, list) => {
    const exact = list.find((n) => n.toLowerCase() === k);
    if (exact) return exact;
    if (k.includes(' ')) return '';
    const first = list.filter((n) => n.toLowerCase().split(' ')[0] === k);
    return first.length === 1 ? first[0] : '';
  };
  return (raw) => {
    const s = clean(raw);
    if (!s) return '';
    const k = s.toLowerCase();
    return aliases[k] || find(k, team) || find(k, others) || s;
  };
}
const firstName = (v) => clean(v).toLowerCase().split(' ')[0];

function department(sheetName, raw) {
  const r = clean(raw).toLowerCase();
  if (/pulse/.test(r) && /consult/.test(r)) return 'Cross-Practice';
  if (/cross/.test(r)) return 'Cross-Practice';
  if (/pulse/.test(r)) return 'Pulse';
  if (/consult/.test(r)) return 'Consulting';
  if (/pulse/i.test(sheetName) && !/consult/i.test(sheetName)) return 'Pulse';
  return 'Consulting';
}
function stageOf(raw) {
  const r = clean(raw).toLowerCase();
  if (/commission|won|signed/.test(r)) return 'Won';
  if (/lost|declin|reject|cancel/.test(r)) return 'Lost';
  return 'Submitted';
}

/** The sheets in the workbook that hold proposals for `year`. */
export function trackerSheets(sheetNames, year) {
  return sheetNames.filter((n) => n.includes(String(year)) && /consult|pulse|proposal/i.test(n) && !/analysis|initiative/i.test(n));
}

/**
 * Reads one year's proposals. `sheets` is { sheetName: rows } where rows come from
 * XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' }).
 * Returns { records, skipped } where each record holds the tracker-owned fields.
 */
export function parseTracker(sheets, year, { teamNames = [], otherNames = [] } = {}) {
  const owner = makeOwnerResolver(teamNames, otherNames);
  const records = [], skipped = [];
  for (const [sheetName, rows] of Object.entries(sheets)) {
    if (!rows.length) continue;
    const head = rows[0].map((h) => normKey(h));
    const col = (...names) => head.findIndex((h) => names.some((n) => h === n || h.startsWith(n)));
    const c = {
      name: col('proposal name', 'proposal', 'opportunity'), month: col('month', 'date'), client: col('client'),
      industry: col('category', 'industry', 'sector'), dept: col('department'), egp: -1, usd: -1, status: col('status'),
      exec: col('execution fees', 'execution'), country: col('country'), contract: col('contract status'),
      owner: col('responsible person', 'responsible', 'owner'), cShare: col('consulting share'), pShare: col('pulse share'),
    };
    // "Value $" normalises to "value"; find the second "value…" column for dollars.
    const valueCols = head.map((h, i) => (h.startsWith('value') ? i : -1)).filter((i) => i >= 0);
    c.egp = valueCols.find((i) => /egp/.test(head[i])) ?? valueCols[0] ?? -1;
    c.usd = valueCols.find((i) => i !== c.egp) ?? -1;
    if (c.name < 0) continue;
    for (let r = 1; r < rows.length; r++) {
      const row = rows[r];
      const get = (i) => (i >= 0 ? row[i] : '');
      const name = clean(get(c.name));
      if (/^pending$/i.test(name) && /due/i.test(clean(get(c.month)))) break;   // the to-do block at the bottom
      if (!name) continue;
      const m = monthOf(get(c.month));
      if (!m) { skipped.push({ sheet: sheetName, row: r + 1, name, reason: 'no month' }); }
      const date = `${year}-${String(m || 1).padStart(2, '0')}-01`;
      const { sector, industry } = mapSector(get(c.industry));
      const serviceLine = department(sheetName, get(c.dept));
      const value = num(get(c.egp)), valueUSD = num(get(c.usd));
      const cs = num(get(c.cShare)), ps = num(get(c.pShare));
      const client = clean(get(c.client));
      const rec = {
        name, client: /^(n\/?a|none|-)$/i.test(client) ? '' : client, sector, serviceLine, stage: stageOf(get(c.status)),
        value, valueUSD: value ? 0 : valueUSD, executionFees: num(get(c.exec)),
        country: clean(get(c.country)) || 'EGY', contractStatus: clean(get(c.contract)),
        owner: owner(get(c.owner)), createdDate: date, expectedCloseDate: date,
        _industry: industry, _sheet: sheetName, _row: r + 1,
      };
      // Splits are EGP amounts; a deal priced only in dollars gets none (as in the original data).
      if (serviceLine === 'Cross-Practice' && value && (cs || ps)) { rec.consultingSplitValue = cs; rec.pulseSplitValue = ps; }
      records.push(rec);
    }
  }
  return { records, skipped };
}

export const TRACKER_FIELDS = ['name', 'client', 'sector', 'serviceLine', 'stage', 'value', 'valueUSD', 'executionFees', 'country', 'contractStatus', 'owner', 'createdDate', 'expectedCloseDate', 'consultingSplitValue', 'pulseSplitValue'];

/** BDOS's year for a record (same rule as the app's oppYear). */
const yearOfOpp = (o) => parseInt(String(o.expectedCloseDate || o.createdDate || '').slice(0, 4), 10) || null;

/**
 * Compares the tracker with BDOS for one year. Matching keeps record ids, trying in order:
 * same name + client + month, same name + client, same name + month.
 * Returns { changes: [{opp, rec, fields:[{field, from, to}]}], unchanged, adds: [rec], missing: [opp] }.
 */
export function planTrackerSync(opportunities, records, year) {
  const pool = opportunities.filter((o) => yearOfOpp(o) === year);
  const used = new Set();
  const month = (d) => String(d || '').slice(5, 7);
  const tries = [
    (o, r) => normKey(o.name) === normKey(r.name) && normKey(o.client) === normKey(r.client) && month(o.expectedCloseDate || o.createdDate) === month(r.createdDate),
    (o, r) => normKey(o.name) === normKey(r.name) && normKey(o.client) === normKey(r.client),
    (o, r) => normKey(o.name) === normKey(r.name) && month(o.expectedCloseDate || o.createdDate) === month(r.createdDate),
  ];
  const matchOf = new Map();
  for (const test of tries) {
    for (const r of records) {
      if (matchOf.has(r)) continue;
      const o = pool.find((x) => !used.has(x.id) && test(x, r));
      if (o) { used.add(o.id); matchOf.set(r, o); }
    }
  }
  const changes = [], adds = [];
  let unchanged = 0;
  for (const r of records) {
    const o = matchOf.get(r);
    if (!o) { adds.push(r); continue; }
    const fields = [];
    for (const f of TRACKER_FIELDS) {
      const to = r[f] === undefined ? undefined : r[f];
      if (to === undefined) {
        // splits only exist for cross-practice rows; clear them if the row is no longer split
        if ((f === 'consultingSplitValue' || f === 'pulseSplitValue') && Number(o[f]) && r.serviceLine !== 'Cross-Practice') fields.push({ field: f, from: o[f], to: 0 });
        continue;
      }
      const from = o[f] === undefined ? (typeof to === 'number' ? 0 : '') : o[f];
      // The tracker often writes just a first name; keep BDOS's full name for the same person.
      if (f === 'owner' && !clean(to).includes(' ') && firstName(from) === firstName(to)) continue;
      if (typeof to === 'number' ? Number(from) !== to : clean(from) !== to) fields.push({ field: f, from, to });
    }
    if (fields.length) changes.push({ opp: o, rec: r, fields }); else unchanged++;
  }
  const missing = pool.filter((o) => !used.has(o.id));
  return { changes, unchanged, adds, missing };
}

/** Applies a plan to copies of the lists. `newId(prefix)` makes ids for added records. */
export function applyTrackerSync({ opportunities, proposals }, plan, { removeMissing = false, newId, sourceName = 'the proposal tracker' }) {
  const opps = opportunities.map((o) => ({ ...o }));
  const props = proposals.map((p) => ({ ...p }));
  const byId = new Map(opps.map((o) => [o.id, o]));
  const syncProposal = (o) => {
    const p = props.find((x) => x.opportunityId === o.id);
    const fields = { title: o.name, client: o.client, sector: o.sector, serviceLine: o.serviceLine, outcome: o.stage, submittedDate: o.createdDate, team: o.owner };
    if (p) Object.assign(p, fields);
    else props.push({ id: propIdFor.get(o.id) || newId('prop'), opportunityId: o.id, ...fields, tags: [o.serviceLine], summary: '', winLossReason: '', link: '' });
  };
  // Records may bring their own ids (the bundled seed does), so repeated runs add the same records.
  const propIdFor = new Map();
  for (const { opp, fields } of plan.changes) {
    const o = byId.get(opp.id);
    for (const { field, to } of fields) o[field] = to;
    if (fields.some((f) => f.field === 'stage')) o.probability = o.stage === 'Won' ? 100 : o.stage === 'Lost' ? 0 : (o.probability > 0 && o.probability < 100 ? o.probability : 50);
    syncProposal(o);
  }
  for (const r of plan.adds) {
    const o = {
      id: r.id || newId('opp'), ...Object.fromEntries(TRACKER_FIELDS.filter((f) => r[f] !== undefined).map((f) => [f, r[f]])),
      probability: r.stage === 'Won' ? 100 : r.stage === 'Lost' ? 0 : 50,
      // A record with its own id (the bundled seed) must come out identical every time, so it keeps
      // its own notes and gets no timestamp; "latest added" then reads its order from the id.
      ...(r.id ? {} : { addedAt: Date.now() }),
      notes: r.notes !== undefined ? r.notes : [r._industry ? `Industry: ${r._industry}.` : '', !r.value && r.valueUSD ? `Value on record in USD only: $${r.valueUSD.toLocaleString('en-US')} (no EGP value, not included in EGP totals).` : '', `Added from ${sourceName}.`].filter(Boolean).join(' '),
    };
    if (r._propId) propIdFor.set(o.id, r._propId);
    opps.push(o);
    byId.set(o.id, o);
    syncProposal(o);
  }
  let removed = 0;
  if (removeMissing) {
    const gone = new Set(plan.missing.map((o) => o.id));
    removed = gone.size;
    return { opportunities: opps.filter((o) => !gone.has(o.id)), proposals: props.filter((p) => !gone.has(p.opportunityId)), removed };
  }
  return { opportunities: opps, proposals: props, removed };
}
