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
      const q=prompt("Search MeritLane (local demo — searches are not backed by a live index).");
      if(q)alert("Search for \""+E(q)+"\" is not connected to a live index in this build.");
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
