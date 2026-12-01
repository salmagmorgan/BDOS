import { FileStore } from './file.js';
import { PostgresStore } from './postgres.js';

export { KEY_RE } from './common.js';
export { FileStore, PostgresStore };

/** Postgres when a database URL is configured (Vercel + Neon), otherwise files in the data folder. */
export async function createStore(cfg, { now } = {}) {
  const opts = { backupKeep: cfg.backupKeep, now };
  if (cfg.databaseUrl) {
    const { neon } = await import('@neondatabase/serverless');
    const sql = neon(cfg.databaseUrl);
    return new PostgresStore((text, params) => sql.query(text, params), opts);
  }
  return new FileStore(cfg.dataDir, opts);
}
