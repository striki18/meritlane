import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from '../worker/index.js';
const source=JSON.parse(readFileSync(new URL('../src/catalog.json',import.meta.url),'utf8'));
const db=new DatabaseSync(':memory:');
const DB={prepare(sql){return {async raw(){const p=db.prepare(sql);p.setReturnArrays(true);return [p.columns().map(x=>x.name),...p.all()]}}}};
const rows=new Map();let etag=0;
const BUCKET={async get(path){const o=rows.get(path);return o?{etag:o.etag,json:async()=>JSON.parse(o.body),body:o.body}:null},async put(path,body,opts){const prev=rows.get(path);if(opts?.onlyIf?.etagMatches&&prev?.etag!==opts.onlyIf.etagMatches)return null;if(opts?.onlyIf?.etagDoesNotMatch==='*'&&prev)return null;const v={etag:String(++etag),body};rows.set(path,v);return {etag:v.etag}},async delete(path){rows.delete(path)}};
const env={DB,BUCKET};
async function api(path,data,user='owner',key=''){
 const headers={'oai-authenticated-user-id':user,'content-type':'application/json',...(key?{'x-meritlane-key':key}:{})};
 const res=await worker.fetch(new Request('https://meritlane.example/api/'+path,{method:data===undefined?'GET':'POST',headers,body:data===undefined?undefined:JSON.stringify(data)}),env);
 const json=await res.json();return {status:res.status,data:json};
}
const ok=r=>{assert.equal(r.status,200,JSON.stringify(r.data));return r.data};
assert.equal((await worker.fetch(new Request('https://meritlane.example/api/practice'),env)).status,401);
assert.equal(ok(await api('status')).configured,false);
let cat=ok(await api('practice/catalog'));
assert.equal(cat.tracks.length,6);assert.equal(Object.keys(cat.challenges).length,62);
assert.equal(cat.challenges['gtm-1'].checks,undefined);assert.equal(cat.challenges['sdr-9'].data,undefined);
assert.equal((await api('practice/challenge?challenge=sdr-9')).status,403);
assert.equal((await api('practice/start',{challenge:'gtm-2'})).status,400);
const first=ok(await api('practice/challenge?challenge=sdr-1'));
assert.equal(first.personas.length,10);assert.equal(first.personas[0].private,undefined);assert.equal(first.checks[0].expected,undefined);
assert.equal(first.required_calls,2);assert.equal(first.max_calls,4);
const a=ok(await api('practice/start',{challenge:'gtm-1'})).attempt;
assert.equal(ok(await api('practice',undefined,'another')).attempts.length,0);
assert.equal((await api('practice/save',{id:a.id,answers:{sql:'SELECT 1'}},'another')).status,404);
for(let n=1;n<=10;n++){
 if(n>1){const obj=[...rows.values()][0],state=JSON.parse(obj.body);state.attempts['test-'+(n-1)]={id:'test-'+(n-1),challenge:'gtm-'+(n-1),schema:2,status:'assessed',result:{passed:true},created:0};obj.body=JSON.stringify(state)}
 let s=n===1?a:ok(await api('practice/start',{challenge:'gtm-'+n})).attempt;
 const q=source.sql_tasks[n-1][2];assert.ok(Array.isArray(ok(await api('practice/sql',{id:s.id,sql:q})).rows));
}
assert.equal((await api('practice/sql',{id:a.id,sql:'DELETE FROM leads'})).status,400);
assert.equal((await api('practice/sql',{id:a.id,sql:'SELECT * FROM leads; DROP TABLE accounts'})).status,400);
const custom=ok(await api('custom/create',{title:'US SDR',company:'Example',jd:'Prospect US manufacturers and qualify new pipeline.'}));
assert.ok(custom.challenge.data.includes('CREATOR-SUPPLIED'));assert.ok(custom.challenge.data.includes('FICTIONAL CASE DATA'));
assert.equal((await api('practice/challenge?challenge='+custom.challenge.id,undefined,'another')).status,400);
let mockCalls=0;
globalThis.fetch=async(url,opts)=>{
 assert.equal(url,'https://integrate.api.nvidia.com/v1/chat/completions');assert.equal(opts.headers.Authorization,'Bearer test-key');mockCalls++;
 const b=JSON.parse(opts.body),last=b.messages.at(-1).content,system=b.messages[0].content;
 let content;
 if(last==='Reply only with READY.')content='READY';
 else if(system.includes('work-sample evaluator')){
 const c=JSON.parse(system.split('Assignment: ').at(-1)),input=JSON.parse(last);
 content=JSON.stringify({criteria:c.rubric.map(r=>({id:r.id,points:r.max,evidence:input.deliverables[r.source],feedback:'Test-only evidence validation'})),summary:'Mock score only',practice:'Mock practice only'});
 }else if(system.includes('Grade only the candidate')){
 const input=JSON.parse(last),t=input.transcript.find(x=>x.speaker==='candidate');
 content=JSON.stringify({criteria:source.criteria.map(([id,label,max])=>({id,points:t?max:0,evidence:t?.text||'',feedback:'Test-only call rubric'})),summary:'Mock only',practice:'Ask an additional question'});
 }else content='Test-only prospect response: we already have a vendor.';
 return Response.json({choices:[{message:{content}}]});
};
const post=async(path,data)=>ok(await api(path,data,'owner','test-key'));
await post('key/check',{});
const sdr=source.catalog['sdr-1'],work=(await post('practice/start',{challenge:sdr.id})).attempt;
assert.equal(new Set(work.assigned).size,2);
assert.equal((await api('practice/challenge?challenge=sdr-2')).status,403);
const answers=Object.fromEntries(sdr.fields.map(f=>[f.key,String(sdr.checks.find(ch=>ch.key===f.key)?.expected??('Actual test evidence '+f.key))]));
await post('practice/save',{id:work.id,answers});
let selected=work.assigned[0],call=(await post('calls/start',{practice_id:work.id,persona_id:selected,consent:true})).call;
assert.equal((await api('calls/start',{practice_id:work.id,persona_id:selected,consent:true},'owner','test-key')).status,400);
for(let n=0;n<3;n++)call=(await post('calls/turn',{id:call.id,recognized_text:'Mock spoken turn '+n})).call;
const early=(await post('calls/end',{id:call.id})).call;
assert.equal(early.assessment.passed,false);assert.equal(early.assessment.turns,3);
let changed={...answers,target:'Replaced after calling'};
let saved=(await post('practice/save',{id:work.id,answers:changed})).attempt;
assert.equal(saved.answers.target,answers.target);
for(const p of work.assigned){
 let c=(await post('calls/start',{practice_id:work.id,persona_id:p,consent:true})).call;
 for(let n=0;n<6;n++)c=(await post('calls/turn',{id:c.id,recognized_text:'Mock spoken evidence '+n})).call;
 c=(await post('calls/end',{id:c.id})).call;assert.equal(c.assessment.passed,true);if(p===selected)assert.equal(c.retry_of,early.id);
}
let scored=await post('practice/submit',{id:work.id,answers});
assert.equal(scored.attempt.result.total,100);assert.equal(scored.attempt.result.passed,true);assert.equal(scored.progress.sdr,2);
assert.equal(ok(await api('practice/challenge?challenge=sdr-2')).level,2);
assert.ok(mockCalls>20);
for(const c of Object.values(source.catalog)){assert.equal(c.checks.concat(c.rubric).reduce((n,x)=>n+x.max,0),100,c.id)}
const html=await worker.fetch(new Request('https://meritlane.example/'),env);assert.equal(html.status,200);assert.ok((await html.text()).includes('View sample scored report'));
console.log('PASS: authentication/isolation, 62 case teasers, private briefs, 10 actual SQLite levels, objective checks, custom test, two assigned personas, early-call failure, prep freeze, distinct 6-turn scores, coached retry and progression; NVIDIA mocked only.');

