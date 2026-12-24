import assert from 'node:assert/strict';
import {openLocalApplication} from './local/sqlite-adapter.mjs';
import {createMailer,createBrevoMailer} from './local/mailer.mjs';
import {localAPI} from '../src/v1/local-api.js';

const origin='https://meritlane.example.invalid';
const config={NODE_ENV:'production', MERITLANE_PUBLIC_ORIGIN:origin, MERITLANE_MAIL_MODE:'brevo',
  BREVO_API_KEY:'synthetic', MERITLANE_MAIL_FROM:'MeritLane <test@example.invalid>'};
assert.equal(createMailer({env:config}).mode,'brevo');
assert.throws(()=>createMailer({env:{...config,BREVO_API_KEY:''}}));
for(const value of ['http://example.invalid',origin+'/path',origin+'?token=x','https://user@example.invalid']){
  assert.throws(()=>createMailer({env:{...config,MERITLANE_PUBLIC_ORIGIN:value}}));
}
const app=openLocalApplication(':memory:');
let payload,status=201;
const mailer=createBrevoMailer({apiKey:config.BREVO_API_KEY,from:config.MERITLANE_MAIL_FROM,publicOrigin:origin,
  fetchImpl: async (url,options)=>{
    assert.equal(url,'https://api.brevo.com/v3/smtp/email');
    assert.equal(options.method,'POST');
    assert.equal(options.redirect,'error');
    assert.equal(options.headers['api-key'],'synthetic');
    payload=JSON.parse(options.body);
    assert.deepEqual(payload.sender,{name:'MeritLane',email:'test@example.invalid'});
    if(status===0) throw Error('private provider detail synthetic');
    if(status===202) return Response.json({},{status:201});
    return Response.json(status===201?{messageId:'fixture'}:{message:'private provider detail'},{status});
  }});
async function request(path,body){
  return localAPI({...app,MAILER:mailer},new Request(origin+'/v1/api/auth/'+path,{
    method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)}));
}
try {
  const email='candidate@example.invalid';
  const response=await request('request',{email});
  assert.deepEqual(await response.json(),{sent:true,delivery:'brevo'});
  assert.deepEqual(payload.to,[{email}]);
  assert.ok(payload.textContent.includes(origin));
  const token=payload.textContent.match(/[a-f0-9]{64}/)[0];
  const verified=await request('verify',{token});
  assert.match(verified.headers.get('set-cookie'),/Secure/);
  assert.equal((await verified.json()).user.email,email);
  assert.equal((await request('verify',{token})).ok,false);
  await mailer.send({kind:'membership',email,deliveryToken:'invite-fixture'});
  assert.match(payload.textContent,/invite-fixture/);
  for(status of [401,429,500,0,202]){
    const failure=await request('request',{email});
    assert.equal(failure.ok,false);
    assert.doesNotMatch(await failure.text(),/private provider detail|synthetic/);
  }
  console.log('PASS simulated Brevo transport, verification, replay denial, invitation and provider errors');
} finally {app.db.close()}
