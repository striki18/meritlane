const root=document.querySelector('#samples');
function append(parent,tag,text){
  const node=document.createElement(tag);
  node.textContent=text;
  parent.append(node);
  return node;
}
async function render(){
  root.replaceChildren();
  const token=location.hash.slice(1);
  try {
    const response=await fetch('/v1/api/portfolio/view',{method:'POST',credentials:'omit',
      headers:{'content-type':'application/json'},body:JSON.stringify({token})});
    if(token!==location.hash.slice(1)) return;
    if(!response.ok) throw Error();
    const data=await response.json();
    if(token!==location.hash.slice(1)) return;
    append(root,'h1',data.byline);
    append(root,'p','Selected by the candidate · '+new Date(data.published).toLocaleDateString());
    append(root,'p','The candidate supplies the public name. A practice record confirms the source of a sample only. It does not certify a passing score or employment history.');
    for(const [i,item] of data.items.entries()){
      const card=append(root,'article','');
      append(card,'small','SAMPLE '+(i+1)+'  /  VERSION '+item.version);
      append(card,'h2',item.title);
      append(card,'p',item.practice ? 'Matched to original practice submission · '+item.practice+' · '+new Date(item.submitted).toLocaleDateString() : 'Candidate-provided sample');
      append(card,'pre',item.content);
    }
  } catch {
    if(token===location.hash.slice(1)) root.textContent='Portfolio unavailable. Check your connection or ask the candidate for a current link.';
  }
}
window.addEventListener('pagehide',()=>root.replaceChildren());
window.addEventListener('pageshow',render);
window.addEventListener('hashchange',render);
