import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync, rmSync} from 'node:fs';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createMailer} from './local/mailer.mjs';
import {DatabaseSync} from 'node:sqlite';

const temp = mkdtempSync(join(tmpdir(), 'meritlane-deployment-'));
const port = 18991;
const mockPort = 18992;
const base = 'http://127.0.0.1:' + port;
const origin = 'https://meritlane.test';
const mailRequests = [];

const mockMail = createServer(async (req, res) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  let body = null;
  try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { /* recorded as null */ }
  mailRequests.push({url: req.url, method: req.method, authorization: req.headers.authorization, body});
  if (req.url !== '/emails' || req.method !== 'POST') {
    res.writeHead(404); return res.end('not found');
  }
  res.writeHead(200, {'content-type': 'application/json'});
  res.end(JSON.stringify({id: 'resend_test_' + mailRequests.length}));
});
await new Promise(resolve => mockMail.listen(mockPort, '127.0.0.1', resolve));

function productionEnv() {
  const env = {...process.env};
  delete env.LOCAL_TEST_MODE;
  delete env.MERITLANE_MAIL_MODE;
  return {
    ...env,
    NODE_ENV: 'production',
    PORT: String(port),
    MERITLANE_DATA_DIR: temp,
    MERITLANE_RECOVERY_DRILL: '1',
    MERITLANE_PUBLIC_ORIGIN: origin,
    MERITLANE_ALLOWED_HOSTS: '127.0.0.1:' + port + ',meritlane.test',
    RESEND_API_KEY: 're_local_test_key',
    MERITLANE_MAIL_FROM: 'MeritLane <no-reply@example.invalid>',
    MERITLANE_RESEND_API_URL: 'http://127.0.0.1:' + mockPort,
  };
}

function startServer(env) {
  const child = spawn(process.execPath, ['scripts/local/server.mjs'], {env, stdio: ['ignore', 'pipe', 'pipe']});
  let output = '';
  child.stdout.on('data', d => { output += String(d); });
  child.stderr.on('data', d => { output += String(d); });
  return {child, output: () => output};
}

async function stopServer(server) {
  if (server.child.exitCode !== null) return;
  server.child.kill('SIGTERM');
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('server did not stop after SIGTERM')), 10000);
    server.child.once('exit', () => { clearTimeout(timer); resolve(); });
  });
}

async function waitHealthy(server) {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    if (server.child.exitCode !== null) throw new Error('server exited early: ' + server.output());
    try {
      const response = await fetch(base + '/healthz');
      if (response.status === 200) return response;
    } catch { /* not listening yet */ }
    await new Promise(resolve => setTimeout(resolve, 150));
  }
  throw new Error('server did not become healthy: ' + server.output());
}

async function api(path, {method = 'GET', body, cookie, originHeader = origin} = {}) {
  const headers = {};
  if (originHeader) headers.origin = originHeader;
  if (cookie) headers.cookie = cookie;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const response = await fetch(base + '/v1/api/' + String(path).replace(/^\/+/, ''), {
    method,
    headers,
    ...(body === undefined ? {} : {body: JSON.stringify(body)}),
  });
  const text = await response.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  return {status: response.status, data, cookie: response.headers.get('set-cookie'), headers: response.headers, text};
}

async function login(email) {
  const before = mailRequests.length;
  const requested = await api('auth/request', {method: 'POST', body: {email}});
  assert.equal(requested.status, 200, JSON.stringify(requested.data));
  assert.equal(requested.data.sent, true);
  assert.equal(requested.data.delivery, 'resend');
  assert.equal(JSON.stringify(requested.data).includes('deliveryToken'), false);
  assert.ok(mailRequests.length > before, 'No verification mail sent to provider');
  const mail = mailRequests[mailRequests.length - 1];
  assert.equal(mail.url, '/emails');
  assert.equal(mail.authorization, 'Bearer re_local_test_key');
  assert.equal(mail.body.to[0], email);
  assert.equal(mail.body.from, 'MeritLane <no-reply@example.invalid>');
  const token = String(mail.body.text).match(/\b[a-f0-9]{64}\b/)?.[0];
  assert.ok(token, 'Verification email did not contain a token');
  const verified = await api('auth/verify', {method: 'POST', body: {token}});
  assert.equal(verified.status, 200, JSON.stringify(verified.data));
  assert.match(verified.cookie, /HttpOnly/);
  assert.match(verified.cookie, /SameSite=Strict/);
  assert.match(verified.cookie, /Secure/);
  return {user: verified.data.user, cookie: verified.cookie.split(';')[0]};
}

