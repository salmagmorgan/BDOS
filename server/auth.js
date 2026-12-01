// Session cookies. The cookie is HMAC-signed and names the account (email) and its session
// version; the API checks the account on every request, so removing someone, resetting their
// password or changing their role takes effect immediately.
import crypto from 'node:crypto';

const COOKIE = 'bdos_session';
const SESSION_DAYS = 14;

const b64 = (s) => Buffer.from(s).toString('base64url');
const unb64 = (s) => Buffer.from(s, 'base64url').toString('utf8');
const sign = (payload, secret) => crypto.createHmac('sha256', secret).update(payload).digest('base64url');

export function makeSessionCookie({ email, sv }, cfg, now = Date.now()) {
  const payload = b64(JSON.stringify({ email, sv, exp: now + SESSION_DAYS * 864e5 }));
  const value = `${payload}.${sign(payload, cfg.sessionSecret)}`;
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${cfg.secureCookies ? '; Secure' : ''}`;
}

export function clearSessionCookie(cfg) {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${cfg.secureCookies ? '; Secure' : ''}`;
}

/** The signed claims in the cookie ({email, sv}), or null. Not yet checked against the account. */
export function readSession(req, cfg, now = Date.now()) {
  const raw = (req.headers.cookie || '').split(';').map((c) => c.trim()).find((c) => c.startsWith(COOKIE + '='));
  if (!raw) return null;
  const [payload, mac] = raw.slice(COOKIE.length + 1).split('.');
  if (!payload || !mac) return null;
  const expected = sign(payload, cfg.sessionSecret);
  if (mac.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(expected))) return null;
  try {
    const s = JSON.parse(unb64(payload));
    if (!s.exp || s.exp < now || typeof s.email !== 'string' || !Number.isInteger(s.sv)) return null;
    return { email: s.email, sv: s.sv };
  } catch { return null; }
}
