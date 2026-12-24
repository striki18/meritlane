"use strict";
(function(){
  const E=s=>String(s??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]));
  function openDropdown(btnId,menuId){
    const btn=document.getElementById(btnId),menu=document.getElementById(menuId);
    let open=false;
    btn.addEventListener("click",(e)=>{e.stopPropagation();open=!open;menu.classList.toggle("open",open);btn.setAttribute("aria-expanded",open)});
    document.addEventListener("click",()=>{if(open){open=false;menu.classList.remove("open");btn.setAttribute("aria-expanded","false")}});
    menu.addEventListener("click",(e)=>{e.stopPropagation()});
  }
  openDropdown("talentDropdown","talentMenu");
  openDropdown("companyDropdown","companyMenu");
  const searchBtn=document.getElementById("searchBtn");
  if(searchBtn){
    searchBtn.addEventListener("click",()=>{
      let dialog=document.getElementById("meritLaneSearch");
      if(!dialog){
        dialog=document.createElement("dialog");dialog.id="meritLaneSearch";dialog.setAttribute("aria-labelledby","meritLaneSearchTitle");
        const title=document.createElement("h2");title.id="meritLaneSearchTitle";title.textContent="Search MeritLane";
        const input=document.createElement("input");input.type="search";input.placeholder="Search pages and activities";input.setAttribute("aria-label","Search pages and activities");
        const results=document.createElement("div");results.className="meritlane-search-results";
        const close=document.createElement("button");close.type="button";close.textContent="Close";close.addEventListener("click",()=>dialog.close());
        dialog.append(title,input,results,close);document.body.append(dialog);
        const pages=[{label:"Home",href:"/v1/"},{label:"Learn",href:"/v1/#learn"},{label:"Practice",href:"/v1/#practice"},{label:"Assessments",href:"/v1/#assess"},{label:"Compete",href:"/v1/#compete"},{label:"Hackathons",href:"/v1/#hackathons"},{label:"Tools Academy",href:"/v1/#tools"},{label:"My Progress",href:"/v1/#progress"},{label:"My Work",href:"/v1/#work"},{label:"Profile",href:"/v1/#profile"},{label:"Get Hired",href:"/v1/#get-hired"},{label:"Company workspace",href:"/v1/#company"},{label:"Sign in",href:"/v1/#signin"}];
        const render=()=>{const q=input.value.trim().toLowerCase();results.replaceChildren();for(const page of pages.filter(item=>!q||item.label.toLowerCase().includes(q))){const a=document.createElement("a");a.href=page.href;a.textContent=page.label;results.append(a)}if(!results.childElementCount){const empty=document.createElement("p");empty.textContent="No matching MeritLane pages.";results.append(empty)}};
        input.addEventListener("input",render);render();dialog.addEventListener("close",()=>searchBtn.focus());dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close()});
      }
      dialog.showModal();dialog.querySelector("input").focus();
    });
  }
  // Highlight current page in nav
  const loc=location.pathname;
  document.querySelectorAll("#mainNav a").forEach(a=>{
    if(a.getAttribute("href")===loc)a.classList.add("active");
  });
  // Smooth section jumps for jump-links on this page
  document.querySelectorAll('a[href^="#"]').forEach(a=>{
    a.addEventListener("click",function(e){
      const target=document.querySelector(this.getAttribute("href"));
      if(target){e.preventDefault();target.scrollIntoView({behavior:"smooth"})}
    });
  });
})();
