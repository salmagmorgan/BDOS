// The JSON API under /api, written once and used by both the Node server (server/app.js) and the
// Vercel function (api/index.js).
//
// A request is { method, url: URL, headers: {lowercase-name: value}, ip, text(): Promise<string> }.
// The result is { status, headers, body } with a JSON string body.
import { KEY_RE } from './store/index.js';
import { makeSessionCookie, clearSessionCookie, readSession } from './auth.js';
import { Users, UserError, USERS_KEY } from './users.js';
import { createCopilot } from './copilot.js';

export const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'X-Frame-Options': 'DENY',
  // Inline handlers are part of the app's design, so scripts need 'unsafe-inline'; connect-src
  // 'self' still stops a page from sending data anywhere but this server.
  'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'",
};

export class HttpError extends Error { constructor(status, msg, extra = {}) { super(msg); this.status = status; this.extra = extra; } }

const RESERVED_PREFIX = 'bdos:auth:';   // account data: never served through the data API
const isReserved = (key) => key.startsWith(RESERVED_PREFIX);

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

export function createApi(cfg, store, { now } = {}) {
  const copilot = createCopilot(cfg);
  const users = new Users(store, cfg, now);
  let authCfg = null;
  const ready = (async () => {
    await store.init();
    authCfg = { ...cfg, sessionSecret: cfg.sessionSecret || await store.sessionSecret() };
  })();
  ready.catch((e) => console.error('[api] could not start:', e.message));

  const sessionBody = (u) => ({ signedIn: true, email: u.email, name: u.name, role: u.role, copilot: !!copilot });
  const signedIn = (u) => json(200, sessionBody(u), { 'Set-Cookie': makeSessionCookie(u, authCfg) });

  /** The signed-in account, checked against the account list. `need`: 'editor' or 'owner'. */
  async function requireUser(req, need) {
    const u = await users.forSession(readSession(req, authCfg));
    if (!u) throw new HttpError(401, 'Please sign in');
    if (need === 'editor' && u.role === 'viewer') throw new HttpError(403, 'Viewers cannot change data');
    if (need === 'owner' && u.role !== 'owner') throw new HttpError(403, 'Only owners can do this');
    return u;
  }

  async function guardLogin(req) {
    if (await store.loginBlocked(req.ip || '?')) throw new HttpError(429, 'Too many attempts. Wait a minute and try again.');
  }
  async function failedLogin(req, e) {
    if (e instanceof UserError && (e.status === 401 || e.status === 404)) await store.loginFail(req.ip || '?');
    throw e;
  }

  async function route(req) {
    const p = req.url.pathname;
    const method = req.method;
    // Browsers cannot send a custom header cross-site without a CORS preflight, which this
    // server never approves, so this blocks cross-site form posts.
    if (method !== 'GET' && method !== 'HEAD' && req.headers['x-bdos'] !== '1') throw new HttpError(403, 'Missing request header');

    if (p === '/api/health' && method === 'GET') return json(200, { ok: true, store: store.kind });

    await ready;

    // ---- signing in ----
    if (p === '/api/login' && method === 'POST') {
      await guardLogin(req);
      const { email, password } = await readJson(req);
      const u = await users.login(email, String(password || '')).catch((e) => failedLogin(req, e));
      await store.loginReset(req.ip || '?');
      await store.audit('login', '', `${u.name} <${u.email}> (${u.role})`, 0);
      return signedIn(u);
    }
    if (p === '/api/setup-owner' && method === 'POST') {
      await guardLogin(req);
      const body = await readJson(req);
      const u = await users.setupOwner(body).catch((e) => failedLogin(req, e));
      await store.audit('owner-setup', '', `${u.name} <${u.email}>`, 0);
      return signedIn(u);
    }
    if (p === '/api/invite' && method === 'GET') {
      await guardLogin(req);
      const info = await users.inviteInfo(req.url.searchParams.get('token')).catch((e) => failedLogin(req, e));
      return json(200, info);
    }
    if (p === '/api/accept-invite' && method === 'POST') {
      await guardLogin(req);
      const { token, password } = await readJson(req);
      const u = await users.acceptInvite(token, password).catch((e) => failedLogin(req, e));
      await store.audit('invite-accepted', '', `${u.name} <${u.email}> (${u.role})`, 0);
      return signedIn(u);
    }
    if (p === '/api/logout' && method === 'POST') return json(200, { ok: true }, { 'Set-Cookie': clearSessionCookie(authCfg) });

    if (p === '/api/session' && method === 'GET') {
      // Always 200, so the browser console stays clean before sign-in.
      const u = await users.forSession(readSession(req, authCfg));
      return json(200, u ? sessionBody(u) : { signedIn: false });
    }
    if (p === '/api/password' && method === 'POST') {
      const me = await requireUser(req);
      const { current, next } = await readJson(req);
      const u = await users.changePassword(me.email, String(current || ''), next);
      await store.audit('password-changed', '', me.email, 0);
      return signedIn(u);   // other devices are signed out; this one stays in
    }

    // ---- managing access (owners) ----
    if (p === '/api/users' && method === 'GET') {
      await requireUser(req, 'owner');
      return json(200, { users: await users.list(), domains: cfg.allowedEmailDomains });
    }
    if (p === '/api/users' && method === 'POST') {
      const me = await requireUser(req, 'owner');
      const r = await users.add(await readJson(req), me.email);
      await store.audit('user-added', r.email, me.email, 0);
      return json(200, r);
    }
    const m = p.match(/^\/api\/users\/([^/]+)(\/reset)?$/);
    if (m) {
      const me = await requireUser(req, 'owner');
      const email = decodeURIComponent(m[1]);
      if (m[2] && method === 'POST') {
        const r = await users.reset(email, me.email);
        await store.audit('user-reset', email, me.email, 0);
        return json(200, r);
      }
      if (!m[2] && method === 'PUT') {
        const body = await readJson(req);
        await users.update(email, body, me.email);
        await store.audit('user-changed', email, me.email, 0);
        return json(200, { ok: true });
      }
      if (!m[2] && method === 'DELETE') {
        await users.remove(email, me.email);
        await store.audit('user-removed', email, me.email, 0);
        return json(200, { ok: true });
      }
    }

    // ---- workspace data ----
    if (p === '/api/revs' && method === 'GET') {
      await requireUser(req);
      const revs = await store.revisions();
      for (const k of Object.keys(revs)) if (isReserved(k)) delete revs[k];
      return json(200, revs);
    }

    if (p === '/api/kv' && method === 'GET') {
      await requireUser(req);
      const keys = await store.list(req.url.searchParams.get('prefix') || '');
      return json(200, { keys: keys.filter((k) => !isReserved(k)) });
    }

    if (p === '/api/backups' && method === 'GET') {
      await requireUser(req, 'owner');
      return json(200, { days: await store.listBackups() });
    }

    if (p === '/api/backup' && method === 'GET') {
      const me = await requireUser(req, 'owner');
      const day = req.url.searchParams.get('day');
      if (day) {
        if (!/^\d{4}-\d\d-\d\d$/.test(day)) throw new HttpError(400, 'day must look like 2026-12-01');
        const b = await store.getBackup(day);
        if (!b) throw new HttpError(404, 'No backup for that day');
        await store.audit('download-backup', day, me.email, 0);
        return json(200, b, { 'Content-Disposition': `attachment; filename="bdos-${day}.json"` });
      }
      await store.audit('download-backup', 'now', me.email, 0);
      const today = new Date().toISOString().slice(0, 10);
      return json(200, { createdAt: new Date().toISOString(), data: await store.snapshot() }, { 'Content-Disposition': `attachment; filename="bdos-backup-${today}.json"` });
    }

    if (p.startsWith('/api/kv/')) {
      const key = decodeURIComponent(p.slice('/api/kv/'.length));
      if (!KEY_RE.test(key)) throw new HttpError(400, 'Invalid key');
      if (isReserved(key) || key === USERS_KEY) throw new HttpError(403, 'Not available');
      if (method === 'GET') {
        await requireUser(req);
        const rec = await store.get(key);
        // A key nobody has saved yet is not an error: it reads as null at revision 0.
        return json(200, rec ? { key, value: rec.value, rev: rec.rev } : { key, value: null, rev: 0 });
      }
      if (method === 'PUT') {
        const me = await requireUser(req, 'editor');
        const { value, baseRev } = await readJson(req);
        if (typeof value !== 'string') throw new HttpError(400, 'value must be a string');
        if (baseRev != null && !Number.isInteger(baseRev)) throw new HttpError(400, 'baseRev must be an integer');
        const r = await store.set(key, value, baseRev ?? null, me.name);
        return r.ok ? json(200, { rev: r.rev }) : json(409, { error: 'Changed by someone else', value: r.current.value, rev: r.current.rev });
      }
      if (method === 'DELETE') {
        const me = await requireUser(req, 'editor');
        await store.delete(key, me.name);
        return json(200, { deleted: true });
      }
    }

    if (p === '/api/copilot' && method === 'POST') {
      await requireUser(req);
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
      const known = e instanceof HttpError || e instanceof UserError;
      const status = known ? e.status : 500;
      if (status === 500) console.error('[api]', e);
      return json(status, { error: status === 500 ? 'Server error' : e.message, ...(known ? e.extra : {}) });
    }
  };
}
