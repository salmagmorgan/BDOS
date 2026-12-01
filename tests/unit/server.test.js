import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createApp } from '../../server/app.js';
import { loadConfig } from '../../server/config.js';

let dir, server, base, app, clock;

function cfgFor(dataDir, extra = {}) {
  const { cfg } = loadConfig({
    BDOS_DATA_DIR: dataDir,
    BDOS_DIST_DIR: path.join(dataDir, 'dist'),
    BDOS_EDITOR_PASSWORD: 'editor-password',
    BDOS_VIEWER_PASSWORD: 'viewer-password',
    ...extra,
  });
  return cfg;
}

async function req(method, url, { body, cookie, csrf = true, headers = {} } = {}) {
  const h = { ...headers };
  if (csrf) h['X-BDOS'] = '1';
  if (cookie) h.Cookie = cookie;
  if (body !== undefined) h['Content-Type'] = 'application/json';
  const r = await fetch(base + url, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  let data = null;
  const text = await r.text();
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: r.status, data, headers: r.headers };
}

async function login(password, name = 'Test User') {
  const r = await req('POST', '/api/login', { body: { name, password } });
  expect(r.status).toBe(200);
  return r.headers.get('set-cookie').split(';')[0];
}

beforeEach(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bdos-test-'));
  fs.mkdirSync(path.join(dir, 'dist', 'assets'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'dist', 'index.html'), '<!doctype html><title>BDOS</title>');
  fs.writeFileSync(path.join(dir, 'dist', 'assets', 'app-abc.js'), 'console.log(1)');
  fs.writeFileSync(path.join(dir, 'secret.txt'), 'do not serve');
  clock = new Date('2026-12-01T10:00:00Z');
  app = createApp(cfgFor(dir), { now: () => clock });
  server = http.createServer(app.handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});

afterEach(async () => {
  await new Promise((r) => server.close(r));
  fs.rmSync(dir, { recursive: true, force: true });
});

describe('configuration', () => {
  it('refuses to start without an editor password, or with weak or duplicate passwords', () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bdos-cfg-'));
    expect(loadConfig({ BDOS_DATA_DIR: d }).problems.join(' ')).toMatch(/BDOS_EDITOR_PASSWORD is not set/);
    expect(loadConfig({ BDOS_DATA_DIR: d, BDOS_EDITOR_PASSWORD: 'short' }).problems.join(' ')).toMatch(/at least 10/);
    expect(loadConfig({ BDOS_DATA_DIR: d, BDOS_EDITOR_PASSWORD: 'same-password', BDOS_VIEWER_PASSWORD: 'same-password' }).problems.join(' ')).toMatch(/must differ/);
    expect(loadConfig({ BDOS_DATA_DIR: d, BDOS_EDITOR_PASSWORD: 'long-enough-1' }).problems).toEqual([]);
    fs.rmSync(d, { recursive: true, force: true });
  });

  it('keeps the session secret across restarts', () => {
    const a = cfgFor(dir).sessionSecret, b = cfgFor(dir).sessionSecret;
    expect(a).toBe(b);
    expect(a.length).toBeGreaterThanOrEqual(32);
  });
});

