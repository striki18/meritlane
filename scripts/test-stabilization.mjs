import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import worker from '../worker/index.js';
const source=JSON.parse(readFileSync(new URL('../src/catalog.json',import.meta.url),'utf8'));
const db=new DatabaseSync(':memory:');const DB={prepare(sql){return {async raw(){const p=db.prepare(sql);p.setReturnArrays(true);return [p.columns().map(x=>x.name),...p.all()]}}}};
const rows=new Map();let etag=0;
const BUCKET={async get(p){const o=rows.get(p);return o?{etag:o.etag,body:o.body,json:async()=>JSON.parse(o.body)}:null},async put(p,body,opts){const prev=rows.get(p);if(opts?.onlyIf?.etagMatches&&prev?.etag!==opts.onlyIf.etagMatches)return null;if(opts?.onlyIf?.etagDoesNotMatch==='*'&&prev)return null;const next={etag:String(++etag),body};rows.set(p,next);return {etag:next.etag}},async delete(p){rows.delete(p)}};
const env={DB,BUCKET,MERITLANE_PLATFORM_IDENTITY_SECRET:'fixture-only-signed-platform-identity-test-secret'};
const encode=new TextEncoder(),key=await crypto.subtle.importKey('raw',encode.encode(env.MERITLANE_PLATFORM_IDENTITY_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
async function api(path,data,user='owner',signed=true){const method=data===undefined?'GET':'POST',url='https://meritlane.example/api/'+path,headers={'content-type':'application/json','x-meritlane-key':'fixture-model-key'};if(user){headers['oai-authenticated-user-id']=user;if(signed){const t=String(Math.floor(Date.now()/1000));headers['x-meritlane-identity-time']=t;headers['x-meritlane-identity-signature']=Buffer.from(await crypto.subtle.sign('HMAC',key,encode.encode([user,t,method,url].join('\n')))).toString('hex')}}const r=await worker.fetch(new Request(url,{method,headers,body:data===undefined?undefined:JSON.stringify(data)}),env);return {status:r.status,data:r.headers.get('content-type')?.includes('application/json')?await r.json():await r.arrayBuffer()}}
const ok=r=>{assert.equal(r.status,200,JSON.stringify(r.data));return r.data};
const stateRecord=()=>[...rows.entries()].find(([p,o])=>p.startsWith('workspace/')&&JSON.parse(o.body).attempts&&Object.keys(JSON.parse(o.body).attempts).length);
function manipulate(fn){const [p,o]=stateRecord();const v=JSON.parse(o.body);fn(v);rows.set(p,{...o,body:JSON.stringify(v)})}
const fields=c=>Object.fromEntries(c.fields.map(f=>[f.key,String(c.checks.find(x=>x.key===f.key)?.expected??(f.kind==='choice'?f.options[0][0]:f.key==='sql'?'SELECT id FROM accounts':'Fixture evidence '+f.key))]));
let fail=false,practiceCalls=0,evalPayloads=[];globalThis.fetch=async(_url,opts)=>{const b=JSON.parse(opts.body),system=b.messages[0].content,last=b.messages.at(-1).content;let content;if(system.includes('work-sample evaluator')){practiceCalls++;evalPayloads.push(JSON.parse(last));if(fail)return new Response('',{status:502});const c=JSON.parse(system.split('Assignment: ').at(-1)),input=JSON.parse(last);content=JSON.stringify({criteria:c.rubric.map(r=>({id:r.id,points:r.max,evidence:input.deliverables[r.source],feedback:'Fixture evaluator feedback'})),summary:'Fixture only',practice:'Fixture coaching'})}else if(system.includes('Grade only the candidate')){const t=JSON.parse(last).transcript.find(x=>x.speaker==='candidate');content=JSON.stringify({criteria:source.criteria.map(([id,label,max])=>({id,points:t?max:0,evidence:t?.text||'',feedback:'Fixture only'})),summary:'Fixture only',practice:'Ask a question'})}else content='Fixture buyer response';return Response.json({choices:[{message:{content}}]})};
// Identity header spoof and ownership fail closed.
assert.equal((await api('practice',undefined,'owner',false)).status,403);
assert.equal((await api('market/offer',{},'owner')).status,403);
const c=source.catalog['sdr-1'],a=ok(await api('practice/start',{challenge:c.id})).attempt;assert.ok(a.case_version.hash);assert.equal(a.case_snapshot,undefined);
assert.equal((await api('practice/challenge?attempt='+a.id,undefined,'other')).status,404);
const publicCase=ok(await api('practice/challenge?attempt='+a.id));assert.equal(publicCase.personas[0].private,undefined);
const answers=fields(c);ok(await api('practice/save',{id:a.id,answers}));
let clip;const temp=mkdtempSync(join(tmpdir(),'meritlane-audio-'));
try{
 const formats=[['webm','libopus','audio/webm'],['ogg','libopus','audio/ogg'],['mp4','aac','audio/mp4']];
 const calls=[];
 const live=ok(await api('calls/start',{practice_id:a.id,persona_id:a.assigned[0],consent:true})).call;
 assert.equal((await api('calls/clip',{id:live.id,consent:true,mime:'audio/webm',base64:Buffer.from('This is plain text, not an audio recording.').toString('base64')})).status,415);
 for(let i=0;i<formats.length;i++){
  const [fmt,codec,mime]=formats[i],path=join(temp,'synthetic.'+fmt);const ff=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','sine=frequency=440:duration=0.5','-c:a',codec,path]);assert.equal(ff.status,0,ff.stderr?.toString());
  const x=i===0?live:ok(await api('calls/start',{practice_id:a.id,persona_id:a.assigned[1],consent:true})).call;
  const data={id:x.id,consent:true,mime,base64:readFileSync(path).toString('base64')};
  const r=ok(await api('calls/clip',data));assert.equal(r.recording.mime,mime);assert.ok(r.recording.duration_seconds>0);assert.equal(r.recording.hash.length,64);if(i===0)clip=r.recording.hash;
  assert.equal((await api('calls/clip',data,'other')).status,404);
  assert.equal((await api('calls/audio?id='+x.id,undefined,'other')).status,404);
  assert.equal((await api('calls/audio?id='+x.id)).status,200);
  assert.equal(ok(await api('calls/clip',data)).recording.hash,r.recording.hash);
  for(let n=0;n<c.call_min_turns;n++)ok(await api('calls/turn',{id:x.id,recognized_text:'Fixture utterance '+n}));
  const finalized=ok(await api('calls/end',{id:x.id})).call;assert.ok(finalized.assessment.evidence_receipt);assert.equal((await api('calls/clip',data)).status,409);calls.push(finalized.id);
 }
 // Freeze latest assigned conversations and retry exact same evidence after provider failure.
 fail=true;assert.equal((await api('practice/submit',{id:a.id,answers})).status,502);
 let saved=ok(await api('practice')).attempts.find(x=>x.id===a.id);assert.equal(saved.status,'evaluation_failed');const receipt=saved.submission.receipt;const frozenIds=saved.submission.calls.map(x=>x.id);assert.deepEqual(frozenIds,[calls[0],calls[2]]);assert.equal(saved.submission.calls[0].recording.hash,clip);assert.equal(saved.submission.calls[0].transcript[0].id.length,32);
 assert.equal((await api('practice/save',{id:a.id,answers:{...answers,outreach:'Tampered'}})).status,409);
 assert.equal((await api('practice/integrity',{id:a.id,paste:999,tab:999})).status,409);
 assert.equal((await api('calls/start',{practice_id:a.id,persona_id:a.assigned[0],consent:true})).status,409);
 assert.equal((await api('practice/submit',{id:a.id,answers:{...answers,outreach:'Tampered'}})).status,409);
 fail=false;saved=ok(await api('practice/submit',{id:a.id})).attempt;assert.equal(saved.status,'assessed');assert.equal(saved.submission.receipt,receipt);assert.deepEqual(saved.submission.calls.map(x=>x.id),frozenIds);assert.deepEqual(evalPayloads[0],evalPayloads[1]);
 const count=practiceCalls;assert.equal(ok(await api('practice/submit',{id:a.id})).attempt.submission.receipt,receipt);assert.equal(practiceCalls,count);
 assert.equal((await api('practice/save',{id:a.id,answers})).status,409);
 console.log('PASS: immutable, hash-bound submitted answers/call/recording evidence, exact retry, duplicate evaluation, spoof rejection, workspace scoping, three actual encoded audio containers, invalid audio, finalization lock, commercial safe defaults.');
 // Parent deadline and individual call deadline separately; reject all new evidence.
 for(const which of ['parent','call']){
  const work=ok(await api('practice/start',{challenge:c.id})).attempt;ok(await api('practice/save',{id:work.id,answers}));const call=ok(await api('calls/start',{practice_id:work.id,persona_id:work.assigned[0],consent:true})).call;
  manipulate(s=>{if(which==='parent')s.attempts[work.id].deadline=Date.now()/1000-5;else s.calls[call.id].deadline=Date.now()/1000-5});
  assert.equal((await api('calls/turn',{id:call.id,recognized_text:'Expired'})).status,409);
  assert.equal((await api('calls/clip',{id:call.id,consent:true,mime:'audio/webm',base64:'AAAA'})).status,409);
  assert.equal((await api('calls/end',{id:call.id})).status,409);
 }
 const expired=ok(await api('practice/start',{challenge:c.id})).attempt;ok(await api('practice/save',{id:expired.id,answers}));manipulate(s=>{s.attempts[expired.id].deadline=Date.now()/1000-5});assert.notEqual((await api('calls/start',{practice_id:expired.id,persona_id:expired.assigned[0],consent:true})).status,200);
 console.log('PASS: parent and call deadlines checked on start/turn/upload/finalization.');
}finally{rmSync(temp,{recursive:true,force:true})}
