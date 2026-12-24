import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync, readdirSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {openLocalApplication} from './local/sqlite-adapter.mjs';
import {recoveryDrill} from './local/recovery-drill.mjs';
import {randomId,hashText} from '../src/v1/db.js';

const dir=mkdtempSync(join(tmpdir(),'ml-capacity-'));
const dbPath=join(dir,'application.sqlite');
const origin='http://127.0.0.1:18972';
const email=i=>'talent'+i+'@example.invalid';
const fixture=openLocalApplication(dbPath).db;
const sample='Research • qualify • follow up. '.repeat(60);
const hash=await hashText(sample);
const user=fixture.prepare('INSERT INTO users(id,email,email_verified_at,created_at,updated_at) VALUES(?,?,?,?,?)');
const work=fixture.prepare("INSERT INTO work_items VALUES(?,?,?,'document','','[]',NULL,NULL,?,?,NULL)");
const version=fixture.prepare('INSERT INTO work_versions VALUES(?,?,1,?,?,?)');
fixture.exec('BEGIN');
for(let i=0;i<5000;i++){
  const uid=randomId(), now=Date.now();
  user.run(uid,email(i),now,now,now);
  for(let n=0;n<5;n++){
    const id=randomId();
    work.run(id,uid,'Sequence '+i+' / '+n,now,now);
    version.run(randomId(),id,sample,hash,now);
  }
}
fixture.exec('COMMIT');
fixture.close();
const server=spawn(process.execPath,['scripts/local/server.mjs'],{env:{
  ...process.env,NODE_ENV:'development',PORT:'18972',MERITLANE_DATA_DIR:dir,
  MERITLANE_MAIL_MODE:'file',MERITLANE_PUBLIC_ORIGIN:origin,MERITLANE_AUTH_RATE_LIMIT:'60'
},stdio:['ignore','pipe','inherit']});
let completed=false;
try {
  await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Startup timeout')),15000);
    server.stdout.on('data',chunk=>{if(String(chunk).includes('Local development only')){clearTimeout(timer);resolve()}});
    server.once('exit',(code,signal)=>{clearTimeout(timer);reject(Error('Server exited: '+(signal??code)))});
  });
  const cookies=[];
  async function api(i,path,body,times){
    const start=performance.now();
    const r=await fetch(origin+'/v1/api/'+path,{headers:{origin,cookie:cookies[i]||'','content-type':'application/json'},
      ...(body?{method:'POST',body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(15000)});
    assert.ok(r.ok,path+' '+r.status);
    if(path==='auth/verify')cookies[i]=r.headers.get('set-cookie').split(';')[0];
    const data=await r.json();
    times?.push(performance.now()-start);
    return data;
  }
  for(let i=0;i<50;i++)await api(i,'auth/request',{email:email(i)});
  const mail=join(dir,'mail');
  for(const file of readdirSync(mail)){
    const m=JSON.parse(readFileSync(join(mail,file)));
    const i=Number(m.email.match(/\d+/)[0]);
    assert.equal((await api(i,'auth/verify',{token:m.deliveryToken})).user.email,email(i));
  }
  assert.equal(cookies.filter(Boolean).length,50);
  for(const concurrency of [20,50]){
    const times=[], start=performance.now();
    await Promise.all(Array.from({length:concurrency},async (_,i)=>{
      const paths=['auth/me','learn','practice','work','progress','profile','tools','work','learn/submit','progress'];
      for(let n=0;n<50;n++){
        const step=(n+i)%paths.length, path=paths[step];
        const body=step===7?{title:'Case '+i,kind:'document',content:sample}:step===8?{module:'tool:apollo',answer:'a'}:null;
        const res=await api(i,path,body,times);
        if(step===3)assert.ok(res.every(x=>x.title.startsWith('Sequence '+i+' /')||x.title==='Case '+i));
        if(step===8)assert.equal(res.score,10);
        if(step===7)assert.ok(res.versionId);
      }
    }));
    times.sort((a,b)=>a-b);
    const pct=p=>Math.round(times[Math.ceil(times.length*p)-1]);
    console.log({concurrency,requests:times.length,rps:Math.round(times.length*1000/(performance.now()-start)),p50:pct(.5),p95:pct(.95),p99:pct(.99)});
  }
  completed=true;
} finally {
  if(server.exitCode===null && !server.signalCode){server.kill();await once(server,'exit')}
  try {
    if(completed){
    const db=openLocalApplication(dbPath).db;
    try {
      assert.equal(db.prepare('SELECT count(*) n FROM work_items').get().n,25350);
      assert.equal(db.prepare('SELECT count(*) n FROM learning_evidence').get().n,350);
    } finally {db.close()}
    await recoveryDrill(dir);
    }
  } finally {rmSync(dir,{recursive:true,force:true})}
}
