import assert from 'node:assert/strict';
import {openLocalApplication} from './local/sqlite-adapter.mjs';
import {runIsolatedSQL} from './local/sql-exercise.mjs';
import {createEmailVerification,consumeEmailVerification} from '../src/v1/identity-foundation.js';
import * as E from '../src/v1/assessment-engine.js';
const app=openLocalApplication(':memory:');
const env={APP_DB:app.APP_DB,SQL:{run:runIsolatedSQL},BUYER:{respond:async ({turns,utterance})=>({text:'Test buyer response to '+utterance+' / '+turns.length,provenance:{provider:'test-adapter',model:'synthetic-test',version:'1'}})},EVALUATOR:{evaluate:async({rubric,evidence})=>({dimensions:rubric.map(d=>({id:d.id,score:8,confidence:.9,citations:['turn:'+evidence.calls[0].turns[0].id],reason:'Synthetic evaluator contract test; not a calibrated evaluation'})),provenance:{provider:'test-adapter',model:'synthetic-test',version:'1'}})}};
const login=async email=>consumeEmailVerification(env,(await createEmailVerification(env,email)).deliveryToken);
try {
 const a=await login('a@example.invalid'),b=await login('b@example.invalid');
 const schema=[{name:'leads',columns:[{name:'id',type:'INTEGER'}]}];
 const input={templateId:'test-sdr',track:'sdr',level:1,title:'Synthetic test only',version:1,visibility:'practice',brief:{tasks:[{id:'math',instruction:'Compute conversion rate.'},{id:'sql',instruction:'Count eligible leads.'}]},spec:{minutes:20,retry:{allowed:true,limit:1},personas:Array.from({length:2},(_,i)=>({id:'p'+i,public:'Fixture persona '+i,private:'Private test context '+i,variants:['Variant A '+i,'Variant B '+i]}))},rubric:{pass:7,dimensions:E.SDR_COMPETENCIES.map((c,i)=>({id:'d'+i,competency:c,weight:1,anchor:'Contract test anchor',method:i===0?'numeric':i===1?'sql':'qualitative',task:i===0?'math':i===1?'sql':undefined,expected:i===0?20:undefined}))},fixtures:{sql:[{schema,rows:{leads:[[1],[2]]},expected:[{n:2}]},{schema,rows:{leads:[[3],[4],[5]]},expected:[{n:3}]}]}};
 const v=await E.publishVersion(env,input);const formal=await E.publishVersion(env,{...input,templateId:'test-private',visibility:'formal'});assert.equal((await E.listPracticeVersions(env)).length,1);await assert.rejects(()=>E.beginAttempt(env,a.session,formal.scenario,'unauthorized'));
 const at=await E.beginAttempt(env,a.session,v.scenario,'first'),id=at.attempt.id;assert.equal((await E.beginAttempt(env,a.session,v.scenario,'first')).attempt.id,id);await assert.rejects(()=>E.ownAttempt(env,b.session,id));assert.ok(!JSON.stringify(at).includes('Private test context'));
 await assert.rejects(()=>E.publishVersion(env,{...input,version:2,rubric:{...input.rubric,pass:9},review:{sourceIds:['calls'],reason:'Only one source'}}),/independent evidence/);
 await E.publishVersion(env,{...input,version:2,review:{sourceIds:['sdrJob','kyle'],reason:'Synthetic revision test'},brief:{tasks:[{id:'different',instruction:'Another task'}]},rubric:{pass:10,dimensions:input.rubric.dimensions.map(d=>({...d,method:'qualitative'}))}});
 assert.equal((await E.ownAttempt(env,a.session,id)).brief.tasks[0].id,'math');assert.throws(()=>app.db.prepare('UPDATE scenario_versions SET version=9').run());
 const answers={math:20,sql:'SELECT count(*) AS n FROM leads'};await assert.rejects(()=>E.submitAttempt(env,a.session,id,answers),/mandatory/i);
 for(const c of at.calls){await E.startCall(env,a.session,id,c.id);await assert.rejects(()=>E.finishCall(env,a.session,id,c.id));for(let i=0;i<6;i++)await E.addCallTurn(env,a.session,id,c.id,'Synthetic test utterance '+i);await E.finishCall(env,a.session,id,c.id);await assert.rejects(()=>E.addCallTurn(env,a.session,id,c.id,'Late'))}
 const receipt=await E.submitAttempt(env,a.session,id,answers);assert.equal((await E.submitAttempt(env,a.session,id,answers)).id,receipt.id);await assert.rejects(()=>E.submitAttempt(env,a.session,id,{...answers,math:0}));assert.throws(()=>app.db.exec('DELETE FROM submissions'));
 const delayed=await E.evaluateSubmission({...env,SQL:{run:async()=>{throw Error('SQL worker startup timed out')}}},a.session,id);
 assert.equal(delayed.status,'pending');
 assert.equal(delayed.score,null);
 assert.equal(app.db.prepare('SELECT count(*) n FROM results WHERE submission_id=?').get(receipt.id).n,0);
 const r=await E.evaluateSubmission(env,a.session,id);assert.equal(r.status,'pass');assert.ok(r.score>8);assert.equal(JSON.parse(r.outcome).status,'not_observed');assert.ok(JSON.parse(r.capability).every(d=>d.citations.length));assert.equal(JSON.parse(r.provenance)[0].provider,'test-adapter');
 const retry=await E.beginAttempt(env,a.session,v.scenario,'retry',id);assert.notEqual(retry.attempt.id,id);await assert.rejects(()=>E.submitAttempt(env,a.session,retry.attempt.id,answers));await assert.rejects(()=>E.beginAttempt(env,a.session,v.scenario,'retry2',id));
 const appeal=await E.openAppeal(env,a.session,r.id,'Review the original evidence');await assert.rejects(()=>E.reviewAppeal(env,b.session,appeal.id,{conflict:false,decision:'upheld',notes:'Independent review'}));app.db.prepare('INSERT INTO assessment_reviewers VALUES(?,1)').run(b.user.id);await assert.rejects(()=>E.reviewAppeal(env,b.session,appeal.id,{conflict:true,decision:'upheld',notes:'Conflict'}));await E.reviewAppeal(env,b.session,appeal.id,{conflict:false,decision:'upheld',notes:'Independent review'});assert.equal((await E.evaluateSubmission(env,a.session,id)).id,r.id);
 for(const sql of ['SELECT * FROM users','SELECT * FROM sqlite_master','SELECT load_extension(\'foo\')','WITH x AS (SELECT 1) DELETE FROM leads','ATTACH DATABASE \'/tmp/private\' AS p'])await assert.rejects(()=>runIsolatedSQL({schema,rows:{leads:[[1]]},sql}));
 const late=await E.beginAttempt(env,a.session,v.scenario,'late');app.db.prepare('UPDATE attempts SET deadline=? WHERE id=?').run(Date.now()-1,late.attempt.id);await assert.rejects(()=>E.startCall(env,a.session,late.attempt.id,late.calls[0].id));
 console.log('PASS: version immutability, formal isolation, owner isolation, mandatory personas and retries, deadlines, objective checks across separate subprocess fixtures, evidence and provenance, appeals. AI used a labelled test adapter; no live calibration.');
} finally{app.db.close()}
