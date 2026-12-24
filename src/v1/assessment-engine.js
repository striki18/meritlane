import {recordingsForCall} from './recordings.js';
import {applicationDB,getOne,getAll,execute,statement,atomic,randomId,utcNow,hashText,canonicalJson,auditStatement} from './db.js';
import {gradeWorkflow,runWorkflow} from './workflow-engine.js';
import {sessionUser} from './identity-foundation.js';
const check=(v,m)=>{if(!v)throw Error(m)};
const parse=JSON.parse;
const json=canonicalJson;
const bounded=(s,n=12000)=>typeof s==='string'&&s.trim().length>0&&s.length<=n;
export const SDR_COMPETENCIES=['market understanding','ICP interpretation','account research','lead research','data quality','prioritization','trigger identification','personalization','cold email','cold calling','discovery','qualification','objection handling','follow-up','CRM discipline','pipeline math','judgement and ethics','handoff'];
import {requireEvidence} from './industry.js';
// Bank publication is an offline trusted operator operation, never a candidate endpoint.
export async function publishVersion(env,{templateId,track,level,title,version,visibility,brief,spec,rubric,fixtures,review}){
 const db=applicationDB(env),now=utcNow();
 check(['sdr','gtm'].includes(track),'Archived track');check(bounded(title,120)&&Number.isInteger(level)&&level>=1&&level<=10&&Number.isInteger(version)&&version>0,'Invalid template');
 check(['practice','formal'].includes(visibility)&&Array.isArray(spec.personas)&&Array.isArray(rubric.dimensions)&&rubric.dimensions.length>0,'Invalid assessment contract');
 check(Number.isFinite(rubric.pass)&&rubric.pass>=0&&rubric.pass<=10&&Number.isFinite(spec.minutes)&&spec.minutes>0&&spec.minutes<=240,'Invalid deadline or pass threshold');
 check(Array.isArray(brief.tasks)&&brief.tasks.length&&brief.tasks.every(t=>bounded(t.id,80)&&bounded(t.instruction)),'Tasks must have explicit deliverables');
 check(new Set(brief.tasks.map(t=>t.id)).size===brief.tasks.length,'Duplicate tasks');
 check(spec.personas.every(p=>bounded(p.id,80)&&bounded(p.public)&&bounded(p.private))&&new Set(spec.personas.map(p=>p.id)).size===spec.personas.length,'Invalid persona brief');
 if(track==='sdr'){check(spec.personas.length===2,'SDR requires exactly two distinct mandatory calls');check(spec.personas.every(p=>Array.isArray(p.variants)&&p.variants.length>=2&&p.variants.length<=3&&p.variants.every(v=>bounded(v))&&new Set([p.private,...p.variants]).size===p.variants.length+1),'Each persona needs two or three distinct private retry variations');check(SDR_COMPETENCIES.every(c=>rubric.dimensions.some(d=>d.competency===c)),'Incomplete SDR competency coverage')}
 check(rubric.dimensions.every(d=>bounded(d.id,80)&&bounded(d.competency,120)&&bounded(d.anchor)&&Number.isFinite(d.weight)&&d.weight>0&&['exact','numeric','sql','workflow','qualitative'].includes(d.method)),'Invalid rubric');
 check(new Set(rubric.dimensions.map(d=>d.id)).size===rubric.dimensions.length,'Duplicate dimensions');
 check(rubric.dimensions.every(d=>d.method==='qualitative'||brief.tasks.some(t=>t.id===d.task)),'Objective check must target a deliverable');
 const scenario=randomId(),rubricId=randomId(),fixtureId=randomId(),safeBrief={...brief,personas:spec.personas.map(({id,public:description})=>({id,description})),minutes:spec.minutes,requiredCalls:spec.personas.length,rubric:{pass:rubric.pass,dimensions:rubric.dimensions.map(({id,competency,weight,anchor,method})=>({id,competency,weight,anchor,method}))},retryLimits:spec.personas.map(p=>({id:p.id,limit:p.variants?.length??0}))};
 const source=json({brief:safeBrief,spec}),r=json(rubric),f=json(fixtures);
 const prior=await getOne(db,`SELECT t.track,r.rubric FROM scenario_versions s
   JOIN assessment_templates t ON t.id=s.template_id JOIN rubric_versions r ON r.scenario_id=s.id
   WHERE s.template_id=? ORDER BY s.version DESC LIMIT 1`,templateId);
 check(!prior||prior.track===track,'Template track mismatch');
 const evidence=prior&&prior.rubric!==r ? requireEvidence(track,review) : null;
 await atomic(db,[statement(db,'INSERT INTO assessment_templates VALUES(?,?,?,?,?) ON CONFLICT(id) DO NOTHING',templateId,track,level,title,now),statement(db,'INSERT INTO scenario_versions VALUES(?,?,?,?,?,?,?,?)',scenario,templateId,version,visibility,json(safeBrief),json(spec),await hashText(source),now),statement(db,'INSERT INTO rubric_versions VALUES(?,?,?,?,?)',rubricId,scenario,r,await hashText(r),now),statement(db,'INSERT INTO fixture_versions VALUES(?,?,?,?,?)',fixtureId,scenario,f,await hashText(f),now),
   ...(evidence?[statement(db,'INSERT INTO rubric_reviews VALUES(?,?,?)',rubricId,json(evidence),now)]:[])]);
 return {scenario,rubricId,fixtureId};
}
async function user(env,session){const u=await sessionUser(env,session);check(u,'Authentication required');return u}
async function owned(env,session,id){const u=await user(env,session),db=applicationDB(env),a=await getOne(db,'SELECT * FROM attempts WHERE id=? AND user_id=?',id,u.id);check(a,'Attempt not found');return {u,db,a}}
function active(a){check(a.state==='active'&&a.deadline>utcNow(),'Attempt is closed or expired')}
async function snap(db,id){const s=await getOne(db,'SELECT snapshot FROM attempt_snapshots WHERE attempt_id=?',id);return parse(s.snapshot)}
export async function listPracticeVersions(env){return getAll(applicationDB(env),"SELECT s.id,t.track,t.level,t.title,s.version,s.candidate_brief FROM scenario_versions s JOIN assessment_templates t ON t.id=s.template_id WHERE s.visibility='practice' AND t.track IN('sdr','gtm') ORDER BY t.track,t.level,s.version DESC")}
export async function beginAttempt(env,session,scenario,idempotencyKey,retryOf=null){
 const u=await user(env,session),db=applicationDB(env);check(bounded(idempotencyKey,120),'Idempotency key required');
 const existing=await getOne(db,'SELECT id,scenario_id,retry_of FROM attempts WHERE user_id=? AND idempotency_key=?',u.id,idempotencyKey);
 if(existing){check(existing.scenario_id===scenario&&existing.retry_of===retryOf,'Idempotency conflict');return ownAttempt(env,session,existing.id)}
 const v=await getOne(db,'SELECT s.*,t.track,t.level,r.id rubric_id,r.rubric,f.id fixture_id,f.fixtures FROM scenario_versions s JOIN assessment_templates t ON t.id=s.template_id JOIN rubric_versions r ON r.scenario_id=s.id JOIN fixture_versions f ON f.scenario_id=s.id WHERE s.id=?',scenario);check(v,'Unknown assessment version');
 check(['sdr','gtm'].includes(v.track),'Archived track');
 const spec=parse(v.private_spec),brief=parse(v.candidate_brief);
 const kind=v.visibility==='practice'?'practice':spec.mode==='official'?'official':spec.mode==='daily'?'daily':'employer';
 let scope=kind==='official'?v.track+':'+v.level:kind==='daily'?new Date().toISOString().slice(0,10):scenario;
 if(kind==='employer'){check(typeof env.authorizeFormalAttempt==='function'&&await env.authorizeFormalAttempt(u.id,scenario),'Formal invitation required');const r=await getOne(db,'SELECT ar.requisition_id,c.id FROM company_assessments c LEFT JOIN assessment_requisitions ar ON ar.assessment_id=c.id WHERE c.scenario_id=?',scenario);check(r,'Employer assessment unavailable');scope=r.requisition_id??r.id;check(r.requisition_id||env.LOCAL_TEST_MODE,'Verified requisition required')}
 if(kind==='daily')check(spec.utcDate===scope,'Daily assessment is not available today');
 if(kind!=='practice')check(!retryOf,'Ranked or employer attempts cannot be repeated');
 if(retryOf){const old=await getOne(db,'SELECT * FROM attempts WHERE id=? AND user_id=? AND scenario_id=?',retryOf,u.id,scenario);check(old&&old.state==='evaluated'&&spec.retry?.allowed,'Retry not allowed');const n=await getOne(db,'SELECT count(*) n FROM attempts WHERE retry_of=?',retryOf);check(n.n<(spec.retry.limit??1),'Retry limit reached')}
 const now=utcNow(),id=randomId(),deadline=now+spec.minutes*60000,snapshot=json({scenario,version:v.version,brief,spec,rubricId:v.rubric_id,rubric:parse(v.rubric),fixtureId:v.fixture_id,fixtures:parse(v.fixtures),deadline});
 await atomic(db,[statement(db,'INSERT INTO attempts VALUES(?,?,?,?,?,?,?,?,?,?)',id,u.id,scenario,v.rubric_id,v.fixture_id,'active',deadline,now,retryOf,idempotencyKey),statement(db,'INSERT INTO assessment_attempt_policies VALUES(?,?,?,?,?)',id,u.id,kind,scope,now),statement(db,'INSERT INTO attempt_snapshots VALUES(?,?,?,?)',id,snapshot,await hashText(snapshot),now),...spec.personas.map(p=>statement(db,"INSERT INTO call_sessions(id,attempt_id,persona_id,state) VALUES(?,?,?,'assigned')",randomId(),id,p.id)),auditStatement(db,u.id,null,'attempt_started','attempt',id)]);
 return ownAttempt(env,session,id);
}
export async function ownAttempt(env,session,id){const {db,a}=await owned(env,session,id),s=await snap(db,id),calls=await getAll(db,'SELECT c.id,c.persona_id,c.state,c.deadline,c.started_at,c.completed_at,l.ordinal,l.initial_call_id,cs.score,cs.feedback FROM call_sessions c LEFT JOIN call_retry_links l ON l.call_id=c.id LEFT JOIN call_scores cs ON cs.call_id=c.id WHERE c.attempt_id=? ORDER BY c.persona_id',id);for(const c of calls){c.turns=await getAll(db,'SELECT ordinal,candidate_text,buyer_text FROM call_turns WHERE call_id=? ORDER BY ordinal',c.id);c.recordings=await recordingsForCall(env,c.id)}return {attempt:a,brief:s.brief,calls,draft:parse((await getOne(db,'SELECT answers FROM attempt_drafts WHERE attempt_id=?',id))?.answers??'{}')}}
async function ownCall(env,session,attemptId,callId){const o=await owned(env,session,attemptId);active(o.a);const c=await getOne(o.db,'SELECT * FROM call_sessions WHERE id=? AND attempt_id=?',callId,attemptId);check(c,'Call not assigned');return {...o,c,s:await snap(o.db,attemptId)}}
export async function startCall(env,session,attemptId,callId){const {db,a,c,s}=await ownCall(env,session,attemptId,callId);check(c.state==='assigned','Call already started');const now=utcNow(),deadline=Math.min(a.deadline,now+(s.spec.callMinutes??10)*60000);const r=await execute(db,"UPDATE call_sessions SET state='active',deadline=?,started_at=? WHERE id=? AND state='assigned'",deadline,now,callId);check(r.meta.changes===1,'Call changed');return {id:callId,deadline}}
export async function addCallTurn(env,session,attemptId,callId,utterance){
 const {db,a,c,s}=await ownCall(env,session,attemptId,callId);check(c.state==='active'&&c.deadline>utcNow()&&bounded(utterance,4000),'Call is closed or invalid');
 const turns=await getAll(db,'SELECT ordinal,candidate_text,buyer_text FROM call_turns WHERE call_id=? ORDER BY ordinal',callId);check(turns.length<8,'Eight-turn limit reached');
 check(env.BUYER?.respond,'Buyer provider unavailable');const persona=s.spec.personas.find(p=>p.id===c.persona_id.split('~')[0]);const retry=await getOne(db,'SELECT ordinal FROM call_retry_links WHERE call_id=?',callId);
 const answer=await env.BUYER.respond({persona:{public:persona.public,private:retry?persona.variants[retry.ordinal-1]:persona.private},turns,utterance,userId:a.user_id});
 check(bounded(answer.text,4000)&&answer.provenance,'Invalid buyer response');
 const now=utcNow();check(now<Math.min(a.deadline,c.deadline),'Call expired during response');
 const current=await getOne(db,'SELECT a.state attempt_state,c.state call_state FROM call_sessions c JOIN attempts a ON a.id=c.attempt_id WHERE c.id=?',callId);
 check(current.attempt_state==='active'&&current.call_state==='active','Call closed during response');
 const r=await execute(db,'INSERT INTO call_turns VALUES(?,?,?,?,?,?,?)',randomId(),callId,turns.length+1,utterance,answer.text,json(answer.provenance),now);check(r.meta.changes===1,'Turn not saved');return {text:answer.text,ordinal:turns.length+1};
}
export async function finishCall(env,session,attemptId,callId){const {db,c}=await ownCall(env,session,attemptId,callId);check(c.state==='active'&&c.deadline>utcNow(),'Call closed');const ct=await getOne(db,'SELECT count(*) n FROM call_turns WHERE call_id=?',callId);check(ct.n>=6&&ct.n<=8,'Six to eight candidate turns required');const r=await execute(db,"UPDATE call_sessions SET state='complete',completed_at=? WHERE id=? AND state='active'",utcNow(),callId);check(r.meta.changes===1,'Call changed');return {complete:true}}
export async function submitAttempt(env,session,id,answers){
 const {u,db,a}=await owned(env,session,id);const existing=await getOne(db,'SELECT id,content_hash,submitted_at FROM submissions WHERE attempt_id=?',id);if(existing){const previous=await getOne(db,'SELECT snapshot FROM submissions WHERE id=?',existing.id);check(json(parse(previous.snapshot).answers)===json(answers),'Submission is immutable');return existing}
 active(a);const s=await snap(db,id);check(answers&&typeof answers==='object'&&!Array.isArray(answers)&&s.brief.tasks.every(t=>Object.hasOwn(answers,t.id))&&Object.keys(answers).every(k=>s.brief.tasks.some(t=>t.id===k))&&json(answers).length<=150000,'Every assigned task needs a deliverable');
 const calls=await getAll(db,'SELECT * FROM call_sessions WHERE attempt_id=? ORDER BY persona_id',id);check(calls.every(c=>c.state==='complete')&&calls.filter(c=>!c.persona_id.includes('~')).length===s.spec.personas.length,'All assigned calls are mandatory');
 const evidence=[];for(const c of calls)evidence.push({...c,recordings:await recordingsForCall(env,c.id),score:await getOne(db,'SELECT score,feedback,provenance FROM call_scores WHERE call_id=?',c.id),turns:await getAll(db,'SELECT * FROM call_turns WHERE call_id=? ORDER BY ordinal',c.id)});
 const now=utcNow(),snapshot=json({answers,calls:evidence,scenarioId:a.scenario_id,rubricId:a.rubric_id,fixtureId:a.fixture_id,submittedBy:u.id,submittedAt:now}),digest=await hashText(snapshot),sid=randomId();
 const ops=await atomic(db,[statement(db,"UPDATE attempts SET state='submitted' WHERE id=? AND state='active' AND deadline>?",id,now),statement(db,"INSERT INTO submissions SELECT ?,id,?,?,? FROM attempts WHERE id=? AND state='submitted'",sid,snapshot,digest,now,id),statement(db,"INSERT INTO evaluation_jobs VALUES(?,?,'pending',?)",randomId(),sid,now),auditStatement(db,u.id,null,'attempt_submitted','submission',sid,{digest})]);check(ops[0].meta.changes===1,'Attempt closed');return {id:sid,content_hash:digest,submitted_at:now};
}
function equivalent(a,b){return json(a)===json(b)}
export async function evaluateSubmission(env,session,attemptId){
 const {db,u,a}=await owned(env,session,attemptId);const sub=await getOne(db,'SELECT * FROM submissions WHERE attempt_id=?',attemptId);check(sub,'Submission required');
 const existing=await getOne(db,'SELECT * FROM results WHERE submission_id=? ORDER BY revision DESC LIMIT 1',sub.id);if(existing)return existing;
 const s=await snap(db,attemptId),frozen=parse(sub.snapshot),results=[],evidence=[],provenance=[],outcome={status:'not_observed'},integrity={snapshotHash:sub.content_hash,verified:await hashText(sub.snapshot)===sub.content_hash};check(integrity.verified,'Submission integrity mismatch');
 const refs=new Set(Object.keys(frozen.answers).map(k=>'answer:'+k));for(const c of frozen.calls)for(const t of c.turns)refs.add('turn:'+t.id);
 const qualitative=s.rubric.dimensions.filter(d=>d.method==='qualitative');let ai=null;
 if(qualitative.length&&env.EVALUATOR?.evaluate){try{ai=await env.EVALUATOR.evaluate({rubric:qualitative,evidence:{answers:frozen.answers,calls:frozen.calls},rubricId:s.rubricId,userId:u.id,configuration:s.spec.evaluator,official:s.spec.mode==='official'||s.spec.mode==='employer'||s.spec.mode==='daily'});if(ai?.provenance)provenance.push(ai.provenance)}catch{ai=null}}
 for(const d of s.rubric.dimensions){let score=null,citations=[],confidence=0,reason='Not observed';
  if(d.method==='qualitative'){const v=ai?.dimensions?.find(x=>x.id===d.id);if(v&&ai.provenance&&Number.isFinite(v.score)&&v.score>=0&&v.score<=10&&Number.isFinite(v.confidence)&&v.confidence>=0&&v.confidence<=1&&Array.isArray(v.citations)&&v.citations.length&&v.citations.every(x=>refs.has(x))){score=v.score;confidence=v.confidence;citations=v.citations;reason=String(v.reason||'').slice(0,2000)}}
  else {const value=frozen.answers[d.task];let correct=false;citations=['answer:'+d.task];confidence=1;
   if(d.method==='exact')correct=equivalent(value,d.expected);
   if(d.method==='numeric')correct=(typeof value==='number'||(typeof value==='string'&&value.trim()!==''))&&Number.isFinite(Number(value))&&Math.abs(Number(value)-d.expected)<=(d.tolerance??0.001);
   if(d.method==='workflow'){try{correct=gradeWorkflow(s.fixtures.workflow,frozen.answers)}catch{correct=false}}
   if(d.method==='sql'){
    check(env.SQL?.run,'Isolated SQL runner unavailable');
    const fixtures=s.fixtures[d.task];
    check(Array.isArray(fixtures)&&fixtures.length>=2,'Two or more private fixtures required');
    correct=true;
    for(const fixture of fixtures){
      try{
        const rows=await env.SQL.run({schema:fixture.schema,rows:fixture.rows,sql:value});
        if(!equivalent(rows,fixture.expected))correct=false;
      }catch(error){
        if(!['SQL execution rejected','SQL output limit exceeded','SQL execution exceeded time limit'].includes(error.message)){
          return {status:'pending',score:null,capability:'[]',reason:'SQL worker unavailable. Retry evaluation of the frozen submission.'};
        }
        correct=false;
      }
    }
   }
   score=correct?10:0;reason=correct?'Objective check passed':'Objective check failed';
  }
  results.push({id:d.id,competency:d.competency,weight:d.weight,score,confidence,citations,reason});evidence.push(...citations);
 }
 const observed=results.every(r=>r.score!==null&&r.confidence>=0.7),score=observed?results.reduce((n,r)=>n+r.score*r.weight,0)/results.reduce((n,r)=>n+r.weight,0):null,status=score===null?'review':score>=s.rubric.pass?'pass':'fail';
 const policy=await getOne(db,'SELECT kind FROM assessment_attempt_policies WHERE attempt_id=?',attemptId);
 if(status==='review'&&policy&&policy.kind!=='practice')return {status:'pending',score:null,capability:json(results),reason:'Evaluator unavailable or insufficient evidence. Submission remains frozen.'};
 const id=randomId(),now=utcNow();await atomic(db,[statement(db,'INSERT INTO results VALUES(?,?,?,?,?,?,?,?,?,?,?)',id,sub.id,1,json(results),json(outcome),json(integrity),json(provenance),json([...new Set(evidence)]),score,status,now),statement(db,'UPDATE evaluation_jobs SET status=? WHERE submission_id=?',status==='review'?'review':'complete',sub.id),statement(db,"UPDATE attempts SET state='evaluated' WHERE id=? AND state='submitted'",attemptId),auditStatement(db,u.id,null,'result_recorded','result',id,{status})]);return getOne(db,'SELECT * FROM results WHERE id=?',id);
}
export async function openAppeal(env,session,resultId,reason){const db=applicationDB(env),u=await user(env,session);check(bounded(reason,3000),'Reason required');const r=await getOne(db,'SELECT r.id FROM results r JOIN submissions s ON s.id=r.submission_id JOIN attempts a ON a.id=s.attempt_id WHERE r.id=? AND a.user_id=?',resultId,u.id);check(r,'Result not found');const id=randomId();await atomic(db,[statement(db,"INSERT INTO assessment_appeals VALUES(?,?,?,?,'open',?)",id,resultId,u.id,reason,utcNow()),auditStatement(db,u.id,null,'appeal_opened','assessment_appeal',id)]);return {id}}
export async function reviewAppeal(env,session,appealId,{conflict,notes,decision}){const db=applicationDB(env),u=await user(env,session);check(conflict===false&&bounded(notes,3000)&&['upheld','requires_rescore'].includes(decision),'Independent review and notes required');check(await getOne(db,'SELECT user_id FROM assessment_reviewers WHERE user_id=? AND enabled=1',u.id),'Reviewer authorization required');const appeal=await getOne(db,"SELECT * FROM assessment_appeals WHERE id=? AND status='open'",appealId);check(appeal&&appeal.user_id!==u.id,'Appeal unavailable or self-review');const id=randomId();await atomic(db,[statement(db,'INSERT INTO assessment_reviews VALUES(?,?,?,0,?,?,?)',id,appealId,u.id,decision,notes,utcNow()),statement(db,"UPDATE assessment_appeals SET status='resolved' WHERE id=?",appealId),auditStatement(db,u.id,null,'appeal_reviewed','assessment_appeal',appealId,{decision})]);return {id,decision}}