describe('sign-in and roles', () => {
  it('requires a session for data', async () => {
    expect((await req('GET', '/api/session')).data).toEqual({ signedIn: false });
    expect((await req('GET', '/api/kv/bdos:opportunities')).status).toBe(401);
    expect((await req('PUT', '/api/kv/bdos:opportunities', { body: { value: '[]', baseRev: 0 } })).status).toBe(401);
  });

  it('gives each password its role', async () => {
    const ed = await login('editor-password', 'Ed');
    const vi = await login('viewer-password', 'Vi');
    expect((await req('GET', '/api/session', { cookie: ed })).data).toMatchObject({ name: 'Ed', role: 'editor' });
    expect((await req('GET', '/api/session', { cookie: vi })).data).toMatchObject({ name: 'Vi', role: 'viewer' });
  });

  it('rejects wrong passwords and blocks guessing', async () => {
    for (let i = 0; i < 5; i++) expect((await req('POST', '/api/login', { body: { name: 'x', password: 'nope' } })).status).toBe(401);
    expect((await req('POST', '/api/login', { body: { name: 'x', password: 'editor-password' } })).status).toBe(429);
  });

  it('rejects tampered session cookies', async () => {
    const vi = await login('viewer-password');
    const [name, value] = vi.split('=');
    const [payload, mac] = value.split('.');
    const forged = Buffer.from(JSON.stringify({ name: 'x', role: 'editor', exp: Date.now() + 1e9 })).toString('base64url');
    expect((await req('GET', '/api/session', { cookie: `${name}=${forged}.${mac}` })).data.signedIn).toBe(false);
    expect((await req('GET', '/api/session', { cookie: `${name}=${payload}.AAAA` })).data.signedIn).toBe(false);
    expect((await req('GET', '/api/kv/bdos:team', { cookie: `${name}=${forged}.${mac}` })).status).toBe(401);
  });

  it('lets viewers read but not write', async () => {
    const ed = await login('editor-password');
    const vi = await login('viewer-password');
    await req('PUT', '/api/kv/bdos:team', { cookie: ed, body: { value: '[]', baseRev: 0 } });
    expect((await req('GET', '/api/kv/bdos:team', { cookie: vi })).status).toBe(200);
    expect((await req('PUT', '/api/kv/bdos:team', { cookie: vi, body: { value: '[1]', baseRev: 1 } })).status).toBe(403);
    expect((await req('DELETE', '/api/kv/bdos:team', { cookie: vi })).status).toBe(403);
    expect((await req('GET', '/api/backup', { cookie: vi })).status).toBe(403);
  });

  it('requires the X-BDOS header on changes (cross-site request protection)', async () => {
    const ed = await login('editor-password');
    expect((await req('PUT', '/api/kv/bdos:team', { cookie: ed, csrf: false, body: { value: '[]', baseRev: 0 } })).status).toBe(403);
    expect((await req('POST', '/api/logout', { cookie: ed, csrf: false })).status).toBe(403);
  });
});

