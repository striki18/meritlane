import {getAll} from './db.js';
import {requireAdmin} from './admin.js';

const fields=['timestamp','provider','model','reported_model','input_tokens','output_tokens','total_tokens','activity',
  'latency_ms','status','retries','requests_day','tokens_day','reserved_tokens'];
function cell(value) {
  let s=String(value??'');
  if(/^\s*[=+@-]/.test(s)) s="'"+s;
  return '"'+s.replaceAll('"','""')+'"';
}

export async function usagePage(env,session,page=0) {
  const {db}=await requireAdmin(env,session);
  if(!Number.isSafeInteger(page)||page<0||page>1000000)throw Error('Invalid page');
  const rows=await getAll(db,`SELECT u.started_at AS timestamp,c.provider,c.model,c.reported_model,
    u.input_tokens,u.output_tokens,u.input_tokens+u.output_tokens AS total_tokens,
    u.workload AS activity,u.latency_ms,u.status,c.retries,c.requests_day,c.tokens_day,u.reserved_tokens
    FROM ai_usage u LEFT JOIN ai_usage_context c ON c.usage_id=u.id
    ORDER BY u.started_at DESC,u.id DESC LIMIT 101 OFFSET ?`,page*100);
  return {fields,more:rows.length>100,rows:rows.slice(0,100).map(r=>({...r,timestamp:new Date(r.timestamp).toISOString()}))};
}

export function usageCSV({rows}) {
  const csv=[fields.join(','),...rows.map(row=>fields.map(k=>cell(row[k])).join(','))].join('\r\n');
  return new Response(csv,{headers:{'content-type':'text/csv; charset=utf-8','cache-control':'no-store',
    'content-disposition':'attachment; filename="meritlane-usage.csv"'}});
}
