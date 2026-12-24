import {applicationDB,getOne,getAll,statement,atomic,auditStatement,randomId,utcNow,hashText} from './db.js';
import {requireUser} from './talent.js';

// Only candidate-authored deliverables from the public practice catalogue.
// No SQL solutions, objective answer keys, calls, private briefs or employer work.
export async function savePractice(env,session,attemptId) {
  const user=await requireUser(env,session),db=applicationDB(env);
  const row=await getOne(db,`SELECT s.id,s.snapshot,s.content_hash,t.title,t.track
    FROM submissions s JOIN attempts a ON a.id=s.attempt_id
    JOIN assessment_attempt_policies p ON p.attempt_id=a.id
    JOIN scenario_versions v ON v.id=a.scenario_id JOIN assessment_templates t ON t.id=v.template_id
    WHERE a.id=? AND a.user_id=? AND p.kind='practice' AND v.visibility='practice'
    AND t.id LIKE 'archive-practice:%' AND EXISTS(SELECT 1 FROM results WHERE submission_id=s.id)`,attemptId,user.id);
  if(!row || await hashText(row.snapshot)!==row.content_hash) throw Error('Evaluated practice submission unavailable.');
  const {answers}=JSON.parse(row.snapshot);
  const fields=row.track==='gtm' ? [['workflow','Workflow'],['safety','Safeguards']] :
    [['target','Account selection'],['outreach','Outreach'],['handoff','Handoff']];
  const content=fields.filter(([key])=>typeof answers[key]==='string'&&answers[key].trim())
    .map(([key,label])=>label+'\n'+answers[key]).join('\n\n');
  if(!content||content.length>180000) throw Error('No suitable work sample available.');
  const existing=await getOne(db,"SELECT id FROM work_items WHERE user_id=? AND source_type='practice' AND source_id=? AND deleted_at IS NULL",user.id,row.id);
  if(existing) return existing;
  const id=randomId(),now=utcNow();
  await atomic(db,[
    statement(db,"INSERT INTO work_items VALUES(?,?,?,'document','','[]','practice',?,?,?,NULL)",id,user.id,row.title,row.id,now,now),
    statement(db,'INSERT INTO work_versions VALUES(?,?,1,?,?,?)',randomId(),id,content,await hashText(content),now),
    auditStatement(db,user.id,null,'practice_saved','work_item',id)
  ]);
  return {id};
}

const samples = `SELECT p.byline,p.published_at,s.title,v.version,v.content,
 CASE WHEN w.source_type='practice' AND v.version=1 THEN t.title END AS practice,
 CASE WHEN w.source_type='practice' AND v.version=1 THEN sub.submitted_at END AS submitted
 FROM portfolios p JOIN users u ON u.id=p.user_id AND u.status='active'
 JOIN portfolio_samples s ON s.user_id=p.user_id
 JOIN work_versions v ON v.id=s.version_id
 JOIN work_items w ON w.id=v.item_id AND w.user_id=s.user_id
 LEFT JOIN submissions sub ON w.source_type='practice' AND sub.id=w.source_id
 LEFT JOIN attempts a ON a.id=sub.attempt_id AND a.user_id=w.user_id
 LEFT JOIN scenario_versions sv ON sv.id=a.scenario_id
 LEFT JOIN assessment_templates t ON t.id=sv.template_id
 WHERE p.token=? AND w.deleted_at IS NULL AND (w.source_type IS NULL OR w.source_type='practice') ORDER BY s.position`;

export async function readPortfolio(env,token) {
  if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token)) return null;
  const db=applicationDB(env);
  // Resolve link and samples in one snapshot so a replaced link cannot read its successor.
  const rows=await getAll(db,samples,token);
  if(!rows.length) return null;
  const {byline,published_at:published}=rows[0];
  return {byline,published,items:rows.map(({byline,published_at,...item})=>item)};
}

export async function managePortfolio(env,session,body) {
  const {id}=await requireUser(env,session),db=applicationDB(env);
  if(!body) {
    const current=await getOne(db,'SELECT token,byline FROM portfolios WHERE user_id=?',id);
    if(!current) return {};
    const live=await readPortfolio(env,current.token);
    return {...current,samples:live?.items.map(({title,version})=>({title,version}))??[]};
  }
  const jobs=[statement(db,'DELETE FROM portfolios WHERE user_id=?',id)];
  if(body.action==='revoke'){
    await atomic(db,[...jobs,auditStatement(db,id,null,'portfolio_revoked','portfolio',id)]);
    return {};
  }
  const {byline,items,consent}=body;
  if(body.action!=='publish'||consent!=='public-samples-v1'||typeof byline!=='string'||!byline.trim()||byline.length>100||
    !Array.isArray(items)||!items.length||items.length>6||new Set(items.map(x=>x.versionId)).size!==items.length)
    throw Error('Confirm your public name and select one to six distinct samples.');
  const token=randomId()+randomId();
  jobs.push(statement(db,'INSERT INTO portfolios VALUES(?,?,?,?)',id,token,byline.trim(),utcNow()));
  for(const [index,item] of items.entries()){
    const row=await getOne(db,`SELECT w.title,length(trim(v.content)) AS size FROM work_versions v
      JOIN work_items w ON w.id=v.item_id WHERE v.id=? AND w.user_id=? AND w.deleted_at IS NULL
      AND (w.source_type IS NULL OR w.source_type='practice')`,item.versionId,id);
    if(!row?.size||row.title!==item.title) throw Error('Sample unavailable or changed. Reload My Work and review it again.');
    jobs.push(statement(db,'INSERT INTO portfolio_samples VALUES(?,?,?,?)',id,index,item.versionId,row.title));
  }
  jobs.push(auditStatement(db,id,null,'portfolio_published','portfolio',id,{consent,versions:items.map(x=>x.versionId)}));
  await atomic(db,jobs);
  return {token,byline:byline.trim()};
}
