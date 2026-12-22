import assert from 'node:assert/strict';
import {openLocalApplication} from './local/sqlite-adapter.mjs';
import {seedPractice} from './local/seed-practice.mjs';
import {runIsolatedSQL} from './local/sql-exercise.mjs';
import {createEmailVerification,consumeEmailVerification} from '../src/v1/identity-foundation.js';
import * as E from '../src/v1/assessment-engine.js';
const app=openLocalApplication(':memory:'),env={APP_DB:app.APP_DB,SQL:{run:runIsolatedSQL}};
try{
 await seedPractice(env);await seedPractice(env);
 const p=await E.listPracticeVersions(env);assert.equal(p.length,20);assert.ok(p.every(x=>['sdr','gtm'].includes(x.track)));
 const user=await consumeEmailVerification(env,(await createEmailVerification(env,'pilot@example.invalid')).deliveryToken);
 const g=p.find(x=>x.track==='gtm'),a=await E.beginAttempt(env,user.session,g.id,'gtm');assert.ok(a.brief.sqlSchema);assert.equal((await E.runTask(env,user.session,a.attempt.id,{kind:'sql',sql:'SELECT count(*) n FROM leads'})).rows[0].n,28);await assert.rejects(()=>E.runTask(env,user.session,a.attempt.id,{kind:'sql',sql:'SELECT * FROM users'}));
 await E.saveDraft(env,user.session,a.attempt.id,{sql:'SELECT id FROM leads'});assert.equal((await E.ownAttempt(env,user.session,a.attempt.id)).draft.sql,'SELECT id FROM leads');
 const s=await E.beginAttempt(env,user.session,p.find(x=>x.track==='sdr').id,'sdr');assert.equal(s.calls.length,2);assert.ok(s.brief.rubric.dimensions.length>=18);assert.ok(!JSON.stringify(s.brief.rubric).includes('"expected"'));
 env.BUYER={respond:async x=>({text:'Test only',provenance:{provider:'test'}})};
 let cid=s.calls[0].id;await E.startCall(env,user.session,s.attempt.id,cid);for(let i=0;i<6;i++)await E.addCallTurn(env,user.session,s.attempt.id,cid,'test '+i);await E.finishCall(env,user.session,s.attempt.id,cid);
 const retry=await E.retryCall(env,user.session,s.attempt.id,cid);assert.equal(retry.calls.length,3);await assert.rejects(()=>E.retryCall(env,user.session,s.attempt.id,cid));
 const base={templateId:'official-gtm',track:'gtm',level:1,title:'Test private',version:1,visibility:'formal',brief:{tasks:[{id:'q',instruction:'Provide a reason'}]},spec:{mode:'official',minutes:10,personas:[]},rubric:{pass:7,dimensions:[{id:'q',competency:'Reason',anchor:'Evidence',weight:1,method:'qualitative'}]},fixtures:{}};
 const o=await E.publishVersion(env,base),b=await E.beginAttempt(env,user.session,o.scenario,'official');await assert.rejects(()=>E.beginAttempt(env,user.session,o.scenario,'official2'));await E.submitAttempt(env,user.session,b.attempt.id,{q:'answer'});
 assert.equal((await E.evaluateSubmission(env,user.session,b.attempt.id)).status,'pending');assert.equal(app.db.prepare('SELECT state FROM attempts WHERE id=?').get(b.attempt.id).state,'submitted');await assert.rejects(()=>E.beginAttempt(env,user.session,o.scenario,'official3'));
 const d=await E.publishVersion(env,{...base,templateId:'daily-one',spec:{...base.spec,mode:'daily',utcDate:new Date().toISOString().slice(0,10)}});await E.beginAttempt(env,user.session,d.scenario,'daily-one');await assert.rejects(()=>E.beginAttempt(env,user.session,d.scenario,'daily-two'));
 console.log('PASS: all 20 practice cases, isolated SQL, draft persistence, two calls, controlled retry, hidden rubric values, official cooldown and pending evaluation, daily gate');
}finally{app.db.close()}
