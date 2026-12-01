import path from 'node:path';

const DEFAULT_OWNERS = 'mostafa.serag@theboardconsulting.com,y.otuzbir@theboardconsulting.com';
const list = (v) => String(v || '').split(/[,;\s]+/).map((x) => x.trim().toLowerCase()).filter(Boolean);

export function loadConfig(env = process.env) {
  const root = path.resolve(import.meta.dirname, '..');
  const onVercel = env.VERCEL === '1';

  const cfg = {
    port: Number(env.PORT || 8080),
    host: env.HOST || '0.0.0.0',
    // Postgres when set (Vercel's Neon integration sets DATABASE_URL); otherwise files in dataDir.
    databaseUrl: env.DATABASE_URL || env.POSTGRES_URL || '',
    dataDir: path.resolve(env.BDOS_DATA_DIR || path.join(root, 'data')),
    distDir: path.resolve(env.BDOS_DIST_DIR || path.join(root, 'dist')),
    // Owners always have full access and manage everyone else's from the Team Access page.
    ownerEmails: list(env.BDOS_OWNER_EMAILS ?? DEFAULT_OWNERS),
    // Only addresses at these domains can be invited (owners are always allowed). Empty = any.
    allowedEmailDomains: list(env.BDOS_ALLOWED_EMAIL_DOMAINS ?? 'theboardconsulting.com'),
    // Owners prove who they are with this the first time they sign in. BDOS_EDITOR_PASSWORD is the
    // older name for it and still works.
    setupPassword: env.BDOS_SETUP_PASSWORD || env.BDOS_EDITOR_PASSWORD || '',
    // Optional. When empty, a random secret is created once and kept in the store.
    sessionSecret: env.BDOS_SESSION_SECRET || '',
    secureCookies: env.BDOS_SECURE_COOKIES ? env.BDOS_SECURE_COOKIES === 'true' : (env.NODE_ENV === 'production' || onVercel),
    trustProxy: env.BDOS_TRUST_PROXY === 'true',
    backupKeep: Number(env.BDOS_BACKUP_DAYS || 30),
    anthropicApiKey: env.ANTHROPIC_API_KEY || '',
    anthropicBaseUrl: env.ANTHROPIC_BASE_URL || '',
    copilotModel: env.BDOS_COPILOT_MODEL || 'claude-opus-5-5',
  };

  const problems = [];
  if (!cfg.setupPassword) problems.push('BDOS_SETUP_PASSWORD is not set.');
  if (cfg.setupPassword && cfg.setupPassword.length < 10) problems.push('BDOS_SETUP_PASSWORD must be at least 10 characters.');
  if (!cfg.ownerEmails.length) problems.push('BDOS_OWNER_EMAILS lists no owners.');
  if (cfg.sessionSecret && cfg.sessionSecret.length < 32) problems.push('BDOS_SESSION_SECRET must be at least 32 characters.');
  if (onVercel && !cfg.databaseUrl) problems.push('DATABASE_URL is not set. Connect a Neon database to this Vercel project (Storage tab).');
  return { cfg, problems };
}
