/* Application DB foundation. This layer refuses to run without a dedicated binding. */
export function applicationDB(env){
 if(!env.APP_DB||env.APP_DB===env.DB)throw new Error('A physically separate APP_DB is required; never use the SQL exercise DB.');
 return env.APP_DB;
}
export const statement=(db,sql,...params)=>db.prepare(sql).bind(...params);
export async function getOne(db,sql,...params){return statement(db,sql,...params).first()}
export async function getAll(db,sql,...params){return (await statement(db,sql,...params).all()).results}
export async function execute(db,sql,...params){return statement(db,sql,...params).run()}
export async function atomic(db,statements){return db.batch(statements)}
export const randomId=()=>crypto.randomUUID().replaceAll('-','');
export const utcNow=()=>Date.now();
export const hashText=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),x=>x.toString(16).padStart(2,'0')).join('');
export const canonicalJson=v=>JSON.stringify(v,(_,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
export function auditStatement(db,actor,org,event,resource,id,metadata={}){return statement(db,'INSERT INTO audit_events(id,actor_user_id,org_id,event_type,resource_type,resource_id,metadata,at) VALUES(?,?,?,?,?,?,?,?)',randomId(),actor,org,event,resource,id,JSON.stringify(metadata),utcNow())}
