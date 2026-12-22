import assert from 'node:assert/strict';import {openLocalApplication} from './local/sqlite-adapter.mjs';import {createEmailVerification,consumeEmailVerification} from '../src/v1/identity-foundation.js';import * as A from '../src/v1/ai-gateway.js';
const app=openLocalApplication(':memory:'),env={APP_DB:app.APP_DB,CREDENTIAL_MASTER_KEY:'a'.repeat(64)};
try{const login=async email=>consumeEmailVerification(env,(await createEmailVerification(env,email)).deliveryToken),u=await login('first@example.invalid'),v=await login('second@example.invalid');const secret='synthetic-local-test-key';await assert.rejects(()=>A.connectKey(env,u.session,'groq',secret),/not approved/);const checks={individualFree:true,commercialBYOK:true,realUse:true,processingAllowed:true,limitsVerified:true,billingPrevention:true,qualityVerified:true};
 app.db.prepare("UPDATE ai_provider_approvals SET status='approved',verification=?,verified_at=? WHERE provider='groq'").run(JSON.stringify(checks),Date.now());
 app.db.prepare("INSERT INTO ai_configurations VALUES('test','groq','synthetic-local-model','practice_evaluation',1,0,1,10000,100,2,40000,2,1)").run();
 env.AI_ACCOUNT_VERIFIER={verify:async()=>({zeroCharge:true,billingDisabled:true,expiresAt:Date.now()+86400000})};
 env.AI_ADAPTERS={groq:{mode:'local-test-adapter',complete:async({key})=>{assert.equal(key,secret);return {text:'local test only',usage:{input:8,output:4}}}}};
 await A.connectKey(env,u.session,'groq',secret);assert.ok(!JSON.stringify(app.db.prepare('SELECT * FROM ai_credentials').all()).includes(secret));assert.ok(!JSON.stringify(await A.aiSettings(env,u.session)).includes(secret));assert.equal((await A.aiSettings(env,v.session)).credentials.length,0);
 const req={userId:u.user.id,workload:'practice_evaluation',messages:[{role:'user',content:'Test request'}]};
 await assert.rejects(()=>A.gatewayRequest(env,{...req,userId:v.user.id}));
 const result=await A.gatewayRequest(env,req);assert.equal(result.provenance.adapter,'local-test-adapter');assert.equal(result.provenance.usage.input,8);
 await A.gatewayRequest(env,req);await assert.rejects(()=>A.gatewayRequest(env,req),/quota exhausted/);
 await assert.rejects(()=>A.gatewayRequest(env,{...req,workload:'official_evaluation'}),/fixed calibrated/);await A.disconnectKey(env,u.session,'groq');assert.equal((await A.aiSettings(env,u.session)).credentials.length,0);
 console.log('PASS: unapproved provider denial, encrypted per-user key, test-only adapter, rate/usage caps, telemetry, no paid fallback, fixed official gate, disconnect');
}finally{app.db.close()}
