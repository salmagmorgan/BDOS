// Personal accounts. Each person signs in with their own email and password.
//
// Roles: owner (everything, plus managing who has access), editor (add and change data),
// viewer (look only). The emails in BDOS_OWNER_EMAILS are always owners and cannot be removed
// or demoted from the app, so the workspace can never be locked out.
//
// Accounts live in the same store as the data, under a reserved key the data API refuses to
// serve. Passwords are hashed with scrypt; invite links carry a random token whose SHA-256 is
// stored, valid for 7 days.
import crypto from 'node:crypto';
import { promisify } from 'node:util';

export const USERS_KEY = 'bdos:auth:users';
export const ROLES = ['owner', 'editor', 'viewer'];
export const MIN_PASSWORD = 10;
const INVITE_DAYS = 7;
const scrypt = promisify(crypto.scrypt);

export const normEmail = (e) => String(e || '').trim().toLowerCase();
export const validEmail = (e) => /^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i.test(e) && e.length <= 200;
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

export async function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const key = await scrypt(String(password), salt, 64);
  return { salt, hash: key.toString('hex') };
}

async function passwordMatches(user, password) {
  // Always run scrypt, even for unknown users, so response time doesn't reveal who has an account.
  const { hash } = await hashPassword(password, user && user.salt ? user.salt : 'no-such-user-salt');
  if (!user || !user.hash) return false;
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(user.hash, 'hex'));
}

export class UserError extends Error {
  constructor(status, message, extra = {}) { super(message); this.status = status; this.extra = extra; }
}

export class Users {
  constructor(store, cfg, now = () => new Date()) {
    this.store = store;
    this.owners = cfg.ownerEmails.map(normEmail);
    this.domains = cfg.allowedEmailDomains.map((d) => d.toLowerCase());
    this.setupPassword = cfg.setupPassword;
    this.now = now;
  }

  isProtectedOwner(email) { return this.owners.includes(normEmail(email)); }

  allowedEmail(email) {
    if (!validEmail(email)) return false;
    if (this.isProtectedOwner(email) || !this.domains.length) return true;
    return this.domains.includes(email.split('@')[1]);
  }

  async load() {
    const rec = await this.store.get(USERS_KEY);
    return { list: rec ? JSON.parse(rec.value) : [], rev: rec ? rec.rev : 0 };
  }

  /** Applies `fn` to the account list and saves it, retrying if someone else saved in between. */
  async change(fn, actor) {
    for (let attempt = 0; attempt < 6; attempt++) {
      const { list, rev } = await this.load();
      const result = await fn(list);
      const r = await this.store.set(USERS_KEY, JSON.stringify(list), rev, actor || 'system');
      if (r.ok) return result;
    }
    throw new UserError(503, 'Too many simultaneous changes. Try again.');
  }

  async find(email) {
    const e = normEmail(email);
    return (await this.load()).list.find((u) => u.email === e) || null;
  }

  /** The account behind a session, if it is still valid (not removed, not reset since). */
  async forSession(s) {
    if (!s || !s.email) return null;
    const u = await this.find(s.email);
    if (!u || !u.hash || u.sv !== s.sv) return null;
    return { email: u.email, name: u.name, role: this.isProtectedOwner(u.email) ? 'owner' : u.role, sv: u.sv };
  }

  async login(email, password) {
    const e = normEmail(email);
    const u = await this.find(e);
    const ok = await passwordMatches(u, password);
    if (!ok) {
      if (this.isProtectedOwner(e) && (!u || !u.hash)) throw new UserError(409, 'Set up your owner account first.', { setup: true });
      if (u && !u.hash) throw new UserError(401, 'This account has no password yet. Use the invite link you were sent, or ask an owner for a new one.');
      throw new UserError(401, 'That email and password do not match.');
    }
    return this.change((list) => {
      const x = list.find((v) => v.email === e);
      x.lastLoginAt = this.now().toISOString();
      return { email: x.email, name: x.name, role: this.isProtectedOwner(x.email) ? 'owner' : x.role, sv: x.sv };
    }, e);
  }

