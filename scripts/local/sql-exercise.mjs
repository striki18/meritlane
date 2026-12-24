import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
const child=fileURLToPath(new URL('./sql-exercise-child.mjs',import.meta.url));
export function runIsolatedSQL({schema,rows,sql}){
 return new Promise((resolve,reject)=>{
  const p=spawn(process.execPath,['--permission','--allow-fs-read='+child,'--max-old-space-size=32',child],{env:{},stdio:['pipe','pipe','pipe'],cwd:tmpdir()});
  let output='',error='',done=false,ready=false;
  // Start the query budget before sending any candidate input. Bound startup separately.
  let timeout=setTimeout(()=>{p.kill('SIGKILL');finish(Error('SQL worker startup timed out'))},10000);
  function finish(e,value){if(done)return;done=true;clearTimeout(timeout);e?reject(e):resolve(value)}
  p.on('error',finish);p.stdin.on('error',()=>{});
  p.stdout.setEncoding('utf8');
  p.stdout.on('data',b=>{
    if(done)return;
    output+=b;
    if(!ready && output==='READY\n'){
      ready=true;
      output='';
      clearTimeout(timeout);
      timeout=setTimeout(()=>{p.kill('SIGKILL');finish(Error('SQL execution exceeded time limit'))},2000);
      p.stdin.end(JSON.stringify({schema,rows,sql}));
    }
    if(output.length>1_000_000){p.kill('SIGKILL');finish(Error('SQL output limit exceeded'))}
  });
  p.stderr.on('data',b=>{if(error.length<4096)error+=b});
  p.on('close',code=>{if(!ready)return finish(Error('SQL worker failed to start'));if(code!==0)return finish(Error('SQL execution rejected'));try{finish(null,JSON.parse(output))}catch(e){finish(e)}});
 });
}
