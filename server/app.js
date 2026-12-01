// The Node server (`npm start`, Docker): the API under /api and the built app for everything else.
import fs from 'node:fs';
import path from 'node:path';
import { createApi, HttpError, SECURITY_HEADERS } from './api.js';
import { createStore } from './store/index.js';

const MAX_BODY = 12 * 1024 * 1024;   // attachments are capped at 3 MB raw (~4 MB as base64) by the app
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.map': 'application/json',
};

function readText(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) { reject(new HttpError(413, 'Request too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

export async function createApp(cfg, { now, store } = {}) {
  store = store || await createStore(cfg, { now });
  const api = createApi(cfg, store, { now });
  const clientIp = (req) => (cfg.trustProxy && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress || '?';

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
      if (url.pathname.startsWith('/api/')) {
        let text = null;
        const r = await api({
          method: req.method, url, headers: req.headers, ip: clientIp(req),
          text: async () => (text ??= await readText(req)),
        });
        res.writeHead(r.status, r.headers);
        return res.end(r.body);
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, SECURITY_HEADERS); return res.end(); }
      return serveStatic(req, res, url);
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      if (status === 500) console.error('[server]', e);
      if (!res.headersSent) { res.writeHead(status, { 'Content-Type': 'application/json', ...SECURITY_HEADERS }); res.end(JSON.stringify({ error: e.message })); }
      else res.end();
    }
  }

  return { handler, store };
}
