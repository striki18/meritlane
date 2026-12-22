/* Server-rendered, revocable, data-driven LinkedIn card. No external image service.
   The atlas is rasterized Lato (SIL OFL); no font executable or client input. */
const CARD_W=1200,CARD_H=627;
const rgb=h=>[0,2,4].map(i=>parseInt(h.slice(i,i+2),16));
function cardPlain(value){return String(value??"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[–—]/g,"-").replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/[^\x20-\x7e]/g," ").replace(/\s+/g," ").trim()}
function cardScore(value){return Math.max(0,Math.min(10,Number(value)||0)).toFixed(1)}
function cardRank(p){return p.type==="game"?(p.winner==="human"?"HUMAN WINS":p.winner==="ai"?"AI WINS":"DRAW"):(p.passed?"PASS FLOOR MET":"PASS FLOOR NOT MET")}
function cardWidth(str,font){const glyphs=CARD_FONT[font];return [...cardPlain(str)].reduce((n,c)=>n+(glyphs[c]?.[4]??0),0)}
function cardFit(str,font,max){str=cardPlain(str);if(cardWidth(str,font)<=max)return str;while(str.length&&cardWidth(str+"...",font)>max)str=str.slice(0,-1);return str.trimEnd()+"..."}
function cardLines(str,font,max,maxLines=2){const words=cardPlain(str).split(" "),lines=[];let line="";for(let i=0;i<words.length;i++){const test=line?line+" "+words[i]:words[i];if(cardWidth(test,font)>max&&line){lines.push(line);line=words[i];if(lines.length===maxLines-1){lines.push(cardFit([line,...words.slice(i+1)].join(" "),font,max));return lines}}else line=test}if(line)lines.push(cardFit(line,font,max));return lines.slice(0,maxLines)}
function renderCardPixels(p){
 const data=new Uint8Array(CARD_W*CARD_H*3),colors={navy:rgb("0C1C36"),navy2:rgb("142D52"),ink:rgb("FFFFFF"),soft:rgb("B8CDE9"),blue:rgb("1877F2"),light:rgb("78B5FF"),line:rgb("324D70"),darkblue:rgb("143660")};
 function pixel(x,y,c,a=255){if(x<0||y<0||x>=CARD_W||y>=CARD_H||a===0)return;const n=(y*CARD_W+x)*3;if(a===255){data[n]=c[0];data[n+1]=c[1];data[n+2]=c[2]}else{const t=a/255;for(let i=0;i<3;i++)data[n+i]=Math.round(data[n+i]*(1-t)+c[i]*t)}}
 function rect(x,y,w,h,c){for(let j=Math.max(0,y);j<Math.min(CARD_H,y+h);j++){let n=(j*CARD_W+Math.max(0,x))*3;for(let i=Math.max(0,x);i<Math.min(CARD_W,x+w);i++,n+=3){data[n]=c[0];data[n+1]=c[1];data[n+2]=c[2]}}}
 function round(x,y,w,h,r,c){for(let j=y;j<y+h;j++){const dy=j<y+r?y+r-j-0.5:j>=y+h-r?j-(y+h-r)+0.5:0;const inset=Math.ceil(r-Math.sqrt(Math.max(0,r*r-dy*dy)));rect(x+inset,j,w-2*inset,1,c)}}
 const maskCache=new Map();
 function text(str,x,y,font,c,max=Infinity){str=cardFit(str,font,max);let pen=x;for(const ch of str){const g=CARD_FONT[font][ch];if(!g)continue;const [ox,oy,w,h,advance,mask]=g;if(mask){const k=font+ch;let m=maskCache.get(k);if(!m){m=atob(mask);maskCache.set(k,m)}const sx=Math.round(pen)+ox,sy=y+oy;for(let j=0;j<h;j++)for(let i=0;i<w;i++)pixel(sx+i,sy+j,c,m.charCodeAt(j*w+i))}pen+=advance}return pen}
 function right(str,x,y,font,c,max=Infinity){str=cardFit(str,font,max);text(str,x-cardWidth(str,font),y,font,c,max)}
 const game=p.type==="game";
 // Quiet, high-contrast navy base, bright Facebook-blue top edge and panel.
 for(let y=0;y<CARD_H;y++){const t=y/(CARD_H-1);rect(0,y,CARD_W,1,colors.navy.map((v,i)=>Math.round(v*(1-t*.3)+colors.navy2[i]*t*.3)))}
 rect(0,0,CARD_W,9,colors.blue);
 round(52,40,45,45,10,colors.blue);text("M",61,72,"b34",colors.ink);
 text("Meritlane",111,73,"b34",colors.ink);
 right(game?"HUMAN VS AI  /  "+(p.role||"OUTBOUND").toUpperCase():"GTM ENGINEERING  /  WORK SAMPLE",1148,71,"b24",colors.light,580);
 rect(52,106,1096,1,colors.line);
 const title=cardLines(p.title,"b42",1096,2);
 title.forEach((part,i)=>text(part,52,159+i*47,"b42",colors.ink,1096));
 const y=title.length>1?223:196, height=251-(y-196);
 round(52,y,490,height,17,colors.navy2);
 text(game?"PARTICIPANT SCORE":"ASSESSMENT SCORE",77,y+39,"b24",colors.soft,438);
 const score=cardScore(p.score);
 const scoreEnd=text(score,77,y+133,"b96",colors.ink);text("/10",scoreEnd+12,y+128,"b34",colors.soft);
 const rank=p.sample?"DEMO RESULT":cardRank(p);round(77,y+height-57,Math.ceil(cardWidth(rank,"b24"))+32,37,12,colors.blue);text(rank,93,y+height-30,"b24",colors.ink);
 round(560,y,588,height,17,colors.navy2);
 if(game){
  text("AI OPPONENT",586,y+39,"b24",colors.soft);
  const ai=cardScore(p.opponent);const ax=text(ai,586,y+115,"b74",colors.ink);text("/10",ax+9,y+112,"b28",colors.soft);
  const diff=Number(score)-Number(ai),diffText=diff===0?"Equal overall scores":(diff>0?"+":"")+diff.toFixed(1)+" point difference";
  text(diffText,586,y+height-30,"r24",colors.light,536);
 }else{
  text("OBJECTIVE WORK CHECKS",586,y+39,"b24",colors.soft);
  const objective=(p.metrics||[]).filter(m=>/^(code|deterministic|sql|lab_workflow)$/i.test(m.method||""));
  objective.slice(0,2).forEach((m,i)=>{const yy=y+85+i*58;text(m.label.includes("SQL")?"Executable SQL":m.label.includes("workflow")?"Executable workflow":m.label,586,yy,"b26",colors.ink,390);right(cardScore(m.score)+"/10",1122,yy,"b26",colors.light,130);rect(586,yy+10,536,5,colors.line);rect(586,yy+10,Math.round(536*Number(cardScore(m.score))/10),5,colors.blue)});
 }
 const footerY=478;
 text(p.sample?"ILLUSTRATIVE SAMPLE - NOT A VERIFIED RESULT":p.round?(p.ranked?"RANKED ROUND":"PRACTICE ROUND")+"  /  "+p.round:"SCORED SIMULATION",52,footerY,"b24",colors.light);
 const all=p.metrics||[],metrics=game&&all.length>=5?[all[0],all[3],all[4]]:all.slice(0,3);
 const gap=18,mw=Math.floor((1096-gap*2)/3);
 metrics.forEach((m,i)=>{const x=52+i*(mw+gap);text(m.label,x,footerY+37,"r20",colors.soft,mw-90);right(cardScore(m.score)+"/10",x+mw,footerY+37,"b24",colors.ink,88);rect(x,footerY+49,mw,5,colors.line);rect(x,footerY+49,Math.round(mw*Number(cardScore(m.score))/10),5,colors.blue)});
 rect(52,548,1096,1,colors.line);
 text(p.sample?"Example participant - no real assessment":"Anonymous participant  |  "+new Date(p.date).toISOString().slice(0,10),52,580,"r20",colors.soft,620);
 right(p.sample?"DEMO ONLY":"Proof "+String(p.id||"").slice(0,12).toUpperCase(),1148,580,"b24",colors.light,430);
 text("Fictional work sample. Not an employment certification.",52,606,"r18",colors.soft,1096);
 return data;
}
function pngChunk(type,bytes){
 const out=new Uint8Array(bytes.length+12),v=new DataView(out.buffer);v.setUint32(0,bytes.length);out.set(new TextEncoder().encode(type),4);out.set(bytes,8);
 let c=0xffffffff;for(let i=4;i<out.length-4;i++){c^=out[i];for(let b=0;b<8;b++)c=(c>>>1)^((c&1)?0xedb88320:0)}v.setUint32(out.length-4,(c^0xffffffff)>>>0);return out;
}
async function achievementPNG(p){
 const rgb=renderCardPixels(p),stride=CARD_W*3,scan=new Uint8Array((stride+1)*CARD_H);
 for(let y=0;y<CARD_H;y++)scan.set(rgb.subarray(y*stride,(y+1)*stride),y*(stride+1)+1);
 const compressed=new Uint8Array(await new Response(new Blob([scan]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer());
 const header=new Uint8Array(13),v=new DataView(header.buffer);v.setUint32(0,CARD_W);v.setUint32(4,CARD_H);header[8]=8;header[9]=2;
 const parts=[new Uint8Array([137,80,78,71,13,10,26,10]),pngChunk("IHDR",header),pngChunk("IDAT",compressed),pngChunk("IEND",new Uint8Array())];
 return new Blob(parts,{type:"image/png"});
}