export async function saveDraft(env,session,id,answers){const {db,a}=await owned(env,session,id);active(a);const s=await snap(db,id);check(answers&&typeof answers==='object'&&!Array.isArray(answers)&&Object.keys(answers).every(k=>s.brief.tasks.some(t=>t.id===k))&&json(answers).length<=150000,'Invalid draft');await execute(db,'INSERT INTO attempt_drafts VALUES(?,?,?) ON CONFLICT(attempt_id) DO UPDATE SET answers=excluded.answers,updated_at=excluded.updated_at',id,json(answers),utcNow());return {saved:true}}
export async function retryCall(env,session,attemptId,callId){const {db,c,s}=await ownCall(env,session,attemptId,callId);check(c.state==='complete'&&!c.persona_id.includes('~'),'Retry an original completed call');const persona=s.spec.personas.find(p=>p.id===c.persona_id);const old=await getAll(db,'SELECT l.ordinal,c.state FROM call_retry_links l JOIN call_sessions c ON c.id=l.call_id WHERE l.initial_call_id=? ORDER BY ordinal',callId);check(old.every(r=>r.state==='complete')&&old.length<(persona.variants?.length??0),'Retry limit or incomplete retry');const id=randomId(),ordinal=old.length+1;await atomic(db,[statement(db,"INSERT INTO call_sessions(id,attempt_id,persona_id,state) VALUES(?,?,?,'assigned')",id,attemptId,c.persona_id+'~'+ordinal),statement(db,'INSERT INTO call_retry_links VALUES(?,?,?)',id,callId,ordinal)]);return ownAttempt(env,session,attemptId)}
export async function scoreCall(env,session,attemptId,callId){const {db,c,s,a}=await ownCall(env,session,attemptId,callId);check(c.state==='complete','Complete the call first');const old=await getOne(db,'SELECT * FROM call_scores WHERE call_id=?',callId);if(old)return old;check(env.EVALUATOR?.evaluate,'Evaluator unavailable');const turns=await getAll(db,'SELECT id,ordinal,candidate_text,buyer_text FROM call_turns WHERE call_id=? ORDER BY ordinal',callId);const rubric=s.rubric.dimensions.filter(d=>['cold calling','discovery','qualification','objection handling','judgement and ethics'].includes(d.competency)&&d.method==='qualitative');check(rubric.length,'Call rubric unavailable');const q=await env.EVALUATOR.evaluate({rubric,evidence:{answers:{},calls:[{turns}]},rubricId:s.rubricId,userId:a.user_id,configuration:s.spec.evaluator,official:s.spec.mode==='official'||s.spec.mode==='employer'||s.spec.mode==='daily'});check(q.provenance&&rubric.every(d=>q.dimensions.some(x=>x.id===d.id&&Number.isFinite(x.score)&&x.score>=0&&x.score<=10&&x.confidence>=.7&&Array.isArray(x.citations)&&x.citations.length&&x.citations.every(ref=>turns.some(t=>'turn:'+t.id===ref)))),'Insufficient evaluator evidence');const score=rubric.reduce((n,d)=>n+q.dimensions.find(x=>x.id===d.id).score*d.weight,0)/rubric.reduce((n,d)=>n+d.weight,0);await execute(db,'INSERT INTO call_scores VALUES(?,?,?,?,?)',callId,score,json(q.dimensions),json(q.provenance),utcNow());return getOne(db,'SELECT * FROM call_scores WHERE call_id=?',callId)}

