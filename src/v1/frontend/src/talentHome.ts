import {esc,signOutButtonHtml} from './live'
import './talentHome.css'

const routes = {
  learn:'M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14',
  practice:'M4 7h16v13H4zM8 7V4h8v3M4 12q8 4 16 0M12 12v4',
  compete:'M7 4h10v5a5 5 0 0 1-10 0zM7 6H3q0 6 5 6m9-6h4q0 6-5 6m-4 2v6m-4 0h8',
  work:'M3 5h7l2 3h9v12H3zM3 11h18',
}
function icon(key:keyof typeof routes){
  return `<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round"><path d="${routes[key]}"/></svg>`
}

// A contour drawing for the learning path, separate from the measured progress chart.
function landscape(){
  return `<svg class="th-art" aria-hidden="true" viewBox="0 0 440 280" preserveAspectRatio="xMaxYMax slice">
    <defs><linearGradient id="ridge"><stop stop-color="#385cfa" stop-opacity="0"/><stop offset=".62" stop-color="#6791ff"/><stop offset="1" stop-color="#61e2ed"/></linearGradient></defs>
    <circle cx="345" cy="100" r="71" fill="#75baff" opacity=".13"/>
    <circle cx="345" cy="100" r="51" fill="#75baff" opacity=".18"/>
    ${Array.from({length:42},(_,i)=>`<path d="M0 ${211+i*3} Q85 ${88+i*5} 184 ${151+i*3} T341 ${101+i*4} Q390 ${34+i*6} 474 ${121+i*2}" fill="none" stroke="url(#ridge)" opacity="${.87-i*.014}"/>`).join('')}
    <path d="M65 284 C214 193 351 250 252 192 S316 152 345 99" stroke="#d8fcff" stroke-width="2" stroke-dasharray="4 6" fill="none"/>
    <circle cx="345" cy="99" r="6" fill="white"/><path d="M345 101V54" stroke="white" stroke-width="2.5"/>
    <path d="M346 54l34 10-34 11z" fill="#a4ffda"/>
  </svg>`
}
export function talentHome(data:any,track:'sdr'|'gtm'){
  const {paths,profile,practice,comps,work,assessments,reviewed}=data
  const modules=paths.find((p:any)=>p.track===track)?.modules??[]
  const next=modules.find((m:any)=>m.state==='learning')??modules.find((m:any)=>!m.state)
  const count=modules.filter((m:any)=>['assessed','practised'].includes(m.state)).length
  const pct=modules.length?Math.round(count*100/modules.length):0
  const gtm=track==='gtm'
  const path='/workspace/learn/'+track
  const lesson=next?path+'?lesson='+encodeURIComponent(next.id):modules.length?'/workspace/practice':'/workspace/learn'
  const heading=next?.title==='ICP and exclusions'?'Choose your target accounts':next?.title??(modules.length?'Put your skills to work':'Choose your learning path')
  const note=next && next===modules[0] ? (gtm?'Build an outbound list that respects consent and excludes accounts that opted out.':'Define your ideal customer profile and decide which prospects to leave out.') :
    next?'Work through the brief and test your decision on a realistic example.':'Choose a brief and turn what you learned into a sample for your portfolio.'
  const row=(key:keyof typeof routes,title:string,sub:string)=>`<a class="th-row" href="/workspace/${key}"><span>${icon(key)}</span><div><strong>${title}</strong><small>${esc(sub)}</small></div><b aria-hidden="true">→</b></a>`
  return `<div class="th">
    <div class="th-heading"><h1>Your workspace</h1><div class="th-switch" role="group" aria-label="Career track">
      <button data-track="sdr" aria-pressed="${!gtm}">SDR</button><button data-track="gtm" aria-pressed="${gtm}">GTM Engineering</button></div></div>
    <div class="th-layout">
      <section class="th-feature">${landscape()}<div>
        <small>${next ? 'Up next &nbsp; / &nbsp; Lesson '+(modules.indexOf(next)+1)+' of '+modules.length : 'Next step'}</small>
        <h2>${esc(heading)}</h2><p>${note}</p>
        <a href="${esc(lesson)}">${next?(next.state?'Resume lesson':'Start lesson'):modules.length?'Explore practice':'Browse paths'} <span aria-hidden="true">→</span></a>
      </div></section>
      <section class="th-panel th-progress">
        <h2>My progress</h2>
        <div class="th-chart"><div class="th-ring" style="--pct:${pct}%"><strong>${pct}%</strong></div>
        <div><strong>${gtm?'GTM Engineering':'SDR'}</strong><small>${count} of ${modules.length} lessons practised or assessed</small></div></div>
        <p>${assessments.length ? assessments.length+' attempts · '+reviewed+' evaluated across both tracks' : 'Your results will appear after your first assessment.'}</p>
        <a href="/workspace/progress">View progress →</a>
      </section>
      <section class="th-panel"><h2>Explore</h2>
        ${row('learn','Learn',paths.length+' paths, tools and industry insights')}
        ${row('practice','Practice',practice.length+' business scenarios across both tracks')}
        ${row('compete','Compete',comps.length?comps.length+' open challenges':'Explore competitions and challenges')}
      </section>
      <section class="th-panel"><h2>My work</h2>
        ${row('work',work.length?'View portfolio':'Build your portfolio',work.length?work.length+' saved · '+work[0].title:'Save your best work and choose what to share.')}
        <h2 class="th-profile">Profile</h2>
        <p>${esc(profile?.headline||'')} ${profile?.discoverable?'Discoverable by companies':profile?'Hidden from companies':'Visibility unavailable'}</p>
        <a href="/workspace/profile">View profile</a> &nbsp; <a href="/workspace/settings">Edit profile</a>
      </section>
    </div>
    <div class="th-footer"><a href="/workspace/settings">Account settings</a>${signOutButtonHtml()}</div>
  </div>`
}
