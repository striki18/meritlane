import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from '../worker/index.js';
const source=JSON.parse(readFileSync(new URL('../src/catalog.json',import.meta.url),'utf8'));
const db=new DatabaseSync(':memory:');
const DB={prepare(sql){return {async raw(){const p=db.prepare(sql);p.setReturnArrays(true);const v=p.all();return [p.columns().map(x=>x.name),...v]}}}};
const rows=new Map();let etag=0;
const BUCKET={async get(path){const o=rows.get(path);return o?{etag:o.etag,json:async()=>JSON.parse(o.body)}:null},async put(path,body,opts){const prev=rows.get(path);if(opts?.onlyIf?.etagMatches&&prev?.etag!==opts.onlyIf.etagMatches)return null;if(opts?.onlyIf?.etagDoesNotMatch==='*'&&prev)return null;const v={etag:String(++etag),body};rows.set(path,v);return {etag:v.etag}}};
const env={DB,BUCKET};
async function api(path,data,user='owner',key=''){
 const headers={'oai-authenticated-user-id':user,'content-type':'application/json',...(key?{'x-meritlane-key':key}:{})};
 const res=await worker.fetch(new Request('https://meritlane.example/api/'+path,{method:data===undefined?'GET':'POST',headers,body:data===undefined?undefined:JSON.stringify(data)}),env);
 const json=await res.json();return {status:res.status,data:json};
}
assert.equal((await worker.fetch(new Request('https://meritlane.example/api/practice'),env)).status,401);
assert.equal((await api('status')).data.configured,false);
assert.equal((await api('practice/catalog')).data.challenges['gtm-1'].checks[0].expected,undefined);
assert.equal((await api('practice/start',{challenge:'gtm-2'})).status,400);
let r=await api('practice/start',{challenge:'gtm-1'});assert.equal(r.status,200);
const a=r.data.attempt;
assert.equal((await api('practice','', 'another')).status,400);
assert.equal((await api('practice',undefined,'another')).data.attempts.length,0);
assert.equal((await api('practice/save',{id:a.id,answers:{sql:'SELECT 1'}},'another')).status,404);
for(let n=1;n<=10;n++){
 // Execute SQL reference through the actual SQLite fixture path for every level.
 // In the test adapter, advance progression by pre-seeding only the test workspace;
 // no path to this seeded state is exposed by the deployed API.
 if(n>1){const key=[...rows.keys()][0],obj=rows.get(key),state=JSON.parse(obj.body);state.attempts['test-'+(n-1)]={id:'test-'+(n-1),challenge:'gtm-'+(n-1),status:'assessed',result:{passed:true},created:0};obj.body=JSON.stringify(state)}
 let s=n===1?{data:{attempt:a}}:await api('practice/start',{challenge:'gtm-'+n});
 const q=source.sql_tasks[n-1][2];
 const x=await api('practice/sql',{id:s.data.attempt.id,sql:q});
 assert.equal(x.status,200,JSON.stringify(x.data));assert.ok(Array.isArray(x.data.rows));
}
assert.equal((await api('practice/sql',{id:a.id,sql:'DELETE FROM leads'})).status,400);
assert.equal((await api('practice/sql',{id:a.id,sql:'SELECT * FROM leads; DROP TABLE accounts'})).status,400);
assert.equal((await api('practice/save',{id:a.id,answers:{sql:'SELECT 1',workflow:'A careful workflow',safety:'A validated safety check'}})).status,200);
let mockCalls=0;
globalThis.fetch=async(url,opts)=>{
 assert.equal(url,'https://integrate.api.nvidia.com/v1/chat/completions');
 assert.equal(opts.headers.Authorization,'Bearer test-key');mockCalls++;
 let b=JSON.parse(opts.body),content;
 const last=b.messages.at(-1).content;
 if(last==='Reply only with READY.')content='READY';
 else if(b.messages[0].content.includes('work-sample evaluator')){
  const c=source.catalog['content-1'];
  const input=JSON.parse(last);
  content=JSON.stringify({criteria:c.rubric.map(r=>({id:r.id,points:r.max,evidence:input.deliverables[r.source],feedback:'A test-only mock demonstrating evidence validation.'})),summary:'Test only.',practice:'Test only.'});
 }else content='I am a test-only simulated prospect reply.';
 return Response.json({choices:[{message:{content}}]});
};
assert.equal((await api('key/check',{},'owner','test-key')).status,200);
let work=(await api('practice/start',{challenge:'content-1'})).data.attempt;
const answers=Object.fromEntries(source.catalog['content-1'].fields.map(f=>[f.key,'Test evidence '+f.key]));
let scored=await api('practice/submit',{id:work.id,answers},'owner','test-key');assert.equal(scored.status,200,JSON.stringify(scored.data));assert.equal(scored.data.attempt.result.total,100);assert.equal(scored.data.progress.content,2);
const campaign=(await api('practice/start',{challenge:'gushwork-sdr'})).data.attempt;
let call=(await api('calls/start',{campaign:11,practice_id:campaign.id,consent:true},'owner','test-key')).data.call;
for(let n=0;n<3;n++)call=(await api('calls/turn',{id:call.id,recognized_text:'My mock voice turn '+n},'owner','test-key')).data.call;
assert.equal((await api('calls/end',{id:call.id},'owner','test-key')).data.call.status,'ended');
assert.equal((await api('practice/delete',{id:campaign.id})).status,200);
assert.equal((await api('calls')).data.calls.length,0);
assert.ok(mockCalls>=6);
const html=await worker.fetch(new Request('https://meritlane.example/'),env);assert.equal(html.status,200);assert.ok((await html.text()).includes('Practice & Assess'));
console.log('PASS: hosted API auth/isolation, persistent draft, 10 actual SQLite queries, SQL restrictions, mocked NVIDIA assessment and progression, linked voice workflow and deletion.');
