import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdtempSync, rmSync, readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';

const temp = mkdtempSync(join(tmpdir(), 'meritlane-browser-'));
const port = 18788;
const origin = 'http://127.0.0.1:' + port;

const server = spawn(process.execPath, ['scripts/local/server.mjs'], {env: {...process.env, MERITLANE_LOCAL_DATA: temp, PORT: String(port)}, stdio: ['ignore', 'pipe', 'pipe']});

await new Promise((resolve, reject) => {
  const timeout = setTimeout(() => reject(Error('Local server startup timeout')), 10000);
  server.stdout.on('data', d => {
    if (String(d).includes('Local development only')) {
      clearTimeout(timeout);
      resolve();
    }
  });
  server.on('exit', c => reject(Error('Server exited ' + c)));
  server.stderr.on('data', d => console.error('SERVER STDERR:', String(d)));
});

const browser = await chromium.launch({headless: true, args: ['--no-sandbox']});
const context = await browser.newContext({viewport: {width: 390, height: 844}});
const page = await context.newPage();

page.on('pageerror', e => console.log('PAGE ERROR:', e.message));

await page.goto(origin + '/v1/');
console.log('Navigated to', origin + '/v1/');

// Wait for heading
await page.getByRole('heading', {name: 'Talent dashboard'}).waitFor();
console.log('Found Talent dashboard heading');

// Check nav content
const navHtml = await page.locator('#nav').innerHTML();
console.log('Nav HTML:', navHtml);

// Check for sign in button
const signInButton = page.getByRole('button', {name: 'Sign in', exact: true});
const count = await signInButton.count();
console.log('Sign in button count:', count);

if (count > 0) {
  await signInButton.click();
  console.log('Clicked Sign in button');
  
  // Wait for email field
  await page.getByLabel('Email address').waitFor();
  console.log('Found Email address field');
} else {
  const content = await page.content();
  console.log('Full page content:', content);
}

await browser.close();
server.kill('SIGTERM');
await new Promise(r => server.once('exit', r));
rmSync(temp, {recursive: true, force: true});
console.log('Test completed successfully');