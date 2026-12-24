import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync,readdirSync,readFileSync,rmSync,statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const temp=mkdtempSync(join(tmpdir(),'meritlane-homepage-')),port=18790,origin='http://127.0.0.1:'+port;
const ssDir=join(process.cwd(),'screenshots');
const server=spawn(process.execPath,['scripts/local/server.mjs'],{env:{...process.env,MERITLANE_LOCAL_DATA:temp,PORT:String(port)},stdio:['ignore','pipe','pipe']});
let browser;
try{
  await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('Local server startup timeout')),10000);server.stdout.on('data',d=>{if(String(d).includes('Local development only')){clearTimeout(timeout);resolve()}});server.on('exit',c=>reject(Error('Server exited '+c)));server.stderr.on('data',d=>console.error(String(d)))});
  browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:1280,height:900}});
  const page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));

  function shot(name,targetPage=page){
    console.log('SHOT',name,'closed=',targetPage.isClosed(),'url=',targetPage.url());
    return targetPage.screenshot({path:join(ssDir,name+'.png'),fullPage:true})
  }

  async function readToken(){
    const mailDir=join(temp,'mail');
    const files=readdirSync(mailDir).map(f=>({name:f,mtime:statSync(join(mailDir,f)).mtimeMs})).sort((a,b)=>b.mtime-a.mtime).map(x=>x.name);
    assert.ok(files.length>0,'No verification mail in local test outbox');
    return JSON.parse(readFileSync(join(mailDir,files[0]),'utf8')).deliveryToken;
  }
  async function signIn(pg=page,email='candidate@example.invalid'){
    await pg.goto(origin+'/v1/');
    await pg.getByRole('heading',{name:'Talent dashboard'}).waitFor();
    const existingSignOut=pg.getByRole('button',{name:'Sign out',exact:true});
    if(await existingSignOut.isVisible()){await existingSignOut.click();await pg.getByRole('button',{name:'Sign in',exact:true}).waitFor();}
    await pg.getByRole('button',{name:'Sign in',exact:true}).click();
    await pg.getByLabel('Email address').fill(email);
    await pg.getByRole('button',{name:'Request verification'}).click();
    await pg.getByText('Verification created in the local test outbox.').waitFor();
    const token=await readToken();
    await pg.getByLabel('Verification token').fill(token);
    await pg.getByRole('button',{name:'Verify and sign in'}).click();
    await pg.getByRole('button',{name:'Sign out'}).waitFor();
  }

  // ---- 1. Public homepage ----
  await page.goto(origin+'/v1/home.html');
  await page.getByRole('heading',{name:'Talent, Proven.'}).waitFor();
  await page.getByText('Where Ability Meets Opportunity.',{exact:true}).waitFor();
  await page.getByText('Learn, practise, compete and get hired.',{exact:true}).waitFor();
  await page.getByRole('link',{name:'For Talent',exact:true}).waitFor();
  await page.getByRole('link',{name:'For Companies',exact:true}).waitFor();
  await page.locator('#siteHeader').getByRole('link',{name:'Sign In',exact:true}).waitFor();
  await page.locator('#siteHeader').getByRole('link',{name:'Join MeritLane',exact:true}).waitFor();
  // Header nav
  await page.locator('#mainNav').getByRole('link',{name:'Home'}).waitFor();
  await page.getByRole('button',{name:'For Talent'}).waitFor();
  await page.getByRole('button',{name:'For Companies'}).waitFor();
  await page.locator('#mainNav').getByRole('link',{name:'About'}).waitFor();
  // Journey cards
  await page.locator('#talent-journey').waitFor();
  await page.locator('#company-journey').waitFor();
  // Compact activity strip: exactly 3 items
  const stripItems=page.locator('#activity-strip .activity-item');
  assert.equal(await stripItems.count(),3,'Activity strip has exactly 3 items');
  const stripLabels=await stripItems.allTextContents();
  assert.ok(stripLabels.some(l=>l.includes('Learn'))&&stripLabels.some(l=>l.includes('Practice'))&&stripLabels.some(l=>l.includes('Compete')),'Strip contains Learn/Practice/Compete');
  assert.ok(!stripLabels.some(l=>l.includes('Community'))&&!stripLabels.some(l=>l.includes('My Space')),'No Community or My Space in strip');
  await shot('homepage');

  // ---- 2. Talent dashboard (signed in) ----
  await signIn(page);
  await page.getByRole('heading',{name:'Talent dashboard'}).waitFor();
  await shot('talent-dashboard');

  // ---- 3. Learn landing ----
  await page.locator('#nav').getByRole('button',{name:'Learn',exact:true}).click();
  await page.getByRole('heading',{name:'Learn'}).waitFor();
  await shot('learn');

  // ---- 4. Practice landing ----
  await page.locator('#nav').getByRole('button',{name:'Practice',exact:true}).click();
  await page.getByRole('heading',{name:'Practice'}).waitFor();
  await page.getByRole('heading',{name:'SDR',exact:true}).waitFor();
  await page.getByRole('heading',{name:'GTM Engineering',exact:true}).waitFor();
  await shot('practice');

  // ---- 5. Compete landing ----
  await page.locator('#nav').getByRole('button',{name:'Compete',exact:true}).click();
  await page.getByRole('heading',{name:'Competitions'}).waitFor();
  await shot('compete');

  // ---- 6. Member Portal (Community removed; contributions + progress intact) ----
  await page.goto(origin+'/v1/member.html');
  await page.getByRole('heading',{name:'Member Portal'}).waitFor();
  await page.getByRole('heading',{name:'My Contributions'}).waitFor();
  await page.getByRole('heading',{name:'My Progress'}).waitFor();
  assert.equal(await page.getByRole('heading',{name:'Community feed'}).count(),0,'Member Portal Community feed removed');
  assert.equal(await page.getByRole('heading',{name:'Discussions & Q&A'}).count(),0,'Member Portal Discussions removed');
  const memberText=await page.locator('body').innerText();
  assert.ok(!/community|discussions/i.test(memberText),'Member Portal has no Community/Discussions copy');
  await shot('member-portal');

  // ---- 6b. Community removed from SPA; remaining public pages still render ----
  const removedRoute=await page.goto(origin+'/community');
  assert.equal(removedRoute.status(),200);
  await page.getByRole('heading',{name:'Page not found'}).waitFor();
  for(const path of ['/','/how-it-works','/talent','/companies','/about','/get-started']){
    const res=await page.goto(origin+path);
    assert.equal(res.status(),200,'Public route '+path+' returns 200');
    await page.waitForLoadState('networkidle');
    assert.equal(await page.getByRole('heading',{name:'Page not found'}).count(),0,'Public route renders: '+path);
    const hrefs=await page.locator('a[href]').evaluateAll(els=>els.map(e=>e.getAttribute('href')));
    assert.ok(!hrefs.some(h=>h==='/community'||h?.startsWith('/community?')||h?.startsWith('/community/')),'No Community link on '+path);
    const text=await page.locator('body').innerText();
    assert.ok(!/community/i.test(text),'No Community copy on '+path);
  }
  await page.goto(origin+'/how-it-works');
  await page.getByRole('heading',{name:'Development you can see, opportunities you can earn.'}).waitFor();

  // ---- 7. Company dashboard ----
  await page.goto(origin+'/v1/');
  await page.getByRole('heading',{name:'Talent dashboard'}).waitFor();
  await page.locator('#nav').getByRole('button',{name:'Company',exact:true}).click();
  await page.getByRole('heading',{name:'Company workspace'}).waitFor();
  await page.waitForLoadState('networkidle');
  await shot('company-dashboard');

  // ---- 8. Mobile homepage + dashboard ----
  await context.close();
  const mcontext=await browser.newContext({viewport:{width:390,height:844}});
  const mpage=await mcontext.newPage();
  await mpage.goto(origin+'/v1/home.html');
  await mpage.getByRole('heading',{name:'Talent, Proven.'}).waitFor();
  await shot('mobile-homepage', mpage);
  await signIn(mpage,'mobile-candidate@example.invalid');
  await mpage.getByRole('heading',{name:'Talent dashboard'}).waitFor();
  await shot('mobile-dashboard', mpage);
  await mpage.close();

  assert.deepEqual(errors,[]);
  console.log('PASS: homepage browser test — homepage, talent dashboard, learn, practice, compete, member portal, company dashboard, mobile homepage + dashboard all render; compact strip is 3 items; Community page/links/copy removed and /community shows Page not found; no uncaught errors.');
}catch(e){console.error(e);process.exitCode=1}finally{await browser?.close();server.kill('SIGTERM');if(server.exitCode===null)await new Promise(r=>server.once('exit',r));rmSync(temp,{recursive:true,force:true})}
