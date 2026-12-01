// The Vercel Function adapter: Web Request in, Web Response out, with the vercel.json rewrite.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { makeHandler, originalUrl, GET } from '../../api/index.js';
import { createApi } from '../../server/api.js';
import { loadConfig } from '../../server/config.js';
import { PostgresStore } from '../../server/store/index.js';

const vercel = JSON.parse(fs.readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'));

function handlerWithPglite() {
  const db = new PGlite();
  const store = new PostgresStore(async (t, p) => (await db.query(t, p)).rows);
  const { cfg } = loadConfig({ BDOS_SETUP_PASSWORD: 'setup-password', BDOS_OWNER_EMAILS: 'owner@tbc.test', BDOS_ALLOWED_EMAIL_DOMAINS: 'tbc.test', VERCEL: '1', DATABASE_URL: 'postgres://unused' });
  return makeHandler(async () => ({ api: createApi(cfg, store) }));
}

// What Vercel does with the rewrite in vercel.json: /api/:path* -> /api?__path=:path*
const viaRewrite = (path, init = {}) => {
  const [p, q] = path.split('?');
  const rest = p.replace(/^\/api\/?/, '');
  return new Request(`https://bdos.example/api?__path=${encodeURIComponent(rest)}${q ? '&' + q : ''}`, init);
};

describe('Vercel function', () => {
  it('puts the original path back after the rewrite', () => {
    expect(originalUrl('https://x/api?__path=kv%2Fbdos%3Ateam').pathname).toBe('/api/kv/bdos%3Ateam');
    const u = originalUrl('https://x/api?__path=kv&prefix=bdos%3Afile%3A');
    expect(u.pathname).toBe('/api/kv');
    expect(u.searchParams.get('prefix')).toBe('bdos:file:');
    expect([...u.searchParams.keys()]).toEqual(['prefix']);
    // Without the rewrite (or if Vercel passes the original URL) nothing changes.
    expect(originalUrl('https://x/api/health').pathname).toBe('/api/health');
  });

  it('matches the rewrite and function declared in vercel.json', () => {
    expect(vercel.rewrites).toContainEqual({ source: '/api/:path*', destination: '/api?__path=:path*' });
    expect(vercel.functions['api/index.js']).toBeDefined();
    expect(vercel.outputDirectory).toBe('dist');
  });

  it('signs in, saves, reads and enforces roles through Web requests', async () => {
    const handle = handlerWithPglite();
    const h = { 'Content-Type': 'application/json', 'X-BDOS': '1', 'X-Real-IP': '203.0.113.7' };

    expect(await (await handle(viaRewrite('/api/session'))).json()).toEqual({ signedIn: false });

    const login = await handle(viaRewrite('/api/setup-owner', { method: 'POST', headers: h, body: JSON.stringify({ email: 'owner@tbc.test', name: 'Ed', setupPassword: 'setup-password', password: 'owner-password-1' }) }));
    expect(login.status).toBe(200);
    const setCookie = login.headers.get('set-cookie');
    expect(setCookie).toMatch(/HttpOnly/);
    expect(setCookie).toMatch(/Secure/);
    const cookie = setCookie.split(';')[0];

    const put = await handle(viaRewrite('/api/kv/bdos:team', { method: 'PUT', headers: { ...h, Cookie: cookie }, body: JSON.stringify({ value: '["a"]', baseRev: 0 }) }));
    expect(await put.json()).toEqual({ rev: 1 });
    const got = await handle(viaRewrite('/api/kv/bdos:team', { headers: { Cookie: cookie } }));
    expect(await got.json()).toEqual({ key: 'bdos:team', value: '["a"]', rev: 1 });
    expect(got.headers.get('cache-control')).toBe('no-store');

    const list = await handle(viaRewrite('/api/kv?prefix=bdos:t', { headers: { Cookie: cookie } }));
    expect((await list.json()).keys).toEqual(['bdos:team']);

    const inv = await handle(viaRewrite('/api/users', { method: 'POST', headers: { ...h, Cookie: cookie }, body: JSON.stringify({ email: 'vi@tbc.test', name: 'Vi', role: 'viewer' }) }));
    const { token } = await inv.json();
    const vlogin = await handle(viaRewrite('/api/accept-invite', { method: 'POST', headers: h, body: JSON.stringify({ token, password: 'viewer-password-1' }) }));
    const vcookie = vlogin.headers.get('set-cookie').split(';')[0];
    const users = await handle(viaRewrite('/api/users', { headers: { Cookie: vcookie } }));
    expect(users.status).toBe(403);
    const denied = await handle(viaRewrite('/api/kv/bdos:team', { method: 'PUT', headers: { ...h, Cookie: vcookie }, body: JSON.stringify({ value: '[]', baseRev: 1 }) }));
    expect(denied.status).toBe(403);
  });

  it('blocks password guessing per client address', async () => {
    const handle = handlerWithPglite();
    const attempt = (ip) => handle(viaRewrite('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-BDOS': '1', 'X-Real-IP': ip }, body: JSON.stringify({ email: 'x@tbc.test', password: 'wrong' }) }));
    for (let i = 0; i < 5; i++) expect((await attempt('198.51.100.1')).status).toBe(401);
    expect((await attempt('198.51.100.1')).status).toBe(429);
    expect((await attempt('198.51.100.2')).status).toBe(401);
  });

  it('explains missing configuration instead of crashing', async () => {
    const saved = { ...process.env };
    delete process.env.BDOS_EDITOR_PASSWORD; delete process.env.BDOS_SETUP_PASSWORD; delete process.env.DATABASE_URL; delete process.env.POSTGRES_URL;
    process.env.VERCEL = '1';
    try {
      const r = await GET(new Request('https://x/api?__path=health'));
      expect(r.status).toBe(500);
      expect((await r.json()).error).toMatch(/BDOS_SETUP_PASSWORD.*DATABASE_URL/);
    } finally {
      process.env = saved;
    }
  });
});
