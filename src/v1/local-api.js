import * as Audio from './recordings.js';
import {applicationDB,getOne} from './db.js';
import {usagePage,usageCSV} from './meter.js';
import {library,industryFeed} from './industry.js';
import * as Admin from './admin.js';
import * as X from './hackathons.js';
import * as R from './replication-lab.js';
import {estimateUsage} from './ai-usage-calculator.js';
import * as AI from './ai-gateway.js';
import * as K from './competitions.js';
import * as H from './hiring.js';
import * as C from './company.js';
import * as O from './organization-foundation.js';
import * as T from './talent.js';
import {readPortfolio,managePortfolio,savePractice} from './portfolio.js';
import * as L from './learning.js';
import * as I from './identity-foundation.js';
import * as A from './assessment-engine.js';
import {ownNotifications,requestPrivacyOperation,recordConsent} from './operations-foundation.js';
export const jsonResponse=(value,status=200,headers={})=>new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store',...headers}});
// Detailed provider metadata is retained with the evidence, never returned to the learner.
function publicResult({provenance,...result}) {return result}
export const sessionFrom=r=>(r.headers.get('cookie')||'').match(/(?:^|;\s*)ml_local_session=([a-f0-9]{64})(?:;|$)/)?.[1]||'';
const sessionCookie=(s,secure)=>'ml_local_session='+s+'; Path=/; HttpOnly; SameSite=Strict'+(secure?'; Secure':'')+'; Max-Age='+(s?2592000:0);
export async function localAPI(env,request){
 const url=new URL(request.url),path=url.pathname,session=sessionFrom(request),secureCookie=url.protocol==='https:';
 try {
  // Mutations must originate from the same origin (checked against the public origin when behind HTTPS proxy).
  if(request.method!=='GET'&&request.method!=='HEAD'&&request.headers.get('origin')!==url.origin)return jsonResponse({error:'Origin rejected'},403);
  const body=request.method==='POST'?await request.json():{};
  if(path==='/v1/api/practice/save'&&request.method==='POST')return jsonResponse(await savePractice(env,session,body.attemptId));
  if(path==='/v1/api/portfolio/view'&&request.method==='POST'){
    const result=await readPortfolio(env,body.token);
    return result?jsonResponse(result):jsonResponse({error:'Portfolio unavailable'},404);
  }
  if(path==='/v1/api/portfolio'&&['GET','POST'].includes(request.method))
    return jsonResponse(await managePortfolio(env,session,request.method==='GET'?undefined:body||{}));
  if(path==='/v1/api/auth/request'&&request.method==='POST'){if(!env.MAILER?.send)throw Error('Email delivery adapter unavailable');await env.MAILER.send(await I.createEmailVerification(env,body.email));return jsonResponse({sent:true,delivery:env.MAILER.mode})}
  if(path==='/v1/api/auth/verify'&&request.method==='POST'){const r=await I.consumeEmailVerification(env,body.token);return jsonResponse({user:r.user},200,{'set-cookie':sessionCookie(r.session,secureCookie)})}
  if(path==='/v1/api/auth/logout'&&request.method==='POST'){await I.revokeSession(env,session);return jsonResponse({signedOut:true},200,{'set-cookie':sessionCookie('',secureCookie)})}
  if(path==='/v1/api/auth/me'&&request.method==='GET'){const user=await I.sessionUser(env,session);return jsonResponse({user:user?{...user,platformAdmin:!!await getOne(applicationDB(env),'SELECT user_id FROM platform_admins WHERE user_id=? AND enabled=1',user.id)}:null})}
  if(path==='/v1/api/industry'&&request.method==='GET'){
    if(!await I.sessionUser(env,session))return jsonResponse({error:'Sign in required'},401);
    return jsonResponse(industryFeed(url.searchParams.get('track')));
  }
  if(['/v1/api/ai/estimate','/v1/api/admin/meter','/v1/api/admin/library'].includes(path)&&request.method==='GET'){
    try {await Admin.requireAdmin(env,session)} catch {return jsonResponse({error:'Administrator required'},403)}
    if(path.endsWith('/library'))return jsonResponse(library);
    if(path.endsWith('/estimate'))return jsonResponse(estimateUsage({mode:url.searchParams.get('mode')||'normal'}));
    const data=await usagePage(env,session,Number(url.searchParams.get('page')));
    return url.searchParams.get('format')==='csv'?usageCSV(data):jsonResponse(data);
  }
  if(path==='/v1/api/assess'&&request.method==='GET')return jsonResponse(await A.listRankedVersions(env));
  if(path==='/v1/api/practice'&&request.method==='GET')return jsonResponse(await A.listPracticeVersions(env));
  if(path==='/v1/api/labs'&&request.method==='GET')return jsonResponse(R.describeLabs());
  if(path==='/v1/api/learn'&&request.method==='GET')return jsonResponse(await L.getPaths(env,session));
  if(path==='/v1/api/tools'&&request.method==='GET')return jsonResponse(await L.toolDirectory(env,session));
  if(path.startsWith('/v1/api/lessons/')&&request.method==='GET')return jsonResponse(await L.lesson(env,decodeURIComponent(path.slice(16))));
  if(!await I.sessionUser(env,session))return jsonResponse({error:'Authentication required'},401);
  const recording=path.match(/^\/v1\/api\/recordings\/([a-f0-9]+)$/);if(recording){if(request.method==='POST')return jsonResponse(await Audio.saveRecording(env,session,recording[1],body));if(request.method==='GET'){const r=await Audio.readRecording(env,session,recording[1]);return new Response(r.bytes,{headers:{'content-type':r.mime,'cache-control':'private, no-store','x-content-type-options':'nosniff'}})}}
  if(path==='/v1/api/admin'&&request.method==='GET')return jsonResponse(await Admin.adminOverview(env,session));
  if(path==='/v1/api/admin/moderation'&&request.method==='POST')return jsonResponse(await Admin.resolveModeration(env,session,body.id,body.reason));
  if(path==='/v1/api/admin/organization-verification'&&request.method==='POST')return jsonResponse(await Admin.resolveOrganizationVerification(env,session,body.id,body.state,body.reason));
  if(path==='/v1/api/moderation/report'&&request.method==='POST')return jsonResponse(await Admin.reportModeration(env,session,body));
  if(path==='/v1/api/labs/run'&&request.method==='POST')return jsonResponse(await R.runLab(env,session,body));
  if(path==='/v1/api/labs/progress')return jsonResponse(await R.labProgress(env,session));
  if(path==='/v1/api/ai')return jsonResponse(await AI.aiSettings(env,session));
  if(path==='/v1/api/ai/connect'&&request.method==='POST')return jsonResponse(await AI.connectKey(env,session,body.provider,body.key));
  if(path==='/v1/api/ai/disconnect'&&request.method==='POST')return jsonResponse(await AI.disconnectKey(env,session,body.provider));
  if(path==='/v1/api/organizations/shareable'&&request.method==='GET')return jsonResponse(await C.shareableOrganizations(env,session));
  if(path==='/v1/api/organizations')return jsonResponse(request.method==='POST'?await O.createOrganization(env,session,body):await C.organizations(env,session));
  if(path==='/v1/api/invitations/assessments')return jsonResponse(request.method==='POST'?await C.acceptAssessmentInvitation(env,session,body.id):await C.candidateInvitations(env,session));
  if(path==='/v1/api/invitations/member'&&request.method==='POST')return jsonResponse(await O.acceptMemberInvitation(env,session,body.token));
  if(path==='/v1/api/hackathons')return jsonResponse(await X.listHackathons(env,session));
  if(path==='/v1/api/hackathons/invites')return jsonResponse(request.method==='POST'?await X.respondTeam(env,session,body.id,body.accept):await X.teamInvites(env,session));
  if(path==='/v1/api/hackathons/team'&&request.method==='POST')return jsonResponse(await X.createTeam(env,session,body.id,body.name));
  if(path==='/v1/api/hackathons/leaderboard')return jsonResponse(await X.hackLeaderboard(env,session,url.searchParams.get('id')));
  if(path==='/v1/api/hackathons/judge'&&request.method==='POST')return jsonResponse(await X.judgeHackathon(env,session,body.submission,body));
  const hack=path.match(/^\/v1\/api\/hackathons\/team\/([a-f0-9]+)(?:\/(invite|save|submit|appeal))?$/);
  if(hack){const [,id,op]=hack;if(request.method==='GET'&&!op)return jsonResponse(await X.workspace(env,session,id));if(request.method==='POST'){if(op==='invite')return jsonResponse(await X.inviteTeam(env,session,id,body.userId));if(op==='save')return jsonResponse(await X.saveWorkspace(env,session,id,body.artifact));if(op==='submit')return jsonResponse(await X.submitHackathon(env,session,id,body.version));if(op==='appeal')return jsonResponse(await X.appealHackathon(env,session,id,body.reason))}}
  const hadmin=path.match(/^\/v1\/api\/hackathon-admin\/([a-f0-9]+)\/(create|judge)$/);if(hadmin&&request.method==='POST')return jsonResponse(hadmin[2]==='create'?await X.createHackathon(env,session,hadmin[1],body):await X.assignHackJudge(env,session,hadmin[1],body.id,body.userId));
  if(path==='/v1/api/competitions'&&request.method==='GET')return jsonResponse(await K.competitions(env,session));
  if(path==='/v1/api/competitions/register'&&request.method==='POST')return jsonResponse(await K.registerCompetition(env,session,body.id));
  if(path==='/v1/api/competitions/submit'&&request.method==='POST')return jsonResponse(await K.submitCompetition(env,session,body.registrationId,body.artifact));
  if(path==='/v1/api/competitions/leaderboard'&&request.method==='GET')return jsonResponse(await K.leaderboard(env,session,url.searchParams.get('id')));
  if(path==='/v1/api/competitions/judge'&&request.method==='POST')return jsonResponse(await K.judgeScore(env,session,body.submission,body));
  const contest=path.match(/^\/v1\/api\/competition-admin\/([a-f0-9]+)\/(.*)$/);if(contest&&request.method==='POST'){const [,org,op]=contest;if(op==='create')return jsonResponse(await K.createCompetition(env,session,org,body));if(op==='activate')return jsonResponse(await K.activateCompetition(env,session,org,body.id));if(op==='invite')return jsonResponse(await K.inviteContestant(env,session,org,body.id,body.userId));if(op==='judge')return jsonResponse(await K.assignJudge(env,session,org,body.id,body.userId))}
  if(path==='/v1/api/intros')return jsonResponse(request.method==='POST'?await H.respondIntro(env,session,body.id,body.accept):await H.ownIntros(env,session));
  const hiring=path.match(/^\/v1\/api\/hiring\/([a-f0-9]+)\/(.*)$/);
  if(hiring){const [,org,op]=hiring;
   if(request.method==='GET'){if(op==='pipeline')return jsonResponse(await H.pipeline(env,session,org));if(op==='discover')return jsonResponse(await H.discover(env,session,org,Object.fromEntries(url.searchParams)));if(op==='evidence')return jsonResponse(await H.sharedEvidence(env,session,org,url.searchParams.get('candidate')));if(op==='intro')return jsonResponse(await H.introStatus(env,session,org,url.searchParams.get('id')))}
   if(request.method==='POST'){if(op==='shortlist')return jsonResponse(await H.shortlist(env,session,org,body.candidate,body.note));if(op==='intro')return jsonResponse(await H.requestIntro(env,session,org,body.candidate,body.message));if(op==='requisition')return jsonResponse(await H.createRequisition(env,session,org,body.title,body.description));if(op==='application')return jsonResponse(await H.addApplication(env,session,org,body.requisition,body.intro));if(op==='stage')return jsonResponse(await H.moveApplication(env,session,org,body.id,body.stage,body.note))}
  }
  const company=path.match(/^\/v1\/api\/organizations\/([a-f0-9]+)(?:\/(.*))?$/);
  if(company){const [,org,op]=company;
   if(request.method==='GET'){if(!op)return jsonResponse(await C.companyHome(env,session,org));if(op==='team')return jsonResponse(await C.team(env,session,org));if(op==='review')return jsonResponse(await C.reviewQueue(env,session,org))}
   if(request.method==='POST'){if(!op)return jsonResponse(await C.updateOrganizationProfile(env,session,org,body));if(op==='verification')return jsonResponse(await C.requestVerification(env,session,org,body.evidence));if(op==='member/invite'){const m=await O.createMemberInvitation(env,session,org,body.email,body.role);await env.MAILER.send({email:body.email,deliveryToken:m.deliveryToken,kind:'membership'});return jsonResponse({id:m.id})}if(op==='member/revoke'){await O.revokeMembership(env,session,org,body.userId);return jsonResponse({revoked:true})}if(op==='assessment')return jsonResponse(await C.createCompanyAssessment(env,session,org,body));if(op==='assessment/test')return jsonResponse(await C.enableLocalTest(env,session,org,body.id));if(op==='assessment/invite')return jsonResponse(await C.inviteAssessment(env,session,org,body.id,body.email));if(op==='assessment/reviewer')return jsonResponse(await C.assignReviewer(env,session,org,body.id,body.attempt,body.reviewer))}
  }
  if(path==='/v1/api/profile')return jsonResponse(request.method==='POST'?await T.updateProfile(env,session,body):await T.ownProfile(env,session));
  if(path==='/v1/api/progress'&&request.method==='GET')return jsonResponse(await T.myProgress(env,session));
  if(path==='/v1/api/work')return jsonResponse(request.method==='POST'?await T.createWork(env,session,body):await T.listWork(env,session,url.searchParams.get('q')||''));
  const work=path.match(/^\/v1\/api\/work\/([a-f0-9]+)(?:\/(delete|share))?$/);
  if(work){const [,id,action]=work;if(request.method==='GET'&&!action)return jsonResponse(await T.workDetail(env,session,id));if(request.method==='POST')return jsonResponse(action==='delete'?await T.deleteWork(env,session,id):action==='share'?await T.shareWork(env,session,id,body):await T.editWork(env,session,id,body))}
  if(path==='/v1/api/work/revoke'&&request.method==='POST')return jsonResponse(await T.revokeShare(env,session,body.id));
  if(path==='/v1/api/learn/start'&&request.method==='POST')return jsonResponse(await L.markLearning(env,session,body.module));
  if(path==='/v1/api/learn/submit'&&request.method==='POST')return jsonResponse(await L.exercise(env,session,body.module,body.answer));
  if(path==='/v1/api/attempts'&&request.method==='POST')return jsonResponse(await A.beginAttempt(env,session,body.scenario,body.idempotencyKey,body.retryOf??null),201);
  const attempt=path.match(/^\/v1\/api\/attempts\/([a-f0-9]+)(?:\/(submit|evaluate|draft|run|calls\/[a-f0-9]+\/(start|turn|finish|retry|score)))?$/);
  if(attempt){const [,id,action]=attempt;if(request.method==='GET'&&!action)return jsonResponse(await A.ownAttempt(env,session,id));if(request.method==='POST'){if(action==='run')return jsonResponse(await A.runTask(env,session,id,body));if(action==='draft')return jsonResponse(await A.saveDraft(env,session,id,body.answers));if(action==='submit')return jsonResponse(await A.submitAttempt(env,session,id,body.answers));if(action==='evaluate')return jsonResponse(publicResult(await A.evaluateSubmission(env,session,id)));if(action?.startsWith('calls/')){const [,cid,op]=action.split('/');const result=op==='retry'?await A.retryCall(env,session,id,cid):op==='score'?await A.scoreCall(env,session,id,cid):op==='start'?await A.startCall(env,session,id,cid):op==='turn'?await A.addCallTurn(env,session,id,cid,body.utterance):await A.finishCall(env,session,id,cid);return jsonResponse(op==='score'?publicResult(result):result)}}}
  if(path==='/v1/api/notifications'&&request.method==='GET')return jsonResponse(await ownNotifications(env,session));
  if(path==='/v1/api/privacy'&&request.method==='POST')return jsonResponse(await requestPrivacyOperation(env,session,body.kind));
  if(path==='/v1/api/consent'&&request.method==='POST')return jsonResponse(await recordConsent(env,session,body.purpose,body.scope,body.version));
  if(path==='/v1/api/appeals'&&request.method==='POST')return jsonResponse(await A.openAppeal(env,session,body.result,body.reason));
  return jsonResponse({error:'Not found'},404);
 }catch(e){const error=String(e.message||'Request failed');return jsonResponse({error:/SQLITE|constraint|database|syntax|column|binding/i.test(error)?'Operation rejected':error},400)}
}
