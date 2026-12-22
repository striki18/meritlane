import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker,{weeklySQLSpec} from '../worker/index.js';
const source=JSON.parse(readFileSync(new URL('../src/catalog.json',import.meta.url),'utf8'));
const db=new DatabaseSync(':memory:');
const DB={prepare(sql){return {async raw(){const p=db.prepare(sql);p.setReturnArrays(true);return [p.columns().map(x=>x.name),...p.all()]}}}};
const rows=new Map();let etag=0;
const BUCKET={async get(path){const o=rows.get(path);return o?{etag:o.etag,json:async()=>JSON.parse(o.body),body:o.body}:null},async put(path,body,opts){const prev=rows.get(path);if(opts?.onlyIf?.etagMatches&&prev?.etag!==opts.onlyIf.etagMatches)return null;if(opts?.onlyIf?.etagDoesNotMatch==='*'&&prev)return null;const v={etag:String(++etag),body};rows.set(path,v);return {etag:v.etag}},async delete(path){rows.delete(path)}};
const env={DB,BUCKET,MERITLANE_PLATFORM_IDENTITY_SECRET:"test-only-in-memory-trusted-ingress-signing-secret",MERITLANE_ENVIRONMENT:"development",MERITLANE_ENABLE_COMMERCIAL_TESTS:"true"};
async function api(path,data,user='owner',key=''){
 const method=data===undefined?'GET':'POST',url='https://meritlane.example/api/'+path;
 const headers={'content-type':'application/json',...(key?{'x-meritlane-key':key}:{})};
 if(user){const timestamp=String(Math.floor(Date.now()/1000)),k=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.MERITLANE_PLATFORM_IDENTITY_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);const signature=Buffer.from(await crypto.subtle.sign('HMAC',k,new TextEncoder().encode([user,timestamp,method,url].join('\n')))).toString('hex');Object.assign(headers,{'oai-authenticated-user-id':user,'x-meritlane-identity-time':timestamp,'x-meritlane-identity-signature':signature})}
 const res=await worker.fetch(new Request(url,{method,headers,body:data===undefined?undefined:JSON.stringify(data)}),env);
 const json=await res.json();return {status:res.status,data:json};
}
const ok=r=>{assert.equal(r.status,200,JSON.stringify(r.data));return r.data};
assert.equal((await worker.fetch(new Request('https://meritlane.example/api/practice'),env)).status,200);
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
assert.equal((await api("feed/post",postFixture,"")).status,200);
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
assert.equal((await api("tools/trials",tdata,"")).status,200);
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

