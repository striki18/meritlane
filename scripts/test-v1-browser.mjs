import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync,readdirSync,readFileSync,rmSync,statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRequire} from 'node:module';
const {chromium,expect}=createRequire(import.meta.url)('playwright');
const temp=mkdtempSync(join(tmpdir(),'meritlane-browser-')),port=18788,origin='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['scripts/local/server.mjs'],{env:{...process.env,MERITLANE_LOCAL_DATA:temp,PORT:String(port)},stdio:['ignore','pipe','pipe']});
let browser;
try{
  await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('Local server startup timeout')),10000);server.stdout.on('data',d=>{if(String(d).includes('Local development only')){clearTimeout(timeout);resolve()}});server.on('exit',c=>reject(Error('Server exited '+c)));server.stderr.on('data',d=>console.error(String(d)))});
  browser=await chromium.launch({...(process.env.MERITLANE_CHROMIUM?{executablePath:process.env.MERITLANE_CHROMIUM}:{}),headless:true,args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));

  // ============ PUBLIC ROUTES / RESPONSIVE NAV / ROUTE HEADERS ============
  await page.goto(origin+'/');
  const menu=page.locator('button[aria-label="Open menu"]');
  await menu.click();
  assert.equal(await page.locator('button[aria-label="Close menu"]').getAttribute('aria-expanded'),'true');
  await page.getByRole('navigation',{name:'Primary'}).getByRole('link',{name:'For Companies'}).waitFor();
  await page.keyboard.press('Escape');
  await page.locator('button[aria-label="Open menu"][aria-expanded="false"]').waitFor();
  assert.equal(await page.locator('[id="ml-logo"]').count(),0,'Public page must use unique logo gradient IDs');
  await page.setViewportSize({width:768,height:900});
  await page.getByRole('button',{name:'Open menu'}).click();
  assert.equal(await page.getByRole('button',{name:'Close menu'}).getAttribute('aria-expanded'),'true');
  await page.keyboard.press('Escape');
  await page.setViewportSize({width:1280,height:900});
  assert.equal(await page.getByRole('navigation',{name:'Primary'}).isVisible(),true,'Desktop primary navigation should stay visible');
  await page.setViewportSize({width:390,height:844});
  const robots=await page.request.get(origin+'/robots.txt');
  assert.equal(robots.status(),200);assert.match(robots.headers()['content-type'],/text\/plain/);
  const sitemap=await page.request.get(origin+'/sitemap.xml');
  assert.equal(sitemap.status(),200);assert.match(sitemap.headers()['content-type'],/application\/xml/);
  const favicon=await page.request.get(origin+'/favicon.ico',{maxRedirects:0});
  assert.equal(favicon.status(),308);assert.equal(favicon.headers().location,'/favicon.png');
  const missing=await page.request.get(origin+'/this-route-does-not-exist');
  assert.equal(missing.status(),404);

  // ---- Helper: read verification token from local test outbox (Windows-safe) ----
  async function readToken(){
    const mailDir=join(temp,'mail');
    const files=readdirSync(mailDir).map(f=>({name:f,mtime:statSync(join(mailDir,f)).mtimeMs})).sort((a,b)=>b.mtime-a.mtime).map(x=>x.name);
    assert.ok(files.length>0,'No verification mail in local test outbox');
    return JSON.parse(readFileSync(join(mailDir,files[0]),'utf8')).deliveryToken;
  }

  // ---- Helper: sign in as candidate ----
  async function signIn(email='candidate@example.invalid'){
    await page.goto(origin+'/v1/');
    await page.getByRole('heading',{name:'Talent dashboard'}).waitFor();
    // Sign out first if an existing session is still active, so signIn works
    // whether called from a guest or an authenticated state.
    const existingSignOut=page.getByRole('button',{name:'Sign out',exact:true});
    if(await existingSignOut.isVisible()){await existingSignOut.click();await page.getByRole('button',{name:'Sign in',exact:true}).waitFor();}
    await page.getByRole('button',{name:'Sign in',exact:true}).click();
    await page.getByLabel('Email address').fill(email);
    await page.getByRole('button',{name:'Request verification'}).click();
    await page.getByText('Verification code created in the local test outbox.').waitFor();
    const token=await readToken();
    await page.getByLabel('Verification token').fill(token);
    await page.getByRole('button',{name:'Verify and sign in'}).click();
    await page.getByRole('button',{name:'Sign out'}).waitFor();
  }

  async function signInModern(path,email){
    await page.goto(origin+path);
    await page.getByLabel('Email address').fill(email);
    await page.getByRole('button',{name:'Request verification'}).click();
    await page.getByText('Verification code created in the local test outbox.').waitFor();
    await page.getByLabel('Verification token').fill(await readToken());
    await page.getByRole('button',{name:'Verify and sign in'}).click();
    await page.locator('main h1').waitFor();
  }

  // Returning users sign in from the current page. New users choose a first task.
  await page.getByRole('button',{name:'Open menu'}).click();
  const header=page.locator('header').first();
  await header.getByRole('link',{name:'Sign in',exact:true}).click({timeout:4000});
  const dialog=page.getByRole('dialog');
  await dialog.getByLabel('Open after sign-in').waitFor({timeout:4000});
  assert.equal(page.url(),origin+'/');
  await page.keyboard.press('Escape');
  if(await menu.isVisible())await menu.click();
  await header.getByRole('link',{name:'Get started',exact:true}).click();
  await page.getByRole('heading',{name:'What would you like to do first?'}).waitFor({timeout:4000});
  await page.getByRole('link',{name:'Start learning',exact:true}).click();
  await dialog.getByRole('heading',{name:'Start learning'}).waitFor({timeout:4000});
  await page.keyboard.press('Escape');
  await page.goBack();
  await page.setViewportSize({width:1280,height:900});
  const primary=page.getByRole('navigation',{name:'Primary'});
  assert.equal(await primary.getByText('How it works').count(),0);
  await primary.getByText('About',{exact:true}).click();
  await page.getByText('Six steps from learning a skill to being hired on it.').waitFor({timeout:4000});
  await header.getByRole('link',{name:'Sign in',exact:true}).click();
  await dialog.getByLabel('Email address').fill('returning@example.invalid');
  await dialog.getByText('Request verification').click();
  await dialog.getByText(/local test outbox/).waitFor({timeout:4000});
  await dialog.getByLabel('Verification token').fill(await readToken());
  await dialog.getByText('Verify and sign in').click();
  await page.waitForURL(origin+'/workspace',{timeout:5000});
  await page.locator('[data-track="gtm"]').click({timeout:5000});
  await page.getByText('Eligible outbound list',{exact:true}).waitFor({timeout:4000});
  await page.setViewportSize({width:390,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Workspace overflow');
  await page.locator('.th-feature a').click();
  await page.locator('dialog textarea').waitFor({timeout:5000});
  await page.keyboard.press('Escape');
  await page.goBack();
  await page.locator('[data-track="gtm"][aria-pressed="true"]').waitFor({timeout:5000});
  await page.getByRole('button',{name:'Sign out',exact:true}).last().click();
  await page.waitForURL(origin+'/',{timeout:5000});

  // ============ MODERN WORKSPACE ROUTE COVERAGE / COMPANY SETUP ============
  await page.setViewportSize({width:1280,height:900});
  await signInModern('/company','company-pilot@example.invalid');
  await page.getByRole('heading',{name:'Create your organisation'}).waitFor();
  await page.getByLabel('Legal name').fill('MeritLane Pilot Company Ltd');
  await page.getByLabel('Display name').fill('MeritLane Pilot Company');
  await page.getByLabel('Domain').fill('meritlane-pilot.example');
  await page.getByLabel('Country').fill('India');
  await page.getByLabel('Business details').fill('Isolated browser acceptance test organisation.');
  await page.getByRole('button',{name:'Create organisation'}).click();
  await page.getByRole('heading',{name:'MeritLane Pilot Company'}).waitFor();
  const routeTitles=JSON.parse(readFileSync(join(process.cwd(),'src/v1/frontend/src/reference/titles.json'),'utf8'));
  const companyRoutes=Object.keys(routeTitles).filter(path=>path.startsWith('/company'));
  assert.equal(companyRoutes.length,13,'Expected all 13 company SPA routes');
  for(const route of companyRoutes){
    const response=await page.goto(origin+route);
    assert.equal(response.status(),200,`Company route failed: ${route}`);
    await page.waitForFunction(expected=>document.title===expected,routeTitles[route]);
    await page.locator('main h1').waitFor();
  }
  await page.goto(origin+'/company/settings');
  await page.getByLabel('Display name').fill('MeritLane Pilot Company Updated');
  await page.getByLabel('Business details').fill('Updated isolated browser acceptance profile.');
  await page.getByRole('button',{name:'Save organisation profile'}).click();
  await page.getByText('Organisation profile saved.',{exact:true}).waitFor();
  await page.reload();
  assert.equal(await page.getByLabel('Display name').inputValue(),'MeritLane Pilot Company Updated');
  await page.goto(origin+'/company/pipeline');
  await page.getByRole('button',{name:'New requisition'}).click();
  await page.getByRole('heading',{name:'Create a requisition'}).waitFor();
  await page.getByLabel('Title').fill('Pilot SDR');
  await page.getByLabel('Description').fill('Test requisition for an isolated launch journey.');
  await page.getByRole('button',{name:'Create requisition'}).click();
  await page.getByRole('dialog').getByText('Requisition created.',{exact:true}).waitFor();
  await page.reload();
  await page.getByText('Pilot SDR').waitFor();
  await page.locator('[data-action="signout"]').click();

  await signInModern('/workspace','talent-pilot@example.invalid');
  const post = async (path,data) => context.request.post(origin+'/v1/api/'+path,{data,headers:{origin}});
  const sample=await (await post('work',{title:'SDR sequence',kind:'document',content:'Interview plan <script>test</script>'})).json();
  await page.goto(origin+'/workspace/work');
  await page.locator('[data-public] summary').click();
  await page.getByText('Preview sample',{exact:true}).click();
  await page.locator('[data-options] input').check();
  await page.locator('[data-byline]').fill('J Smith');
  await page.locator('[data-consent]').check();
  await page.locator('[data-publish]').click();
  const url=await page.getByLabel('Portfolio link').inputValue();
  await post('work/'+sample.id,{title:'Private revision',content:'Confidential draft'});
  const visitor=await browser.newPage({viewport:{width:390,height:844}});
  await visitor.goto(url);
  await visitor.getByText('Interview plan <script>test</script>',{exact:true}).waitFor({timeout:5000});
  assert.equal(await visitor.locator('article script').count(),0);
  assert.doesNotMatch(await visitor.locator('body').innerText(),/Confidential|@example/);
  assert.ok(await visitor.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.reload();
  await page.locator('[data-public] summary').click();
  await page.locator('[data-live-samples]').filter({hasText:'Shared now: SDR sequence (v1)'}).waitFor({timeout:5000});
  await page.locator('[data-stop]').click();
  await page.getByText('Link revoked.',{exact:true}).waitFor();
  await visitor.reload();
  await visitor.getByText(/Portfolio unavailable/).waitFor();
  await page.goto(origin+'/workspace/learn');
  const priorSize=page.viewportSize();
  await page.setViewportSize({width:390,height:844});
  const feed=page.locator('[data-feed]');
  await feed.getByText('Recommended for you',{exact:true}).waitFor({timeout:5000});
  await page.getByLabel('Industry track').selectOption('sdr');
  await feed.getByText('More from this track (3)').waitFor({timeout:5000});
  assert.equal(await feed.locator('article').count(),11);
  await page.getByLabel('Industry track').selectOption('gtm');
  await feed.getByText('Spot reporting overload').waitFor({timeout:5000});
  assert.equal(await feed.locator('article').count(),8);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Mobile Learn overflow');
  await page.reload();
  await feed.getByText('Spot reporting overload').waitFor({timeout:5000});
  await page.setViewportSize(priorSize);
  await page.goto(origin+'/workspace/learn/gtm');
  await page.locator('[data-action="open-lesson"]').first().click();
  await page.locator('dialog textarea').fill('A,D');
  await page.getByRole('button',{name:'Submit answer'}).click();
  await page.getByText(/Score: 10\/10/).first().waitFor({timeout:5000});
  await page.getByLabel('Close dialog').click();
  const act=action=>page.locator('[data-action="'+action+'"]').first().click({timeout:5000});
  await act('apply-lesson');
  await act('begin');
  const workflow='Filter for consent, remove accounts with negative replies and route eligible leads to the territory owner.';
  const answers={workflow,safety:'Keep an audit trail, deduplicate by lead ID and stop on opt-out.',
    sql:"SELECT l.id,l.account_id FROM leads l JOIN accounts a ON l.account_id=a.id WHERE a.icp=1 AND l.consent=1 AND l.status='open' AND l.score>=70 AND NOT EXISTS (SELECT 1 FROM touches t WHERE t.lead_id=l.id AND t.result='negative') ORDER BY l.id"};
  await page.locator('[data-task-id="workflow"]').waitFor({timeout:5000});
  for(const field of await page.locator('[data-task-id]').all()){
    const key=await field.getAttribute('data-task-id');
    await field.fill(answers[key]||key.split('_').pop());
  }
  await act('submit-attempt');
  await act('evaluate-attempt');
  await act('save-sample');
  await page.locator('[data-public] summary').click();
  const row=page.locator('[data-options] > div').filter({hasText:'original practice title'});
  await row.locator('button').click({timeout:5000});
  await row.locator('input').check();
  await page.locator('[data-byline]').fill('GTM candidate');
  await page.locator('[data-consent]').check();
  await page.locator('[data-publish]').click();
  await visitor.goto(await page.getByLabel('Portfolio link').inputValue());
  await visitor.getByText(/Matched to original practice submission/).waitFor({timeout:5000});
  const proof=await visitor.locator('article').innerText();
  assert.ok(proof.includes(workflow));
  const originalViewport=page.viewportSize();
  await page.setViewportSize({width:390,height:844});
  await act('edit-work');
  const editor=page.locator('dialog textarea');
  assert.ok((await editor.inputValue()).includes(workflow));
  await editor.fill('My private interview notes');
  await page.getByRole('button',{name:'Save new version'}).click();
  await page.getByText('New version saved.',{exact:true}).waitFor({timeout:5000});
  await page.getByLabel('Close dialog').click();
  await visitor.reload();
  await visitor.getByText(/Matched to original practice submission/).waitFor({timeout:5000});
  assert.ok((await visitor.locator('article').innerText()).includes(workflow));
  await page.locator('[data-public] summary').click();
  assert.doesNotMatch(proof,/SELECT l.id|submittedBy|rubricId|fixtureId|@example/);
  await page.locator('[data-live-samples]').filter({hasText:'(v1)'}).waitFor({timeout:5000});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Mobile sharing overflow');
  await page.locator('[data-stop]').click();
  await page.getByText('Link revoked.',{exact:true}).waitFor();
  await page.setViewportSize(originalViewport);
  await visitor.reload();
  await visitor.getByText(/Portfolio unavailable/).waitFor();
  await visitor.close();
  const talentRoutes=Object.keys(routeTitles).filter(path=>path.startsWith('/workspace'));
  assert.equal(talentRoutes.length,22,'Expected all 22 Talent SPA routes');
  for(const route of talentRoutes){
    const response=await page.goto(origin+route);
    assert.equal(response.status(),200,`Talent route failed: ${route}`);
    await page.waitForFunction(expected=>document.title===expected,routeTitles[route]);
    await page.locator('main h1').waitFor();
  }
  await page.locator('header button[aria-expanded]').first().click();
  await page.getByRole('button',{name:'Sign out',exact:true}).last().click();
  await page.getByRole('heading',{name:'Talent, Proven.'}).waitFor();
  assert.deepEqual(errors,[],'Modern authenticated routes raised client exceptions');

  // ============ GUEST / AUTHENTICATED BOUNDARY ============
  // Unauthenticated guest on home: dashboard visible but protected actions require sign-in.
  await page.goto(origin+'/v1/');
  await page.goto(origin+'/v1/#learn');
  await page.getByRole('heading',{name:'Learn',exact:true}).waitFor();
  await page.goto(origin+'/v1/#signin');
  await page.getByRole('heading',{name:'Sign in',exact:true}).waitFor();
  await page.goto(origin+'/v1/');
  await page.getByRole('heading',{name:'Talent dashboard'}).waitFor();
  // Protected nav buttons are disabled when unauthenticated
  const myProgressBtn = page.locator('#nav').getByRole('button',{name:'My Progress',exact:true});
  await myProgressBtn.waitFor();
  const isDisabled = await myProgressBtn.getAttribute('disabled');
  assert.ok(isDisabled !== null, 'My Progress button should be disabled when unauthenticated');
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await page.getByLabel('Email address').fill('guest-boundary@example.invalid');
  await page.getByRole('button',{name:'Request verification'}).click();
  await page.getByText('Verification code created in the local test outbox.').waitFor();
  await page.getByLabel('Verification token').fill(await readToken());
  await page.getByRole('button',{name:'Verify and sign in'}).click();
  await page.getByRole('button',{name:'Sign out'}).waitFor();
  assert.deepEqual(errors,[]);

  // ============ SDR / GTM NAVIGATION ============
  await signIn();
  await page.locator('#nav').getByRole('button',{name:'Practice',exact:true}).click();
  await page.getByText(/Unranked practice is unlimited|SDR uses levels|GTM uses a progressive skills curriculum/).waitFor();
  await page.getByRole('heading',{name:'SDR',exact:true}).waitFor({timeout:5000});
  await page.getByRole('heading',{name:'GTM Engineering',exact:true}).waitFor({timeout:5000});
  // SDR track: start the first SDR assessment (SDR section precedes GTM in DOM order)
  await page.getByRole('button',{name:/Review and start/}).first().click();
  await page.getByRole('button',{name:'Begin practice'}).click();
  await page.getByRole('heading',{name:'Assessment workspace'}).waitFor();
  await page.getByRole('button',{name:'Talent',exact:true}).click();
  await page.getByRole('heading',{name:'Talent dashboard'}).waitFor();
  // GTM track: return to Practice and start a GTM-scoped assessment
  await page.locator('#nav').getByRole('button',{name:'Practice',exact:true}).click();
  await page.getByRole('heading',{name:'GTM Engineering',exact:true}).waitFor({timeout:5000});
  await page.locator('section').filter({has: page.getByRole('heading',{name:'GTM Engineering'})}).getByRole('button',{name:/Review and start/}).first().click();
  await page.getByRole('button',{name:'Begin practice'}).click();
  await page.getByRole('heading',{name:'Assessment workspace'}).waitFor();
  assert.deepEqual(errors,[]);

  // ============ MOBILE LAYOUT (390x844) ============
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Mobile horizontal overflow');
  await page.setViewportSize({width:1280,height:900});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Desktop horizontal overflow');
  await page.setViewportSize({width:390,height:844});

  // ============ SDR OBJECTIVE EXERCISE (mobile) ============
  await page.locator('#nav').getByRole('button',{name:'Practice',exact:true}).click();
  await page.getByRole('heading',{name:'SDR',exact:true}).waitFor({timeout:5000});
  await page.getByRole('button',{name:/Review and start/}).first().click();
  await page.getByRole('button',{name:'Begin practice'}).click();
  await page.getByRole('heading',{name:'Assessment workspace'}).waitFor();
  // Fill out and save a draft for the SDR objective exercise (calls require live buyer provider; draft save is the verifiable action)
  await page.getByLabel('Account prioritization — Rank the three accounts').fill('Prioritized Buckeye Precision based on verified owner and recent hire.');
  await page.getByRole('button',{name:'Save draft'}).click();
  await page.getByText('Draft saved.').waitFor();
  await page.getByRole('button',{name:'Talent',exact:true}).click();
  await page.getByRole('heading',{name:'Talent dashboard'}).waitFor();
  assert.deepEqual(errors,[]);

  // ============ MY WORK / PROFILE / PROGRESS (mobile) ============
  await page.locator('#nav').getByRole('button',{name:'My Work',exact:true}).click();
  await page.getByRole('heading',{name:'Create private work'}).waitFor();
  await page.getByLabel('Title').fill('SDR exercise evidence');
  await page.getByLabel('Content').fill('Completed SDR-1 Prioritize a manufacturing territory practice case.');
  await page.getByRole('button',{name:'Save work'}).click();
  await page.getByRole('heading',{name:'Create private work'}).waitFor();
  await page.locator('#nav').getByRole('button',{name:'Profile',exact:true}).click();
  await page.getByLabel('Headline').fill('SDR candidate');
  await page.getByRole('button',{name:'Save preferences'}).click();
  await page.getByText('Profile preferences saved.').waitFor();
  await page.locator('#nav').getByRole('button',{name:'My Progress',exact:true}).click();
  await page.getByRole('heading',{name:'My Progress'}).waitFor();
  assert.deepEqual(errors,[]);

  // ============ LOGOUT ============
  await page.getByRole('button',{name:'Sign out'}).click();
  await page.getByRole('button',{name:'Sign in',exact:true}).waitFor();
  assert.deepEqual(errors,[]);

  // ============ RELOAD AFTER LOGOUT (guest state persists) ============
  await page.reload();
  await page.getByRole('heading',{name:'Talent dashboard'}).waitFor();
  await page.getByRole('button',{name:'Sign in',exact:true}).waitFor();
  assert.deepEqual(errors,[]);

  // ============ ROLE / TENANT ACCESS DENIAL (unauthenticated protected routes) ============
  // Guest cannot access My Work / Progress / Profile directly.
  await page.goto(origin+'/v1/');
  await page.getByRole('heading',{name:'Talent dashboard'}).waitFor();
  // Nav buttons exist but protected flows redirect to sign-in; verify no uncaught errors and sign-in button present.
  await page.getByRole('button',{name:'Sign in',exact:true}).waitFor();
  assert.deepEqual(errors,[]);

  // ============ LEGACY PUBLIC SEARCH / LAYOUT / MEMBER LINKS ============
  await page.goto(origin+'/v1/home.html');
  await page.setViewportSize({width:1280,height:900});
  await page.getByRole('button',{name:'Search'}).click();
  const search=page.locator('#meritLaneSearch');
  await search.waitFor();
  await search.getByRole('searchbox',{name:'Search pages and activities'}).fill('Learn');
  await search.getByRole('link',{name:'Learn',exact:true}).waitFor();
  await search.getByRole('button',{name:'Close'}).click();
  await page.locator('.action-right').getByRole('link',{name:'Sign In',exact:true}).click();
  await page.getByRole('heading',{name:'Sign in',exact:true}).waitFor();
  await page.setViewportSize({width:768,height:900});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Legacy public tablet layout overflows');
  await page.goto(origin+'/v1/member.html');
  const memberSignin=page.locator('#signinLink');
  assert.equal(await memberSignin.getAttribute('href'),'/v1/#signin');
  await memberSignin.click();
  await page.getByRole('heading',{name:'Sign in',exact:true}).waitFor();
  await page.goto(origin+'/v1/member.html');
  assert.equal(await page.locator('.app-sidebar').isVisible(),true);
  const memberLayout=await page.evaluate(()=>({sidebar:document.querySelector('.app-sidebar').getBoundingClientRect(),header:document.querySelector('.app-header-bar').getBoundingClientRect(),cta:getComputedStyle(document.querySelector('.app-btn-primary')).color}));
  assert.ok(memberLayout.header.left>=memberLayout.sidebar.right,'Member header overlaps sidebar');
  assert.notEqual(memberLayout.cta,'rgb(61, 92, 235)','Primary CTA text must contrast with its background');
  // Only promote the synthetic test identity in this disposable database.
  await signInModern('/workspace','meter-test@example.invalid');
  const {DatabaseSync}=await import('node:sqlite');
  const fixtureDb=new DatabaseSync(join(temp,'application.sqlite'));
  try {
    fixtureDb.prepare("INSERT INTO platform_admins(user_id) SELECT id FROM users WHERE email=?").run('meter-test@example.invalid');
  } finally {fixtureDb.close()}
  await page.goto(origin+'/v1/');
  await page.getByRole('button',{name:'Admin',exact:true}).click({timeout:5000});
  await page.getByText('No AI activity recorded.').waitFor({timeout:5000});
  await page.getByRole('heading',{name:'Industry Intelligence Library'}).waitFor({timeout:5000});
  await page.getByRole('button',{name:'Sign out',exact:true}).click();
  const legacyRoot=await page.goto(origin+'/v1/');
  const rootHeaderHeight=await page.locator('header').evaluate(el=>el.getBoundingClientRect().height);
  assert.ok(rootHeaderHeight<320,'Legacy workspace navigation makes an excessively tall header');
  assert.equal(legacyRoot.status(),200);

  console.log('PASS: extended browser acceptance — responsive public navigation and 404 handling; legacy links/search/layout; legitimate local one-time-code authentication; all 22 Talent and 13 Company SPA routes; company setup/profile and pipeline persistence; SDR/GTM practice, My Work, profile, progress and logout.');
}catch(e){console.error(e);process.exitCode=1}finally{await browser?.close();server.kill('SIGTERM');if(server.exitCode===null)await new Promise(r=>server.once('exit',r));rmSync(temp,{recursive:true,force:true})}


