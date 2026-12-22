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

// Feed: exactly the original post URL and source-stated eligibility, no profile
// or expired results, no invented public listings, no other user's records.
let f=ok(await api("feed",undefined,""));assert.equal(f.posts.length,0);assert.equal(f.limit,5);assert.equal(f.window_days,14);assert.equal(f.live_connection,false);
const postFixture={action:"save",url:"https://www.linkedin.com/posts/fixture_hiring-sdr-activity-1111111111111111111-example?trk=foo",author:"Test-only fixture",headline:"Fixture Recruiter",company:"Fixture Co",title:"SDR",brief:"Test fixture hiring announcement",posted_at:Date.now()-3600000,precision:"time",track:"sdr",india:"yes",mode:"hybrid",location:"Bengaluru, India",reviewed:true};
assert.equal((await api("feed/post",postFixture,"")).status,401);
for(const bad of ["https://www.linkedin.com/in/fixture", "https://www.linkedin.com/jobs/view/123", "https://linkedin.com.evil.org/posts/fixture-hiring-activity-123","https://example.org/posts/abc-activity-123"])assert.equal((await api("feed/post",{...postFixture,url:bad},"owner")).status,400);
assert.equal((await api("feed/post",{...postFixture,posted_at:Date.now()-15*86400000},"owner")).status,400);
assert.equal((await api("feed/post",{...postFixture,posted_at:Date.now()+86400000},"owner")).status,400);
assert.equal((await api("feed/post",{...postFixture,reviewed:false},"owner")).status,400);
f=ok(await api("feed/post",postFixture,"owner"));assert.equal(f.posts.length,1);assert.equal(f.posts[0].india,"yes");assert.equal(f.posts[0].mode,"hybrid");assert.ok(!f.posts[0].url.includes("?"));assert.equal(f.posts[0].scope,"personal");
f=ok(await api("feed/post",{...postFixture,url:"https://linkedin.com/feed/update/urn:li:activity:1111111111111111111"},"owner"));assert.equal(f.posts.length,1);
for(let i=2;i<=8;i++)f=ok(await api("feed/post",{...postFixture,author:"Fixture "+i,url:"https://www.linkedin.com/feed/update/urn:li:activity:111111111111111111"+i,posted_at:Date.now()-i*3600000,india:"unknown",mode:"remote"},"owner"));
assert.equal(f.posts.length,5);assert.ok(f.posts.every((j,i)=>i===0||f.posts[i-1].posted_at>=j.posted_at));assert.equal(f.posts[1].india,"unknown");assert.equal(f.posts[1].mode,"remote");
assert.equal(ok(await api("feed",undefined,"another")).posts.length,0);assert.equal(ok(await api("feed",undefined,"")).posts.length,0);
f=ok(await api("feed/post",{action:"remove",url:postFixture.url},"owner"));assert.ok(!f.posts.some(x=>x.id==="1111111111111111111"));
assert.ok(first.fields.find(x=>x.key==="outreach").prompt.includes("verified business signal"));
assert.ok(source.catalog["gtm-10"].fields.find(x=>x.key==="safety").prompt.includes("false positives"));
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
console.log("PASS: recent social post validation, five-item limit, direct URL deduplication, explicit eligibility, private owner isolation and removal, standards-informed task prompts, trial tracking, normalized score display and segment-free catalog. No live LinkedIn connection.");

