// File-backed key/value store. One JSON file per key, each with a revision number used for
// optimistic concurrency: a write must name the revision it was based on, or it is rejected
// with the current value so the client can merge.
import fs from 'node:fs';
import path from 'node:path';

export const KEY_RE = /^bdos:[A-Za-z0-9:_.\-]{1,200}$/;

function writeAtomic(file, text) {
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  const fd = fs.openSync(tmp, 'w');
  try { fs.writeSync(fd, text); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  fs.renameSync(tmp, file);
}

export class Store {
  constructor(dataDir, { backupKeep = 30, now = () => new Date() } = {}) {
    this.dir = path.join(dataDir, 'kv');
    this.backupDir = path.join(dataDir, 'backups');
    this.auditFile = path.join(dataDir, 'audit.log');
    this.backupKeep = backupKeep;
    this.now = now;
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

  fileFor(key) { return path.join(this.dir, encodeURIComponent(key) + '.json'); }

  get(key) { return this.items.get(key) || null; }

  list(prefix = '') { return [...this.items.keys()].filter((k) => k.startsWith(prefix)).sort(); }

  /** Revisions of every key except attachments, for change polling. */
  revisions() {
    const out = {};
    for (const [k, v] of this.items) if (!k.startsWith('bdos:file:')) out[k] = v.rev;
    return out;
  }

  /**
   * Write `value` (a string) if `baseRev` matches the stored revision (0 = key must not exist).
   * `baseRev` of null skips the check (used for keys where last-writer-wins is fine).
   * Returns { ok: true, rev } or { ok: false, current }.
   */
  set(key, value, baseRev, user) {
    const cur = this.items.get(key);
    const curRev = cur ? cur.rev : 0;
    if (baseRev != null && baseRev !== curRev) return { ok: false, current: cur || { key, rev: 0, value: null } };
    this.backupIfDue();
    const rec = { key, rev: curRev + 1, value, updatedAt: this.now().toISOString(), updatedBy: user || '' };
    writeAtomic(this.fileFor(key), JSON.stringify(rec));
    this.items.set(key, rec);
    this.audit('set', key, user, value.length);
    return { ok: true, rev: rec.rev };
  }

  delete(key, user) {
    if (!this.items.has(key)) return false;
    this.backupIfDue();
    fs.rmSync(this.fileFor(key), { force: true });
    this.items.delete(key);
    this.audit('delete', key, user, 0);
    return true;
  }

  audit(action, key, user, bytes) {
    const line = JSON.stringify({ ts: this.now().toISOString(), action, key, user: user || '', bytes }) + '\n';
    try { fs.appendFileSync(this.auditFile, line); } catch (e) { console.error('[store] audit log write failed', e.message); }
  }

  /** Everything except attachments, as one object. */
  snapshot() {
    const out = {};
    for (const [k, v] of this.items) if (!k.startsWith('bdos:file:')) out[k] = { rev: v.rev, value: v.value, updatedAt: v.updatedAt, updatedBy: v.updatedBy };
    return out;
  }

  /** Before the first change of each day, save a copy of the data as it stood. Keeps `backupKeep` days. */
  backupIfDue() {
    if (!this.items.size) return;
    const day = this.now().toISOString().slice(0, 10);
    const file = path.join(this.backupDir, `bdos-${day}.json`);
    if (fs.existsSync(file)) return;
    try {
      writeAtomic(file, JSON.stringify({ createdAt: this.now().toISOString(), data: this.snapshot() }));
      const old = fs.readdirSync(this.backupDir).filter((f) => /^bdos-\d{4}-\d\d-\d\d\.json$/.test(f)).sort();
      for (const f of old.slice(0, Math.max(0, old.length - this.backupKeep))) fs.rmSync(path.join(this.backupDir, f));
    } catch (e) {
      console.error('[store] backup failed', e.message);
    }
  }
}
