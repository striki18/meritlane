class APIError extends Error {}
/* Container-level audio validation. No browser-provided MIME or duration is trusted.
 * Supports WebM/Opus, Ogg/Opus, and ISO BMFF AAC/Opus audio-only files.
 * A later isolated media decoder/scanner is needed for full codec integrity/voice authenticity.
 */
const MAX_CLIP_BYTES=1_000_000,MAX_CLIP_SECONDS=60;
const badAudio=()=>{throw new APIError('Invalid or unsupported audio recording. Use audio-only WebM/Opus, Ogg/Opus or MP4/AAC.',415)};
function inspectAudio(bytes,declared){
 if(!(bytes instanceof Uint8Array)||bytes.length<32||bytes.length>MAX_CLIP_BYTES)badAudio();
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),ascii=(p,n)=>String.fromCharCode(...bytes.subarray(p,p+n)),u32=p=>d.getUint32(p),le32=p=>d.getUint32(p,true),u64=p=>Number(d.getBigUint64(p));
 let format,codec,duration;
 if(u32(0)===0x1a45dfa3){
  format='audio/webm';let opus=false,trackId=0,scale=1_000_000,base=0,first=Infinity,last=-Infinity,blockCount=0,header=false,docType=false,segment=false;
  function vint(p,id=false){if(p>=bytes.length)badAudio();let n=1,mask=128;while(n<=8&&!(bytes[p]&mask)){mask>>=1;n++}if(n>8||p+n>bytes.length||id&&n>4)badAudio();let v=id?bytes[p]:bytes[p]&~mask,unknown=!id&&v===mask-1;for(let i=1;i<n;i++){v=v*256+bytes[p+i];unknown&&=bytes[p+i]===255}return [v,n,unknown]}
  function uint(p,n){if(n<1||n>8||p+n>bytes.length)badAudio();let v=0;for(let i=0;i<n;i++)v=v*256+bytes[p+i];if(!Number.isSafeInteger(v))badAudio();return v}
  const masters=new Set([0x1a45dfa3,0x18538067,0x1549a966,0x1654ae6b,0xae,0x1f43b675,0xa0]);
  function scan(p,end,depth,entry=null){if(depth>8)badAudio();while(p<end){const [id,il]=vint(p,true);p+=il;const [size,sl,unknown]=vint(p);p+=sl;const stop=unknown?end:p+size;if(stop>end||stop<p||unknown&&id!==0x18538067&&id!==0x1f43b675)badAudio();
   if(id===0x1a45dfa3)header=true;if(id===0x18538067)segment=true;
   if(id===0x4282){if(ascii(p,size)!=='webm')badAudio();docType=true}
   if(id===0x2ad7b1)scale=uint(p,size);if(id===0xe7)base=uint(p,size);
   if(id===0xae){const t={};scan(p,stop,depth+1,t);if(t.type!==2||t.codec!=='A_OPUS'||!t.number)badAudio();if(opus)badAudio();opus=true;trackId=t.number}
   else if(entry&&id===0xd7)entry.number=uint(p,size);else if(entry&&id===0x83)entry.type=uint(p,size);else if(entry&&id===0x86)entry.codec=ascii(p,size);
   else if(id===0xa3||id===0xa1){const [track,n]=vint(p);if(size<n+4||!opus||track!==trackId)badAudio();const ts=base+d.getInt16(p+n);first=Math.min(first,ts);last=Math.max(last,ts);blockCount++;}
   else if(masters.has(id))scan(p,stop,depth+1,entry);
   p=stop;
  }}scan(0,bytes.length,0);if(!header||!docType||!segment||!opus||blockCount<2||!Number.isSafeInteger(scale)||scale<1||scale>1e9||first<0)badAudio();codec='opus';duration=(last-first)*scale/1e9+.12;
 }else if(ascii(0,4)==='OggS'){
  format='audio/ogg';codec='opus';let p=0,serial=null,seq=0,head=false,granule=0,preSkip=0,pages=0,eos=false;
  while(p<bytes.length){if(p+27>bytes.length||ascii(p,4)!=='OggS'||bytes[p+4]!==0)badAudio();const flags=bytes[p+5],g=Number(d.getBigUint64(p+6,true)),s=le32(p+14),no=le32(p+18),n=bytes[p+26];if(p+27+n>bytes.length||eos)badAudio();let size=0;for(let i=0;i<n;i++)size+=bytes[p+27+i];let start=p+27+n,end=start+size;if(end>bytes.length)badAudio();if(!pages){if(!(flags&2)||ascii(start,8)!=='OpusHead'||size<19||bytes[start+8]!==1)badAudio();serial=s;seq=no;preSkip=d.getUint16(start+10,true);head=true}else if(s!==serial||no!==seq+1)badAudio();seq=no;if(Number.isSafeInteger(g)){if(g<granule)badAudio();granule=g}eos=!!(flags&4);pages++;p=end;}
  if(!head||pages<3||!eos||granule<=preSkip)badAudio();duration=(granule-preSkip)/48000;
 }else if(ascii(4,4)==='ftyp'){
  format='audio/mp4';let trackCount=0,audioTracks=0,hasMdat=false,hasMoov=false,sampleCodec=null,timescale=0,mediaDuration=0,fragmentDuration=0,defaultDuration=0;
  const containers=new Set(['moov','trak','mdia','minf','stbl','moof','traf','mvex']);
  function scan(p,end,depth){if(depth>10)badAudio();while(p<end){if(p+8>end)badAudio();let size=u32(p),name=ascii(p+4,4),h=8;if(size===1){if(p+16>end)badAudio();size=u64(p+8);h=16}else if(size===0)size=end-p;let s=p+h,e=p+size;if(!Number.isSafeInteger(size)||size<h||e>end)badAudio();
   if(name==='moov')hasMoov=true;if(name==='trak')trackCount++;if(name==='mdat'&&e>s)hasMdat=true;
   if(name==='hdlr'){if(e-s<12||ascii(s+8,4)!=='soun')badAudio();audioTracks++}
   if(name==='mdhd'){const ver=bytes[s];if(ver===0&&e-s>=20){timescale=u32(s+12);mediaDuration=u32(s+16)}else if(ver===1&&e-s>=32){timescale=u32(s+20);mediaDuration=u64(s+24)}else badAudio()}
   if(name==='stsd'){if(e-s<16||u32(s+4)!==1)badAudio();const entrySize=u32(s+8);if(entrySize<36||s+8+entrySize>e)badAudio();const kind=ascii(s+12,4);if(!['mp4a','Opus'].includes(kind))badAudio();sampleCodec=kind==='Opus'?'opus':'aac'}
   if(name==='trex'&&e-s>=24)defaultDuration=u32(s+12);
   if(name==='tfhd'&&e-s>=8){const flags=u32(s)&0xffffff;let q=s+8;if(flags&1)q+=8;if(flags&2)q+=4;if(flags&8){if(q+4>e)badAudio();defaultDuration=u32(q)}}
   if(name==='trun'){if(e-s<8)badAudio();const flags=u32(s)&0xffffff,count=u32(s+4);if(count>100000)badAudio();let q=s+8;if(flags&1)q+=4;if(flags&4)q+=4;for(let j=0;j<count;j++){let dur=defaultDuration;if(flags&0x100){if(q+4>e)badAudio();dur=u32(q);q+=4}if(flags&0x200)q+=4;if(flags&0x400)q+=4;if(flags&0x800)q+=4;if(q>e||dur<1)badAudio();fragmentDuration+=dur}}
   if(containers.has(name))scan(s,e,depth+1);p=e;
  }}scan(0,bytes.length,0);if(!hasMoov||!hasMdat||trackCount!==1||audioTracks!==1||!sampleCodec||!timescale)badAudio();codec=sampleCodec;duration=Math.max(mediaDuration===0xffffffff?0:mediaDuration,fragmentDuration)/timescale;
 }else badAudio();
 if(!Number.isFinite(duration)||duration<=0||duration>MAX_CLIP_SECONDS||!String(declared||'').toLowerCase().startsWith(format))badAudio();return {mime:format,codec,duration_seconds:Math.round(duration*1000)/1000,bytes:bytes.length,validation:'container-metadata'};
}
function decodeAudio(base64){if(typeof base64!=='string'||base64.length>Math.ceil(MAX_CLIP_BYTES/3)*4||base64.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(base64))badAudio();try{return Uint8Array.from(atob(base64),x=>x.charCodeAt(0))}catch{badAudio()}}
export {inspectAudio,decodeAudio};