async function call(session, path, body) {
  const result = await api(path, {method: body === undefined ? 'GET' : 'POST', body, cookie: session.cookie});
  assert.ok(result.status >= 200 && result.status < 300, path + ': ' + result.status + ' ' + JSON.stringify(result.data));
  return result.data;
}

let server = startServer(productionEnv());
try {
  // Direct configuration guards.
  assert.equal(createMailer({env: {NODE_ENV: 'production'}, dataDir: temp}), null);
  assert.throws(
    () => createMailer({env: {NODE_ENV: 'production', MERITLANE_MAIL_MODE: 'local-file'}, dataDir: temp}),
    /not allowed when NODE_ENV=production/,
  );

  const guardTemp = mkdtempSync(join(tmpdir(), 'meritlane-deployment-guard-'));
  const guard = startServer({...productionEnv(), LOCAL_TEST_MODE: 'true', PORT: '18993', MERITLANE_DATA_DIR: guardTemp});
  const guardCode = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('LOCAL_TEST_MODE guard did not exit')), 10000);
    guard.child.once('exit', code => { clearTimeout(timer); resolve(code); });
  });
  rmSync(guardTemp, {recursive: true, force: true});
  assert.notEqual(guardCode, 0);
  assert.match(guard.output(), /LOCAL_TEST_MODE must not be enabled when NODE_ENV=production/);

  // Health and static/SPA delivery.
  const healthResponse = await waitHealthy(server);
  assert.deepEqual(await healthResponse.json(), {ok: true, database: 'ok', frontend: 'built'});
  assert.equal(healthResponse.headers.get('x-content-type-options'), 'nosniff');
  const home = await fetch(base + '/');
  assert.equal(home.status, 200);
  assert.match(home.headers.get('content-type'), /text\/html/);
  assert.match(home.headers.get('content-security-policy'), /default-src 'self'/);
  assert.match(home.headers.get('strict-transport-security'), /max-age=/);
  const homeText = await home.text();
  assert.match(homeText, /<div id="root">/);
  const direct = await fetch(base + '/workspace/learn/sdr-foundations');
  assert.equal(direct.status, 200);
  assert.match(await direct.text(), /<div id="root">/);
  const legacy = await fetch(base + '/v1/');
  assert.equal(legacy.status, 200);
  const assetPath = homeText.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
  assert.ok(assetPath, 'Built HTML does not reference a JS asset');
  const assetResponse = await fetch(base + assetPath);
  assert.equal(assetResponse.status, 200);
  assert.match(assetResponse.headers.get('cache-control'), /immutable/);

  // Auth gate and origin rejection.
  const anonymous = await api('profile');
  assert.equal(anonymous.status, 401);
  const beforeEvil = mailRequests.length;
  const evil = await api('auth/request', {method: 'POST', body: {email: 'evil@example.invalid'}, originHeader: 'https://evil.example'});
  assert.equal(evil.status, 403);
  assert.equal(mailRequests.length, beforeEvil);

  // Core talent + company journey through real HTTP and email provider transport.
  const candidate = await login('candidate@example.invalid');
  const company = await login('company@example.invalid');
  assert.equal(candidate.user.email, 'candidate@example.invalid');
  assert.deepEqual(await call(candidate, 'auth/me'), {user: {...candidate.user, platformAdmin: false}});

  const learning = await call(candidate, 'learn/submit', {module: 'tool:apollo', answer: 'a'});
  assert.equal(learning.score, 10);
  const work = await call(candidate, 'work', {title: 'Deployment smoke evidence', kind: 'learning', sourceType: 'learning', sourceId: learning.evidenceId});
  const profile = await call(candidate, 'profile', {headline: 'Production smoke SDR', interests: ['SDR'], discoverable: true});
  const org = await call(company, 'organizations', {
    legal_name: 'Deployment Test Co',
    display_name: 'Deployment Test Co',
    domain: 'deploy-test.example.invalid',
    country: 'Test',
    business_details: 'Production verification fixture',
  });
  const reviewer = await login('reviewer@example.invalid');
  const fixture = new DatabaseSync(join(temp, 'application.sqlite'));
  try {
    fixture.prepare('INSERT INTO platform_admins VALUES(?,1)').run(reviewer.user.id);
  } finally { fixture.close(); }
  assert.deepEqual(await call(candidate, 'organizations/shareable'), []);
  const review = await call(company, 'organizations/' + org.id + '/verification', {evidence: 'Synthetic review'});
  await call(reviewer, 'admin/organization-verification', {id: review.id, state: 'verified', reason: 'Fixture checked'});
  assert.equal((await call(candidate, 'organizations/shareable'))[0].id, org.id);
  const shared = await call(candidate, 'work/' + work.id + '/share', {orgId: org.id, versionId: work.versionId, consentVersion: 'deployment-smoke-v1'});
  const discover = await call(company, 'hiring/' + org.id + '/discover');
  assert.ok(discover.some(item => item.pseudonym === profile.pseudonym), 'Discover did not include consenting candidate');
  const evidence = await call(company, 'hiring/' + org.id + '/evidence?candidate=' + encodeURIComponent(profile.pseudonym));
  assert.equal(evidence.length, 1);
  await call(company, 'hiring/' + org.id + '/shortlist', {candidate: profile.pseudonym, note: 'Review work'});
  const intro = await call(company, 'hiring/' + org.id + '/intro', {candidate: profile.pseudonym, message: 'Production verification intro'});
  await call(candidate, 'intros', {id: intro.id, accept: true});
  const introStatus = await call(company, 'hiring/' + org.id + '/intro?id=' + intro.id);
  assert.equal(introStatus.email, 'candidate@example.invalid');
  const requisition = await call(company, 'hiring/' + org.id + '/requisition', {title: 'Deployment test role', description: 'Synthetic production verification requisition'});
  const application = await call(company, 'hiring/' + org.id + '/application', {requisition: requisition.id, intro: intro.id});
  await call(company, 'hiring/' + org.id + '/stage', {id: application.id, stage: 'assessment', note: 'Deployment verification'});
  const pipeline = await call(company, 'hiring/' + org.id + '/pipeline');
  assert.ok(JSON.stringify(pipeline).includes(application.id), 'Pipeline did not contain application');

  // Restart the server and verify SQLite + object/data directory persistence and session survival.
  await stopServer(server);
  server = startServer(productionEnv());
  await waitHealthy(server);
  const meAfterRestart = await call(candidate, 'auth/me');
  const restored = await call(company, 'hiring/' + org.id + '/pipeline');
  assert.equal(restored.shortlists[0].note, 'Review work');
  assert.equal(restored.applications[0].stage, 'assessment');
  assert.equal(meAfterRestart.user.email, 'candidate@example.invalid');
  const workAfterRestart = await call(candidate, 'work');
  assert.ok(workAfterRestart.some(item => item.id === work.id), 'Work did not persist across restart');
  const profileAfterRestart = await call(candidate, 'profile');
  assert.equal(profileAfterRestart.headline, 'Production smoke SDR');
  const pipelineAfterRestart = await call(company, 'hiring/' + org.id + '/pipeline');
  assert.ok(JSON.stringify(pipelineAfterRestart).includes(application.id), 'Pipeline did not persist across restart');

  // Logout revokes the server-side session and clears the Secure cookie.
  const logout = await api('auth/logout', {method: 'POST', cookie: company.cookie, body: {}});
  assert.equal(logout.status, 200);
  assert.match(logout.cookie, /Max-Age=0/);
  assert.match(logout.cookie, /Secure/);
  const afterLogout = await api('auth/me', {cookie: company.cookie});
  assert.equal(afterLogout.data.user, null);

  console.log('PASS: production mode health, SPA/direct routes, Secure session cookie, origin rejection, Resend email transport, core talent/company workflow and SQLite persistence across restart.');
} finally {
  await stopServer(server).catch(() => undefined);
  await new Promise(resolve => mockMail.close(resolve));
  rmSync(temp, {recursive: true, force: true});
}
