import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export function loadConfig(env = process.env) {
  const root = path.resolve(import.meta.dirname, '..');
  const dataDir = path.resolve(env.BDOS_DATA_DIR || path.join(root, 'data'));
  fs.mkdirSync(dataDir, { recursive: true });

  let sessionSecret = env.BDOS_SESSION_SECRET;
  if (!sessionSecret) {
    // Keep sessions valid across restarts without asking the admin for one more setting.
    const f = path.join(dataDir, '.session-secret');
    if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });
    sessionSecret = fs.readFileSync(f, 'utf8').trim();
  }

  const cfg = {
    port: Number(env.PORT || 8080),
    host: env.HOST || '0.0.0.0',
    dataDir,
    distDir: path.resolve(env.BDOS_DIST_DIR || path.join(root, 'dist')),
    editorPassword: env.BDOS_EDITOR_PASSWORD || '',
    viewerPassword: env.BDOS_VIEWER_PASSWORD || '',
    sessionSecret,
    secureCookies: env.BDOS_SECURE_COOKIES ? env.BDOS_SECURE_COOKIES === 'true' : env.NODE_ENV === 'production',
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
  return { cfg, problems };
}
