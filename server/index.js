import http from 'node:http';
import { loadConfig } from './config.js';
import { createApp } from './app.js';

const { cfg, problems } = loadConfig();
if (problems.length) {
  console.error('BDOS cannot start:\n  - ' + problems.join('\n  - ') + '\nSee README.md → Configuration.');
  process.exit(1);
}
const { handler, store } = await createApp(cfg);
await store.init();
const server = http.createServer(handler);
server.requestTimeout = 120_000;
server.listen(cfg.port, cfg.host, () => {
  console.log(`BDOS listening on http://${cfg.host}:${cfg.port}`);
  console.log(`  data: ${store.kind === 'postgres' ? 'Postgres (DATABASE_URL)' : cfg.dataDir}`);
  console.log(`  viewer password: ${cfg.viewerPassword ? 'set' : 'not set (editors only)'}`);
  console.log(`  Copilot AI: ${cfg.anthropicApiKey ? `on (${cfg.copilotModel})` : 'off (set ANTHROPIC_API_KEY to enable)'}`);
});
const stop = () => server.close(() => process.exit(0));
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