// Human vs AI: genuine generation path and blinded judge mocked only at the NVIDIA boundary.
const duelUser="duelist",gameSource=JSON.parse(readFileSync(new URL("../src/game-data.json",import.meta.url),"utf8"));
const gcat=ok(await api("game/catalog",undefined,""));assert.equal(gcat.cases.length,3);assert.ok(gcat.cases.every(c=>!c.records&&!c.math));
assert.equal((await api("game/start",{case_id:"rfq-sprint"},"")).status,200);
let started=ok(await api("game/start",{case_id:"rfq-sprint"},duelUser)),g=started.game,gc=started.case;
assert.equal(g.deadline-g.created,900);assert.equal(gc.records.length,8);assert.equal(gc.replies.length,4);assert.ok(gc.records.every(r=>r.expected===undefined));assert.ok(gc.math.every(m=>m.expected===undefined));
assert.equal((await api("game/match?id="+g.id,undefined,"outsider")).status,404);
const fixture=gameSource[0],guess={};
for(const r of gc.records)guess["q_"+r.id]=fixture.records.find(x=>x.account===r.account).expected;
for(const r of gc.replies)guess["r_"+r.id]=fixture.replies.find(x=>x.id===r.id).expected;
const [dials,connects,meetings,accepted,cost]=g.variant.numbers;
Object.assign(guess,{m_0:String(100*connects/dials),m_1:String(100*accepted/meetings),m_2:String(cost/accepted),email:"Test-only human email: estimator hire verified; may we review intake? <script>alert(1)</script>",response:"Test-only human response: no guarantee, how is quote intake measured?",handoff:"Test-only human handoff: process owner, budget unknown, Tuesday review."});
assert.equal((await api("game/save",{id:g.id,answers:{...guess,q_A1:"invalid"}},duelUser)).status,400);
assert.equal((await api("game/save",{id:g.id,answers:guess},"outsider")).status,404);
g=ok(await api("game/save",{id:g.id,answers:guess},duelUser)).game;assert.equal(g.human.email,guess.email);
assert.equal((await api("game/finish",{id:g.id,answers:guess},duelUser)).status,400);
assert.equal(ok(await api("game/match?id="+g.id,undefined,duelUser)).game.status,"draft");
let generation=0,judging=0,failFirst=true,receivedCase=null;
const priorFetch=globalThis.fetch;
globalThis.fetch=async(url,opts)=>{
 const b=JSON.parse(opts.body),system=b.messages[0].content,last=JSON.parse(b.messages.at(-1).content);
 let content;
 if(system.includes("AI competitor in a timed")){
  generation++;assert.equal(url,"https://integrate.api.nvidia.com/v1/chat/completions");assert.equal(opts.headers.Authorization,"Bearer test-key");
  assert.ok(last.records.every(r=>!Object.hasOwn(r,"expected")));assert.ok(last.math.every(r=>!Object.hasOwn(r,"expected")));receivedCase=last;
  if(failFirst){failFirst=false;return Response.json({choices:[{message:{content:"invalid"}}]})}
  const answer={...guess,q_A1:guess.q_A1==="research"?"activate":"research",email:"AI wrote a fixture email",response:"AI wrote a fixture response",handoff:"AI wrote a fixture handoff"};
  content=JSON.stringify(answer);
 }else if(system.includes("Blindly grade two anonymized")){
  judging++;assert.deepEqual(Object.keys(last.entries).sort(),["A","B"]);
  for(const v of Object.values(last.entries))assert.deepEqual(Object.keys(v).sort(),["email","handoff","response"]);
  content=JSON.stringify(Object.fromEntries(Object.entries(last.entries).map(([side,v])=>[side,{outreach:{score:v.email.startsWith("Test-only")?9:7,evidence:v.email,feedback:"Fixture evaluation, not a live AI score"},judgment:{score:v.response.startsWith("Test-only")?9:7,evidence:v.response,feedback:"Fixture evaluation"}}])));
 }else return priorFetch(url,opts);
 return Response.json({choices:[{message:{content}}]});
};
assert.equal((await api("game/finish",{id:g.id,answers:guess},duelUser,"test-key")).status,502);
const locked=ok(await api("game/match?id="+g.id,undefined,duelUser)).game;assert.equal(locked.status,"pending");assert.equal(locked.human.email,guess.email);assert.equal(locked.result,null);
assert.equal((await api("game/save",{id:g.id,answers:{...guess,email:"changed"}},duelUser)).status,400);
const duel=ok(await api("game/finish",{id:g.id,answers:{...guess,email:"changed"}},duelUser,"test-key")).game;
assert.deepEqual(receivedCase,gc);assert.equal(duel.human.email,guess.email);assert.equal(duel.result.human.score,9.6);assert.equal(duel.result.winner,"human");assert.equal(duel.result.human.metrics.length,5);
assert.ok(duel.result.ai.metrics.every(m=>m.score>=0&&m.score<=10));assert.equal(generation,2);assert.equal(judging,1);
assert.equal(ok(await api("game/finish",{id:g.id},duelUser,"test-key")).game.result.human.score,9.6);assert.equal(generation,2);
globalThis.fetch=priorFetch;
// Scored, opt-in proof only. Score-only proof excludes artifacts, then work proof
// explicitly exposes selected authored material while escaping markup and no user ID.
const pv=ok(await api("share/preview",{type:"game",id:g.id,include_artifact:false},duelUser)).preview;
assert.equal(pv.score,9.6);assert.equal(pv.artifact,undefined);assert.equal(pv.opponent,duel.result.ai.score);
assert.equal((await api("share/publish",{type:"game",id:g.id,consent:false},duelUser)).status,400);
assert.equal((await api("share/preview",{type:"game",id:g.id}, "outsider")).status,404);
let sh=ok(await api("share/publish",{type:"game",id:g.id,consent:true,include_artifact:false},duelUser)).share;
assert.equal(ok(await api("share",undefined,"outsider")).shares.length,0);
let response=await worker.fetch(new Request("https://meritlane.example"+sh.url),env);assert.equal(response.status,200);let markup=await response.text();
assert.ok(markup.includes("Human wins")&&markup.includes("9.6"));assert.ok(!markup.includes(guess.email)&&!markup.includes(duelUser)&&!markup.includes(g.id));
async function verifyCard(path,name){
 const res=await worker.fetch(new Request("https://meritlane.example"+path+"/card.png?download=1"),env);
 assert.equal(res.status,200);assert.equal(res.headers.get("content-type"),"image/png");assert.match(res.headers.get("content-disposition"),/attachment/);
 const b=Buffer.from(await res.arrayBuffer());assert.deepEqual([...b.subarray(0,8)],[137,80,78,71,13,10,26,10]);assert.equal(b.readUInt32BE(16),1200);assert.equal(b.readUInt32BE(20),627);
 if(process.env.MERITLANE_CARD_TEST_DIR)writeFileSync(process.env.MERITLANE_CARD_TEST_DIR+"/"+name+".png",b);
}
assert.ok(markup.includes('property="og:image" content="https://meritlane.example'+sh.url+'/card.png"'));
await verifyCard(sh.url,"game-card-test");
assert.equal((await worker.fetch(new Request("https://meritlane.example/sample-achievement.png"),env)).headers.get("content-type"),"image/png");
assert.equal((await worker.fetch(new Request("https://meritlane.example/proof/"+"0".repeat(32)+"/card.png"),env)).status,404);
assert.equal((await api("share/revoke",{id:sh.id},"outsider")).status,404);
ok(await api("share/revoke",{id:sh.id},duelUser));assert.equal((await worker.fetch(new Request("https://meritlane.example"+sh.url),env)).status,404);assert.equal((await worker.fetch(new Request("https://meritlane.example"+sh.url+"/card.png"),env)).status,404);
sh=ok(await api("share/publish",{type:"game",id:g.id,consent:true,include_artifact:true},duelUser)).share;
markup=await (await worker.fetch(new Request("https://meritlane.example"+sh.url),env)).text();
assert.ok(markup.includes("Test-only human email")&&markup.includes("&lt;script&gt;"));assert.ok(!markup.includes("<script>alert(1)</script>"));
ok(await api("game/delete",{id:g.id},duelUser));assert.equal((await worker.fetch(new Request("https://meritlane.example"+sh.url),env)).status,404);
for(const case_id of ["security-sprint","consulting-sprint"]){const a=ok(await api("game/start",{case_id},duelUser)).game;ok(await api("game/delete",{id:a.id},duelUser))}
assert.equal((await api("game/start",{case_id:"rfq-sprint"},duelUser)).status,429);
const gtmProof=ok(await api("practice",undefined,labUser)).attempts.find(a=>a.challenge==="gtm-1"&&a.result?.lab&&a.result.passed);
assert.ok(gtmProof);
const gp=ok(await api("share/publish",{type:"gtm",id:gtmProof.id,consent:true,include_artifact:true},labUser)).share;
markup=await (await worker.fetch(new Request("https://meritlane.example"+gp.url),env)).text();
assert.ok(markup.includes("SQL")&&markup.includes("Execution records")&&markup.includes("10.0"));await verifyCard(gp.url,"gtm-card-test");
await api("practice/delete",{id:gtmProof.id},labUser);assert.equal((await worker.fetch(new Request("https://meritlane.example"+gp.url),env)).status,404);assert.equal((await worker.fetch(new Request("https://meritlane.example"+gp.url+"/card.png"),env)).status,404);

