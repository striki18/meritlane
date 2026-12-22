import {createServer} from 'node:http';
import {mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {openLocalApplication} from './sqlite-adapter.mjs';
import {runIsolatedSQL} from './sql-exercise.mjs';
import {localAPI} from '../../src/v1/local-api.js';
import {authorizeFormalAttempt} from '../../src/v1/company.js';
import {providerAdapters} from '../../src/v1/provider-adapters.js';
import {gatewayServices} from '../../src/v1/ai-gateway.js';
import {seedPractice} from './seed-practice.mjs';
import {seedLearning} from './seed-learning.mjs';
import {seedRoles} from '../../src/v1/organization-foundation.js';
const dir=resolve(process.env.MERITLANE_LOCAL_DATA||'local-data');mkdirSync(dir,{recursive:true,mode:0o700});mkdirSync(join(dir,'mail'),{recursive:true,mode:0o700});
mkdirSync(join(dir,'objects'),{recursive:true,mode:0o700});
const app=openLocalApplication(join(dir,'application.sqlite'));
const env={LOCAL_TEST_MODE:true,APP_DB:app.APP_DB,SQL:{run:runIsolatedSQL},MAILER:{mode:'local-file-test-adapter',async send(message){writeFileSync(join(dir,'mail',crypto.randomUUID()+'.json'),JSON.stringify(message,null,2),{mode:0o600})}}};
const objectPath=key=>{if(!/^recordings\/[a-f0-9]+$/.test(key))throw Error('Invalid object key');return join(dir,'objects',key.split('/')[1])};
env.OBJECTS={put:async(key,bytes)=>writeFileSync(objectPath(key),bytes,{mode:0o600,flag:'wx'}),get:async key=>readFileSync(objectPath(key)),remove:async key=>rmSync(objectPath(key),{force:true})};
env.CREDENTIAL_MASTER_KEY=process.env.MERITLANE_CREDENTIAL_MASTER_KEY;env.AI_ADAPTERS=providerAdapters();Object.assign(env,gatewayServices(env));
env.authorizeFormalAttempt=(u,s)=>authorizeFormalAttempt(env,u,s);
await seedRoles(env);await seedLearning(env);await seedPractice(env);
const port=Number(process.env.PORT||8788);
const server=createServer(async(req,res)=>{
 try{if(req.headers.host!=='127.0.0.1:'+port){res.writeHead(403);return res.end('Loopback host required')}
 const parts=[];let n=0;for await(const chunk of req){n+=chunk.length;if(n>(req.url.startsWith('/v1/api/recordings/')?1400000:300000)){res.writeHead(413);return res.end('Too large')}parts.push(chunk)}
 const url=new URL(req.url,'http://127.0.0.1:'+port);let response;
 if(url.pathname.startsWith('/v1/api/'))response=await localAPI(env,new Request(url,{method:req.method,headers:req.headers,...(['GET','HEAD'].includes(req.method)?{}:{body:Buffer.concat(parts)})}));
 else if(url.pathname==='/'||url.pathname==='/v1/')response=new Response(readFileSync(new URL('../../src/v1/public/index.html',import.meta.url)),{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store'}});
 else if(url.pathname==='/v1/app.js')response=new Response(readFileSync(new URL('../../src/v1/public/app.js',import.meta.url)),{headers:{'content-type':'text/javascript; charset=utf-8','cache-control':'no-store'}});
 else response=new Response('Not found',{status:404});
 res.writeHead(response.status,{...Object.fromEntries(response.headers),'x-content-type-options':'nosniff','referrer-policy':'no-referrer','content-security-policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'"});res.end(Buffer.from(await response.arrayBuffer()));
 }catch{res.writeHead(500);res.end('Local server error')}
});
server.listen(port,'127.0.0.1',()=>console.log('Local development only: http://127.0.0.1:'+port+'/v1/ (email adapter writes to ignored local-data/mail)'));process.on('SIGINT',()=>server.close(()=>{app.db.close();process.exit(0)}));
