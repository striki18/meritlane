import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync,readdirSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import {openLocalApplication,sqliteAdapter} from './local/sqlite-adapter.mjs';
import {recoveryDrill} from './local/recovery-drill.mjs';
import {readPortfolio} from '../src/v1/portfolio.js';
const temp=mkdtempSync(join(tmpdir(),'meritlane-integration-')),port=18789,origin='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['scripts/local/server.mjs'],{env:{...process.env,MERITLANE_LOCAL_DATA:temp,PORT:String(port)},stdio:['ignore','pipe','pipe']});
try{
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('startup timeout')),10000);server.stdout.on('data',d=>{if(String(d).includes('Local development only')){clearTimeout(timer);resolve()}});server.on('exit',c=>reject(Error('server exited '+c)))});
 async function req(path,body,cookie=''){const r=await fetch(origin+'/v1/api/'+path,{method:body===undefined?'GET':'POST',headers:{cookie,origin,'content-type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')}}
 async function login(email){const result=await req('auth/request',{email});assert.equal(result.status,200);assert.ok(!result.data.deliveryToken);const mail=readdirSync(join(temp,'mail')).map(f=>JSON.parse(readFileSync(join(temp,'mail',f)))).find(m=>m.email===email);const r=await req('auth/verify',{token:mail.deliveryToken});assert.equal(r.status,200);return {user:r.data.user,cookie:r.cookie.split(';')[0]}}
 const a=await login('candidate@example.invalid'),b=await login('company@example.invalid'),c=await login('outsider@example.invalid');
 async function call(w,path,body){const r=await req(path,body,w.cookie);assert.ok(r.status>=200&&r.status<300,path+': '+JSON.stringify(r.data));return r.data}
 const org=await call(b,'organizations',{legal_name:'Fixture',display_name:'Fixture',domain:'fixture.example.invalid',country:'Test',business_details:'Synthetic'}); const fixture=openLocalApplication(join(temp,'application.sqlite'));fixture.db.prepare("UPDATE organizations SET verification_state='verified' WHERE id=?").run(org.id);fixture.db.close();
 assert.equal((await req('organizations/'+org.id,undefined,c.cookie)).status,400);
 const learning=await call(a,'learn/submit',{module:'tool:apollo',answer:'a'});assert.equal(learning.score,10);
 const work=await call(a,'work',{title:'Prospecting practice',kind:'learning',sourceType:'learning',sourceId:learning.evidenceId});
 const sample=await call(a,'work',{title:'Sequence',kind:'document',content:'Initial research'});
 const publication={action:'publish',byline:'SDR',consent:'public-samples-v1',items:[{title:'Sequence',versionId:sample.versionId}]};
 assert.ok((await req('portfolio',publication,c.cookie)).status>=400);
 assert.ok((await req('portfolio',{...publication,consent:''},a.cookie)).status>=400);
 assert.ok((await req('portfolio',{...publication,items:[{title:'Prospecting practice',versionId:work.versionId}]},a.cookie)).status>=400);
 const old=await call(a,'portfolio',publication);
 const current=await call(a,'portfolio',publication);
 assert.equal((await req('portfolio/view',old)).status,404);
 assert.equal((await req('portfolio/view',current)).data.items[0].content,'Initial research');
 assert.deepEqual((await call(a,'portfolio')).samples,[{title:'Sequence',version:1}]);
 await recoveryDrill(temp,async db=>{
   const env={APP_DB:sqliteAdapter(db)};
   assert.equal(await readPortfolio(env,old.token),null);
   assert.equal((await readPortfolio(env,current.token)).items[0].content,'Initial research');
 });
 await call(a,'portfolio',{action:'revoke'});
 await recoveryDrill(temp,async db=>{
   assert.equal(await readPortfolio({APP_DB:sqliteAdapter(db)},current.token),null);
 });
 const replacement=await call(a,'portfolio',publication);
 await call(a,'work/'+sample.id+'/delete',{});
 assert.equal((await req('portfolio/view',replacement)).status,404);
 const profile=await call(a,'profile',{headline:'SDR candidate',interests:['SDR'],discoverable:true});
 assert.equal((await call(b,'hiring/'+org.id+'/discover')).length,1);
 assert.equal((await call(b,'hiring/'+org.id+'/evidence?candidate='+encodeURIComponent(profile.pseudonym))).length,0);
 const sh=await call(a,'work/'+work.id+'/share',{orgId:org.id,versionId:work.versionId,consentVersion:'test-v1'});
 assert.equal((await call(b,'hiring/'+org.id+'/evidence?candidate='+encodeURIComponent(profile.pseudonym))).length,1);
 const intro=await call(b,'hiring/'+org.id+'/intro',{candidate:profile.pseudonym,message:'Discuss your skills?'});
 assert.equal((await call(b,'hiring/'+org.id+'/intro?id='+intro.id)).email,null);
 await call(a,'intros',{id:intro.id,accept:true});assert.equal((await call(b,'hiring/'+org.id+'/intro?id='+intro.id)).email,a.user.email);
 const reqn=await call(b,'hiring/'+org.id+'/requisition',{title:'GTM',description:'Test role'});
 const application=await call(b,'hiring/'+org.id+'/application',{requisition:reqn.id,intro:intro.id});
 await call(b,'hiring/'+org.id+'/stage',{id:application.id,stage:'assessment',note:'Test invitation'});
 const test=await call(b,'organizations/'+org.id+'/assessment',{title:'Synthetic math test',track:'gtm',level:1,brief:{tasks:[{id:'q',instruction:'2+2'}]},spec:{minutes:10,personas:[]},rubric:{pass:8,dimensions:[{id:'q',competency:'Arithmetic',anchor:'Correct',method:'numeric',task:'q',expected:4,weight:1}]},fixtures:{}});
 await call(b,'organizations/'+org.id+'/assessment/test',{id:test.id});const inv=await call(b,'organizations/'+org.id+'/assessment/invite',{id:test.id,email:a.user.email});
 await call(a,'invitations/assessments',{id:inv.id});const attempt=await call(a,'attempts',{scenario:test.scenario,idempotencyKey:'integration-v1'});const receipt=await call(a,'attempts/'+attempt.attempt.id+'/submit',{answers:{q:4}});const result=await call(a,'attempts/'+attempt.attempt.id+'/evaluate',{});assert.equal(result.score,10);
 await call(a,'work',{title:'Assessment evidence',kind:'assessment',sourceType:'assessment',sourceId:receipt.id});assert.equal((await call(a,'progress')).assessments.length,1);
 const competition=await call(b,'competition-admin/'+org.id+'/create',{title:'Test contest',visibility:'public',brief:{instructions:'Synthetic challenge',rules:'One submission',ipTerms:'Retain IP'},registrationDeadline:Date.now()+60000,submissionDeadline:Date.now()+120000});await call(b,'competition-admin/'+org.id+'/activate',{id:competition.id});const reg=await call(a,'competitions/register',{id:competition.id});await call(a,'competitions/submit',{registrationId:reg.id,artifact:'Synthetic work'});
 await call(a,'work/revoke',{id:sh.id});assert.equal((await call(b,'hiring/'+org.id+'/evidence?candidate='+encodeURIComponent(profile.pseudonym))).length,0);assert.equal((await req('campaigns',undefined,c.cookie)).status,404);assert.equal((await call(a,'notifications')).length,1);
 console.log('PASS: real HTTP server across distinct sessions: learning→work→profile/discovery→consented introduction→pipeline→formal invite→frozen assessment→My Work/progress; challenge registration/submission; no real outreach, hosted AI, email or payout.');
}finally{server.kill('SIGTERM');if(server.exitCode===null)await new Promise(r=>server.once('exit',r));rmSync(temp,{recursive:true,force:true})}