// Native universal Feed: genuine publisher attestation, public original post,
// bounded feed, no workspace identifiers, owner-only retraction.
const hiringUser="recruiter-fixture",hiring={author:"Test-only recruiter",headline:"Talent acquisition fixture",company:"Fictional fixture",title:"SDR",track:"sdr",india:"yes",mode:"remote",location:"India",brief:"Test-only announcement for an SDR fixture role.",apply_url:"https://example.com/apply",attest:true};
assert.equal((await api("feed/publish",{...hiring,attest:false},"")).status,400);
assert.equal((await api("feed/publish",{...hiring,attest:false},hiringUser)).status,400);
assert.equal((await api("feed/publish",{...hiring,apply_url:"javascript:alert(1)"},hiringUser)).status,400);
const hf=ok(await api("feed/publish",hiring,hiringUser)),hp=hf.mine[0];
assert.equal(hp.owner,undefined);assert.equal(hp.scope,"native");assert.ok(hf.posts.some(p=>p.id===hp.id));
const pf=ok(await api("feed",undefined,""));assert.equal(pf.posts[0].id,hp.id);assert.equal(pf.mine.length,0);
assert.equal(ok(await api("feed",undefined,"other")).posts[0].id,hp.id);
response=await worker.fetch(new Request("https://meritlane.example"+hp.url),env);
assert.equal(response.status,200);markup=await response.text();assert.ok(markup.includes("self-reported")&&markup.includes("India eligible")&&markup.includes("Remote"));assert.ok(!markup.includes(hiringUser));
assert.equal((await api("feed/retract",{id:hp.id},"outsider")).status,403);
ok(await api("feed/retract",{id:hp.id},hiringUser));assert.equal((await worker.fetch(new Request("https://meritlane.example"+hp.url),env)).status,404);
assert.equal(ok(await api("feed",undefined,"")).posts.length,0);
assert.ok(htmlSource.includes('id="globalNav"')&&htmlSource.includes('id="mobileContext"')&&htmlSource.includes('["game","Human vs AI"]')&&htmlSource.includes("Preview score + work")&&htmlSource.includes("Share on LinkedIn"));
console.log("PASS: actual NVIDIA opponent + blinded scoring path (NVIDIA mocked), randomized game fixtures, timed/locked submission, no fabricated failure score, five /10 metrics and result, daily start cap, opt-in score/work proof, public safe HTML, owner-only revocation, source deletion revokes links, GTM proof, native self-attested universal hiring posts, original permalinks and retraction.");
// Exercise rendered UI functions in a minimal DOM harness; this tests routing
// and markup without assuming an unavailable managed browser preview.
const {createContext,runInContext}=await import("node:vm");
const elements=new Map();
for(const id of ["nav","globalNav","workspaceSidebar","workspaceLayout","mobileContext","authLink","main","toast"]){
 elements.set(id,{innerHTML:"",hidden:false,classList:{toggle(){},add(){},remove(){}},style:{}});
}
const front=createContext({console,Date,Intl,URLSearchParams,URL,JSON,Math,Array,Object,Number,String,Boolean,Set,Map,RegExp,Promise,Error,
 document:{getElementById:id=>elements.get(id)||null,addEventListener(){},querySelectorAll(){return[]},querySelector(){return null}},location:{search:"",origin:"https://meritlane.example"},sessionStorage:{getItem(){return null},setItem(){}},window:{scrollTo(){}},setInterval(){},setTimeout(){},clearTimeout(){},catalogFixture:source.public_catalog,gameFixture:duel,caseFixture:gc,feedFixture:hf});
