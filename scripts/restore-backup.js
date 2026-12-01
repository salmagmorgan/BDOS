// Restores a backup into an empty BDOS store: the data folder, or Postgres when DATABASE_URL is set.
//
//   node scripts/restore-backup.js <backup.json>
//
// The backup can be a daily one (data/backups/bdos-YYYY-MM-DD.json, or downloaded from
// /api/backup?day=YYYY-MM-DD) or a full download from /api/backup.
// The store must be empty. For the file store, stop the server and move data/kv aside first.
// For Postgres, restore into a new Neon branch or database and point DATABASE_URL at it.
import fs from 'node:fs';
import { loadConfig } from '../server/config.js';
import { createStore } from '../server/store/index.js';

const file = process.argv[2];
if (!file) {
  console.error('Usage: node scripts/restore-backup.js <backup.json>');
  process.exit(1);
}
const backup = JSON.parse(fs.readFileSync(file, 'utf8'));
if (!backup || typeof backup.data !== 'object') {
  console.error('That file is not a BDOS backup.');
  process.exit(1);
}

const { cfg } = loadConfig();
const store = await createStore(cfg);
await store.init();
if (!(await store.isEmpty())) {
  console.error(store.kind === 'postgres'
    ? 'The database already has data. Restore into an empty database (for example a new Neon branch).'
    : `${cfg.dataDir}/kv is not empty. Stop the server and move it aside (for example to kv-before-restore), then run this again.`);
  process.exit(1);
}
const n = await store.restore(backup.data);
console.log(`Restored ${n} collections from ${file} (taken ${backup.createdAt}) into ${store.kind === 'postgres' ? 'Postgres' : cfg.dataDir}.`);
