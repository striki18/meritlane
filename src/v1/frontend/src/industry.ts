import {esc} from './live'

type Source = {name:string,date:string,url:string}
type Clip = Source & {start:number,end:number,title:string,summary:string}
type Card = Source & {badge:string,fact:string,action:string}
type Feed = {recommended:Clip[],more:Clip[],pulse:Card[]}
const clock=(n:number)=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
const source=(s:Source)=>`<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.name)} ↗</a> · ${esc(s.date)}`
const clip=(s:Clip)=>`<article class="ml-live-card">
  <span class="ml-live-pill">${clock(s.start)} – ${clock(s.end)}</span>
  <h3>${esc(s.title)}</h3><p>${esc(s.summary)}</p><small>${source(s)}</small>
</article>`

export function mountIndustry(main:HTMLElement,paths:any[],signal:AbortSignal){
  const panel=main.querySelector<HTMLElement>('[data-industry]')!
  const picker=panel.querySelector('select')!
  const output=panel.querySelector<HTMLElement>('[data-feed]')!
  const started=(id:string)=>paths.find(p=>p.track===id)?.modules?.filter((m:any)=>m.state).length??0
  const preferred=localStorage.getItem('ml-industry-track')
  picker.value=preferred==='gtm'||preferred==='sdr'?preferred:started('gtm')>started('sdr')?'gtm':'sdr'
  let sequence=0
  async function load(){
    const turn=++sequence, track=picker.value, label=track==='gtm'?'GTM Engineering':'SDR'
    output.textContent='Loading recommendations…'
    try{
      const response=await fetch('/v1/api/industry?track='+track,{signal})
      if(!response.ok)throw Error()
      const {recommended,more,pulse}:Feed=await response.json()
      if(signal.aborted||turn!==sequence)return
      output.innerHTML=`
        <h3>Recommended for you</h3>
        <p class="ml-live-muted">Based on your selected track. Open the original episode and jump to the time shown. Notes by MeritLane.</p>
        <div class="ml-live-grid two">${recommended.map(clip).join('')}</div>
        ${more.length?`<details><summary>More from this track (${more.length})</summary><div class="ml-live-grid two">${more.map(clip).join('')}</div></details>`:''}
        <h2>Industry Pulse / Benchmarks</h2>
        <div class="ml-live-grid two">${pulse.map(s=>`<article class="ml-live-card">
          <small>${label} · ${esc(s.badge)}</small><p>${esc(s.fact)}</p>
          <p><strong>What this means for you</strong><br>${esc(s.action)}</p>
          <small>${source(s)}</small></article>`).join('')}</div>`
    }catch{
      if(!signal.aborted&&turn===sequence){
        output.textContent='Recommendations unavailable. '
        const retry=document.createElement('button')
        retry.textContent='Try again'
        retry.onclick=load
        output.append(retry)
      }
    }
  }
  picker.onchange=()=>{localStorage.setItem('ml-industry-track',picker.value);void load()}
  void load()
}