// Public marketplace views never expose owner identity or private submitted evidence.
// All transitions are checked in the Worker, not only by role-specific frontend controls.
const publisher='publisher',partner='partner',outsider='outsider';
const deadline=new Date(Date.now()+7*86400000).toISOString().slice(0,10);
const offerData={company:'Fixture Co',website:'https://example.com',title:'US manufacturing intro',product:'Test-only fixture offering',icp:'US operations leaders at 100–999 employee companies',criteria:'A consented intro to an operations leader with documented workflow need',exclusions:'Existing opportunities; fabricated evidence',kind:'qualified_lead',reward:100,slots:1,deadline,acknowledge:true};
let market=ok(await api('market/offer',offerData,publisher)),offer=market.mine[0];assert.equal(offer.reward_cents,10000);assert.equal(offer.owner,undefined);
assert.equal(ok(await api('market',undefined,outsider)).offers.length,1);
assert.equal(ok(await api('market',undefined,outsider)).mine.length,0);
assert.equal((await api('market/join',{offer_id:offer.id,acknowledge:true},publisher)).status,400);
assert.equal((await api('market/submit',{offer_id:offer.id,acknowledge:true},outsider)).status,403);
market=ok(await api('market/join',{offer_id:offer.id,acknowledge:true},partner));assert.equal(market.joins.length,1);
const info={offer_id:offer.id,account:'Fixture Buyer',domain:'fixture-buyer.example',role:'Operations director',reference:'Test fixture professional contact',evidence:'Test fixture documentation of fit and permission',next_step:'Test fixture meeting',acknowledge:true};
market=ok(await api('market/submit',info,partner));const lead=market.submissions[0];assert.equal(lead.status,'submitted');assert.equal(lead.participant,undefined);
assert.equal((await api('market/submit',info,partner)).status,400);
assert.equal(ok(await api('market',undefined,outsider)).submissions.length,0);
const publicResponse=await worker.fetch(new Request('https://meritlane.example/api/market'),env);assert.equal(publicResponse.status,200);assert.equal((await publicResponse.json()).submissions.length,0);
assert.equal((await api('market/review',{id:lead.id,decision:'approved',review:'Meets criteria'},outsider)).status,403);
market=ok(await api('market/review',{id:lead.id,decision:'approved',review:'Meets fixture criteria'},publisher));assert.equal(market.submissions[0].status,'approved');assert.equal(market.offers.length,0);
assert.equal((await api('market/confirm-payout',{id:lead.id},partner)).status,400);
market=ok(await api('market/record-payout',{id:lead.id,payout_reference:'Test reference only',acknowledge:true},publisher));assert.equal(market.submissions[0].status,'payout_reported');
assert.equal((await api('market/confirm-payout',{id:lead.id},publisher)).status,403);
market=ok(await api('market/confirm-payout',{id:lead.id},partner));assert.equal(market.submissions[0].status,'paid_confirmed');
assert.equal((await api('market/close',{offer_id:offer.id},outsider)).status,403);
console.log('PASS: marketplace post, join, duplicate prevention, private lead evidence, company-only approval and payout record, partner-only payment confirmation, reward-slot limit; no money transferred.');

