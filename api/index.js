// Vercel Function: every /api/* request lands here (see the rewrite in vercel.json) and goes to the
// same API code the Node server uses. Data lives in Neon Postgres (DATABASE_URL).
import { loadConfig } from '../server/config.js';
import { createApi } from '../server/api.js';
import { createStore } from '../server/store/index.js';

/** The rewrite sends /api/kv/x as /api?__path=kv/x; put the original path back. */
export function originalUrl(requestUrl) {
  const url = new URL(requestUrl);
  const rest = url.searchParams.get('__path');
  if (rest !== null) {
    url.searchParams.delete('__path');
    url.pathname = '/api/' + rest.split('/').map(encodeURIComponent).join('/');
  }
  return url;
}

/** Builds the Web-standard handler. `setup` returns { api } or { problems }. */
export function makeHandler(setup) {
  let pending = null;
  const getApi = () => {
    if (!pending) {
      pending = setup();
      pending.catch(() => { pending = null; });   // try again on the next request
    }
    return pending;
  };
  return async function handle(request) {
    let ready;
    try { ready = await getApi(); } catch (e) {
      console.error('[bdos] startup failed:', e);
      return Response.json({ error: 'BDOS could not start. Check the function logs.' }, { status: 500 });
    }
    if (ready.problems) {
      console.error('[bdos] not configured:', ready.problems.join(' '));
      return Response.json({ error: 'BDOS is not configured yet: ' + ready.problems.join(' ') }, { status: 500 });
    }
    const headers = Object.fromEntries(request.headers);
    // Vercel sets x-real-ip to the client's address; it cannot be spoofed from outside.
    const ip = headers['x-real-ip'] || String(headers['x-forwarded-for'] || '').split(',')[0].trim() || '?';
    const r = await ready.api({ method: request.method, url: originalUrl(request.url), headers, ip, text: () => request.text() });
    return new Response(r.body, { status: r.status, headers: r.headers });
  };
}

const handle = makeHandler(async () => {
  const { cfg, problems } = loadConfig();
  if (problems.length) return { problems };
  return { api: createApi(cfg, await createStore(cfg)) };
});

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const DELETE = handle;
