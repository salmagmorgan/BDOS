// File-backed store, for running BDOS on a machine with a disk (`npm start`, Docker).
// One JSON file per key, each with a revision number used for optimistic concurrency: a write
// must name the revision it was based on, or it is rejected with the current value so the
// browser can merge. Daily backups and an audit log live in the same data folder.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { KEY_RE, LOGIN_MAX_FAILURES, LOGIN_WINDOW_MS, isAttachment } from './common.js';

function writeAtomic(file, text) {
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  const fd = fs.openSync(tmp, 'w');
  try { fs.writeSync(fd, text); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  fs.renameSync(tmp, file);
}

export class FileStore {
  constructor(dataDir, { backupKeep = 30, now = () => new Date() } = {}) {
    this.dataDir = dataDir;
    this.dir = path.join(dataDir, 'kv');
    this.backupDir = path.join(dataDir, 'backups');
    this.auditFile = path.join(dataDir, 'audit.log');
    this.backupKeep = backupKeep;
    this.now = now;
    this.failures = new Map();
    fs.mkdirSync(this.dir, { recursive: true });
    fs.mkdirSync(this.backupDir, { recursive: true });
    this.items = new Map();
    for (const f of fs.readdirSync(this.dir)) {
      if (!f.endsWith('.json')) continue;
      try {
        const rec = JSON.parse(fs.readFileSync(path.join(this.dir, f), 'utf8'));
        if (KEY_RE.test(rec.key)) this.items.set(rec.key, rec);
      } catch (e) {
        console.error(`[store] skipping unreadable file ${f}: ${e.message}`);
      }
    }
  }

  get kind() { return 'file'; }
  async init() {}

  fileFor(key) { return path.join(this.dir, encodeURIComponent(key) + '.json'); }

  async get(key) { return this.items.get(key) || null; }

  async list(prefix = '') { return [...this.items.keys()].filter((k) => k.startsWith(prefix)).sort(); }

  async revisions() {
    const out = {};
    for (const [k, v] of this.items) if (!isAttachment(k)) out[k] = v.rev;
    return out;
  }

  async set(key, value, baseRev, user) {
    const cur = this.items.get(key);
    const curRev = cur ? cur.rev : 0;
    if (baseRev != null && baseRev !== curRev) return { ok: false, current: cur || { key, rev: 0, value: null } };
    await this.backupIfDue();
    const rec = { key, rev: curRev + 1, value, updatedAt: this.now().toISOString(), updatedBy: user || '' };
    writeAtomic(this.fileFor(key), JSON.stringify(rec));
    this.items.set(key, rec);
    await this.audit('set', key, user, value.length);
    return { ok: true, rev: rec.rev };
  }

  async delete(key, user) {
    if (!this.items.has(key)) return false;
    await this.backupIfDue();
    fs.rmSync(this.fileFor(key), { force: true });
    this.items.delete(key);
    await this.audit('delete', key, user, 0);
    return true;
  }

  async audit(action, key, user, bytes) {
    const line = JSON.stringify({ ts: this.now().toISOString(), action, key: key || '', user: user || '', bytes: bytes || 0 }) + '\n';
    try { fs.appendFileSync(this.auditFile, line); } catch (e) { console.error('[store] audit log write failed', e.message); }
  }

  async snapshot() {
    const out = {};
    for (const [k, v] of [...this.items].sort(([a], [b]) => a.localeCompare(b))) {
      if (!isAttachment(k)) out[k] = { rev: v.rev, value: v.value, updatedAt: v.updatedAt, updatedBy: v.updatedBy };
    }
    return out;
  }

  /** Before the first change of each day, save a copy of the data as it stood. */
  async backupIfDue() {
    if (!this.items.size) return;
    const day = this.now().toISOString().slice(0, 10);
    const file = path.join(this.backupDir, `bdos-${day}.json`);
    if (fs.existsSync(file)) return;
    try {
      writeAtomic(file, JSON.stringify({ createdAt: this.now().toISOString(), data: await this.snapshot() }));
      const old = fs.readdirSync(this.backupDir).filter((f) => /^bdos-\d{4}-\d\d-\d\d\.json$/.test(f)).sort();
      for (const f of old.slice(0, Math.max(0, old.length - this.backupKeep))) fs.rmSync(path.join(this.backupDir, f));
    } catch (e) {
      console.error('[store] backup failed', e.message);
    }
  }

  async listBackups() {
    return fs.readdirSync(this.backupDir).filter((f) => /^bdos-\d{4}-\d\d-\d\d\.json$/.test(f)).sort().reverse().map((f) => f.slice(5, 15));
  }

  async getBackup(day) {
    const file = path.join(this.backupDir, `bdos-${day}.json`);
    return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
  }

  async isEmpty() { return this.items.size === 0; }

  /** Load a backup's collections into an empty store. */
  async restore(data) {
    if (!(await this.isEmpty())) throw new Error('The store is not empty');
    let n = 0;
    for (const [key, rec] of Object.entries(data)) {
      if (!KEY_RE.test(key) || typeof rec.value !== 'string') continue;
      const out = { key, rev: (rec.rev || 0) + 1, value: rec.value, updatedAt: this.now().toISOString(), updatedBy: 'restore' };
      writeAtomic(this.fileFor(key), JSON.stringify(out));
      this.items.set(key, out);
      n++;
    }
    await this.audit('restore', '', 'restore', n);
    return n;
  }

  async loginBlocked(ip) {
    const h = this.failures.get(ip), now = this.now().getTime();
    if (!h) return false;
    if (now - h.first > LOGIN_WINDOW_MS) { this.failures.delete(ip); return false; }
    return h.count >= LOGIN_MAX_FAILURES;
  }

  async loginFail(ip) {
    const h = this.failures.get(ip), now = this.now().getTime();
    if (!h || now - h.first > LOGIN_WINDOW_MS) this.failures.set(ip, { first: now, count: 1 });
    else h.count++;
    if (this.failures.size > 10_000) this.failures.clear();
  }

  async loginReset(ip) { this.failures.delete(ip); }

  /** A random secret for signing sessions, kept in the data folder so restarts don't sign people out. */
  async sessionSecret() {
    const f = path.join(this.dataDir, '.session-secret');
    if (!fs.existsSync(f)) {
      try { fs.writeFileSync(f, crypto.randomBytes(32).toString('hex'), { mode: 0o600, flag: 'wx' }); } catch (e) { if (e.code !== 'EEXIST') throw e; }
    }
    return fs.readFileSync(f, 'utf8').trim();
  }
}