export async function runTask(env,session,id,body){const {db,a}=await owned(env,session,id);active(a);const s=await snap(db,id);if(body.kind==='sql'){check(s.brief.sqlSchema&&s.brief.sqlDataset&&env.SQL?.run,'Visible SQL dataset unavailable');return {rows:await env.SQL.run({schema:s.brief.sqlSchema,rows:s.brief.sqlDataset,sql:body.sql})}}if(body.kind==='workflow'){const w=s.brief.workbench;check(w?.rules&&w.records,'Visible workflow unavailable');return {rows:runWorkflow(w.rules,body.order,w.records,w.default)}}throw Error('Unsupported exercise')}

export async function listRankedVersions(env){const db=applicationDB(env);return getAll(db,"SELECT s.id,t.track,t.level,t.title,s.version,json_extract(s.private_spec,'$.mode') kind,json_extract(s.candidate_brief,'$.description') hook,json_extract(s.candidate_brief,'$.stage') stage,json_extract(s.candidate_brief,'$.rubric') rubric FROM scenario_versions s JOIN assessment_templates t ON t.id=s.template_id WHERE s.visibility='formal' AND t.track IN('sdr','gtm') AND (json_extract(s.private_spec,'$.mode')='official' OR (json_extract(s.private_spec,'$.mode')='daily' AND json_extract(s.private_spec,'$.utcDate')=?)) ORDER BY t.track,t.level",new Date().toISOString().slice(0,10))}
