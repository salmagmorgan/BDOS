// The BDOS UI is written as classic (non-module) scripts: every top-level function is a global,
// which the inline onclick="…" handlers in the rendered HTML rely on. This plugin joins the ordered
// files in src/app/ into one classic script, served at /bdos-app.js in dev and emitted as a hashed,
// minified asset in production builds. src/vendor.js injects it once the libraries it needs are
// loaded, so the load order is guaranteed.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { transformSync } from 'esbuild';

export const APP_DIR = path.resolve(import.meta.dirname, '../src/app');
const PLACEHOLDER = '/bdos-app.js';

export function appFiles(dir = APP_DIR) {
  return fs.readdirSync(dir).filter((f) => /^\d\d-.+\.js$/.test(f)).sort();
}

export function concatApp(dir = APP_DIR) {
  return appFiles(dir)
    .map((f) => `/* ---- ${f} ---- */\n` + fs.readFileSync(path.join(dir, f), 'utf8'))
    .join('\n');
}

export function buildApp() {
  // Whitespace/syntax minification only: identifier names must stay intact because the rendered
  // HTML calls these functions by name.
  const { code } = transformSync(concatApp(), { minifyWhitespace: true, minifySyntax: true, target: 'es2020' });
  const hash = crypto.createHash('sha256').update(code).digest('hex').slice(0, 10);
  return { code, fileName: `assets/bdos-app-${hash}.js` };
}

export default function classicApp() {
  let built = null;
  return {
    name: 'bdos-classic-app',
    config(_cfg, { command }) {
      if (command === 'build') built = buildApp();
      // Resolved against the page URL, which works from any sub-path.
      return { define: { __BDOS_APP_URL__: JSON.stringify(built ? `./${built.fileName}` : PLACEHOLDER) } };
    },
    configureServer(server) {
      server.watcher.add(APP_DIR);
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] !== PLACEHOLDER) return next();
        res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(concatApp());
      });
    },
    generateBundle() {
      if (built) this.emitFile({ type: 'asset', fileName: built.fileName, source: built.code });
    },
  };
}