  /** First sign-in of an owner listed in BDOS_OWNER_EMAILS, proved with the setup password. */
  async setupOwner({ email, name, setupPassword, password }) {
    const e = normEmail(email);
    if (!this.isProtectedOwner(e)) throw new UserError(403, 'Only the owners set up by the administrator can do this.');
    if (!this.setupPassword || !crypto.timingSafeEqual(Buffer.from(sha(String(setupPassword || ''))), Buffer.from(sha(this.setupPassword)))) {
      throw new UserError(401, 'The setup password is not right.');
    }
    checkPassword(password);
    const cleanName = cleanPersonName(name) || e.split('@')[0];
    const { salt, hash } = await hashPassword(password);
    return this.change((list) => {
      let u = list.find((v) => v.email === e);
      if (u && u.hash) throw new UserError(409, 'This owner account is already set up. Sign in with your password, or ask the other owner to reset it.');
      if (!u) { u = { email: e, createdAt: this.now().toISOString(), sv: 0 }; list.push(u); }
      Object.assign(u, { name: cleanName, role: 'owner', salt, hash, sv: (u.sv || 0) + 1, inviteHash: null, inviteExpires: null, lastLoginAt: this.now().toISOString() });
      return { email: u.email, name: u.name, role: 'owner', sv: u.sv };
    }, e);
  }

  async list() {
    const { list } = await this.load();
    const now = this.now().getTime();
    const emails = new Set(list.map((u) => u.email));
    const rows = list.map((u) => ({
      email: u.email,
      name: u.name,
      role: this.isProtectedOwner(u.email) ? 'owner' : u.role,
      protectedOwner: this.isProtectedOwner(u.email),
      status: u.hash ? 'active' : (u.inviteHash && Date.parse(u.inviteExpires) > now ? 'invited' : 'invite expired'),
      lastLoginAt: u.lastLoginAt || null,
      createdAt: u.createdAt || null,
    }));
    for (const o of this.owners) if (!emails.has(o)) rows.push({ email: o, name: '', role: 'owner', protectedOwner: true, status: 'not set up', lastLoginAt: null, createdAt: null });
    return rows.sort((a, b) => ROLES.indexOf(a.role) - ROLES.indexOf(b.role) || (a.name || a.email).localeCompare(b.name || b.email));
  }

  newInvite(u) {
    const token = crypto.randomBytes(32).toString('base64url');
    u.inviteHash = sha(token);
    u.inviteExpires = new Date(this.now().getTime() + INVITE_DAYS * 864e5).toISOString();
    return token;
  }

  async add({ email, name, role }, actor) {
    const e = normEmail(email);
    if (!this.allowedEmail(e)) {
      throw new UserError(400, this.domains.length ? `Use a work email address (${this.domains.map((d) => '@' + d).join(' or ')}).` : 'That is not a valid email address.');
    }
    if (!ROLES.includes(role)) throw new UserError(400, 'Pick a role: owner, editor or viewer.');
    const cleanName = cleanPersonName(name);
    if (!cleanName) throw new UserError(400, 'Please enter their name.');
    return this.change((list) => {
      if (list.some((u) => u.email === e)) throw new UserError(409, 'That person already has access. Use Reset link if they need a new invite.');
      const u = { email: e, name: cleanName, role: this.isProtectedOwner(e) ? 'owner' : role, createdAt: this.now().toISOString(), createdBy: actor, sv: 0 };
      const token = this.newInvite(u);
      list.push(u);
      return { email: e, token, expires: u.inviteExpires };
    }, actor);
  }