const scriptSource=htmlSource.split("<script>")[1].split("</script>")[0];
runInContext(scriptSource.slice(0,scriptSource.lastIndexOf("(async()=>{try{catalog=")),front);
const execFront=code=>runInContext(code,front);
execFront('catalog=catalogFixture; signedIn=true; workspace="talent"; menu=roleMenus.talent; page="practice"; render()');
assert.ok(elements.get("globalNav").innerHTML.includes("Feed")&&elements.get("globalNav").innerHTML.includes("Partners"));
assert.equal((elements.get("nav").innerHTML.match(/data-act="nav"/g)||[]).length,3);
assert.ok(elements.get("main").innerHTML.includes("Human vs AI"));
execFront('workspace="recruiting"; menu=roleMenus.recruiting; page="jobs"; feedData=feedFixture; nativeEditing=true; render()');
assert.equal(elements.get("workspaceSidebar").hidden,true);
assert.ok(elements.get("main").innerHTML.includes("Publish to Feed")&&elements.get("main").innerHTML.includes("See original post"));
execFront('workspace="talent"; menu=roleMenus.talent; gameMatch=gameFixture; gameCaseData=caseFixture; page="gameResult"; render()');
assert.ok(elements.get("main").innerHTML.includes("You win")&&elements.get("main").innerHTML.includes("Head-to-head scorecard")&&elements.get("main").innerHTML.includes("Preview score + work"));
execFront('gameMatch={...gameFixture,result:null,status:"draft",deadline:Date.now()/1000+900};page="gameRoom";render()');
assert.ok(elements.get("main").innerHTML.includes("Build the operating queue")&&elements.get("main").innerHTML.includes("Submit &amp; play AI opponent"));
execFront('workspace="company";menu=roleMenus.company;page="myOffers";render()');
assert.equal((elements.get("nav").innerHTML.match(/data-act="nav"/g)||[]).length,2);
console.log("PASS: frontend render harness for permanent global header, condensed Talent/Partner menus, universal Feed composer, game room and scored sharing interface.");

// Shared service uses only a private environment key and atomically caps outbound
// model requests. Do not contact NVIDIA in this test.
env.NVIDIA_API_KEY="test-key";env.NVIDIA_DAILY_REQUEST_LIMIT="3";env.NVIDIA_USER_DAILY_REQUEST_LIMIT="2";
assert.deepEqual(ok(await api("status",undefined,"")).limits,{daily:3,perUser:2});
assert.equal(ok(await api("status",undefined,"")).serverConfigured,true);
const beforeQuotaMock=mockCalls;assert.equal(ok(await api("key/check",{},"quota-a")).source,"server");assert.equal(mockCalls,beforeQuotaMock);
const ready=async user=>{const c=ok(await api("practice/challenge?challenge=sdr-1",undefined,user));const a=ok(await api("practice/start",{challenge:c.id,sandbox:true,persona:c.personas[0].id},user)).attempt;return {id:a.id,persona:a.assigned[0]}};
const qA=await ready("quota-a"),qB=await ready("quota-b");
const begin=(q,user,key="")=>api("calls/start",{practice_id:q.id,persona_id:q.persona,consent:true},user,key);
const ac=ok(await begin(qA,"quota-a","ignored-personal-key")).call;
ok(await api("calls/turn",{id:ac.id,recognized_text:"Test shared key"}, "quota-a"));
assert.equal((await api("calls/turn",{id:ac.id,recognized_text:"Should not send"}, "quota-a")).status,429);
const bc=ok(await begin(qB,"quota-b")).call;
assert.equal((await api("calls/turn",{id:bc.id,recognized_text:"Global cap reached"}, "quota-b")).status,429);
assert.equal(mockCalls,beforeQuotaMock+3);
assert.equal((await api("calls/start",{practice_id:qA.id,persona_id:qA.persona,consent:true},"")).status,404);
execFront('status={serverConfigured:true,configured:true,limits:{perUser:2,daily:3}};page="settings";render()');
assert.ok(elements.get("main").innerHTML.includes("No personal key is needed")&&!elements.get("main").innerHTML.includes('id="key"'));
console.log("PASS: server-derived 1200x627 PNG, public OG image, image download, revocation, shared server key precedence, authenticated per-user and global model quotas, hidden personal key form.");

