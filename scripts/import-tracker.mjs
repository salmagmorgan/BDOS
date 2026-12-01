// Refreshes the seed data (seed/*.json, what a brand-new workspace starts with) from the TBC
// proposal tracker, for one year:
//
//   node scripts/import-tracker.mjs path/to/Proposal_Tracking.xlsx 2026
//
// Uses the same rules as Data Management → Update from the proposal tracker in the app, so the
// seed and a live workspace end up identical. Existing ids are kept; new rows get the next
// opp_<year>_<n> / prop_<year>_<n> ids. A live workspace is not touched: use the app for that.
import fs from 'node:fs';
import path from 'node:path';
import XLSX from 'xlsx';
import { parseTracker, planTrackerSync, applyTrackerSync, trackerSheets } from '../src/lib/tracker.js';

const [file, yearArg] = process.argv.slice(2);
const year = Number(yearArg);
if (!file || !year) {
  console.error('Usage: node scripts/import-tracker.mjs <Proposal_Tracking.xlsx> <year>');
  process.exit(1);
}
const seedDir = path.resolve(import.meta.dirname, '../seed');
const read = (n) => JSON.parse(fs.readFileSync(path.join(seedDir, n), 'utf8'));
const opportunities = read('opportunities.json'), proposals = read('proposals.json'), team = read('team.json');

const wb = XLSX.read(fs.readFileSync(file));
const names = trackerSheets(wb.SheetNames, year);
if (!names.length) { console.error(`No sheets for ${year} in ${file}. Sheets: ${wb.SheetNames.join(', ')}`); process.exit(1); }
const sheets = Object.fromEntries(names.map((n) => [n, XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '' })]));
const { records, skipped } = parseTracker(sheets, year, { teamNames: team.map((t) => t.name), otherNames: opportunities.map((o) => o.owner) });
const plan = planTrackerSync(opportunities, records, year);

const next = { opp: 0, prop: 0 };
for (const [kind, list] of [['opp', opportunities], ['prop', proposals]]) {
  for (const x of list) { const m = new RegExp(`^${kind}_${year}_(\\d+)$`).exec(x.id); if (m) next[kind] = Math.max(next[kind], Number(m[1])); }
}
const newId = (kind) => `${kind}_${year}_${++next[kind]}`;
const res = applyTrackerSync({ opportunities, proposals }, plan, { newId, sourceName: path.basename(file) });

fs.writeFileSync(path.join(seedDir, 'opportunities.json'), JSON.stringify(res.opportunities, null, 1) + '\n');
fs.writeFileSync(path.join(seedDir, 'proposals.json'), JSON.stringify(res.proposals, null, 1) + '\n');

console.log(`${path.basename(file)} · ${names.join(' + ')} · ${records.length} rows for ${year}`);
console.log(`  up to date: ${plan.unchanged}, updated: ${plan.changes.length}, added: ${plan.adds.length}, in seed but not in tracker (kept): ${plan.missing.length}`);
if (skipped.length) console.log(`  rows without a month (dated January): ${skipped.map((s) => s.name).join(', ')}`);
for (const c of plan.changes) console.log(`  ~ ${c.opp.name}: ${c.fields.filter((f) => f.field !== 'expectedCloseDate').map((f) => `${f.field} ${JSON.stringify(f.from)} → ${JSON.stringify(f.to)}`).join(', ')}`);
for (const r of plan.adds) console.log(`  + ${r.name} (${r.client || 'no client'}, ${r.stage})`);
