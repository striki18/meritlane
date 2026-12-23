import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync,readdirSync,readFileSync,rmSync,statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const temp=mkdtempSync(join(tmpdir(),'meritlane-auth-logout-')),port=18789,origin='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['scripts/local/server.mjs'],{env:{...process.env,MERITLANE_LOCAL_DATA:temp,PORT:String(port)},stdio:['ignore','pipe','pipe']});
let browser;
try{
  await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('Local server startup timeout')),10000);server.stdout.on('data',d=>{if(String(d).includes('Local development only')){clearTimeout(timeout);resolve()}});server.on('exit',c=>reject(Error('Server exited '+c)));server.stderr.on('data',d=>console.error(String(d)))});
  browser=await chromium.launch({...(process.env.MERITLANE_CHROMIUM?{executablePath:process.env.MERITLANE_CHROMIUM}:{}),headless:true,args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:1280,height:900}});
  const page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));

  // ---- Helper: read verification token from local test outbox (Windows-safe) ----
  async function readToken(){
    const mailDir=join(temp,'mail');
    const files=readdirSync(mailDir).map(f=>({name:f,mtime:statSync(join(mailDir,f)).mtimeMs})).sort((a,b)=>b.mtime-a.mtime).map(x=>x.name);
    assert.ok(files.length>0,'No verification mail in local test outbox');
    return JSON.parse(readFileSync(join(mailDir,files[0]),'utf8')).deliveryToken;
  }

  // ---- Helper: sign in a test user via email verification ----
  async function signIn(email='auth-logout@example.invalid'){
    await page.goto(origin+'/v1/');
    await page.getByRole('heading',{name:'Talent dashboard'}).waitFor();
    const existingSignOut=page.getByRole('button',{name:'Sign out',exact:true});
    if(await existingSignOut.isVisible()){await existingSignOut.click();await page.getByRole('button',{name:'Sign in',exact:true}).waitFor();}
    await page.getByRole('button',{name:'Sign in',exact:true}).click();
    await page.getByLabel('Email address').fill(email);
    await page.getByRole('button',{name:'Request verification'}).click();
    await page.getByText('Verification created in the local test outbox.').waitFor();
    await page.getByLabel('Verification token').fill(await readToken());
    await page.getByRole('button',{name:'Verify and sign in'}).click();
    await page.getByRole('button',{name:'Sign out'}).waitFor();
  }

  // ---- Helper: read the ml_local_session cookie from the browser context ----
  async function sessionCookieValue(){
    const cookies=await context.cookies();
    const c=cookies.find(x=>x.name==='ml_local_session');
    return c?c.value:null;
  }

  // =======================================================================
  // 1. Authenticate a test user
  // =======================================================================
  await signIn();

  // 2. Confirm that an authenticated session exists (auth/me + Sign out button)
  assert.equal(await page.getByRole('button',{name:'Sign out',exact:true}).isVisible(),true,'Authenticated session: Sign out button visible');
  const me=await context.request.get(origin+'/v1/api/auth/me');
  assert.equal(me.status(),200,'auth/me returns HTTP 200 when authenticated');
  const meBody=await me.json();
  assert.ok(meBody&&meBody.user,'auth/me returns a user object when authenticated');

  // 3. Capture the relevant session cookie before logout
  const cookieBefore=await sessionCookieValue();
  assert.ok(cookieBefore&&/^[a-f0-9]{64}$/.test(cookieBefore),'ml_local_session cookie captured before logout');

  // =======================================================================
  // 4. Perform the actual logout action (server-side revocation + cookie clear)
  // =======================================================================
  await page.getByRole('button',{name:'Sign out',exact:true}).click();
  await page.getByRole('button',{name:'Sign in',exact:true}).waitFor();

  // 5. Verify the browser context no longer contains a valid session cookie
  const cookieAfter=await sessionCookieValue();
  assert.ok(!cookieAfter,'ml_local_session cookie cleared from browser context after logout');

  // =======================================================================
  // 6-7. Direct request to protected API endpoints using the post-logout
  //      browser context; verify the server rejects with HTTP 401.
  // =======================================================================
  const progress=await context.request.get(origin+'/v1/api/progress');
  assert.equal(progress.status(),401,'POST-logout /v1/api/progress returns HTTP 401');
  const progressBody=await progress.json();
  assert.equal(progressBody.error,'Authentication required','/v1/api/progress body is Authentication required');

  const work=await context.request.get(origin+'/v1/api/work');
  assert.equal(work.status(),401,'POST-logout /v1/api/work returns HTTP 401');
  const workBody=await work.json();
  assert.equal(workBody.error,'Authentication required','/v1/api/work body is Authentication required');

  // =======================================================================
  // 8. Verify authenticated content cannot be recovered through a page reload
  // =======================================================================
  await page.reload();
  await page.getByRole('heading',{name:'Talent dashboard'}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Sign in',exact:true}).isVisible(),true,'After reload: Sign in button present (guest state restored)');
  assert.equal(await page.getByRole('button',{name:'Sign out',exact:true}).isVisible(),false,'After reload: no Sign out button');
  const cookieReloaded=await sessionCookieValue();
  assert.ok(!cookieReloaded,'ml_local_session cookie still absent after reload');

  // =======================================================================
  // 9. Verify a fresh guest session cannot access protected resources
  // =======================================================================
  const guestContext=await browser.newContext({viewport:{width:1280,height:900}});
  const guestPage=await guestContext.newPage();
  await guestPage.goto(origin+'/v1/');
  await guestPage.getByRole('heading',{name:'Talent dashboard'}).waitFor();
  assert.equal(await guestPage.getByRole('button',{name:'Sign in',exact:true}).isVisible(),true,'Fresh guest: Sign in button present');
  const guestProgress=await guestContext.request.get(origin+'/v1/api/progress');
  assert.equal(guestProgress.status(),401,'Fresh guest /v1/api/progress returns HTTP 401');
  const guestProgressBody=await guestProgress.json();
  assert.equal(guestProgressBody.error,'Authentication required','Fresh guest gets Authentication required');
  const guestWork=await guestContext.request.get(origin+'/v1/api/work');
  assert.equal(guestWork.status(),401,'Fresh guest /v1/api/work returns HTTP 401');
  const guestWorkBody=await guestWork.json();
  assert.equal(guestWorkBody.error,'Authentication required','Fresh guest /v1/api/work body is Authentication required');
  await guestContext.close();

  // =======================================================================
  // Direct guest navigation to /v1/work and /v1/progress (browser-visible).
  // `page` is already in a guest state after the reload above.
  // =======================================================================
  await page.goto(origin+'/v1/work');
  await page.waitForTimeout(500);
  const workContent=await page.content();
  assert.ok(!workContent.includes('My Work')&&!workContent.includes('Create private work'),'/v1/work as guest does not expose protected work content');
  await page.goto(origin+'/v1/progress');
  await page.waitForTimeout(500);
  const progressContent=await page.content();
  assert.ok(!progressContent.includes('My Progress')&&!progressContent.includes('Competency map'),'/v1/progress as guest does not expose protected progress content');

  assert.deepEqual(errors,[]);
  console.log('PASS: auth logout + server-side invalidation — cookie captured before/cleared after logout, post-logout context gets 401 on /v1/api/progress and /v1/api/work, reload does not restore session, fresh guest gets 401, direct guest navigation to /v1/work and /v1/progress exposes no protected content.');
}catch(e){console.error(e);process.exitCode=1}finally{await browser?.close();server.kill('SIGTERM');if(server.exitCode===null)await new Promise(r=>server.once('exit',r));rmSync(temp,{recursive:true,force:true})}
