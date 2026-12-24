import {createServer} from 'node:http';
import {mkdirSync, readFileSync, rmSync, existsSync, statSync, writeFileSync} from 'node:fs';
import {resolve, join, extname, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {openLocalApplication} from './sqlite-adapter.mjs';
import {runIsolatedSQL} from './sql-exercise.mjs';
import {createMailer, normalizeOrigin} from './mailer.mjs';
import {localAPI} from '../../src/v1/local-api.js';
import {authorizeFormalAttempt} from '../../src/v1/company.js';
import {providerAdapters} from '../../src/v1/provider-adapters.js';
import {gatewayServices} from '../../src/v1/ai-gateway.js';
import {seedPractice} from './seed-practice.mjs';
import {seedLearning} from './seed-learning.mjs';
import {seedRoles} from '../../src/v1/organization-foundation.js';

const production = process.env.NODE_ENV === 'production';
if (production && process.env.LOCAL_TEST_MODE === 'true') {
  throw new Error('LOCAL_TEST_MODE must not be enabled when NODE_ENV=production');
}
const port = Number(process.env.PORT || 8788);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');
const bindHost = production ? '0.0.0.0' : '127.0.0.1';
const dir = resolve(process.env.MERITLANE_DATA_DIR || process.env.MERITLANE_LOCAL_DATA || 'local-data');
mkdirSync(dir, {recursive: true, mode: 0o700});
mkdirSync(join(dir, 'objects'), {recursive: true, mode: 0o700});
const app = openLocalApplication(join(dir, 'application.sqlite'));
const env = {
  LOCAL_TEST_MODE: production ? false : process.env.LOCAL_TEST_MODE !== 'false',
  APP_DB: app.APP_DB,
  SQL: {run: runIsolatedSQL},
};
const mailer = createMailer({env: process.env, dataDir: dir});
if (mailer) env.MAILER = mailer;
const objectPath = key => {
  if (!/^recordings\/[a-f0-9]+$/.test(key)) throw Error('Invalid object key');
  return join(dir, 'objects', key.split('/')[1]);
};
env.OBJECTS = {
  put: async (key, bytes) => writeFileSync(objectPath(key), bytes, {mode: 0o600, flag: 'wx'}),
  get: async key => readFileSync(objectPath(key)),
  remove: async key => rmSync(objectPath(key), {force: true}),
};
env.CREDENTIAL_MASTER_KEY = process.env.MERITLANE_CREDENTIAL_MASTER_KEY;
env.AI_ADAPTERS = providerAdapters();
Object.assign(env, gatewayServices(env));
env.authorizeFormalAttempt = (u, s) => authorizeFormalAttempt(env, u, s);
await seedRoles(env);
await seedLearning(env);
await seedPractice(env);
if (process.env.MERITLANE_RECOVERY_DRILL === '1') {
  const {recoveryDrill} = await import('./recovery-drill.mjs');
  await recoveryDrill(dir);
}

// React frontend build output (npm run build:frontend).
const frontendDir = fileURLToPath(new URL('../../dist/frontend/', import.meta.url));
const frontendIndex = join(frontendDir, 'index.html');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};
function frontendFile(pathname) {
  if (!existsSync(frontendIndex)) return null;
  let decoded;
  try { decoded = decodeURIComponent(pathname); } catch { return null; }
  if (decoded.includes('\0') || decoded.includes('..')) return null;
  const file = resolve(frontendDir, '.' + decoded);
  if (file !== resolve(frontendDir) && !file.startsWith(resolve(frontendDir) + sep)) return null;
  if (!existsSync(file) || !statSync(file).isFile()) return null;
  const cache = pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-store';
  return new Response(readFileSync(file), {
    headers: {
      'content-type': MIME[extname(file).toLowerCase()] || 'application/octet-stream',
      'cache-control': cache,
    },
  });
}
const spaRouteTitles = JSON.parse(readFileSync(new URL('../../src/v1/frontend/src/reference/titles.json', import.meta.url), 'utf8'));
function isKnownSpaRoute(pathname) {
  return Object.hasOwn(spaRouteTitles, pathname)
    || /^\/company\/talent\/[^/]+$/.test(pathname)
    || /^\/workspace\/(learn|practice|compete)\/[^/]+$/.test(pathname);
}
function spaIndex(status = 200) {
  return new Response(readFileSync(frontendIndex), {
    status,
    headers: {'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store'},
  });
}

