// Restores a daily backup (data/backups/bdos-YYYY-MM-DD.json) into the data folder.
// Stop the server first and move the current data/kv folder aside.
//
//   node scripts/restore-backup.js data/backups/bdos-2026-12-01.json [data-folder]
import fs from 'node:fs';
import path from 'node:path';
import { KEY_RE } from '../server/store.js';

const [file, dataArg] = process.argv.slice(2);
if (!file) {
  console.error('Usage: node scripts/restore-backup.js <backup.json> [data folder, default ./data or $BDOS_DATA_DIR]');
  process.exit(1);
}
const dataDir = path.resolve(dataArg || process.env.BDOS_DATA_DIR || 'data');
const kvDir = path.join(dataDir, 'kv');

if (fs.existsSync(kvDir) && fs.readdirSync(kvDir).length) {
  console.error(`${kvDir} is not empty. Move it aside first (for example to kv-before-restore), then run this again.`);
  process.exit(1);
}

const backup = JSON.parse(fs.readFileSync(file, 'utf8'));
if (!backup || typeof backup.data !== 'object') {
  console.error('That file is not a BDOS backup.');
  process.exit(1);
}

fs.mkdirSync(kvDir, { recursive: true });
let n = 0;
for (const [key, rec] of Object.entries(backup.data)) {
  if (!KEY_RE.test(key) || typeof rec.value !== 'string') { console.warn(`skipping ${key}`); continue; }
  const out = { key, rev: (rec.rev || 0) + 1, value: rec.value, updatedAt: new Date().toISOString(), updatedBy: 'restore' };
  fs.writeFileSync(path.join(kvDir, encodeURIComponent(key) + '.json'), JSON.stringify(out));
  n++;
}
console.log(`Restored ${n} collections from ${path.basename(file)} (taken ${backup.createdAt}). Start the server to use them.`);
