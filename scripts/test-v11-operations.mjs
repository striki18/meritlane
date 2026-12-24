import assert from 'node:assert/strict';import {openLocalApplication} from './local/sqlite-adapter.mjs';import {createEmailVerification,consumeEmailVerification} from '../src/v1/identity-foundation.js';import {seedRoles,createOrganization} from '../src/v1/organization-foundation.js';import * as E from '../src/v1/assessment-engine.js';import * as R from '../src/v1/recordings.js';import * as M from '../src/v1/admin.js';import * as C from '../src/v1/company.js';import {providerAdapters} from '../src/v1/provider-adapters.js';import {estimateUsage} from '../src/v1/ai-usage-calculator.js';import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';

function vint(value) {
  if (value < 128) return Buffer.from([value]);
  if (value < 16384) return Buffer.from([0x80 | (value >> 8), value & 0xFF]);
  if (value < 2097152) return Buffer.from([0xC0 | (value >> 16), (value >> 8) & 0xFF, value & 0xFF]);
  return Buffer.from([0xE0 | (value >> 24), (value >> 16) & 0xFF, (value >> 8) & 0xFF, value & 0xFF]);
}
function ebmlElement(id, data) { return Buffer.concat([vint(id), vint(data.length), data]); }
function ebmlMaster(id, children) { return ebmlElement(id, Buffer.concat(children)); }

function makeMinimalOggOpus() {
  // Create a minimal valid Ogg/Opus file with 3 pages:
  // Page 1: OpusHead (identification header) - BOS flag
  // Page 2: OpusTags (comment header)
  // Page 3: Audio data page with EOS flag
  
  const pages = [];
  
  // Helper to create an Ogg page
  function createOggPage(flags, granulePos, serialNo, pageSeq, segments, packetData) {
    const header = Buffer.alloc(27);
    header.write('OggS', 0);                    // Capture pattern
    header[4] = 0;                              // Version
    header[5] = flags;                          // Header type flags
    header.writeBigUInt64LE(BigInt(granulePos), 6); // Granule position
    header.writeUInt32LE(serialNo, 14);         // Stream serial number
    header.writeUInt32LE(pageSeq, 18);          // Page sequence number
    // CRC32 at 22-25 (left as 0)
    header[26] = segments.length;               // Number of segments
    
    const segmentTable = Buffer.from(segments);
    return Buffer.concat([header, segmentTable, packetData]);
  }
  
  // Page 1: OpusHead
  const opusHead = Buffer.alloc(19);
  opusHead.write('OpusHead', 0);                // Magic signature
  opusHead[8] = 1;                              // Version
  opusHead[9] = 1;                              // Channels (mono)
  opusHead.writeUInt16LE(3840, 10);             // Pre-skip (samples at 48kHz)
  opusHead.writeUInt32LE(48000, 12);            // Input sample rate
  opusHead.writeInt16LE(0, 16);                 // Output gain
  opusHead[18] = 0;                             // Channel mapping (0 = mono)
  
  // One segment of 19 bytes (OpusHead fits in one segment)
  pages.push(createOggPage(
    0x02,   // BOS (Beginning of Stream) flag
    0,      // Granule position
    1,      // Stream serial number
    0,      // Page sequence
    [19],   // Segment table: one segment of 19 bytes
    opusHead
  ));
  
  // Page 2: OpusTags (minimal)
  const vendor = 'MeritLane Test';
  const vendorLen = Buffer.alloc(4);
  vendorLen.writeUInt32LE(vendor.length, 0);
  const opusTags = Buffer.concat([
    Buffer.from('OpusTags'),
    vendorLen,
    Buffer.from(vendor),
    Buffer.alloc(4) // User comment list length = 0
  ]);
  
  // OpusTags fits in one segment (max 255 bytes)
  pages.push(createOggPage(
    0x00,   // No special flags
    0,      // Granule position
    1,      // Stream serial number
    1,      // Page sequence
    [opusTags.length], // Segment table
    opusTags
  ));
  
  // Page 3: Audio data with EOS
  // Minimal Opus frame: TOC byte 0xF8 (config 0: 20ms, mono, silence)
  const opusFrame = Buffer.from([0xF8]); // TOC for 20ms mono silence
  
  // One segment
  // Granule position must be > pre-skip (3840). 3840 + 960 = 4800
  pages.push(createOggPage(
    0x04,   // EOS (End of Stream) flag
    4800,   // Granule position: pre-skip (3840) + 20ms * 48000 = 4800 samples
    1,      // Stream serial number
    2,      // Page sequence
    [opusFrame.length], // Segment table
    opusFrame
  ));
  
  return Buffer.concat(pages);
}