const configuredOrigin = production
  ? (() => {
      const value = process.env.MERITLANE_PUBLIC_ORIGIN || (process.env.RAILWAY_PUBLIC_DOMAIN ? 'https://' + process.env.RAILWAY_PUBLIC_DOMAIN : '');
      return value ? normalizeOrigin(value) : '';
    })()
  : '';
const allowedHosts = new Set(
  String(process.env.MERITLANE_ALLOWED_HOSTS || (configuredOrigin ? new URL(configuredOrigin).host : ''))
    .split(',').map(value => value.trim().toLowerCase()).filter(Boolean),
);
function requestOrigin(req) {
  if (configuredOrigin) return configuredOrigin;
  if (!production) return 'http://127.0.0.1:' + port;
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() || 'https';
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  if (!['http', 'https'].includes(proto) || !/^[a-z0-9.-]+(?::\d+)?$/i.test(host)) throw new Error('Invalid request origin');
  return proto + '://' + host;
}

const authHits = new Map();
function allowAuthRequest(req) {
  if (!production) return true;
  const limit = Math.max(1, Number(process.env.MERITLANE_AUTH_RATE_LIMIT) || 20);
  const windowMs = 15 * 60 * 1000;
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const hits = (authHits.get(ip) || []).filter(at => now - at < windowMs);
  if (hits.length >= limit) {
    authHits.set(ip, hits);
    return false;
  }
  hits.push(now);
  authHits.set(ip, hits);
  if (authHits.size > 5000) {
    for (const [key, times] of authHits) {
      if (!times.some(at => now - at < windowMs)) authHits.delete(key);
    }
  }
  return true;
}

const CSP = "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'";