describe('data store', () => {
  it('stores values with revisions and rejects stale writes with the current value', async () => {
    const ed = await login('editor-password');
    const k = '/api/kv/bdos:opportunities';
    expect((await req('GET', k, { cookie: ed })).data).toEqual({ key: 'bdos:opportunities', value: null, rev: 0 });
    expect((await req('PUT', k, { cookie: ed, body: { value: '[1]', baseRev: 0 } })).data).toEqual({ rev: 1 });
    expect((await req('PUT', k, { cookie: ed, body: { value: '[1,2]', baseRev: 1 } })).data).toEqual({ rev: 2 });
    const stale = await req('PUT', k, { cookie: ed, body: { value: '[9]', baseRev: 1 } });
    expect(stale.status).toBe(409);
    expect(stale.data).toMatchObject({ value: '[1,2]', rev: 2 });
    expect((await req('GET', k, { cookie: ed })).data).toMatchObject({ value: '[1,2]', rev: 2 });
    expect((await req('PUT', k, { cookie: ed, body: { value: '[0]', baseRev: 0 } })).status).toBe(409);
  });

  it('survives a restart', async () => {
    const ed = await login('editor-password');
    await req('PUT', '/api/kv/bdos:contacts', { cookie: ed, body: { value: '["x"]', baseRev: 0 } });
    const again = createApp(cfgFor(dir));
    expect(again.store.get('bdos:contacts')).toMatchObject({ value: '["x"]', rev: 1, updatedBy: 'Test User' });
  });

  it('validates keys and values', async () => {
    const ed = await login('editor-password');
    expect((await req('PUT', '/api/kv/other:key', { cookie: ed, body: { value: '1' } })).status).toBe(400);
    expect((await req('PUT', '/api/kv/bdos:..%2F..%2Fx', { cookie: ed, body: { value: '1' } })).status).toBe(400);
    expect((await req('PUT', '/api/kv/bdos:x', { cookie: ed, body: { value: 5 } })).status).toBe(400);
    expect((await req('PUT', '/api/kv/bdos:x', { cookie: ed, body: { value: '1', baseRev: 'a' } })).status).toBe(400);
  });

  it('lists keys by prefix and reports revisions without attachments', async () => {
    const ed = await login('editor-password');
    await req('PUT', '/api/kv/bdos:file:p1:proposal', { cookie: ed, body: { value: '{}' } });
    await req('PUT', '/api/kv/bdos:team', { cookie: ed, body: { value: '[]', baseRev: 0 } });
    expect((await req('GET', '/api/kv?prefix=bdos:file:', { cookie: ed })).data.keys).toEqual(['bdos:file:p1:proposal']);
    expect((await req('GET', '/api/revs', { cookie: ed })).data).toEqual({ 'bdos:team': 1 });
  });

  it('backs up before the first change of each day and keeps an audit log', async () => {
    const ed = await login('editor-password');
    await req('PUT', '/api/kv/bdos:team', { cookie: ed, body: { value: '["day1"]', baseRev: 0 } });
    clock = new Date('2026-12-02T09:00:00Z');
    await req('PUT', '/api/kv/bdos:team', { cookie: ed, body: { value: '["day2"]', baseRev: 1 } });
    const backups = fs.readdirSync(path.join(dir, 'backups'));
    expect(backups).toEqual(['bdos-2026-12-02.json']);
    const b = JSON.parse(fs.readFileSync(path.join(dir, 'backups', backups[0]), 'utf8'));
    expect(b.data['bdos:team'].value).toBe('["day1"]');
    const audit = fs.readFileSync(path.join(dir, 'audit.log'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    expect(audit.map((a) => a.action)).toEqual(['login', 'set', 'set']);
  });

  it('prunes old backups', async () => {
    const small = createApp(cfgFor(dir, { BDOS_BACKUP_DAYS: '2' }), { now: () => clock });
    small.store.set('bdos:a', '1', null, 'x');
    for (const day of ['03', '04', '05', '06']) {
      clock = new Date(`2026-12-${day}T09:00:00Z`);
      small.store.set('bdos:a', day, null, 'x');
    }
    expect(fs.readdirSync(path.join(dir, 'backups')).sort()).toEqual(['bdos-2026-12-05.json', 'bdos-2026-12-06.json']);
  });

  it('lets editors download a full backup', async () => {
    const ed = await login('editor-password');
    await req('PUT', '/api/kv/bdos:team', { cookie: ed, body: { value: '[]', baseRev: 0 } });
    const r = await req('GET', '/api/backup', { cookie: ed });
    expect(r.status).toBe(200);
    expect(r.headers.get('content-disposition')).toMatch(/attachment/);
    expect(r.data.data['bdos:team'].value).toBe('[]');
  });
});

describe('static files', () => {
  it('serves the app with security headers and caching', async () => {
    const r = await fetch(base + '/');
    expect(r.status).toBe(200);
    expect(r.headers.get('content-security-policy')).toMatch(/connect-src 'self'/);
    expect(r.headers.get('x-frame-options')).toBe('DENY');
    expect(r.headers.get('cache-control')).toBe('no-cache');
    expect(await r.text()).toContain('<title>BDOS</title>');
    const a = await fetch(base + '/assets/app-abc.js');
    expect(a.headers.get('cache-control')).toMatch(/immutable/);
    expect(await a.text()).toBe('console.log(1)');
    const missing = await fetch(base + '/assets/nope.js');
    expect(missing.status).toBe(404);
    await missing.text();
  });

  it('does not serve files outside the build folder', async () => {
    for (const p of ['/../secret.txt', '/%2e%2e/secret.txt', '/assets/../../secret.txt']) {
      const r = await fetch(base + p);
      expect(await r.text()).not.toContain('do not serve');
    }
  });

  it('reports Copilot as off without an API key', async () => {
    const ed = await login('editor-password');
    expect((await req('GET', '/api/session', { cookie: ed })).data.copilot).toBe(false);
    expect((await req('POST', '/api/copilot', { cookie: ed, body: { system: 's', messages: [{ role: 'user', content: 'hi' }] } })).status).toBe(404);
  });
});

describe('restore script', () => {
  it('restores a daily backup into an empty data folder and refuses to overwrite', async () => {
    const { execFileSync } = await import('node:child_process');
    const ed = await login('editor-password');
    await req('PUT', '/api/kv/bdos:team', { cookie: ed, body: { value: '["before"]', baseRev: 0 } });
    clock = new Date('2026-12-02T09:00:00Z');
    await req('PUT', '/api/kv/bdos:team', { cookie: ed, body: { value: '["after"]', baseRev: 1 } });
    const backup = path.join(dir, 'backups', 'bdos-2026-12-02.json');

    const run = () => execFileSync(process.execPath, ['scripts/restore-backup.js', backup, dir], { encoding: 'utf8', stdio: 'pipe' });
    expect(run).toThrow(/not empty/);
    fs.renameSync(path.join(dir, 'kv'), path.join(dir, 'kv-old'));
    expect(run()).toMatch(/Restored 1 collections/);
    const restored = createApp(cfgFor(dir));
    expect(restored.store.get('bdos:team').value).toBe('["before"]');
  });
});
