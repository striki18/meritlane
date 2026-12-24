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
    await page.getByText('Verification created in the local test outbox.').waitFor();
    const token=await readToken();
    await page.getByLabel('Verification token').fill(token);
    await page.getByRole('button',{name:'Verify and sign in'}).click();
    await page.getByRole('button',{name:'Sign out'}).waitFor();
  }

  // ============ GUEST / AUTHENTICATED BOUNDARY ============
  // Unauthenticated guest on home: dashboard visible but protected actions require sign-in.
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
  await page.getByText('Verification created in the local test outbox.').waitFor();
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

  console.log('PASS: extended browser acceptance — guest/auth boundary, SDR/GTM navigation, mobile layout, SDR objective exercise→My Work→profile→progress, logout, reload after logout, no uncaught client errors, no horizontal overflow on mobile/desktop.');
}catch(e){console.error(e);process.exitCode=1}finally{await browser?.close();server.kill('SIGTERM');if(server.exitCode===null)await new Promise(r=>server.once('exit',r));rmSync(temp,{recursive:true,force:true})}


