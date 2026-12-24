import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
const child=fileURLToPath(new URL('./sql-exercise-child.mjs',import.meta.url));
export function runIsolatedSQL({schema,rows,sql}){
 return new Promise((resolve,reject)=>{
  const p=spawn(process.execPath,['--permission','--allow-fs-read='+child,'--max-old-space-size=32',child],{env:{},stdio:['pipe','pipe','pipe'],cwd:tmpdir()});
  let output='',error='',done=false;
  const timeout=setTimeout(()=>{p.kill('SIGKILL');finish(new Error('SQL execution exceeded time limit'))},2000);
  function finish(e,value){if(done)return;done=true;clearTimeout(timeout);e?reject(e):resolve(value)}
  p.on('error',finish);p.stdin.on('error',()=>{});
  p.stdout.on('data',b=>{output+=b;if(output.length>1_000_000){p.kill('SIGKILL');finish(Error('SQL output limit exceeded'))}});
  p.stderr.on('data',b=>{if(error.length<4096)error+=b});
  p.on('exit',code=>{if(code!==0)return finish(Error('SQL execution rejected'));try{finish(null,JSON.parse(output))}catch(e){finish(e)}});
  p.stdin.end(JSON.stringify({schema,rows,sql}));
 });
}
