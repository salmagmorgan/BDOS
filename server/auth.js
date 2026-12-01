// Shared-password sign-in. Each role has its own password; the session is an HMAC-signed cookie,
// so the server stays stateless. Roles are enforced on every API call.
import crypto from 'node:crypto';

const COOKIE = 'bdos_session';
const SESSION_DAYS = 14;

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();
function safeEqual(a, b) { return crypto.timingSafeEqual(sha(a), sha(b)); }

export function roleForPassword(password, cfg) {
  if (!password) return null;
  // Check both so timing does not reveal which password matched.
  const isEditor = cfg.editorPassword ? safeEqual(password, cfg.editorPassword) : false;
  const isViewer = cfg.viewerPassword ? safeEqual(password, cfg.viewerPassword) : false;
  return isEditor ? 'editor' : isViewer ? 'viewer' : null;
}

const b64 = (s) => Buffer.from(s).toString('base64url');
const unb64 = (s) => Buffer.from(s, 'base64url').toString('utf8');
const sign = (payload, secret) => crypto.createHmac('sha256', secret).update(payload).digest('base64url');

export function makeSessionCookie({ name, role }, cfg, now = Date.now()) {
  const payload = b64(JSON.stringify({ name, role, exp: now + SESSION_DAYS * 864e5 }));
  const value = `${payload}.${sign(payload, cfg.sessionSecret)}`;
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${cfg.secureCookies ? '; Secure' : ''}`;
}

export function clearSessionCookie(cfg) {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${cfg.secureCookies ? '; Secure' : ''}`;
}

export function readSession(req, cfg, now = Date.now()) {
  const raw = (req.headers.cookie || '').split(';').map((c) => c.trim()).find((c) => c.startsWith(COOKIE + '='));
  if (!raw) return null;
  const [payload, mac] = raw.slice(COOKIE.length + 1).split('.');
  if (!payload || !mac) return null;
  const expected = sign(payload, cfg.sessionSecret);
  if (mac.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(expected))) return null;
  try {
    const s = JSON.parse(unb64(payload));
    if (!s.exp || s.exp < now || !['editor', 'viewer'].includes(s.role) || typeof s.name !== 'string') return null;
    return { name: s.name, role: s.role };
  } catch { return null; }
}

/** Slows down password guessing: after 5 failures from one address, that address waits a minute. */
export class LoginLimiter {
  constructor({ max = 5, windowMs = 60_000 } = {}) { this.max = max; this.windowMs = windowMs; this.hits = new Map(); }
  blocked(ip, now = Date.now()) {
    const h = this.hits.get(ip);
    if (!h) return false;
    if (now - h.first > this.windowMs) { this.hits.delete(ip); return false; }
    return h.count >= this.max;
  }
  fail(ip, now = Date.now()) {
    const h = this.hits.get(ip);
    if (!h || now - h.first > this.windowMs) this.hits.set(ip, { first: now, count: 1 });
    else h.count++;
    if (this.hits.size > 10_000) this.hits.clear();
  }
  reset(ip) { this.hits.delete(ip); }
}