// Feed reads public employer lists, respects cap, caches by day and prioritizes
// India-eligible opportunities without changing original listing locations.
let boardCalls=0;
globalThis.fetch=async(url)=>{
 boardCalls++;const u=new URL(url);
 if(u.hostname==="boards-api.greenhouse.io"){
  const board=u.pathname.split("/")[3],india=["devrev","energyexemplarllc"].includes(board);
  return Response.json({jobs:[{id:1,title:"Sales Development Representative",absolute_url:"https://job-boards.greenhouse.io/"+board+"/jobs/12345",location:{name:india?"Bangalore, India":"London, United Kingdom"},updated_at:new Date().toISOString(),content:"Run outbound prospecting, qualify prospects and maintain CRM."},{id:2,title:"Software engineer",absolute_url:"https://job-boards.greenhouse.io/"+board+"/jobs/23456",location:{name:"Remote"}}]});
 }
 if(u.hostname==="api.lever.co")return Response.json([{text:"Business Development Representative",hostedUrl:"https://jobs.lever.co/drivetrain/test",categories:{location:"India"},createdAt:Date.now(),description:"Lead qualification"}]);
 if(u.hostname==="api.ashbyhq.com")return Response.json({jobs:[{title:"Account Executive",jobUrl:"https://jobs.ashbyhq.com/aleph/test",location:"Canada",publishedAt:new Date().toISOString(),descriptionPlain:"Run discovery and demos",isListed:true}]});
 throw new Error("Unexpected outbound fixture");
};
let f=ok(await api("feed",undefined,""));assert.equal(f.jobs.length,5);assert.ok(f.jobs.some(j=>/India/.test(j.loc)));assert.equal(new Set(f.jobs.map(j=>j.company)).size,5);assert.ok(f.jobs.every(j=>j.url.startsWith("https://")&&j.brief));
const fetchCount=boardCalls;assert.deepEqual(ok(await api("feed",undefined,"")),f);assert.equal(boardCalls,fetchCount);
const tdata={id:"apollo",action:"save",end_at:Date.now()+86400000,renewal:"yes",plan:"test only"};
const trials=ok(await api("tools/trials",tdata,"owner")).trials;
assert.equal(trials.apollo.status,"active");assert.equal(ok(await api("tools/trials",undefined,"another")).trials.apollo,undefined);
assert.equal((await api("tools/trials",{id:"apollo",action:"cancel",confirmed:false},"owner")).status,400);
assert.equal(ok(await api("tools/trials",{id:"apollo",action:"cancel",confirmed:true},"owner")).trials.apollo.status,"cancelled");
assert.equal(ok(await api("tools/trials",{id:"apollo",action:"remove"},"owner")).trials.apollo,undefined);
assert.equal((await api("tools/trials",tdata,"")).status,401);
assert.equal(cat.challenges['sdr-1'].segment_label,undefined);assert.equal(cat.challenges['sdr-6'].segment,undefined);
const {Script}=await import("node:vm");const htmlSource=readFileSync(new URL('../src/index.html',import.meta.url),'utf8');new Script(htmlSource.split('<script>')[1].split('</script>')[0]);
assert.ok(htmlSource.includes("See original post")&&htmlSource.includes("Tools in trial")&&htmlSource.includes("metric10(x.points,x.max)"));
console.log("PASS: daily feed maximum five distinct employers, India priority and daily cache, authenticated private trial deadline/save/cancel/remove, normalized score display and segment-free catalog; external job boards mocked.");
