import path from 'node:path';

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
    editorPassword: env.BDOS_EDITOR_PASSWORD || '',
    viewerPassword: env.BDOS_VIEWER_PASSWORD || '',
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
  if (!cfg.editorPassword) problems.push('BDOS_EDITOR_PASSWORD is not set.');
  if (cfg.editorPassword && cfg.editorPassword.length < 10) problems.push('BDOS_EDITOR_PASSWORD must be at least 10 characters.');
  if (cfg.viewerPassword && cfg.viewerPassword.length < 10) problems.push('BDOS_VIEWER_PASSWORD must be at least 10 characters.');
  if (cfg.viewerPassword && cfg.viewerPassword === cfg.editorPassword) problems.push('BDOS_VIEWER_PASSWORD must differ from BDOS_EDITOR_PASSWORD.');
  if (cfg.sessionSecret && cfg.sessionSecret.length < 32) problems.push('BDOS_SESSION_SECRET must be at least 32 characters.');
  if (onVercel && !cfg.databaseUrl) problems.push('DATABASE_URL is not set. Connect a Neon database to this Vercel project (Storage tab).');
  return { cfg, problems };
}
