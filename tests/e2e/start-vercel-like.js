// Runs the app the way Vercel does, for end-to-end tests: the built files as static assets, and
// /api/* rewritten to /api?__path=… and passed as a Web Request to the function in api/index.js.
// Storage is Postgres (PGlite, an embedded Postgres), so the browser tests exercise the SQL store.
import http from 'node:http';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { makeHandler } from '../../api/index.js';
import { createApi } from '../../server/api.js';
import { createApp } from '../../server/app.js';
import { loadConfig } from '../../server/config.js';
import { PostgresStore } from '../../server/store/index.js';

const { cfg } = loadConfig({
  BDOS_SETUP_PASSWORD: 'e2e-setup-password',
  BDOS_OWNER_EMAILS: 'owner@tbc.test',
  BDOS_ALLOWED_EMAIL_DOMAINS: 'tbc.test',
  BDOS_SECURE_COOKIES: 'false',          // plain http in tests
  BDOS_DIST_DIR: path.resolve(import.meta.dirname, '../../dist'),
  DATABASE_URL: 'postgres://pglite',
});
const db = new PGlite();
const store = new PostgresStore(async (t, p) => (await db.query(t, p)).rows);
const fn = makeHandler(async () => ({ api: createApi(cfg, store) }));
const staticSite = await createApp(cfg, { store });   // only its static file serving is used

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1:8124');
  if (!url.pathname.startsWith('/api/')) return staticSite.handler(req, res);
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const rewritten = new URL(url);
  rewritten.pathname = '/api';
  rewritten.search = '';
  rewritten.searchParams.set('__path', decodeURIComponent(url.pathname.slice(5)));
  for (const [k, v] of url.searchParams) rewritten.searchParams.append(k, v);
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
  headers.set('x-real-ip', req.socket.remoteAddress || '127.0.0.1');
  const body = ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks);
  const r = await fn(new Request(rewritten, { method: req.method, headers, body }));
  const out = {};
  r.headers.forEach((v, k) => { out[k] = v; });
  res.writeHead(r.status, out);
  res.end(Buffer.from(await r.arrayBuffer()));
}).listen(8124, '127.0.0.1', () => console.log('Vercel-like BDOS on http://127.0.0.1:8124 (Postgres via PGlite)'));
