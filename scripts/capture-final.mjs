import {chromium} from 'playwright';
import {mkdirSync, readdirSync, statSync, readFileSync} from 'node:fs';
import {join} from 'node:path';

const ssDir = join(process.cwd(), 'screenshots-review');
mkdirSync(ssDir, {recursive: true});

const viewports = [
  {name: 'desktop', width: 1280, height: 900},
  {name: 'tablet', width: 768, height: 1024},
  {name: 'mobile', width: 390, height: 844},
];

const port = 8788;
const origin = `http://127.0.0.1:${port}`;
const dataDir = join(process.cwd(), 'local-data');

async function readToken() {
  const mailDir = join(dataDir, 'mail');
  try {
    const files = readdirSync(mailDir).map(f => ({name: f, mtime: statSync(join(mailDir, f)).mtimeMs})).sort((a, b) => b.mtime - a.mtime).map(x => x.name);
    if (files.length === 0) return null;
    return JSON.parse(readFileSync(join(mailDir, files[0]), 'utf8')).deliveryToken;
  } catch { return null; }
}

async function signIn(page, email = 'candidate@example.invalid') {
  await page.goto(`${origin}/v1/`);
  await page.getByRole('heading', {name: 'Talent dashboard'}).waitFor({timeout: 10000});
  const existingSignOut = page.getByRole('button', {name: 'Sign out', exact: true});
  if (await existingSignOut.isVisible()) {
    await existingSignOut.click();
    await page.getByRole('button', {name: 'Sign in', exact: true}).waitFor({timeout: 10000});
  }
  await page.locator('#nav').getByRole('button', {name: 'Sign in', exact: true}).click();
  await page.getByLabel('Email address').fill(email);
  await page.getByRole('button', {name: 'Request verification'}).click();
  await page.getByText('Verification created in the local test outbox.').waitFor({timeout: 10000});
  const token = await readToken();
  if (!token) throw Error('No verification token found in ' + dataDir);
  await page.getByLabel('Verification token').fill(token);
  await page.getByRole('button', {name: 'Verify and sign in'}).click();
  await page.getByRole('button', {name: 'Sign out'}).waitFor({timeout: 10000});
}

async function navClick(page, name) {
  await page.locator('#nav').getByRole('button', {name: name, exact: true}).click();
}

async function shot(page, name, vp) {
  const file = join(ssDir, `${name}-${vp.name}.png`);
  await page.screenshot({path: file, fullPage: true});
  console.log(`SHOT ${name}-${vp.name}`);
}

async function main() {
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox']});

  for (const vp of viewports) {
    const context = await browser.newContext({viewport: {width: vp.width, height: vp.height}});
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });

    try {
      // Public homepage
      await page.goto(`${origin}/v1/home.html`, {waitUntil: 'networkidle'});
      await shot(page, '01-public-homepage', vp);

      // Member portal unauth (auth gate)
      await page.goto(`${origin}/v1/member.html`, {waitUntil: 'networkidle'});
      await shot(page, '02-member-portal-unauth', vp);

      // Sign in via SPA
      await signIn(page);

      // Talent dashboard
      await navClick(page, 'Talent');
      await page.getByRole('heading', {name: 'Talent dashboard'}).waitFor({timeout: 10000});
      await shot(page, '03-talent-dashboard', vp);

      // Learn
      await navClick(page, 'Learn');
      await page.getByRole('heading', {name: 'Learn'}).waitFor({timeout: 10000});
      await shot(page, '04-learn', vp);

      // Practice
      await navClick(page, 'Practice');
      await page.getByRole('heading', {name: 'Practice'}).waitFor({timeout: 10000});
      await shot(page, '05-practice', vp);

      // Assess (Official assessments)
      await navClick(page, 'Assess');
      await page.getByRole('heading', {name: 'Official assessments'}).waitFor({timeout: 10000});
      await shot(page, '06-assess', vp);

      // My Progress
      await navClick(page, 'My Progress');
      await page.getByRole('heading', {name: 'My Progress'}).waitFor({timeout: 10000});
      await shot(page, '07-my-progress', vp);

      // My Work
      await navClick(page, 'My Work');
      await page.getByRole('heading', {name: 'My Work'}).waitFor({timeout: 10000});
      await shot(page, '08-my-work', vp);

      // Get Hired
      await navClick(page, 'Get Hired');
      await page.getByRole('heading', {name: 'Get Hired'}).waitFor({timeout: 10000});
      await shot(page, '09-get-hired', vp);

      // Company
      await navClick(page, 'Talent');
      await page.getByRole('heading', {name: 'Talent dashboard'}).waitFor({timeout: 10000});
      await navClick(page, 'Company');
      await page.getByRole('heading', {name: 'Company workspace'}).waitFor({timeout: 10000});
      await shot(page, '10-company-workspace', vp);

      // Competitions
      await navClick(page, 'Talent');
      await page.getByRole('heading', {name: 'Talent dashboard'}).waitFor({timeout: 10000});
      await navClick(page, 'Compete');
      await page.getByRole('heading', {name: 'Competitions'}).waitFor({timeout: 10000});
      await shot(page, '11-competitions', vp);

      // Hackathons
      await navClick(page, 'Talent');
      await page.getByRole('heading', {name: 'Talent dashboard'}).waitFor({timeout: 10000});
      await navClick(page, 'Hackathons');
      await page.getByRole('heading', {name: 'Hackathons'}).waitFor({timeout: 10000});
      await shot(page, '12-hackathons', vp);

      // Tools Academy
      await navClick(page, 'Talent');
      await page.getByRole('heading', {name: 'Talent dashboard'}).waitFor({timeout: 10000});
      await navClick(page, 'Tools Academy');
      await page.getByRole('heading', {name: 'Tools Academy'}).waitFor({timeout: 10000});
      await shot(page, '13-tools-academy', vp);

    } catch (e) {
      console.error(`Error on ${vp.name}: ${e.message}`);
    }

    if (errors.length > 0) {
      console.log(`JS errors on ${vp.name}:`, errors.slice(0, 5));
    }

    await context.close();
  }

  await browser.close();
  console.log('All screenshots captured in', ssDir);
}

main().catch(e => { console.error(e); process.exitCode = 1; });