// Standards 2026.12: each level has a different operational desk and source data.
// Access and output checks go through the Worker instead of testing only catalog shape.
const labUser="lab-fixture";
let initial=ok(await api("practice/start",{challenge:"sdr-1"},labUser)).attempt;
const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(labUser))),x=>x.toString(16).padStart(2,"0")).join("");
const labPath="workspace/"+hash+".json",seed=JSON.parse(rows.get(labPath).body);
for(const tr of cat.tracks)for(let n=1;n<=9;n++)seed.attempts["pass-"+tr.id+n]={id:"pass-"+tr.id+n,challenge:tr.id+"-"+n,schema:2,status:"assessed",result:{passed:true},created:0};
rows.get(labPath).body=JSON.stringify(seed);
const queueTitles=new Set(), pipelineExpected=[
 ["Activate","Suppress","Exclude","Review","Nurture"],
 ["Priority","Route owner","Exclude","Review","Nurture"],
 ["Create","Suppress","Quarantine","Skip idempotently","Merge"],
 ["EMEA","Suppress","Retain owner","APAC","Americas"],
 ["Ask for next step","Suppress","Handoff","Referral","Continue cadence"],
 ["Escalate","Suppress","Retain owner","Reminder","Normal queue"],
 ["Ready","Suppress","Quarantine","Human review","Research"],
 ["Commit review","Remove","Booked","At risk","Pipeline"],
 ["Eligible for human-reviewed send","Suppress","Block address","Route owner","Verify"],
 ["Sync approved event","Suppress","Skip idempotently","Route owner","Human review"]
];
for(const c of Object.values(source.catalog)){
 const pub=cat.challenges[c.id];assert.ok(pub.lab_title&&pub.lab_kind);assert.equal(pub.lab,undefined);
 assert.ok(!queueTitles.has(c.lab.title));queueTitles.add(c.lab.title);
 const brief=ok(await api("practice/challenge?challenge="+c.id,undefined,labUser));
 assert.equal(brief.lab.hidden,undefined);assert.equal(brief.lab.correct_order,undefined);
 assert.ok(brief.lab.records.every(r=>r.correct===undefined&&r.reason===undefined));
 assert.ok(brief.checks.every(r=>r.expected===undefined&&r.reason===undefined));
 assert.equal(c.checks.filter(r=>r.key.startsWith("lab_")).reduce((x,r)=>x+r.max,0),15);
 const a=ok(await api("practice/start",{challenge:c.id},labUser)).attempt;
 assert.equal(a.standards,"revgtm-2026.12");
 const ans=Object.fromEntries(c.fields.map(f=>[f.key,String(c.checks.find(ch=>ch.key===f.key)?.expected??("Evidence for "+f.key))]));
 if(c.lab.kind==="queue"){
  const blank=ok(await api("practice/lab",{id:a.id,answers:{}},labUser)).output;
  assert.equal(blank.complete,false);
  const output=ok(await api("practice/lab",{id:a.id,answers:ans},labUser)).output;
  assert.equal(output.complete,true);assert.equal(output.rows.length,5);
  assert.deepEqual(output.rows.map(r=>r.action),c.lab.records.map(r=>c.lab.options.find(([id])=>id===r.correct)[1]));
  assert.equal((await api("practice/lab",{id:a.id,answers:{...ans,[c.lab.records[0].key]:"forged-action"}},labUser)).status,400);
 }else{
  c.lab.correct_order.forEach((v,i)=>ans["lab_rule_"+(i+1)]=v);
  ans.sql=source.sql_tasks[c.level-1][2];
  const output=ok(await api("practice/lab",{id:a.id,answers:ans},labUser)).output;
  assert.deepEqual(output.rows.map(r=>r.action),pipelineExpected[c.level-1]);
  assert.equal(output.rows.length,5);assert.ok(output.rows.every(r=>r.id.startsWith("V")));
  const duplicate={...ans,lab_rule_2:ans.lab_rule_1};
  assert.equal((await api("practice/lab",{id:a.id,answers:duplicate},labUser)).status,400);
  assert.equal((await api("practice/lab",{id:a.id,answers:ans},"outsider")).status,404);
  const good=ok(await api("practice/submit",{id:a.id,answers:ans},labUser,"test-key")).attempt.result;
  assert.equal(good.total,100);assert.equal(good.passed,true);assert.ok(good.criteria.find(r=>r.id==="lab_workflow").passed);assert.equal(good.lab.rows.length,5);
  if(c.level===1){
   let bad=ok(await api("practice/start",{challenge:c.id},labUser)).attempt;
   const reordered={...ans,lab_rule_1:"r2",lab_rule_2:"r1"};
   const visible=ok(await api("practice/lab",{id:bad.id,answers:reordered},labUser)).output;
   assert.deepEqual(visible.rows.map(r=>r.action),pipelineExpected[0]);
   const result=ok(await api("practice/submit",{id:bad.id,answers:reordered},labUser,"test-key")).attempt.result;
   assert.equal(result.passed,false);
   assert.ok(result.criteria.find(r=>r.id==="lab_workflow").feedback.includes("withheld edge-case"));
  }
 }
}
assert.equal(queueTitles.size,62);
assert.ok(htmlSource.includes("Run workflow")&&htmlSource.includes("Export output CSV")&&htmlSource.includes("overflow:visible")&&htmlSource.includes("#1877F2"));
assert.equal(new Set(Object.values(source.catalog).filter(c=>c.track==="cs").map(c=>c.fields.find(f=>f.key==="adoption").prompt)).size,10);
assert.equal(new Set(Object.values(source.catalog).filter(c=>c.track==="ae").map(c=>c.fields.find(f=>f.key==="roi").prompt)).size,10);
assert.equal(new Set(Object.values(source.catalog).filter(c=>c.track==="cycle").map(c=>c.fields.find(f=>f.key==="roi").prompt)).size,10);
assert.equal(new Set(Object.values(source.catalog).filter(c=>c.track==="revops").map(c=>c.fields.find(f=>f.key==="calc").prompt)).size,10);
console.log("PASS: 62 unique operational workbenches, 52 independently validated queues, ten actual rule execution labs plus SQLite; visible/withheld data separation, unseen-case failure, generated output, invalid actions and cross-account isolation; all numeric packets vary by level.");