// Daily competition: real role-specific tasks, UTC rotation, one ranked attempt,
// shared pinned AI baseline, objective and evidence-linked scores, replay and privacy.
const realNow=Date.now;const day0=Date.UTC(2026,11,22,12);
Date.now=()=>day0;
env.NVIDIA_DAILY_REQUEST_LIMIT="150";env.NVIDIA_USER_DAILY_REQUEST_LIMIT="40";
env.NVIDIA_API_KEY="test-key";
let publicDaily=ok(await api("game/daily",undefined,""));
assert.equal(publicDaily.rounds.length,4);assert.deepEqual(publicDaily.rounds.map(r=>r.role),["sdr","ae","gtm","build"]);assert.ok(publicDaily.rounds.every(r=>!r.mine&&!r.used&&r.board.count===0));
const dRound=(view,role)=>view.rounds.find(r=>r.role===role);
const today=dRound(publicDaily,"sdr"),buildRound=dRound(publicDaily,"build");
assert.equal(today.period,"2026-12-22");assert.equal(today.reset,Date.UTC(2026,11,23));assert.equal(buildRound.period,"2026-12-21");assert.equal(buildRound.duration,172800);
const seen={sdr:new Set(),ae:new Set(),gtm:new Set()};
for(let i=0;i<14;i++){Date.now=()=>day0+i*86400000;const v=ok(await api("game/daily",undefined,""));for(const k of Object.keys(seen))seen[k].add(dRound(v,k).title);if(i===1){assert.notEqual(dRound(v,"sdr").title,today.title);assert.equal(dRound(v,"build").period,buildRound.period)}}
assert.ok(Object.values(seen).every(s=>s.size===14));
Date.now=()=>day0;
const startDaily=(role,user,ranked=true)=>api("game/daily/start",{role,period:dRound(publicDaily,role).period,ranked},user);
assert.equal((await startDaily("sdr","",true)).status,200);
assert.equal((await api("game/daily/start",{role:"sdr",period:"2026-12-21",ranked:true},"day-a")).status,409);
assert.equal((await startDaily("sdr","day-a",false)).status,409);
const da=ok(await startDaily("sdr","day-a")),dbb=ok(await startDaily("sdr","day-b"));
assert.deepEqual(da.case,dbb.case);assert.equal(da.case.records.length,8);assert.ok(da.case.records.every(x=>x.expected===undefined));assert.ok(da.case.math.every(x=>x.expected===undefined));
assert.equal(ok(await startDaily("sdr","day-a")).game.id,da.game.id);
assert.equal((await startDaily("sdr","day-a",false)).status,409);
assert.equal((await api("game/match?id="+da.game.id,undefined,"day-b")).status,404);
let genCount=0,evalCount=0,bad=false;
const dailyInputs={};
const makeDailyAnswers=c=>{
 if(c.build){const ch=source.catalog["gtm-"+c.build.level];return {sql:weeklySQLSpec(c.daily.period).expected,workflow:"Use visible fixture IDs to validate routing with explicit owners and retries.",safety:"Suppress opt-outs; idempotency key and rollback on errors.",...Object.fromEntries(c.build.fields.filter(f=>!["workflow","safety"].includes(f.key)).map(f=>[f.key,"Test work: documented owner, verification and recovery."])),...Object.fromEntries(ch.lab.correct_order.map((x,i)=>["lab_rule_"+(i+1),x]))}}
 return {...Object.fromEntries(c.records.map(x=>["q_"+x.id,c.actions[0][0]])),...Object.fromEntries(c.replies.map(x=>["r_"+x.id,c.reply_actions[0][0]])),...Object.fromEntries(c.math.map((_,i)=>["m_"+i,"1"])),email:"Test evidence: relevant task with a clear next action.",response:"Test evidence: acknowledge risk and verify.",handoff:"Test evidence: owner, date and known unknowns."};
};
globalThis.fetch=async(url,opts)=>{
 assert.equal(url,"https://integrate.api.nvidia.com/v1/chat/completions");assert.equal(opts.headers.Authorization,"Bearer test-key");
 const b=JSON.parse(opts.body),sys=b.messages[0].content,input=JSON.parse(b.messages.at(-1).content);
 if(sys.startsWith("You are completing a fictional ")){genCount++;assert.ok(!JSON.stringify(input).includes('"expected"'));dailyInputs[input.id]=input;return Response.json({choices:[{message:{content:JSON.stringify(makeDailyAnswers(input))}}]})}
 if(sys.startsWith("Independently grade one anonymized")){evalCount++;const rubric=JSON.parse(sys.split("Rubric: ")[1]);assert.equal(input.brief.records?.some(x=>x.expected!==undefined)??false,false);const metrics=rubric.map(r=>({id:r.id,score:7,evidence:input.work[r.keys[0]],feedback:"Mocked evaluation; no production scoring occurred."}));return Response.json({choices:[{message:{content:bad?"{}":JSON.stringify({metrics})}}]})}
 throw Error("Unexpected AI call");
};
const ha=makeDailyAnswers(da.case),hb=makeDailyAnswers(dbb.case);
assert.equal((await api("game/finish",{id:da.game.id,answers:ha},"day-a")).status,200);
let aScored=ok(await api("game/match?id="+da.game.id,undefined,"day-a")).game;
assert.equal(genCount,1);assert.equal(evalCount,2);assert.equal(aScored.result.shared_benchmark,true);
let bScored=ok(await api("game/finish",{id:dbb.game.id,answers:hb},"day-b")).game;
assert.equal(genCount,1);assert.equal(evalCount,3);assert.deepEqual(aScored.result.ai,bScored.result.ai);assert.deepEqual(aScored.ai,bScored.ai);
assert.equal(aScored.result.human.metrics.length,5);assert.equal(aScored.result.human.score,bScored.result.human.score);
assert.equal(dRound(ok(await api("game/daily",undefined,"")),"sdr").board.count,0);
let b1=ok(await api("game/daily/board",{id:da.game.id,enabled:true},"day-a")).board;
assert.equal(b1.count,1);assert.match(b1.rows[0].alias,/^Player [A-F0-9]{8}$/);assert.equal(b1.rows[0].score,aScored.result.human.score);assert.equal(b1.rows[0].rank,1);
let b2=ok(await api("game/daily/board",{id:dbb.game.id,enabled:true},"day-b")).board;
assert.equal(b2.count,2);assert.equal(b2.rows[1].rank,1);assert.ok(!JSON.stringify(b2).includes("day-a")&&!JSON.stringify(b2).includes(da.game.id));
assert.equal((await api("game/daily/board",{id:da.game.id,enabled:false},"day-b")).status,404);
assert.equal(ok(await api("game/daily/board",{id:da.game.id,enabled:false},"day-a")).board.count,1);
let prev=ok(await api("share/preview",{type:"game",id:da.game.id,include_artifact:false},"day-a")).preview;assert.equal(prev.round,today.period);assert.equal(prev.ranked,true);assert.equal(prev.role,"SDR");
assert.equal((await api("share/publish",{type:"game",id:da.game.id,include_artifact:true,consent:true},"day-a")).status,400);
let ds=ok(await api("share/publish",{type:"game",id:da.game.id,include_artifact:false,consent:true},"day-a")).share;
assert.equal((await worker.fetch(new Request("https://meritlane.example"+ds.url+"/card.png"),env)).status,200);
const replay=ok(await startDaily("sdr","day-a",false));assert.equal(replay.game.ranked,false);
const rr=ok(await api("game/finish",{id:replay.game.id,answers:ha},"day-a")).game;assert.equal(genCount,1);assert.equal((await api("game/daily/board",{id:rr.id,enabled:true},"day-a")).status,400);
assert.equal(ok(await api("game/daily",undefined,"day-a")).stats.played,1);
ok(await api("game/delete",{id:dbb.game.id},"day-b"));assert.equal(dRound(ok(await api("game/daily",undefined,"")),"sdr").board.count,0);
assert.equal((await startDaily("sdr","day-b")).status,409);
assert.equal(dRound(ok(await api("game/daily",undefined,"day-b")),"sdr").used,true);
// AE and GTM daily are genuinely different, with their own task policies/metrics.
const aa=ok(await startDaily("ae","day-a")),gg=ok(await startDaily("gtm","day-a"));
assert.ok(aa.case.math[0].label.includes("ROI"));assert.equal(aa.case.actions[1][0],"won");assert.ok(gg.case.math[0].label.includes("Validation"));assert.equal(gg.case.actions[0][0],"suppress");
assert.notEqual(aa.case.written[0][1],gg.case.written[0][1]);
const ar=ok(await api("game/finish",{id:aa.game.id,answers:makeDailyAnswers(aa.case)},"day-a")).game;assert.equal(ar.result.human.metrics[0].label,"Deal stage accuracy");
const gr=ok(await api("game/finish",{id:gg.game.id,answers:makeDailyAnswers(gg.case)},"day-a")).game;assert.equal(gr.result.human.metrics[0].label,"Routing accuracy");
// Invalid evaluator -> locked pending without score, resume uses existing benchmark.
const other=ok(await startDaily("gtm","day-b"));bad=true;
assert.equal((await api("game/finish",{id:other.game.id,answers:makeDailyAnswers(other.case)},"day-b")).status,502);
let pendingDaily=ok(await api("game/match?id="+other.game.id,undefined,"day-b")).game;assert.equal(pendingDaily.status,"pending");assert.equal(pendingDaily.result,null);
bad=false;assert.equal(ok(await api("game/finish",{id:other.game.id,answers:{}},"day-b")).game.status,"scored");
// Weekly build executes real SQLite and actual workflow fixtures, not a renamed SDR.
const weekly=ok(await startDaily("build","day-a")),wans=makeDailyAnswers(weekly.case);
assert.equal(weekly.game.deadline-weekly.game.created,172800);assert.equal(weekly.case.build.lab.hidden,undefined);assert.ok(!JSON.stringify(weekly.case).includes(weeklySQLSpec(weekly.case.daily.period).expected));assert.notEqual(wans.sql,source.sql_tasks[weekly.case.build.level-1][2]);assert.equal(weekly.case.build.lab.correct_order,undefined);
const visibleResult=ok(await api("game/build/sql",{id:weekly.game.id,sql:wans.sql},"day-a"));assert.ok(Array.isArray(visibleResult.rows));
assert.equal(ok(await api("game/build/sql",{id:weekly.game.id,sql:"SELECT id FROM accounts ORDER BY id"},"day-a")).rows[0][0],weekly.case.build.fixture[0][0][0]);
assert.equal((await api("game/build/sql",{id:weekly.game.id,sql:"DROP TABLE leads"},"day-a")).status,400);
assert.equal((await api("game/build/sql",{id:weekly.game.id,sql:wans.sql},"day-b")).status,404);
assert.ok(ok(await api("game/build/workflow",{id:weekly.game.id,answers:wans},"day-a")).output.complete);
const wr=ok(await api("game/finish",{id:weekly.game.id,answers:wans},"day-a")).game;assert.equal(wr.result.human.metrics[0].score,10);assert.equal(wr.result.human.metrics[1].score,10);assert.equal(wr.result.human.metrics[2].score,10);
assert.equal(wr.result.human.metrics[0].label,"Executable SQL");assert.equal(wr.result.human.metrics[3].label,"Workflow architecture");
assert.equal(dRound(ok(await api("game/daily",undefined,"day-a")),"build").mine.score,wr.result.human.score);
Date.now=()=>day0+86400000;const next=ok(await api("game/daily",undefined,"day-a"));assert.equal(dRound(next,"sdr").used,false);assert.equal(dRound(next,"build").used,true);
Date.now=()=>day0+2*86400000;
assert.ok(ok(await api("share/preview",{type:"game",id:da.game.id,include_artifact:true},"day-a")).preview.artifact);
ok(await api("game/delete",{id:da.game.id},"day-a"));assert.equal((await worker.fetch(new Request("https://meritlane.example"+ds.url+"/card.png"),env)).status,404);
// Concurrent model reservations: exactly one benchmark for a fresh period.
Date.now=()=>day0+3*86400000;
const concurrentView=ok(await api("game/daily",undefined,"")),conRound=dRound(concurrentView,"ae");
const cx=ok(await api("game/daily/start",{role:"ae",period:conRound.period,ranked:true},"concurrent-a")),cy=ok(await api("game/daily/start",{role:"ae",period:conRound.period,ranked:true},"concurrent-b"));
const gcBefore=genCount;
const concurrent=await Promise.all([api("game/finish",{id:cx.game.id,answers:makeDailyAnswers(cx.case)},"concurrent-a"),api("game/finish",{id:cy.game.id,answers:makeDailyAnswers(cy.case)},"concurrent-b")]);
assert.ok(concurrent.every(r=>[200,409].includes(r.status)));assert.equal(genCount,gcBefore+1);
for(const [i,res] of concurrent.entries())if(res.status===409){const match=[cx,cy][i];ok(await api("game/finish",{id:match.game.id,answers:{}},"concurrent-"+(i===0?"a":"b")))}
const xdone=ok(await api("game/match?id="+cx.game.id,undefined,"concurrent-a")).game,ydone=ok(await api("game/match?id="+cy.game.id,undefined,"concurrent-b")).game;assert.deepEqual(xdone.result.ai,ydone.result.ai);
const tRound=dRound(concurrentView,"sdr"),timed=ok(await api("game/daily/start",{role:"sdr",period:tRound.period,ranked:true},"timed-daily")),lockedAnswers=makeDailyAnswers(timed.case);
ok(await api("game/save",{id:timed.game.id,answers:lockedAnswers},"timed-daily"));
Date.now=()=>day0+3*86400000+16*60000;
assert.equal((await api("game/save",{id:timed.game.id,answers:{...lockedAnswers,email:"changed"}},"timed-daily")).status,400);
const timedResult=ok(await api("game/finish",{id:timed.game.id,answers:{...lockedAnswers,email:"changed"}},"timed-daily")).game;assert.deepEqual(timedResult.human,lockedAnswers);
// New weekly specs: every task executes against both SQLite variants. Test all
// ten weeks, no invalid/mutating references and no retained old practice answer.
for(let i=0;i<10;i++){Date.now=()=>day0+i*7*86400000;const view=ok(await api("game/daily",undefined,"")),r=dRound(view,"build"),sp=weeklySQLSpec(r.period);assert.ok(sp.level>=1&&sp.level<=10);const u="weekly-fixture-"+i,run=ok(await api("game/daily/start",{role:"build",period:r.period,ranked:true},u));assert.equal(run.case.build.sql_prompt,sp.prompt);assert.ok(Array.isArray(ok(await api("game/build/sql",{id:run.game.id,sql:sp.expected},u)).rows));const solved=ok(await api("game/finish",{id:run.game.id,answers:makeDailyAnswers(run.case)},u)).game;assert.equal(solved.result.human.metrics[0].score,10);assert.equal(solved.result.human.metrics[1].score,10)}
Date.now=realNow;
// UI harness covers all daily cards, both types of room, and privacy controls.
front.dailyFixture=publicDaily;front.dailyGameFixture=aa.game;front.dailyCaseFixture=aa.case;front.weeklyFixture=weekly.game;front.weeklyCaseFixture=weekly.case;front.dailyResultFixture=ar;
execFront('dailyData=dailyFixture;workspace="talent";menu=roleMenus.talent;page="game";render()');assert.ok(elements.get("main").innerHTML.includes("Today’s ranked challenges")&&elements.get("main").innerHTML.includes("Weekly GTM Engineering build"));
execFront('gameMatch=dailyGameFixture;gameCaseData=dailyCaseFixture;page="gameRoom";render()');assert.ok(elements.get("main").innerHTML.includes("Triage opportunity stages")&&elements.get("main").innerHTML.includes("Mutual action plan"));
execFront('gameMatch=weeklyFixture;gameCaseData=weeklyCaseFixture;page="gameRoom";render()');assert.ok(elements.get("main").innerHTML.includes("SQL workbench")&&elements.get("main").innerHTML.includes("Run workflow"));
execFront('gameMatch=dailyResultFixture;gameCaseData=dailyCaseFixture;page="gameResult";render()');assert.ok(elements.get("main").innerHTML.includes("Join anonymously")&&elements.get("main").innerHTML.includes("Head-to-head scorecard"));
console.log("PASS: 14 rotating sectors, UTC daily/weekly rounds, stable cases and shared real-model benchmark (mocked NVIDIA), independent scoring, role-specific AE/GTM labs, SQL and rule execution, one ranked attempt/tombstone, unranked replay, anonymous opt-in ranking and revoke, artifact embargo, daily card and UI routing.");

