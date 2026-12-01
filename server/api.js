// The JSON API under /api, written once and used by both the Node server (server/app.js) and the
// Vercel function (api/index.js).
//
// A request is { method, url: URL, headers: {lowercase-name: value}, ip, text(): Promise<string> }.
// The result is { status, headers, body } with a JSON string body.
import { KEY_RE } from './store/index.js';
import { roleForPassword, makeSessionCookie, clearSessionCookie, readSession } from './auth.js';
import { createCopilot } from './copilot.js';

export const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'X-Frame-Options': 'DENY',
  // Inline handlers are part of the app's design, so scripts need 'unsafe-inline'; connect-src
  // 'self' still stops a page from sending data anywhere but this server.
  'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'",
};

export class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }

const json = (status, body, headers = {}) => ({
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...SECURITY_HEADERS, ...headers },
  body: JSON.stringify(body),
});

async function readJson(req) {
  const text = await req.text();
  if (!text) return {};
  try { return JSON.parse(text); } catch { throw new HttpError(400, 'Invalid JSON'); }
}

export function createApi(cfg, store) {
  const copilot = createCopilot(cfg);
  let authCfg = null;
  const ready = (async () => {
    await store.init();
    authCfg = { ...cfg, sessionSecret: cfg.sessionSecret || await store.sessionSecret() };
  })();
  ready.catch((e) => console.error('[api] could not start:', e.message));

  function requireSession(req, role) {
    const s = readSession(req, authCfg);
    if (!s) throw new HttpError(401, 'Please sign in');
    if (role === 'editor' && s.role !== 'editor') throw new HttpError(403, 'Viewers cannot change data');
    return s;
  }

  async function route(req) {
    const p = req.url.pathname;
    const method = req.method;
    // Browsers cannot send a custom header cross-site without a CORS preflight, which this
    // server never approves, so this blocks cross-site form posts.
    if (method !== 'GET' && method !== 'HEAD' && req.headers['x-bdos'] !== '1') throw new HttpError(403, 'Missing request header');

    if (p === '/api/health' && method === 'GET') return json(200, { ok: true, store: store.kind });

    await ready;

    if (p === '/api/login' && method === 'POST') {
      const ip = req.ip || '?';
      if (await store.loginBlocked(ip)) throw new HttpError(429, 'Too many attempts. Wait a minute and try again.');
      const { name, password } = await readJson(req);
      const cleanName = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 80);
      if (!cleanName) throw new HttpError(400, 'Please enter your name');
      const role = roleForPassword(String(password || ''), authCfg);
      if (!role) { await store.loginFail(ip); throw new HttpError(401, 'That password is not right'); }
      await store.loginReset(ip);
      await store.audit('login', '', `${cleanName} (${role})`, 0);
      return json(200, { name: cleanName, role, copilot: !!copilot }, { 'Set-Cookie': makeSessionCookie({ name: cleanName, role }, authCfg) });
    }
    if (p === '/api/logout' && method === 'POST') return json(200, { ok: true }, { 'Set-Cookie': clearSessionCookie(authCfg) });

    if (p === '/api/session' && method === 'GET') {
      // Always 200, so the browser console stays clean before sign-in.
      const s = readSession(req, authCfg);
      return json(200, s ? { signedIn: true, ...s, copilot: !!copilot } : { signedIn: false });
    }

    if (p === '/api/revs' && method === 'GET') { requireSession(req); return json(200, await store.revisions()); }

    if (p === '/api/kv' && method === 'GET') {
      requireSession(req);
      return json(200, { keys: await store.list(req.url.searchParams.get('prefix') || '') });
    }

    if (p === '/api/backups' && method === 'GET') {
      requireSession(req, 'editor');
      return json(200, { days: await store.listBackups() });
    }

    if (p === '/api/backup' && method === 'GET') {
      const s = requireSession(req, 'editor');
      const day = req.url.searchParams.get('day');
      if (day) {
        if (!/^\d{4}-\d\d-\d\d$/.test(day)) throw new HttpError(400, 'day must look like 2026-12-01');
        const b = await store.getBackup(day);
        if (!b) throw new HttpError(404, 'No backup for that day');
        await store.audit('download-backup', day, s.name, 0);
        return json(200, b, { 'Content-Disposition': `attachment; filename="bdos-${day}.json"` });
      }
      await store.audit('download-backup', 'now', s.name, 0);
      const today = new Date().toISOString().slice(0, 10);
      return json(200, { createdAt: new Date().toISOString(), data: await store.snapshot() }, { 'Content-Disposition': `attachment; filename="bdos-backup-${today}.json"` });
    }

    if (p.startsWith('/api/kv/')) {
      const key = decodeURIComponent(p.slice('/api/kv/'.length));
      if (!KEY_RE.test(key)) throw new HttpError(400, 'Invalid key');
      if (method === 'GET') {
        requireSession(req);
        const rec = await store.get(key);
        // A key nobody has saved yet is not an error: it reads as null at revision 0.
        return json(200, rec ? { key, value: rec.value, rev: rec.rev } : { key, value: null, rev: 0 });
      }
      if (method === 'PUT') {
        const s = requireSession(req, 'editor');
        const { value, baseRev } = await readJson(req);
        if (typeof value !== 'string') throw new HttpError(400, 'value must be a string');
        if (baseRev != null && !Number.isInteger(baseRev)) throw new HttpError(400, 'baseRev must be an integer');
        const r = await store.set(key, value, baseRev ?? null, s.name);
        return r.ok ? json(200, { rev: r.rev }) : json(409, { error: 'Changed by someone else', value: r.current.value, rev: r.current.rev });
      }
      if (method === 'DELETE') {
        const s = requireSession(req, 'editor');
        await store.delete(key, s.name);
        return json(200, { deleted: true });
      }
    }

    if (p === '/api/copilot' && method === 'POST') {
      requireSession(req);
      if (!copilot) throw new HttpError(404, 'Copilot AI is not configured on this server');
      const r = await copilot(await readJson(req));
      return json(r.status, r.body);
    }

    throw new HttpError(404, 'Not found');
  }

  return async function api(req) {
    try {
      return await route(req);
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      if (status === 500) console.error('[api]', e);
      return json(status, { error: status === 500 ? 'Server error' : e.message });
    }
  };
}
