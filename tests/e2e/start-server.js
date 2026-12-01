// Starts the BDOS server for end-to-end tests with an empty data folder.
import fs from 'node:fs';
import path from 'node:path';

const dataDir = path.resolve(import.meta.dirname, '../../test-results/e2e-data');
fs.rmSync(dataDir, { recursive: true, force: true });
fs.mkdirSync(dataDir, { recursive: true });

Object.assign(process.env, {
  BDOS_DATA_DIR: dataDir,
  BDOS_SETUP_PASSWORD: 'e2e-setup-password',
  BDOS_OWNER_EMAILS: 'owner@tbc.test',
  BDOS_ALLOWED_EMAIL_DOMAINS: 'tbc.test',
  BDOS_SECURE_COOKIES: 'false',
  HOST: '127.0.0.1',
  PORT: '8123',
});
delete process.env.ANTHROPIC_API_KEY;

await import('../../server/index.js');
