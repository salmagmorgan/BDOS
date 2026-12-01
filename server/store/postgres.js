// Postgres store, for Vercel + Neon (or any Postgres). Every change is a single SQL statement, so
// the revision check and the write happen atomically even with many function instances at once.
//
// `query(text, params)` must resolve to an array of row objects. In production it wraps Neon's
// serverless driver; the tests use PGlite, an embedded Postgres.
import crypto from 'node:crypto';
import { KEY_RE, ATTACHMENT_PREFIX, LOGIN_MAX_FAILURES, LOGIN_WINDOW_MS } from './common.js';

const NOT_ATTACHMENT = `key NOT LIKE '${ATTACHMENT_PREFIX}%'`;

export const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS bdos_kv (
     key text PRIMARY KEY,
     rev integer NOT NULL,
     value text NOT NULL,
     updated_at timestamptz NOT NULL,
     updated_by text NOT NULL DEFAULT '')`,
  `CREATE TABLE IF NOT EXISTS bdos_backups (
     day date PRIMARY KEY,
     created_at timestamptz NOT NULL,
     data jsonb NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS bdos_audit (
     id bigserial PRIMARY KEY,
     ts timestamptz NOT NULL,
     action text NOT NULL,
     key text NOT NULL,
     user_name text NOT NULL,
     bytes integer NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS bdos_login_failures (
     ip text PRIMARY KEY,
     first_at timestamptz NOT NULL,
     count integer NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS bdos_settings (
     name text PRIMARY KEY,
     value text NOT NULL)`,
];

const iso = (d) => (d instanceof Date ? d.toISOString() : new Date(d).toISOString());
const toRec = (r) => r && { key: r.key, rev: Number(r.rev), value: r.value, updatedAt: iso(r.updated_at), updatedBy: r.updated_by };

export class PostgresStore {
  constructor(query, { backupKeep = 30, now = () => new Date() } = {}) {
    this.q = query;
    this.backupKeep = backupKeep;
    this.now = now;
    this.ready = null;
    this.lastBackupDay = null;
  }

  get kind() { return 'postgres'; }

  /** Creates the tables on first use. Safe to run on every cold start. */
  init() {
    if (!this.ready) {
      this.ready = (async () => { for (const s of SCHEMA) await this.q(s, []); })();
      this.ready.catch(() => { this.ready = null; });   // retry on the next request
    }
    return this.ready;
  }

  async get(key) {
    await this.init();
    const rows = await this.q('SELECT key, rev, value, updated_at, updated_by FROM bdos_kv WHERE key = $1', [key]);
    return toRec(rows[0]) || null;
  }

  async list(prefix = '') {
    await this.init();
    const rows = await this.q('SELECT key FROM bdos_kv WHERE starts_with(key, $1) ORDER BY key', [prefix]);
    return rows.map((r) => r.key);
  }

  async revisions() {
    await this.init();
    const rows = await this.q(`SELECT key, rev FROM bdos_kv WHERE ${NOT_ATTACHMENT}`, []);
    return Object.fromEntries(rows.map((r) => [r.key, Number(r.rev)]));
  }

  async set(key, value, baseRev, user) {
    await this.init();
    await this.backupIfDue();
    const ts = this.now().toISOString(), by = user || '';
    let rows;
    if (baseRev == null) {
      rows = await this.q(
        `INSERT INTO bdos_kv (key, rev, value, updated_at, updated_by) VALUES ($1, 1, $2, $3, $4)
         ON CONFLICT (key) DO UPDATE SET rev = bdos_kv.rev + 1, value = EXCLUDED.value, updated_at = EXCLUDED.updated_at, updated_by = EXCLUDED.updated_by
         RETURNING rev`, [key, value, ts, by]);
    } else if (baseRev === 0) {
      rows = await this.q(
        `INSERT INTO bdos_kv (key, rev, value, updated_at, updated_by) VALUES ($1, 1, $2, $3, $4)
         ON CONFLICT (key) DO NOTHING RETURNING rev`, [key, value, ts, by]);
    } else {
      rows = await this.q(
        `UPDATE bdos_kv SET rev = rev + 1, value = $2, updated_at = $3, updated_by = $4
         WHERE key = $1 AND rev = $5 RETURNING rev`, [key, value, ts, by, baseRev]);
    }
    if (!rows.length) return { ok: false, current: (await this.get(key)) || { key, rev: 0, value: null } };
    await this.audit('set', key, user, value.length);
    return { ok: true, rev: Number(rows[0].rev) };
  }

  async delete(key, user) {
    await this.init();
    await this.backupIfDue();
    const rows = await this.q('DELETE FROM bdos_kv WHERE key = $1 RETURNING key', [key]);
    if (rows.length) await this.audit('delete', key, user, 0);
    return rows.length > 0;
  }

  async audit(action, key, user, bytes) {
    try {
      await this.q('INSERT INTO bdos_audit (ts, action, key, user_name, bytes) VALUES ($1, $2, $3, $4, $5)',
        [this.now().toISOString(), action, key || '', user || '', bytes || 0]);
    } catch (e) {
      console.error('[store] audit write failed', e.message);
    }
  }

  async snapshot() {
    await this.init();
    const rows = await this.q(`SELECT key, rev, value, updated_at, updated_by FROM bdos_kv WHERE ${NOT_ATTACHMENT} ORDER BY key`, []);
    return Object.fromEntries(rows.map((r) => { const x = toRec(r); return [x.key, { rev: x.rev, value: x.value, updatedAt: x.updatedAt, updatedBy: x.updatedBy }]; }));
  }

  /** Before the first change of each day, copy the data as it stood into bdos_backups. One statement, so it is race-free. */
  async backupIfDue() {
    const day = this.now().toISOString().slice(0, 10);
    if (this.lastBackupDay === day) return;
    try {
      await this.q(
        `INSERT INTO bdos_backups (day, created_at, data)
         SELECT $1::date, $2::timestamptz,
                jsonb_object_agg(key, jsonb_build_object('rev', rev, 'value', value, 'updatedAt', updated_at, 'updatedBy', updated_by))
         FROM bdos_kv
         WHERE ${NOT_ATTACHMENT} AND NOT EXISTS (SELECT 1 FROM bdos_backups WHERE day = $1::date)
         HAVING count(*) > 0
         ON CONFLICT (day) DO NOTHING`, [day, this.now().toISOString()]);
      await this.q('DELETE FROM bdos_backups WHERE day NOT IN (SELECT day FROM bdos_backups ORDER BY day DESC LIMIT $1)', [this.backupKeep]);
      // Nothing is backed up while the store is empty, so keep checking until a copy exists.
      if ((await this.q('SELECT 1 FROM bdos_backups WHERE day = $1::date', [day])).length) this.lastBackupDay = day;
    } catch (e) {
      console.error('[store] backup failed', e.message);
    }
  }

  async listBackups() {
    await this.init();
    const rows = await this.q(`SELECT to_char(day, 'YYYY-MM-DD') AS day FROM bdos_backups ORDER BY day DESC`, []);
    return rows.map((r) => r.day);
  }

  async getBackup(day) {
    await this.init();
    const rows = await this.q(`SELECT created_at, data FROM bdos_backups WHERE day = $1::date`, [day]);
    if (!rows.length) return null;
    const data = typeof rows[0].data === 'string' ? JSON.parse(rows[0].data) : rows[0].data;
    return { createdAt: iso(rows[0].created_at), data };
  }

  async isEmpty() {
    await this.init();
    return (await this.q('SELECT 1 FROM bdos_kv LIMIT 1', [])).length === 0;
  }

  async restore(data) {
    if (!(await this.isEmpty())) throw new Error('The store is not empty');
    let n = 0;
    for (const [key, rec] of Object.entries(data)) {
      if (!KEY_RE.test(key) || typeof rec.value !== 'string') continue;
      await this.q('INSERT INTO bdos_kv (key, rev, value, updated_at, updated_by) VALUES ($1, $2, $3, $4, $5)',
        [key, (rec.rev || 0) + 1, rec.value, this.now().toISOString(), 'restore']);
      n++;
    }
    await this.audit('restore', '', 'restore', n);
    return n;
  }

  async loginBlocked(ip) {
    await this.init();
    const since = new Date(this.now().getTime() - LOGIN_WINDOW_MS).toISOString();
    const rows = await this.q('SELECT count FROM bdos_login_failures WHERE ip = $1 AND first_at >= $2', [ip, since]);
    return rows.length > 0 && Number(rows[0].count) >= LOGIN_MAX_FAILURES;
  }

  async loginFail(ip) {
    await this.init();
    const now = this.now(), since = new Date(now.getTime() - LOGIN_WINDOW_MS).toISOString();
    await this.q(
      `INSERT INTO bdos_login_failures (ip, first_at, count) VALUES ($1, $2, 1)
       ON CONFLICT (ip) DO UPDATE SET
         count = CASE WHEN bdos_login_failures.first_at < $3 THEN 1 ELSE bdos_login_failures.count + 1 END,
         first_at = CASE WHEN bdos_login_failures.first_at < $3 THEN EXCLUDED.first_at ELSE bdos_login_failures.first_at END`,
      [ip, now.toISOString(), since]);
    if (Math.random() < 0.05) {
      await this.q('DELETE FROM bdos_login_failures WHERE first_at < $1', [new Date(now.getTime() - 864e5).toISOString()]);
    }
  }

  async loginReset(ip) {
    await this.init();
    await this.q('DELETE FROM bdos_login_failures WHERE ip = $1', [ip]);
  }

  /** A random secret for signing sessions, created once and kept in the database. */
  async sessionSecret() {
    await this.init();
    await this.q(`INSERT INTO bdos_settings (name, value) VALUES ('session_secret', $1) ON CONFLICT (name) DO NOTHING`, [crypto.randomBytes(32).toString('hex')]);
    return (await this.q(`SELECT value FROM bdos_settings WHERE name = 'session_secret'`, []))[0].value;
  }
}
