import {applicationDB,getOne,getAll,statement,atomic,auditStatement,randomId,utcNow} from './db.js';
import {requireUser} from './talent.js';

const samples = `SELECT s.title,v.version,v.content FROM portfolio_samples s
 JOIN work_versions v ON v.id=s.version_id
 JOIN work_items w ON w.id=v.item_id AND w.user_id=s.user_id
 WHERE s.user_id=? AND w.deleted_at IS NULL AND w.source_type IS NULL ORDER BY s.position`;

export async function readPortfolio(env,token) {
  if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token)) return null;
  const db=applicationDB(env);
  const publication=await getOne(db,`SELECT p.user_id,p.byline,p.published_at FROM portfolios p
    JOIN users u ON u.id=p.user_id WHERE token=? AND u.status='active'`,token);
  if(!publication) return null;
  const items=await getAll(db,samples,publication.user_id);
  return items.length ? {byline:publication.byline,published:publication.published_at,items} : null;
}

export async function managePortfolio(env,session,body) {
  const {id}=await requireUser(env,session),db=applicationDB(env);
  if(!body) return await getOne(db,'SELECT token,byline FROM portfolios WHERE user_id=?',id)||{};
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
      AND w.source_type IS NULL`,item.versionId,id);
    if(!row?.size||row.title!==item.title) throw Error('Sample unavailable or changed. Reload My Work and review it again.');
    jobs.push(statement(db,'INSERT INTO portfolio_samples VALUES(?,?,?,?)',id,index,item.versionId,row.title));
  }
  jobs.push(auditStatement(db,id,null,'portfolio_published','portfolio',id,{consent,versions:items.map(x=>x.versionId)}));
  await atomic(db,jobs);
  return {token,byline:byline.trim()};
}
