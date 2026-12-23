import {chromium} from 'playwright';
import {mkdirSync, writeFileSync} from 'node:fs';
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
      // 1. Public homepage
      await page.goto(`${origin}/v1/home.html`, {waitUntil: 'networkidle'});
      await shot(page, 'public-homepage', vp);

      // 2. Member portal (unauth - auth gate)
      await page.goto(`${origin}/v1/member.html`, {waitUntil: 'networkidle'});
      await shot(page, 'member-portal-unauth', vp);

      // 3. SPA Talent dashboard (index.html)
      await page.goto(`${origin}/v1/`, {waitUntil: 'networkidle'});
      await shot(page, 'talent-dashboard-unauth', vp);

    } catch (e) {
      console.error(`Error on ${vp.name}: ${e.message}`);
    }

    if (errors.length > 0) {
      console.log(`JS errors on ${vp.name}:`, errors);
    }

    await context.close();
  }

  await browser.close();
  console.log('All screenshots captured in', ssDir);
}

main().catch(e => { console.error(e); process.exitCode = 1; });