// Guest workspaces use only a persistent HTTP-only browser cookie. Provider
// requests are mocked, but the encryption, R2 persistence and authorization are real.
delete env.NVIDIA_API_KEY;
const providerCases={
 nvidia:{endpoint:"https://integrate.api.nvidia.com/v1/chat/completions",model:"nvidia/nemotron-3.5-lightning-30b-a3b"},
 groq:{endpoint:"https://api.groq.com/openai/v1/chat/completions",model:"qwen/qwen3.8-27b"},
 gemini:{endpoint:"https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",model:"gemini-helium"},
 grok:{endpoint:"https://api.grok.com/v1/responses",model:"grok-4.7"}
};
function guestClient(){
 let cookie="",issued="";
 return {get cookie(){return cookie},get issued(){return issued},async get(path,data){
  const response=await worker.fetch(new Request("https://meritlane.example/api/"+path,{method:data===undefined?"GET":"POST",headers:{"content-type":"application/json",...(cookie?{cookie}:{})},body:data===undefined?undefined:JSON.stringify(data)}),env);
  const set=response.headers.get("set-cookie");if(set){issued=set;cookie=set.split(";")[0]}
  return {status:response.status,data:await response.json()};
 }};
}
const guestA=guestClient(),guestB=guestClient();
assert.equal(ok(await guestA.get("status")).configured,false);
assert.match(guestA.issued,/__Host-meritlane-browser=[a-f0-9]{64}; Path=\/; Secure; HttpOnly; SameSite=Lax; Max-Age=31536000/);
assert.equal(ok(await guestB.get("status")).configured,false);assert.notEqual(guestA.cookie,guestB.cookie);
const guestWork=ok(await guestA.get("practice/start",{challenge:"sdr-1",sandbox:true,persona:first.personas[0].id})).attempt;
assert.ok(ok(await guestA.get("practice")).attempts.some(a=>a.id===guestWork.id));
assert.equal(ok(await guestB.get("practice")).attempts.length,0);
assert.equal((await guestB.get("practice/save",{id:guestWork.id,answers:{}})).status,404);
let expectedProvider,guestProviderCalls=0;
globalThis.fetch=async(url,opts)=>{
 const spec=providerCases[expectedProvider],b=JSON.parse(opts.body);
 assert.equal(url,spec.endpoint);assert.equal(b.model,spec.model);
 const auth=opts.headers.Authorization;
 if(auth==="Bearer invalid-secret-key")return new Response("",{status:401});
 assert.equal(auth,"Bearer guest-test-key-"+expectedProvider);guestProviderCalls++;
 const messages=b.input||b.messages;
 const content=messages.at(-1).content==="Reply only with READY."?"READY":"Fictional buyer: we have a vendor already.";
 if(expectedProvider==="groq")assert.equal(b.reasoning_effort,"none");
 if(expectedProvider==="gemini")assert.equal(b.reasoning_effort,"minimal");
 if(expectedProvider==="grok"){assert.equal(b.store,false);return Response.json({output:[{type:"message",content:[{type:"output_text",text:content}]}]})}
 return Response.json({choices:[{message:{content}}]});
};
for(const p of Object.keys(providerCases)){
 expectedProvider=p;
 const secret="guest-test-key-"+p,connected=ok(await guestA.get("connection/connect",{provider:p,api_key:secret}));
 assert.equal(connected.configured,true);assert.equal(connected.source,"personal");assert.equal(connected.provider,p);
 assert.ok(!JSON.stringify(connected).includes(secret));
 const persisted=ok(await guestA.get("status"));assert.equal(persisted.model,providerCases[p].model);
 assert.equal(ok(await guestB.get("status")).configured,false);
 const stored=[...rows.entries()].filter(([k])=>k.startsWith("browser-connection/"));assert.equal(stored.length,1);
 assert.ok(!JSON.stringify(stored).includes(secret));assert.ok(!JSON.stringify(stored).includes(guestA.cookie.split("=")[1]));
 assert.ok(JSON.parse(stored[0][1].body).ciphertext);
 assert.equal((await guestA.get("connection/connect",{provider:p,api_key:"invalid-secret-key"})).status,400);
 assert.equal(ok(await guestA.get("status")).provider,p);
}
expectedProvider="grok";
const guestCall=ok(await guestA.get("calls/start",{practice_id:guestWork.id,persona_id:guestWork.assigned[0],consent:true})).call;
assert.equal(guestCall.transcript[0].text,"Fictional buyer: we have a vendor already.");
assert.equal(guestProviderCalls,5);
assert.equal(ok(await guestA.get("connection/disconnect",{})).configured,false);
assert.equal([...rows.keys()].filter(k=>k.startsWith("browser-connection/")).length,0);
assert.ok(!htmlSource.includes("/signin-with-chatgpt"));
execFront('status={configured:true,source:"personal",provider:"groq",providerLabel:"Groq",model:"qwen/qwen3.8-27b"};page="settings";render()');
assert.ok(elements.get("main").innerHTML.includes("Saved securely in this browser")&&!elements.get("main").innerHTML.includes('id="key"'));
execFront('status={configured:false};page="settings";render()');
assert.ok(elements.get("main").innerHTML.includes('id="key"')&&elements.get("main").innerHTML.includes("Free promotional credits are not guaranteed"));
console.log("PASS: no-login guest cookies and isolation, persistent encrypted API connection, all four mocked provider adapters, failed replacement retains key, calls use the stored key, disconnect, no sign-in links or repeated key forms.");