const server = createServer(async (req, res) => {
  try {
    const rawUrl = req.url || '/';
    const pathname = rawUrl.split('?')[0];
    if ((pathname === '/healthz' || pathname === '/readyz') && (req.method === 'GET' || req.method === 'HEAD')) {
      let healthy = true;
      try {
        app.db.prepare('SELECT 1 AS ok').get();
        if (!existsSync(frontendIndex)) healthy = false;
      } catch { healthy = false; }
      const body = JSON.stringify({ok: healthy, database: healthy ? 'ok' : 'error', frontend: existsSync(frontendIndex) ? 'built' : 'missing'});
      res.writeHead(healthy ? 200 : 503, {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff',
      });
      return res.end(req.method === 'HEAD' ? undefined : body);
    }

    const host = String(req.headers.host || '').toLowerCase();
    if (!production) {
      if (host !== '127.0.0.1:' + port) { res.writeHead(403); return res.end('Loopback host required'); }
    } else if (allowedHosts.size && !allowedHosts.has(host)) {
      res.writeHead(403); return res.end('Host not allowed');
    }

    const origin = requestOrigin(req);
    const url = new URL(rawUrl, origin);
    let response;
    if (url.pathname === '/robots.txt' && ['GET', 'HEAD'].includes(req.method)) {
      response = new Response('User-agent: *\nAllow: /\nSitemap: ' + origin + '/sitemap.xml\n', {headers: {'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600'}});
    } else if (url.pathname === '/sitemap.xml' && ['GET', 'HEAD'].includes(req.method)) {
      const publicRoutes = ['/', '/about', '/companies', '/how-it-works', '/talent', '/get-started'];
      const xml = '<?xml version="1.0" encoding="UTF-8"?>' + '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + publicRoutes.map(route => '<url><loc>' + origin + route + '</loc></url>').join('') + '</urlset>';
      response = new Response(xml, {headers: {'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600'}});
    } else if (url.pathname === '/favicon.ico' && ['GET', 'HEAD'].includes(req.method)) {
      response = new Response(null, {status: 308, headers: {'location': '/favicon.png', 'cache-control': 'public, max-age=86400'}});
    }
    if (!response && url.pathname === '/v1/api/auth/request' && req.method === 'POST' && !allowAuthRequest(req)) {
      res.writeHead(429, {'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store'});
      return res.end(JSON.stringify({error: 'Too many verification requests. Try again later.'}));
    }

    const parts = [];
    let n = 0;
    for await (const chunk of req) {
      n += chunk.length;
      if (n > (url.pathname.startsWith('/v1/api/recordings/') ? 1400000 : 300000)) {
        res.writeHead(413);
        return res.end('Too large');
      }
      parts.push(chunk);
    }
    if (response) {
      // SEO and icon resources are handled above without consuming request bodies.
    } else if (url.pathname.startsWith('/v1/api/')) {
      response = await localAPI(env, new Request(url, {
        method: req.method,
        headers: req.headers,
        ...(['GET', 'HEAD'].includes(req.method) ? {} : {body: Buffer.concat(parts)}),
      }));
    } else if (url.pathname === '/v1/home.html') {
      response = new Response(readFileSync(new URL('../../src/v1/public/home.html', import.meta.url)), {headers: {'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store'}});
    } else if (url.pathname === '/v1/') {
      response = new Response(readFileSync(new URL('../../src/v1/public/index.html', import.meta.url)), {headers: {'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store'}});
    } else if (url.pathname === '/v1/member.html') {
      response = new Response(readFileSync(new URL('../../src/v1/public/member.html', import.meta.url)), {headers: {'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store'}});
    } else if (url.pathname === '/v1/styles.css') {
      response = new Response(readFileSync(new URL('../../src/v1/public/styles.css', import.meta.url)), {headers: {'content-type': 'text/css; charset=utf-8', 'cache-control': 'no-store'}});
    } else if (url.pathname === '/v1/home.js') {
      response = new Response(readFileSync(new URL('../../src/v1/public/home.js', import.meta.url)), {headers: {'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store'}});
    } else if (url.pathname === '/v1/member.js') {
      response = new Response(readFileSync(new URL('../../src/v1/public/member.js', import.meta.url)), {headers: {'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store'}});
    } else if (url.pathname === '/v1/app.js') {
      response = new Response(readFileSync(new URL('../../src/v1/public/app.js', import.meta.url)), {headers: {'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store'}});
    } else if (url.pathname === '/v1' || url.pathname.startsWith('/v1/')) {
      response = new Response('Not found', {status: 404});
    } else if (!existsSync(frontendIndex)) {
      response = new Response('Frontend build missing. Run npm run build:frontend first.', {status: 503, headers: {'content-type': 'text/plain; charset=utf-8'}});
    } else if (url.pathname.startsWith('/assets/')) {
      response = frontendFile(url.pathname) || new Response('Not found', {status: 404});
    } else if (url.pathname !== '/' && /\.[a-z0-9]+$/i.test(url.pathname) && frontendFile(url.pathname)) {
      response = frontendFile(url.pathname);
    } else if (isKnownSpaRoute(url.pathname)) {
      response = spaIndex();
    } else {
      response = spaIndex(404);
    }
    const headers = {
      ...Object.fromEntries(response.headers),
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer',
      'content-security-policy': CSP,
    };
    if (production) headers['strict-transport-security'] = 'max-age=31536000; includeSubDomains';
    res.writeHead(response.status, headers);
    if (req.method === 'HEAD') return res.end();
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    if (!res.headersSent) res.writeHead(500, {'content-type': 'text/plain; charset=utf-8'});
    if (!res.writableEnded) res.end('Server error');
    console.error('Request failed:', error?.message || error);
  }
});
server.requestTimeout = 30_000;
server.headersTimeout = 15_000;

let shuttingDown = false;
function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  server.close(() => {
    try { app.db.close(); } catch { /* ignore close failure */ }
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.listen(port, bindHost, () => {
  const label = production ? 'Production' : 'Local development only';
  console.log(label + ' server listening on ' + bindHost + ':' + port + ' (data: ' + dir + ', mail: ' + (env.MAILER?.mode || 'not configured') + ')');
  if (production && !env.MAILER) {
    console.warn('Email delivery is not configured; sign-in and invitation requests will fail until RESEND_API_KEY and MERITLANE_MAIL_FROM are set.');
  }
});
