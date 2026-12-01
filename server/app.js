// HTTP layer: JSON API under /api, the built app for everything else.
import fs from 'node:fs';
import path from 'node:path';
import { Store, KEY_RE } from './store.js';
import { roleForPassword, makeSessionCookie, clearSessionCookie, readSession, LoginLimiter } from './auth.js';
import { createCopilot } from './copilot.js';

const MAX_BODY = 12 * 1024 * 1024;   // attachments are capped at 3 MB raw (~4 MB as base64) by the app
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.json': 'application/json', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.map': 'application/json',
};
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'X-Frame-Options': 'DENY',
  // Inline handlers are part of the app's design, so scripts need 'unsafe-inline'; connect-src
  // 'self' still stops a page from sending data anywhere but this server.
  'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'",
};

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }

function send(res, status, body, headers = {}) {
  const text = body === undefined ? '' : JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...SECURITY_HEADERS, ...headers });
  res.end(text);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) { reject(new HttpError(413, 'Request too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(new HttpError(400, 'Invalid JSON')); }
    });
    req.on('error', reject);
  });
}

export function createApp(cfg, { now } = {}) {
  const store = new Store(cfg.dataDir, { backupKeep: cfg.backupKeep, now });
  const limiter = new LoginLimiter();
  const copilot = createCopilot(cfg);
  const clientIp = (req) => (cfg.trustProxy && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress || '?';

  function requireSession(req, role) {
    const s = readSession(req, cfg);
    if (!s) throw new HttpError(401, 'Please sign in');
    if (role === 'editor' && s.role !== 'editor') throw new HttpError(403, 'Viewers cannot change data');
    return s;
  }
  function requireCsrfHeader(req) {
    // Browsers cannot send a custom header cross-site without a CORS preflight, which this
    // server never approves, so this blocks cross-site form posts.
    if (req.headers['x-bdos'] !== '1') throw new HttpError(403, 'Missing request header');
  }

  async function api(req, res, url) {
    const p = url.pathname;
    const method = req.method;
    if (method !== 'GET' && method !== 'HEAD') requireCsrfHeader(req);

    if (p === '/api/health' && method === 'GET') return send(res, 200, { ok: true });

    if (p === '/api/login' && method === 'POST') {
      const ip = clientIp(req);
      if (limiter.blocked(ip)) throw new HttpError(429, 'Too many attempts. Wait a minute and try again.');
      const { name, password } = await readBody(req);
      const cleanName = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 80);
      if (!cleanName) throw new HttpError(400, 'Please enter your name');
      const role = roleForPassword(String(password || ''), cfg);
      if (!role) { limiter.fail(ip); throw new HttpError(401, 'That password is not right'); }
      limiter.reset(ip);
      store.audit('login', '', `${cleanName} (${role})`, 0);
      return send(res, 200, { name: cleanName, role, copilot: !!copilot }, { 'Set-Cookie': makeSessionCookie({ name: cleanName, role }, cfg) });
    }
    if (p === '/api/logout' && method === 'POST') return send(res, 200, { ok: true }, { 'Set-Cookie': clearSessionCookie(cfg) });

    if (p === '/api/session' && method === 'GET') {
      // Always 200, so the browser console stays clean before sign-in.
      const s = readSession(req, cfg);
      if (!s) return send(res, 200, { signedIn: false });
      return send(res, 200, { signedIn: true, ...s, copilot: !!copilot });
    }

    if (p === '/api/revs' && method === 'GET') { requireSession(req); return send(res, 200, store.revisions()); }

    if (p === '/api/kv' && method === 'GET') {
      requireSession(req);
      return send(res, 200, { keys: store.list(url.searchParams.get('prefix') || '') });
    }

    if (p === '/api/backup' && method === 'GET') {
      const s = requireSession(req, 'editor');
      store.audit('download-backup', '', s.name, 0);
      const day = new Date().toISOString().slice(0, 10);
      return send(res, 200, { createdAt: new Date().toISOString(), data: store.snapshot() }, { 'Content-Disposition': `attachment; filename="bdos-backup-${day}.json"` });
    }

    if (p.startsWith('/api/kv/')) {
      const key = decodeURIComponent(p.slice('/api/kv/'.length));
      if (!KEY_RE.test(key)) throw new HttpError(400, 'Invalid key');
      if (method === 'GET') {
        requireSession(req);
        const rec = store.get(key);
        // A key nobody has saved yet is not an error: it reads as null at revision 0.
        return send(res, 200, rec ? { key, value: rec.value, rev: rec.rev } : { key, value: null, rev: 0 });
      }
      if (method === 'PUT') {
        const s = requireSession(req, 'editor');
        const { value, baseRev } = await readBody(req);
        if (typeof value !== 'string') throw new HttpError(400, 'value must be a string');
        if (baseRev != null && !Number.isInteger(baseRev)) throw new HttpError(400, 'baseRev must be an integer');
        const r = store.set(key, value, baseRev ?? null, s.name);
        return r.ok ? send(res, 200, { rev: r.rev }) : send(res, 409, { error: 'Changed by someone else', value: r.current.value, rev: r.current.rev });
      }
      if (method === 'DELETE') {
        const s = requireSession(req, 'editor');
        store.delete(key, s.name);
        return send(res, 200, { deleted: true });
      }
    }

    if (p === '/api/copilot' && method === 'POST') {
      requireSession(req);
      if (!copilot) throw new HttpError(404, 'Copilot AI is not configured on this server');
      const r = await copilot(await readBody(req));
      return send(res, r.status, r.body);
    }

    throw new HttpError(404, 'Not found');
  }

  function serveStatic(req, res, url) {
    let rel = decodeURIComponent(url.pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.resolve(cfg.distDir, '.' + rel);
    if (!file.startsWith(cfg.distDir + path.sep)) { res.writeHead(400); return res.end(); }
    let target = file;
    if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
      if (path.extname(rel)) { res.writeHead(404, SECURITY_HEADERS); return res.end('Not found'); }
      target = path.join(cfg.distDir, 'index.html');
    }
    if (!fs.existsSync(target)) { res.writeHead(500, SECURITY_HEADERS); return res.end('The app has not been built. Run `npm run build`.'); }
    const hashed = /[\\/]assets[\\/]/.test(target);
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(target)] || 'application/octet-stream',
      'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache',
      ...SECURITY_HEADERS,
    });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(target).pipe(res);
  }

  async function handler(req, res) {
    const url = new URL(req.url, 'http://localhost');
    try {
      if (url.pathname.startsWith('/api/')) return await api(req, res, url);
      if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Method not allowed');
      return serveStatic(req, res, url);
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      if (status === 500) console.error('[server]', e);
      if (!res.headersSent) send(res, status, { error: status === 500 ? 'Server error' : e.message });
      else res.end();
    }
  }

  return { handler, store };
}
