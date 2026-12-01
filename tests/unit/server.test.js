// The API and storage, run twice: once on the file store (`npm start`, Docker) and once on the
// Postgres store (Vercel + Neon), using PGlite, a real Postgres compiled to WebAssembly.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { execFileSync } from 'node:child_process';
import { PGlite } from '@electric-sql/pglite';
import { createApp } from '../../server/app.js';
import { loadConfig } from '../../server/config.js';
import { FileStore, PostgresStore } from '../../server/store/index.js';

function cfgFor(dataDir, extra = {}) {
  return loadConfig({
    BDOS_DATA_DIR: dataDir,
    BDOS_DIST_DIR: path.join(dataDir, 'dist'),
    BDOS_SETUP_PASSWORD: 'setup-password',
    BDOS_OWNER_EMAILS: 'owner@tbc.test',
    BDOS_ALLOWED_EMAIL_DOMAINS: 'tbc.test',
    ...extra,
  }).cfg;
}

describe('configuration', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bdos-cfg-'));
  const problems = (env) => loadConfig({ BDOS_DATA_DIR: d, ...env }).problems.join(' ');
  it('refuses to start without a setup password or owners', () => {
    expect(problems({})).toMatch(/BDOS_SETUP_PASSWORD is not set/);
    expect(problems({ BDOS_SETUP_PASSWORD: 'short' })).toMatch(/at least 10/);
    expect(problems({ BDOS_SETUP_PASSWORD: 'long-enough-1', BDOS_OWNER_EMAILS: '' })).toMatch(/no owners/);
    expect(problems({ BDOS_SETUP_PASSWORD: 'long-enough-1' })).toBe('');
    // the older variable name still works
    expect(problems({ BDOS_EDITOR_PASSWORD: 'long-enough-1' })).toBe('');
  });
  it('defaults the owners to Mostafa and Youssef and invites to the company domain', () => {
    const { cfg } = loadConfig({ BDOS_SETUP_PASSWORD: 'long-enough-1' });
    expect(cfg.ownerEmails).toEqual(['mostafa.serag@theboardconsulting.com', 'y.otuzbir@theboardconsulting.com']);
    expect(cfg.allowedEmailDomains).toEqual(['theboardconsulting.com']);
  });
  it('on Vercel, requires a database and secure cookies', () => {
    expect(problems({ VERCEL: '1', BDOS_SETUP_PASSWORD: 'long-enough-1' })).toMatch(/DATABASE_URL/);
    const { cfg } = loadConfig({ VERCEL: '1', BDOS_SETUP_PASSWORD: 'long-enough-1', POSTGRES_URL: 'postgres://x' });
    expect(cfg.databaseUrl).toBe('postgres://x');
    expect(cfg.secureCookies).toBe(true);
  });
});

