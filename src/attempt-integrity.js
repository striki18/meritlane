/* Batch 1: immutable, canonical evidence and explicit server lifecycle.
 * These snapshots are private. Never return the evaluator-only case in API responses.
 */
const editableAttempt=a=>a.status==='draft'&&!a.submission;
const canonical=value=>JSON.stringify(value,(_k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const contentHash=async value=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof value==='string'?encode.encode(value):value)));
const jsonHash=value=>contentHash(canonical(value));
function privateCase(a,state){return a.case_snapshot?.case||getChallenge(a.challenge,state)}
async function ensureCaseSnapshot(a,state,origin='attempt-created'){
 if(a.case_snapshot)return a.case_snapshot;
 const c=structuredClone(getChallenge(a.challenge,state));
 const fixture=c.track==='gtm'?{variants:structuredClone(FIXTURES[c.level]),reference:SQL_TASKS[c.level-1][2]}:null;
 const snapshot={case:c,fixture,call_rubric:structuredClone(CRITERIA),version:c.standards||'legacy',captured:clock(),origin};
 snapshot.hash=await jsonHash(snapshot);a.case_snapshot=snapshot;return snapshot;
}
function publicAttempt(a){const {case_snapshot,...p}=a;return {...p,case_version:case_snapshot?{hash:case_snapshot.hash,version:case_snapshot.version,captured:case_snapshot.captured,origin:case_snapshot.origin}:null}}
function requireMutableAttempt(a){if(a.schema!==2||!editableAttempt(a))throw new APIError('This submission is read-only. Start a new attempt to change evidence.',409)}
function callDeadline(a,c){return Math.min(a.deadline,c.deadline||c.started+600)}
function requireOpenCall(a,c){requireMutableAttempt(a);if(!a.call_ids.includes(c.id)||!a.assigned.includes(c.persona_id))throw new APIError('Call assignment is invalid.',403);if(c.status!=='active')throw new APIError('This call has ended.',409);if(clock()>callDeadline(a,c))throw new APIError('Call deadline has ended.',409)}
function callEvidence(c){return {id:c.id,persona_id:c.persona_id,started:c.started,ended:c.ended,deadline:c.deadline,transcript:structuredClone(c.transcript),assessment:structuredClone(c.assessment),recording:c.recording?structuredClone(c.recording):null,legacy_recording_unverified:!!c.clip&&!c.recording,retry_of:c.retry_of||null}}
async function freezeSubmission(a,state,answers,calls,profile,legacy=false){
 if(a.submission)return a.submission;
 await ensureCaseSnapshot(a,state,legacy?'legacy-pending-captured':'legacy-draft-captured');
 const snapshot={schema:1,attempt_id:a.id,case_hash:a.case_snapshot.hash,answers:structuredClone(answers),calls:calls.map(callEvidence),integrity:structuredClone(a.integrity),assigned:[...a.assigned],started:a.created,deadline:a.deadline,submitted_at:clock(),evaluator:profile,legacy_capture:legacy};
 const receipt=await jsonHash(snapshot);a.submission={...snapshot,receipt};a.answers=structuredClone(snapshot.answers);a.status='pending';return a.submission;
}
async function freezeCall(c,a,profile){
 if(c.evaluation_snapshot)return c.evaluation_snapshot;
 const snapshot={schema:1,call_id:c.id,case_hash:a.case_snapshot?.hash||null,persona_id:c.persona_id,transcript:structuredClone(c.transcript),preparation:structuredClone(c.preparation),recording:c.recording?structuredClone(c.recording):null,started:c.started,ended:clock(),evaluator:profile};
 snapshot.receipt=await jsonHash(snapshot);c.evaluation_snapshot=snapshot;c.ended=snapshot.ended;c.status='pending';return snapshot;
}
function requireSameEvaluator(snapshot,env){if(snapshot.evaluator&&profileId(snapshot.evaluator)!==profileId(profile(env)))throw new APIError('This submission is pinned to '+snapshot.evaluator.provider+' / '+snapshot.evaluator.model+'. Reconnect that model to retry.',409)}
function appendAttemptEvent(a,type){a.events??=[];if(a.events.length<100)a.events.push({id:uid(),type,at:clock()})}
/* Explicit authenticated ingress contract; arbitrary user-supplied identity bytes are never trusted.
 * A future verified edge adapter must strip incoming identity headers and generate these signatures.
 */
async function trustedPlatformIdentity(request,env){
 const id=request.headers.get('oai-authenticated-user-id');if(!id)return null;
 const secret=env.MERITLANE_PLATFORM_IDENTITY_SECRET,timestamp=request.headers.get('x-meritlane-identity-time'),signature=request.headers.get('x-meritlane-identity-signature');
 const expectedTime=Number(timestamp);if(typeof secret!=='string'||secret.length<32||!/^\d{10}$/.test(timestamp||'')||Math.abs(clock()-expectedTime)>60||!/^[-\w:.@]{1,200}$/.test(id)||!/^[a-f0-9]{64}$/.test(signature||''))throw new APIError('Unverified platform identity.',403);
 const key=await crypto.subtle.importKey('raw',encode.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
 const u=new URL(request.url);const signed=[id,timestamp,request.method,u.origin+u.pathname+u.search].join('\n');
 const bytes=Uint8Array.from(signature.match(/../g),x=>parseInt(x,16));if(!await crypto.subtle.verify('HMAC',key,bytes,encode.encode(signed)))throw new APIError('Unverified platform identity.',403);return id;
}
async function anonymousRateLimit(env,path){
 if(!env.MERITLANE_MODEL_USER?.startsWith('guest:')||!['/api/connection/connect','/api/key/check','/api/practice/start','/api/calls/start','/api/calls/turn','/api/calls/clip','/api/game/start','/api/game/daily/start','/api/feed/publish','/api/practice/submit'].includes(path))return;
 const window=Math.floor(clock()/60),owner=await contentHash(env.MERITLANE_MODEL_USER),key='rate/guest/'+owner+'.json';
 for(let retry=0;retry<5;retry++){const prior=await env.BUCKET.get(key),v=prior?await prior.json():{window,count:0};if(v.window!==window){v.window=window;v.count=0}if(v.count>=60)throw new APIError('Too many requests. Wait one minute and retry.',429);v.count++;if(await env.BUCKET.put(key,JSON.stringify(v),{onlyIf:prior?{etagMatches:prior.etag}:{etagDoesNotMatch:'*'},httpMetadata:{contentType:'application/json'}}))return;}
 throw new APIError('Rate protection is busy. Retry shortly.',503);
}
