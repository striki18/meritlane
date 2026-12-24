"use strict";
const $=id=>document.getElementById(id);
const API_BASE="/v1/api";

async function api(path){
  const r=await fetch(API_BASE+path,{credentials:"same-origin",headers:{"Content-Type":"application/json"}});
  if(r.status===401){location.href="/v1/";return null}
  if(!r.ok)throw Error(await r.text());
  return r.json();
}

function escapeHtml(s){return String(s??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]));}

async function loadWork(){
  const list=$("workList"),empty=$("workEmpty"),err=$("workError");
  try{
    const data=await api("/work");
    list.replaceChildren();
    if(!data||!data.length){empty.hidden=false;return}
    for(const w of data){
      const item=document.createElement("div");
      item.className="content-card";
      item.innerHTML=`
        <div class="between" style="flex-wrap:wrap;gap:8px"><h3 style="margin:0;font-size:15px">${escapeHtml(w.title||"Untitled")}</h3><span class="tiny muted">v${w.version??1}</span></div>
        <p class="tiny muted" style="margin-top:6px">${escapeHtml(w.kind||"document")} &middot; updated ${w.updated_at?new Date(w.updated_at).toLocaleDateString():""}</p>
      `;
      list.append(item);
    }
  }catch(e){
    err.hidden=false;$("workErrorMsg").textContent=e.message||"Could not load contributions.";
  }
}

async function loadProgress(){
  const list=$("progressList"),empty=$("progressEmpty"),err=$("progressError");
  try{
    const data=await api("/progress");
    list.replaceChildren();
    let any=false;
    for(const [name,rows] of Object.entries(data||{})){
      if(!rows||!rows.length)continue;
      any=true;
      const group=document.createElement("div");
      group.className="content-card";
      group.innerHTML=`<h3 style="margin:0 0 8px 0;font-size:15px">${escapeHtml(name)}</h3>${rows.map(r=>`<div style="display:flex;justify-content:space-between;gap:10px;margin-bottom:6px"><div class="small">${escapeHtml(r.title||r.name||r.track||"")}</div><div class="tiny muted">${r.state||r.status||""}${r.score!=null?" &middot; "+Number(r.score).toFixed(1)+"/10":""}</div></div>`).join("")}`;
      list.append(group);
    }
    if(!any)empty.hidden=false;
  }catch(e){
    err.hidden=false;$("progressErrorMsg").textContent=e.message||"Could not load progress.";
  }
}

async function loadSection(loader,emptyId,errorId,errorMsgId){
  try{
    await loader();
  }catch(e){
    const empty=$(emptyId),err=$(errorId);
    if(empty)empty.hidden=true;
    if(err){err.hidden=false;$(errorMsgId).textContent=e.message||"Unable to load this section.";}
  }
}
async function init(){
  try{
    const me=await api("/auth/me");
    if(!me||!me.user){$("authGate").hidden=false;$("memberApp").hidden=true;return}
  }catch(e){
    $("authGate").hidden=false;$("memberApp").hidden=true;return
  }
  $("authGate").hidden=true;$("memberApp").hidden=false;
  $("signinLink").hidden=true;$("signoutLink").hidden=false;
  $("signoutLink").addEventListener("click",async(e)=>{
    e.preventDefault();
    await fetch(API_BASE+"/auth/logout",{method:"POST",credentials:"same-origin"});
    location.href="/v1/";
  });
  // Load each section independently so one unavailable section never hides the portal.
  await loadSection(loadWork,"workEmpty","workError","workErrorMsg");
  await loadSection(loadProgress,"progressEmpty","progressError","progressErrorMsg");
}
init();