const backends = {
  file: {
    async make(dir, now, extra) { return new FileStore(dir, { now, ...extra }); },
    async reopen(dir, _old, now) { return new FileStore(dir, { now }); },
    async auditActions(dir) {
      return fs.readFileSync(path.join(dir, 'audit.log'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    },
  },
  postgres: {
    async make(dir, now, extra) {
      const db = new PGlite();
      const store = new PostgresStore(async (text, params) => (await db.query(text, params)).rows, { now, ...extra });
      store.db = db;
      return store;
    },
    async reopen(_dir, old, now) { return new PostgresStore(async (t, p) => (await old.db.query(t, p)).rows, { now }); },
    async auditActions(_dir, store) {
      return (await store.db.query('SELECT action, key, user_name AS "user" FROM bdos_audit ORDER BY id')).rows;
    },
  },
};

for (const [kind, backend] of Object.entries(backends)) {
  describe(`${kind} store`, () => {
    let dir, server, base, app, clock, store;
    const now = () => clock;

    async function req(method, url, { body, cookie, csrf = true, headers = {} } = {}) {
      const h = { ...headers };
      if (csrf) h['X-BDOS'] = '1';
      if (cookie) h.Cookie = cookie;
      if (body !== undefined) h['Content-Type'] = 'application/json';
      const r = await fetch(base + url, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
      const text = await r.text();
      let data;
      try { data = JSON.parse(text); } catch { data = text; }
      return { status: r.status, data, headers: r.headers };
    }

    const cookieOf = (r) => { expect(r.status, JSON.stringify(r.data)).toBe(200); return r.headers.get('set-cookie').split(';')[0]; };
    const OWNER = 'owner@tbc.test';
    let ownerCookie = null;
    async function owner() {
      if (!ownerCookie) ownerCookie = cookieOf(await req('POST', '/api/setup-owner', { body: { email: OWNER, name: 'Olivia Owner', setupPassword: 'setup-password', password: 'owner-password-1' } }));
      return ownerCookie;
    }
    async function invite(email, role, name) {
      const r = await req('POST', '/api/users', { cookie: await owner(), body: { email, role, name } });
      expect(r.status, JSON.stringify(r.data)).toBe(200);
      return r.data.token;
    }
    async function join(email, role, name = 'Test User', password = `${role}-password-1`) {
      const token = await invite(email, role, name);
      return cookieOf(await req('POST', '/api/accept-invite', { body: { token, password } }));
    }
    const people = {};
    /** A signed-in cookie for an editor or viewer (named Test User), created on first use. */
    async function as(role) {
      if (role === 'owner') return owner();
      if (!people[role]) people[role] = await join(`${role}@tbc.test`, role);
      return people[role];
    }

    beforeEach(async () => {
      dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bdos-test-'));
      fs.mkdirSync(path.join(dir, 'dist', 'assets'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'dist', 'index.html'), '<!doctype html><title>BDOS</title>');
      fs.writeFileSync(path.join(dir, 'dist', 'assets', 'app-abc.js'), 'console.log(1)');
      fs.writeFileSync(path.join(dir, 'secret.txt'), 'do not serve');
      clock = new Date('2026-12-01T10:00:00Z');
      ownerCookie = null;
      for (const k of Object.keys(people)) delete people[k];
      store = await backend.make(dir, now);
      app = await createApp(cfgFor(dir), { now, store });
      server = http.createServer(app.handler);
      await new Promise((r) => server.listen(0, '127.0.0.1', r));
      base = `http://127.0.0.1:${server.address().port}`;
    });

    afterEach(async () => {
      await new Promise((r) => server.close(r));
      if (store.db) await store.db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    });

    describe('accounts and roles', () => {
      it('requires a session for data', async () => {
        expect((await req('GET', '/api/session')).data).toEqual({ signedIn: false });
        expect((await req('GET', '/api/kv/bdos:opportunities')).status).toBe(401);
        expect((await req('PUT', '/api/kv/bdos:opportunities', { body: { value: '[]', baseRev: 0 } })).status).toBe(401);
      });

      it('lets a listed owner set up their account with the setup password, once', async () => {
        const unknown = await req('POST', '/api/login', { body: { email: OWNER, password: 'anything-at-all' } });
        expect(unknown.status).toBe(409);
        expect(unknown.data.setup).toBe(true);
        const wrongKey = await req('POST', '/api/setup-owner', { body: { email: OWNER, name: 'O', setupPassword: 'nope', password: 'owner-password-1' } });
        expect(wrongKey.status).toBe(401);
        const notOwner = await req('POST', '/api/setup-owner', { body: { email: 'someone@tbc.test', name: 'S', setupPassword: 'setup-password', password: 'owner-password-1' } });
        expect(notOwner.status).toBe(403);
        const ok = await owner();
        expect((await req('GET', '/api/session', { cookie: ok })).data).toMatchObject({ signedIn: true, email: OWNER, name: 'Olivia Owner', role: 'owner' });
        const again = await req('POST', '/api/setup-owner', { body: { email: OWNER, name: 'Mallory', setupPassword: 'setup-password', password: 'taken-over-123' } });
        expect(again.status).toBe(409);
        expect((await req('POST', '/api/login', { body: { email: 'OWNER@tbc.test ', password: 'owner-password-1' } })).status).toBe(200);
      });

      it('invites people, who choose their own password and get the role they were given', async () => {
        const token = await invite('Ed@tbc.test', 'editor', 'Ed Itor');
        expect((await req('GET', `/api/invite?token=${token}`)).data).toEqual({ email: 'ed@tbc.test', name: 'Ed Itor', role: 'editor' });
        expect((await req('POST', '/api/accept-invite', { body: { token, password: 'short' } })).status).toBe(400);
        const ed = cookieOf(await req('POST', '/api/accept-invite', { body: { token, password: 'editor-password-1' } }));
        expect((await req('GET', '/api/session', { cookie: ed })).data).toMatchObject({ email: 'ed@tbc.test', name: 'Ed Itor', role: 'editor' });
        // the link works once
        expect((await req('POST', '/api/accept-invite', { body: { token, password: 'another-pass-1' } })).status).toBe(404);
        expect((await req('POST', '/api/login', { body: { email: 'ed@tbc.test', password: 'editor-password-1' } })).status).toBe(200);
      });

      it('expires invite links after 7 days', async () => {
        const token = await invite('late@tbc.test', 'viewer', 'Late');
        clock = new Date(clock.getTime() + 8 * 864e5);
        expect((await req('POST', '/api/accept-invite', { body: { token, password: 'viewer-password-1' } })).status).toBe(404);
      });

      it('only invites company addresses, and never the same person twice', async () => {
        const o = await owner();
        expect((await req('POST', '/api/users', { cookie: o, body: { email: 'x@gmail.com', role: 'editor', name: 'X' } })).data.error).toMatch(/@tbc.test/);
        expect((await req('POST', '/api/users', { cookie: o, body: { email: 'not-an-email', role: 'editor', name: 'X' } })).status).toBe(400);
        expect((await req('POST', '/api/users', { cookie: o, body: { email: 'x@tbc.test', role: 'admin', name: 'X' } })).status).toBe(400);
        await invite('x@tbc.test', 'editor', 'X');
        expect((await req('POST', '/api/users', { cookie: o, body: { email: 'X@tbc.test', role: 'viewer', name: 'X' } })).status).toBe(409);
      });

      it('lets only owners manage access', async () => {
        const ed = await as('editor');
        const vi = await as('viewer');
        for (const c of [ed, vi]) {
          expect((await req('GET', '/api/users', { cookie: c })).status).toBe(403);
          expect((await req('POST', '/api/users', { cookie: c, body: { email: 'y@tbc.test', role: 'owner', name: 'Y' } })).status).toBe(403);
          expect((await req('PUT', '/api/users/viewer%40tbc.test', { cookie: c, body: { role: 'owner' } })).status).toBe(403);
        }
        const list = (await req('GET', '/api/users', { cookie: await owner() })).data.users;
        expect(list.map((u) => [u.email, u.role, u.status])).toEqual([
          ['owner@tbc.test', 'owner', 'active'], ['editor@tbc.test', 'editor', 'active'], ['viewer@tbc.test', 'viewer', 'active'],
        ]);
        expect(JSON.stringify(list)).not.toMatch(/hash|salt|invite/i);
      });

      it('applies role changes immediately', async () => {
        const vi = await as('viewer');
        expect((await req('PUT', '/api/kv/bdos:team', { cookie: vi, body: { value: '[]', baseRev: 0 } })).status).toBe(403);
        expect((await req('PUT', '/api/users/viewer%40tbc.test', { cookie: await owner(), body: { role: 'editor' } })).status).toBe(200);
        expect((await req('PUT', '/api/kv/bdos:team', { cookie: vi, body: { value: '[]', baseRev: 0 } })).status).toBe(200);
        expect((await req('GET', '/api/session', { cookie: vi })).data.role).toBe('editor');
      });

      it('signs people out everywhere when they are removed or their password is reset', async () => {
        const ed = await as('editor');
        const vi = await as('viewer');
        const reset = await req('POST', '/api/users/editor%40tbc.test/reset', { cookie: await owner() });
        expect(reset.status).toBe(200);
        expect((await req('GET', '/api/session', { cookie: ed })).data.signedIn).toBe(false);
        expect((await req('POST', '/api/login', { body: { email: 'editor@tbc.test', password: 'editor-password-1' } })).status).toBe(401);
        const back = cookieOf(await req('POST', '/api/accept-invite', { body: { token: reset.data.token, password: 'brand-new-pass' } }));
        expect((await req('GET', '/api/session', { cookie: back })).data.signedIn).toBe(true);

        expect((await req('DELETE', '/api/users/viewer%40tbc.test', { cookie: await owner() })).status).toBe(200);
        expect((await req('GET', '/api/kv/bdos:team', { cookie: vi })).status).toBe(401);
        expect((await req('POST', '/api/login', { body: { email: 'viewer@tbc.test', password: 'viewer-password-1' } })).status).toBe(401);
      });

      it('keeps the administrator-listed owners and at least one owner in place', async () => {
        const o = await owner();
        expect((await req('PUT', `/api/users/${encodeURIComponent(OWNER)}`, { cookie: o, body: { role: 'viewer' } })).status).toBe(400);
        expect((await req('DELETE', `/api/users/${encodeURIComponent(OWNER)}`, { cookie: o })).status).toBe(400);
        // a second owner added in the app can be demoted while a listed owner remains
        const second = await join('second@tbc.test', 'owner', 'Second Owner');
        expect((await req('GET', '/api/users', { cookie: second })).status).toBe(200);
        expect((await req('PUT', '/api/users/second%40tbc.test', { cookie: o, body: { role: 'editor' } })).status).toBe(200);
        expect((await req('GET', '/api/users', { cookie: second })).status).toBe(403);
        expect((await req('DELETE', '/api/users/second%40tbc.test', { cookie: second })).status).toBe(403);
      });

      it('lets people change their own password, signing out their other devices', async () => {
        const ed = await as('editor');
        const other = cookieOf(await req('POST', '/api/login', { body: { email: 'editor@tbc.test', password: 'editor-password-1' } }));
        expect((await req('POST', '/api/password', { cookie: ed, body: { current: 'wrong', next: 'new-password-1' } })).status).toBe(401);
        const r = await req('POST', '/api/password', { cookie: ed, body: { current: 'editor-password-1', next: 'new-password-1' } });
        const fresh = cookieOf(r);
        expect((await req('GET', '/api/session', { cookie: fresh })).data.signedIn).toBe(true);
        expect((await req('GET', '/api/session', { cookie: other })).data.signedIn).toBe(false);
        expect((await req('POST', '/api/login', { body: { email: 'editor@tbc.test', password: 'new-password-1' } })).status).toBe(200);
      });

      it('never serves account data through the data API', async () => {
        const o = await owner();
        expect((await req('GET', '/api/kv/bdos:auth:users', { cookie: o })).status).toBe(403);
        expect((await req('PUT', '/api/kv/bdos:auth:users', { cookie: o, body: { value: '[]' } })).status).toBe(403);
        expect((await req('GET', '/api/kv?prefix=bdos:', { cookie: o })).data.keys).not.toContain('bdos:auth:users');
        expect(Object.keys((await req('GET', '/api/revs', { cookie: o })).data)).not.toContain('bdos:auth:users');
      });

      it('keeps people signed in across a restart', async () => {
        const ed = await as('editor');
        const again = await createApp(cfgFor(dir), { now, store: await backend.reopen(dir, store, now) });
        const s2 = http.createServer(again.handler);
        await new Promise((r) => s2.listen(0, '127.0.0.1', r));
        const r = await fetch(`http://127.0.0.1:${s2.address().port}/api/session`, { headers: { Cookie: ed } });
        expect((await r.json()).signedIn).toBe(true);
        await new Promise((r) => s2.close(r));
      });

      it('rejects wrong passwords and blocks guessing, then lets the address try again later', async () => {
        await as('editor');
        for (let i = 0; i < 5; i++) expect((await req('POST', '/api/login', { body: { email: 'editor@tbc.test', password: 'nope' } })).status).toBe(401);
        expect((await req('POST', '/api/login', { body: { email: 'editor@tbc.test', password: 'editor-password-1' } })).status).toBe(429);
        clock = new Date(clock.getTime() + 61_000);
        expect((await req('POST', '/api/login', { body: { email: 'editor@tbc.test', password: 'editor-password-1' } })).status).toBe(200);
      });

      it('gives the same answer for unknown emails and wrong passwords', async () => {
        await as('editor');
        const a = await req('POST', '/api/login', { body: { email: 'nobody@tbc.test', password: 'whatever-123' } });
        const b = await req('POST', '/api/login', { body: { email: 'editor@tbc.test', password: 'whatever-123' } });
        expect([a.status, a.data]).toEqual([b.status, b.data]);
      });

      it('rejects tampered session cookies', async () => {
        const vi = await as('viewer');
        const [name, value] = vi.split('=');
        const [payload, mac] = value.split('.');
        const forged = Buffer.from(JSON.stringify({ email: OWNER, sv: 1, exp: Date.now() + 1e9 })).toString('base64url');
        expect((await req('GET', '/api/session', { cookie: `${name}=${forged}.${mac}` })).data.signedIn).toBe(false);
        expect((await req('GET', '/api/session', { cookie: `${name}=${payload}.AAAA` })).data.signedIn).toBe(false);
        expect((await req('GET', '/api/kv/bdos:team', { cookie: `${name}=${forged}.${mac}` })).status).toBe(401);
      });

      it('lets viewers read but not write, and only owners download backups', async () => {
        const ed = await as('editor');
        const vi = await as('viewer');
        await req('PUT', '/api/kv/bdos:team', { cookie: ed, body: { value: '[]', baseRev: 0 } });
        expect((await req('GET', '/api/kv/bdos:team', { cookie: vi })).status).toBe(200);
        expect((await req('PUT', '/api/kv/bdos:team', { cookie: vi, body: { value: '[1]', baseRev: 1 } })).status).toBe(403);
        expect((await req('DELETE', '/api/kv/bdos:team', { cookie: vi })).status).toBe(403);
        for (const c of [ed, vi]) {
          expect((await req('GET', '/api/backup', { cookie: c })).status).toBe(403);
          expect((await req('GET', '/api/backups', { cookie: c })).status).toBe(403);
        }
      });

      it('requires the X-BDOS header on changes (cross-site request protection)', async () => {
        const ed = await as('editor');
        expect((await req('PUT', '/api/kv/bdos:team', { cookie: ed, csrf: false, body: { value: '[]', baseRev: 0 } })).status).toBe(403);
        expect((await req('POST', '/api/logout', { cookie: ed, csrf: false })).status).toBe(403);
        expect((await req('POST', '/api/login', { csrf: false, body: { email: 'editor@tbc.test', password: 'editor-password-1' } })).status).toBe(403);
      });
    });

    describe('data', () => {
      it('stores values with revisions and rejects stale writes with the current value', async () => {
        const ed = await as('editor');
        const k = '/api/kv/bdos:opportunities';
        expect((await req('GET', k, { cookie: ed })).data).toEqual({ key: 'bdos:opportunities', value: null, rev: 0 });
        expect((await req('PUT', k, { cookie: ed, body: { value: '[1]', baseRev: 0 } })).data).toEqual({ rev: 1 });
        expect((await req('PUT', k, { cookie: ed, body: { value: '[1,2]', baseRev: 1 } })).data).toEqual({ rev: 2 });
        const stale = await req('PUT', k, { cookie: ed, body: { value: '[9]', baseRev: 1 } });
        expect(stale.status).toBe(409);
        expect(stale.data).toMatchObject({ value: '[1,2]', rev: 2 });
        expect((await req('GET', k, { cookie: ed })).data).toMatchObject({ value: '[1,2]', rev: 2 });
        expect((await req('PUT', k, { cookie: ed, body: { value: '[0]', baseRev: 0 } })).status).toBe(409);
        expect((await req('PUT', k, { cookie: ed, body: { value: '[3]' } })).data).toEqual({ rev: 3 });
      });

      it('lets exactly one of many simultaneous writes from the same revision win', async () => {
        const ed = await as('editor');
        await req('PUT', '/api/kv/bdos:team', { cookie: ed, body: { value: '[]', baseRev: 0 } });
        const results = await Promise.all([1, 2, 3, 4, 5].map((n) => req('PUT', '/api/kv/bdos:team', { cookie: ed, body: { value: `[${n}]`, baseRev: 1 } })));
        expect(results.filter((r) => r.status === 200)).toHaveLength(1);
        expect(results.filter((r) => r.status === 409)).toHaveLength(4);
      });

      it('survives a restart', async () => {
        const ed = await as('editor');
        await req('PUT', '/api/kv/bdos:contacts', { cookie: ed, body: { value: '["x"]', baseRev: 0 } });
        const again = await backend.reopen(dir, store, now);
        expect(await again.get('bdos:contacts')).toMatchObject({ value: '["x"]', rev: 1, updatedBy: 'Test User' });
      });

      it('validates keys and values', async () => {
        const ed = await as('editor');
        expect((await req('PUT', '/api/kv/other:key', { cookie: ed, body: { value: '1' } })).status).toBe(400);
        expect((await req('PUT', '/api/kv/bdos:..%2F..%2Fx', { cookie: ed, body: { value: '1' } })).status).toBe(400);
        expect((await req('PUT', '/api/kv/bdos:x', { cookie: ed, body: { value: 5 } })).status).toBe(400);
        expect((await req('PUT', '/api/kv/bdos:x', { cookie: ed, body: { value: '1', baseRev: 'a' } })).status).toBe(400);
      });

      it('lists keys by prefix, reports revisions without attachments, and deletes', async () => {
        const ed = await as('editor');
        await req('PUT', '/api/kv/bdos:file:p1:proposal', { cookie: ed, body: { value: '{}' } });
        await req('PUT', '/api/kv/bdos:team', { cookie: ed, body: { value: '[]', baseRev: 0 } });
        expect((await req('GET', '/api/kv?prefix=bdos:file:', { cookie: ed })).data.keys).toEqual(['bdos:file:p1:proposal']);
        expect((await req('GET', '/api/revs', { cookie: ed })).data).toEqual({ 'bdos:team': 1 });
        await req('DELETE', '/api/kv/bdos:file:p1:proposal', { cookie: ed });
        expect((await req('GET', '/api/kv?prefix=bdos:file:', { cookie: ed })).data.keys).toEqual([]);
      });

      it('stores a large attachment intact', async () => {
        const ed = await as('editor');
        const big = JSON.stringify({ name: 'deck.pdf', dataUrl: 'data:application/pdf;base64,' + 'A'.repeat(4_000_000) });
        expect((await req('PUT', '/api/kv/bdos:file:p1:deck', { cookie: ed, body: { value: big } })).status).toBe(200);
        expect((await req('GET', '/api/kv/bdos:file:p1:deck', { cookie: ed })).data.value).toBe(big);
      });
    });

    describe('backups and audit', () => {
      it('backs up before the first change of each day and keeps an audit log', async () => {
        const ed = await as('editor');
        const own = await owner();
        await req('PUT', '/api/kv/bdos:team', { cookie: ed, body: { value: '["day1"]', baseRev: 0 } });
        await req('PUT', '/api/kv/bdos:file:a:b', { cookie: ed, body: { value: '"attachment"' } });
        clock = new Date('2026-12-02T09:00:00Z');
        await req('PUT', '/api/kv/bdos:team', { cookie: ed, body: { value: '["day2"]', baseRev: 1 } });
        await req('PUT', '/api/kv/bdos:team', { cookie: ed, body: { value: '["day2b"]', baseRev: 2 } });
        // Day 1's first change went into an empty store, so day 1's copy was taken before its second change.
        expect((await req('GET', '/api/backups', { cookie: own })).data.days).toEqual(['2026-12-02', '2026-12-01']);
        const b = await req('GET', '/api/backup?day=2026-12-02', { cookie: own });
        expect(b.data.data['bdos:team']).toMatchObject({ value: '["day1"]', rev: 1, updatedBy: 'Test User' });
        expect(b.data.data['bdos:file:a:b']).toBeUndefined();
        expect((await req('GET', '/api/backup?day=2020-01-01', { cookie: own })).status).toBe(404);
        expect((await req('GET', '/api/backup?day=bad', { cookie: own })).status).toBe(400);
        const audit = (await backend.auditActions(dir, store)).filter((a) => a.key !== 'bdos:auth:users');
        expect(audit.map((a) => a.action)).toEqual(['owner-setup', 'user-added', 'invite-accepted', 'set', 'set', 'set', 'set', 'download-backup']);
        expect(audit.find((a) => a.key === 'bdos:team').user).toBe('Test User');
      });

      it('prunes old backups', async () => {
        const small = await backend.make(dir + '-prune', now, { backupKeep: 2 });
        await small.set('bdos:a', '1', null, 'x');
        for (const day of ['03', '04', '05', '06']) {
          clock = new Date(`2026-12-${day}T09:00:00Z`);
          await small.set('bdos:a', day, null, 'x');
        }
        expect(await small.listBackups()).toEqual(['2026-12-06', '2026-12-05']);
        if (small.db) await small.db.close();
        fs.rmSync(dir + '-prune', { recursive: true, force: true });
      });

      it('lets owners download everything as it is now', async () => {
        const ed = await as('editor');
        await req('PUT', '/api/kv/bdos:team', { cookie: ed, body: { value: '[]', baseRev: 0 } });
        const r = await req('GET', '/api/backup', { cookie: await owner() });
        expect(r.status).toBe(200);
        expect(r.headers.get('content-disposition')).toMatch(/attachment/);
        expect(r.data.data['bdos:team'].value).toBe('[]');
      });

      it('restores a backup only into an empty store', async () => {
        const ed = await as('editor');
        await req('PUT', '/api/kv/bdos:team', { cookie: ed, body: { value: '["before"]', baseRev: 0 } });
        const snapshot = (await req('GET', '/api/backup', { cookie: await owner() })).data.data;
        await expect(store.restore(snapshot)).rejects.toThrow(/not empty/);
        const empty = await backend.make(dir + '-restore', now);
        expect(await empty.restore(snapshot)).toBe(2);   // the team and the accounts
        expect(await empty.get('bdos:team')).toMatchObject({ value: '["before"]', rev: 2, updatedBy: 'restore' });
        if (empty.db) await empty.db.close();
        fs.rmSync(dir + '-restore', { recursive: true, force: true });
      });
    });

    it('reports Copilot as off without an API key', async () => {
      const ed = await as('editor');
      expect((await req('GET', '/api/session', { cookie: ed })).data.copilot).toBe(false);
      expect((await req('POST', '/api/copilot', { cookie: ed, body: { system: 's', messages: [{ role: 'user', content: 'hi' }] } })).status).toBe(404);
    });

    it('reports which store it uses', async () => {
      expect((await req('GET', '/api/health')).data).toEqual({ ok: true, store: kind });
    });
  });
}

describe('static files (Node server)', () => {
  let dir, server, base;
  beforeEach(async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bdos-static-'));
    fs.mkdirSync(path.join(dir, 'dist', 'assets'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'dist', 'index.html'), '<!doctype html><title>BDOS</title>');
    fs.writeFileSync(path.join(dir, 'dist', 'assets', 'app-abc.js'), 'console.log(1)');
    fs.writeFileSync(path.join(dir, 'secret.txt'), 'do not serve');
    const app = await createApp(cfgFor(dir));
    server = http.createServer(app.handler);
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${server.address().port}`;
  });
  afterEach(async () => {
    await new Promise((r) => server.close(r));
    fs.rmSync(dir, { recursive: true, force: true });
  });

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
});

describe('restore script', () => {
  it('restores a daily backup into an empty data folder and refuses to overwrite', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bdos-restore-'));
    let clock = new Date('2026-12-01T10:00:00Z');
    const store = new FileStore(dir, { now: () => clock });
    await store.set('bdos:team', '["before"]', 0, 'x');
    clock = new Date('2026-12-02T09:00:00Z');
    await store.set('bdos:team', '["after"]', 1, 'x');
    const backup = path.join(dir, 'backups', 'bdos-2026-12-02.json');
    const env = { ...process.env, BDOS_DATA_DIR: dir, DATABASE_URL: '', POSTGRES_URL: '' };
    const run = () => execFileSync(process.execPath, ['scripts/restore-backup.js', backup], { encoding: 'utf8', stdio: 'pipe', env });
    expect(run).toThrow(/not empty/);
    fs.renameSync(path.join(dir, 'kv'), path.join(dir, 'kv-old'));
    expect(run()).toMatch(/Restored 1 collections/);
    expect(await new FileStore(dir).get('bdos:team')).toMatchObject({ value: '["before"]' });
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