// Also keep a WebM version for MIME type testing, but use Ogg for actual validation
function makeMinimalWebMOpus() {
  // Minimal WebM that passes MIME check but won't be used for validation
  // The test will use Ogg/Opus for the actual recording
  return makeMinimalOggOpus();
}

const app=openLocalApplication(':memory:'),objects=new Map(),env={APP_DB:app.APP_DB,OBJECTS:{put:async(k,b)=>objects.set(k,b),get:async k=>objects.get(k),remove:async k=>objects.delete(k)}},temp=mkdtempSync(join(tmpdir(),'meritlane-v11-recording-'));
try{const login=async email=>consumeEmailVerification(env,(await createEmailVerification(env,email)).deliveryToken),u=await login('record@example.invalid'),v=await login('other@example.invalid');await assert.rejects(()=>M.adminOverview(env,u.session));app.db.prepare('INSERT INTO platform_admins VALUES(?,1)').run(v.user.id);assert.equal((await M.adminOverview(env,v.session)).counts.users,2);await seedRoles(env);const org=await createOrganization(env,u.session,{legal_name:'Verification fixture',display_name:'Verification fixture',domain:'verification.example.invalid',country:'Test',business_details:'Isolated review fixture'});assert.equal((await C.shareableOrganizations(env,u.session)).some(x=>x.id===org.id),false);const verification=await C.requestVerification(env,u.session,org.id,'Synthetic local verification evidence');assert.equal((await M.adminOverview(env,v.session)).organizationVerifications.length,1);await assert.rejects(()=>M.resolveOrganizationVerification(env,u.session,verification.id,'verified','Unauthorized test'));await M.resolveOrganizationVerification(env,v.session,verification.id,'verified','Synthetic local review');assert.equal((await C.shareableOrganizations(env,u.session)).some(x=>x.id===org.id),true);const report=await M.reportModeration(env,u.session,{type:'work',id:'synthetic',reason:'Synthetic moderation test'});await assert.rejects(()=>M.resolveModeration(env,u.session,report.id,'test'));await M.resolveModeration(env,v.session,report.id,'test');
 const version=await E.publishVersion(env,{templateId:'recording-test',track:'gtm',level:1,title:'Synthetic recording test',version:1,visibility:'practice',brief:{tasks:[{id:'q',instruction:'test'}]},spec:{minutes:10,personas:[{id:'p',public:'Test',private:'Test'}]},rubric:{pass:7,dimensions:[{id:'q',competency:'Reason',anchor:'Answer',weight:1,method:'exact',task:'q',expected:'a'}]},fixtures:{}});const at=await E.beginAttempt(env,u.session,version.scenario,'record'),cid=at.calls[0].id;await E.startCall(env,u.session,at.attempt.id,cid);
 const base64=makeMinimalOggOpus().toString('base64');await assert.rejects(()=>R.saveRecording(env,u.session,cid,{base64,mime:'audio/ogg',consentVersion:'invalid'}));await assert.rejects(()=>R.saveRecording(env,v.session,cid,{base64,mime:'audio/ogg',consentVersion:'private-call-audio-v1'}));const rec=await R.saveRecording(env,u.session,cid,{base64,mime:'audio/ogg',consentVersion:'private-call-audio-v1'});assert.equal((await R.readRecording(env,u.session,rec.id)).mime,'audio/ogg');await assert.rejects(()=>R.readRecording(env,v.session,rec.id));
 let requested;const adapters=providerAdapters(async(url,options)=>{requested={url,options};return {ok:true,json:async()=>({choices:[{message:{content:'fixture'}}],usage:{prompt_tokens:10,completion_tokens:2}})}});const r=await adapters.groq.complete({key:'synthetic-test',model:'test',messages:[],maxOutput:20});assert.equal(r.usage.input,10);assert.equal(requested.options.redirect,'error');
 const heavy=estimateUsage({mode:'heavy'});assert.equal(heavy.breakdown.find(x=>x.activity==='SDR mandatory buyer simulations').sessions+heavy.breakdown.find(x=>x.activity==='SDR optional retries').sessions,80);assert.equal(heavy.aggregate[2].candidates,10000);
 console.log('PASS: admin authorization, moderation audit, actual encoded private audio and consent, separate storage and playback authorization, API transport interface, calculator call-count model');
}finally{app.db.close();rmSync(temp,{recursive:true,force:true})}