  async update(email, { role, name }, actor) {
    const e = normEmail(email);
    if (role !== undefined && !ROLES.includes(role)) throw new UserError(400, 'Pick a role: owner, editor or viewer.');
    if (role !== undefined && role !== 'owner' && this.isProtectedOwner(e)) throw new UserError(400, 'This owner is set by the administrator and stays an owner.');
    return this.change((list) => {
      const u = list.find((v) => v.email === e);
      if (!u) throw new UserError(404, 'No such person.');
      if (role !== undefined) {
        if (u.role === 'owner' && role !== 'owner' && list.filter((v) => v.role === 'owner' || this.isProtectedOwner(v.email)).length <= 1) {
          throw new UserError(400, 'There must always be at least one owner.');
        }
        u.role = role;
      }
      if (name !== undefined) { const n = cleanPersonName(name); if (n) u.name = n; }
      return { email: e };
    }, actor);
  }

  /** New invite link; the old password stops working and the person is signed out everywhere. */
  async reset(email, actor) {
    const e = normEmail(email);
    if (this.isProtectedOwner(e) && !(await this.find(e))) throw new UserError(400, 'This owner has not set up their account yet. They can do it from the sign-in page with the setup password.');
    return this.change((list) => {
      const u = list.find((v) => v.email === e);
      if (!u) throw new UserError(404, 'No such person.');
      u.hash = null; u.salt = null; u.sv = (u.sv || 0) + 1;
      const token = this.newInvite(u);
      return { email: e, token, expires: u.inviteExpires };
    }, actor);
  }

  async remove(email, actor) {
    const e = normEmail(email);
    if (this.isProtectedOwner(e)) throw new UserError(400, 'This owner is set by the administrator and cannot be removed here.');
    if (e === normEmail(actor)) throw new UserError(400, 'You cannot remove yourself.');
    return this.change((list) => {
      const i = list.findIndex((v) => v.email === e);
      if (i < 0) throw new UserError(404, 'No such person.');
      list.splice(i, 1);
      return { email: e };
    }, actor);
  }

  async inviteInfo(token) {
    const h = sha(String(token || ''));
    const { list } = await this.load();
    const u = list.find((v) => v.inviteHash && v.inviteHash === h);
    if (!u || Date.parse(u.inviteExpires) < this.now().getTime()) throw new UserError(404, 'This invite link has expired or was already used. Ask an owner for a new one.');
    return { email: u.email, name: u.name, role: u.role };
  }

  async acceptInvite(token, password) {
    checkPassword(password);
    const h = sha(String(token || ''));
    const { salt, hash } = await hashPassword(password);
    return this.change((list) => {
      const u = list.find((v) => v.inviteHash && v.inviteHash === h);
      if (!u || Date.parse(u.inviteExpires) < this.now().getTime()) throw new UserError(404, 'This invite link has expired or was already used. Ask an owner for a new one.');
      Object.assign(u, { salt, hash, inviteHash: null, inviteExpires: null, sv: (u.sv || 0) + 1, lastLoginAt: this.now().toISOString() });
      return { email: u.email, name: u.name, role: this.isProtectedOwner(u.email) ? 'owner' : u.role, sv: u.sv };
    }, 'invite');
  }

  async changePassword(email, current, next) {
    const u = await this.find(email);
    if (!(await passwordMatches(u, current))) throw new UserError(401, 'Your current password is not right.');
    checkPassword(next);
    const { salt, hash } = await hashPassword(next);
    return this.change((list) => {
      const x = list.find((v) => v.email === u.email);
      Object.assign(x, { salt, hash, sv: (x.sv || 0) + 1 });
      return { email: x.email, name: x.name, role: this.isProtectedOwner(x.email) ? 'owner' : x.role, sv: x.sv };
    }, u.email);
  }
}

export function checkPassword(p) {
  if (typeof p !== 'string' || p.length < MIN_PASSWORD) throw new UserError(400, `Choose a password of at least ${MIN_PASSWORD} characters.`);
  if (p.length > 200) throw new UserError(400, 'That password is too long.');
}

function cleanPersonName(n) { return String(n || '').replace(/\s+/g, ' ').trim().slice(0, 80); }
