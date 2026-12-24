import assert from 'node:assert/strict';import {openLocalApplication} from './local/sqlite-adapter.mjs';import {createEmailVerification,consumeEmailVerification} from '../src/v1/identity-foundation.js';import * as A from '../src/v1/ai-gateway.js';
import {localAPI} from '../src/v1/local-api.js';
import {industryFeed,requireEvidence} from '../src/v1/industry.js';
const app=openLocalApplication(':memory:'),env={APP_DB:app.APP_DB,CREDENTIAL_MASTER_KEY:'a'.repeat(64)};
try{const login=async email=>consumeEmailVerification(env,(await createEmailVerification(env,email)).deliveryToken),u=await login('first@example.invalid'),v=await login('second@example.invalid');const secret='synthetic-local-test-key';await assert.rejects(()=>A.connectKey(env,u.session,'groq',secret),/not approved/);const checks={individualFree:true,commercialBYOK:true,realUse:true,processingAllowed:true,limitsVerified:true,billingPrevention:true,qualityVerified:true};
 app.db.prepare("UPDATE ai_provider_approvals SET status='approved',verification=?,verified_at=? WHERE provider='groq'").run(JSON.stringify(checks),Date.now());
 app.db.prepare("INSERT INTO ai_configurations VALUES('test','groq','synthetic-local-model','practice_evaluation',1,0,1,10000,100,2,40000,2,1)").run();
 env.AI_ACCOUNT_VERIFIER={verify:async()=>({zeroCharge:true,billingDisabled:true,expiresAt:Date.now()+86400000})};
 env.AI_ADAPTERS={groq:{mode:'local-test-adapter',complete:async({key})=>{assert.equal(key,secret);return {text:'local test only',reportedModel:'fixture-v1',usage:{input:8,output:4}}}}};
 await A.connectKey(env,u.session,'groq',secret);assert.ok(!JSON.stringify(app.db.prepare('SELECT * FROM ai_credentials').all()).includes(secret));assert.ok(!JSON.stringify(await A.aiSettings(env,u.session)).includes(secret));assert.equal((await A.aiSettings(env,v.session)).credentials.length,0);
 const req={userId:u.user.id,workload:'practice_evaluation',messages:[{role:'user',content:'Test request'}]};
 await assert.rejects(()=>A.gatewayRequest(env,{...req,userId:v.user.id}));
 const result=await A.gatewayRequest(env,req);assert.equal(result.provenance.adapter,'local-test-adapter');assert.equal(result.provenance.usage.input,8);
 await A.gatewayRequest(env,req);await assert.rejects(()=>A.gatewayRequest(env,req),/quota exhausted/);
 await assert.rejects(()=>A.gatewayRequest(env,{...req,workload:'official_evaluation'}),/fixed calibrated/);await A.disconnectKey(env,u.session,'groq');assert.equal((await A.aiSettings(env,u.session)).credentials.length,0);
 const get=(session,path)=>localAPI(env,new Request('https://example.invalid/v1/api/'+path,{headers:{cookie:'ml_local_session='+session}}));
 for(const path of ['admin/meter','admin/meter?format=csv','admin/library','ai/estimate']){
   for(const session of ['',u.session])assert.equal((await get(session,path)).status,403);
 }
 const settings=await (await get(u.session,'ai')).json();
 assert.equal(settings.notice,'success');
 assert.doesNotMatch(JSON.stringify(settings),/tokens|latency|usage|synthetic-local-model/);
 app.db.prepare('INSERT INTO platform_admins VALUES(?,1)').run(v.user.id);
 const rows=(await (await get(v.session,'admin/meter')).json()).rows;
 assert.equal(rows.length,2);
 assert.equal(rows[0].model,'synthetic-local-model');
 assert.equal(rows[0].total_tokens,12);
 assert.equal(rows[0].retries,0);
 assert.equal(rows[0].tokens_day,40000);
 const csv=await (await get(v.session,'admin/meter?format=csv')).text();
 assert.ok(csv.includes('"groq","synthetic-local-model","fixture-v1","8","4","12"'));
 assert.doesNotMatch(csv,/synthetic-local-test-key|Test request|example.invalid/);
 const library=await (await get(v.session,'admin/library')).json();
 assert.equal(new Set(library.map(s=>s.stream)).size,4);
 assert.equal((await get('','industry?track=sdr')).status,401);
 for(const track of ['sdr','gtm']){
   const feed=await (await get(u.session,'industry?track='+track)).json();
   assert.equal(feed.recommended.length,5);
   assert.equal(industryFeed(track,1).recommended.length,3);
   const all=industryFeed(track,30).recommended;
   assert.equal(all.length,track==='sdr'?8:5);
   assert.equal(new Set(all.map(c=>c.url+c.start)).size,all.length);
   assert.ok(all.every(c=>c.end-c.start>=60&&c.end-c.start<=90&&c.url.startsWith('https://')));
   assert.ok(feed.pulse.every(c=>c.track===track&&c.fact&&c.action&&c.date&&c.url));
 }
 for(const sourceIds of [['calls'],['calls','calls'],['calls','clay'],['calls','unknown']]){
   assert.throws(()=>requireEvidence('sdr',{sourceIds,reason:'test'}));
 }
 console.log('PASS industry tracks, corroboration, admin usage, CSV, candidate redaction');
 console.log('PASS: unapproved provider denial, encrypted per-user key, test-only adapter, rate/usage caps, telemetry, no paid fallback, fixed official gate, disconnect');
}finally{app.db.close()}
