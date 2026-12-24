// Reviewed catalogue. Group by underlying evidence owner, not distribution channel.
const sources = {
  calls: ['30 Minutes to President’s Club · 528','30mpc','2025-12-02','https://podcasts.apple.com/sg/podcast/528-live-cold-calls-how-many-meetings-can-the-1-sales/id1510861233?i=1000739251409','interviews','sdr'],
  kyle: ['RevOps FM · Kyle Coleman','coleman','2024-03-03','https://revops.fm/episode/kyle-coleman-ai-sdrs','interviews','sdr'],
  kata: ['GTMnow · Kata Nyitrai','nyitrai','2021-01-05','https://gtmnow.com/multi-channel-sales-outreach-podcast/','interviews','both'],
  ops: ['RevOps FM · SaaS reporting','revopsfm','2024-08-06','https://revops.fm/episode/deep-dive-b2b-saas-reporting','interviews','gtm'],
  clay: ['Clay · Custom Waterfalls','clay','Reviewed 2026-12-24','https://www.linkedin.com/posts/clay-hq_announcing-the-release-of-custom-waterfalls-activity-7231702901419655168-HI_C','social','gtm'],
  gong: ['Gong Labs','gong','2024','https://www.gong.io/blog/the-best-sales-insights-of-2024','benchmarks','sdr'],
  sdrJob: ['Composio · SDR','composio','Reviewed 2026-12-24','https://jobs.ashbyhq.com/composio/dd954895-f921-4aeb-b281-8514b1a2516e/','hiring','sdr'],
  gtmJob: ['Plotline · GTM Engineer','plotline','Reviewed 2026-12-24','https://jobs.ashbyhq.com/plotlineso/3cbddc0b-20b7-4eb1-8eb7-989ebf62f2f7/','hiring','gtm'],
};
export const library = Object.entries(sources).map(([id,[name,owner,date,url,stream,track]])=>
  ({id,name,owner,date,url,stream,track}));
function citation(id) {
  const {name,date,url}=library.find(s=>s.id===id);
  return {name,date,url};
}

// Only editorial listening ranges and original notes. No copied media.
const clips = [
  ['sdr','calls',180,75,'When the prospect says no','Notice how a permission request can end the call. Write a response that respects the answer.'],
  ['sdr','kyle',287,75,'Partner with an account executive','Look for where the two sales roles depend on each other. What should your handoff include?'],
  ['sdr','calls',644,75,'Leave a useful voicemail','Listen for a reason to return the call. Rewrite your opener around a buyer problem.'],
  ['sdr','kata',790,75,'What makes sales development hard?','Kata describes how the role has evolved. Identify a skill that takes more than a script.'],
  ['sdr','kyle',463,75,'Reach an executive','Consider what a junior rep can offer a senior buyer before asking for time.'],
  ['sdr','calls',852,75,'Reuse account research','Separate the insight that applies to the company from the message each contact needs.'],
  ['sdr','kyle',680,75,'Recognize strong SDR habits','Pick one behaviour you can demonstrate in your next practice call.'],
  ['sdr','calls',1380,60,'Respond to an objection','Listen for a way to connect the concern to value without dismissing it.'],
  ['gtm','ops',212,75,'Spot reporting overload','Identify a dashboard metric that adds noise and explain what decision it should support.'],
  ['gtm','kata',1467,75,'Choose a prospecting tool','Kata compares sales automation tools. Map the step each would replace in your workflow.'],
  ['gtm','ops',442,60,'Explain a metric','Turn a chart into a short explanation of what changed and why it matters.'],
  ['gtm','ops',503,75,'Question a report request','Ask what decision depends on the report before building another automation.'],
  ['gtm','ops',878,75,'Design self-service reporting','Choose one report a rep could safely generate without operations support.']
];
const pulse = [
  ['sdr','sdrJob','Employer expectation','Composio asks SDRs to document prospect needs and agreed next steps for account executives.','Write a handoff another rep can use without calling you.'],
  ['gtm','gtmJob','Employer expectation','Plotline asks its GTM engineer to maintain validation, deduplication and enrichment rules.','Run the same import twice and count any duplicates.'],
  ['sdr','calls','Practitioner insight','The hosts demonstrate reusing account research across several contacts.','Adapt the same buying signal for two different roles.'],
  ['gtm','clay','Practitioner insight','Clay describes running integrations conditionally using results from earlier steps.','Define when your workflow should stop requesting more data.'],
  ['sdr','gong','Benchmark','Gong reported email reply rates of 3.44% with cold calling versus 1.81% without in its study.','Compare similar groups before attributing a difference to calls. This is not a target.'],
  ['gtm','ops','Practitioner insight','RevOps FM discusses prioritizing reporting requests before building them.','Write down the decision your report will change.']
];
export const recommended_clip_count=5;
export function industryFeed(track,count=recommended_clip_count) {
  if(!['sdr','gtm'].includes(track)) throw Error('Unknown track');
  const limit=Number.isSafeInteger(count)?Math.max(3,count):recommended_clip_count;
  const items=clips.filter(c=>c[0]===track).map(([,id,start,duration,title,summary])=>
    ({...citation(id),start,end:start+duration,title,summary}));
  return {recommended:items.slice(0,limit),more:items.slice(limit),
    pulse:pulse.filter(p=>p[0]===track).map(([,id,badge,fact,action])=>({...citation(id),track,badge,fact,action}))};
}

// Offline publication only. Editorial review must still establish relevance and independence.
export function requireEvidence(track,review) {
  const selected=library.filter(s=>[track,'both'].includes(s.track)&&review?.sourceIds?.includes(s.id));
  if(!Array.isArray(review?.sourceIds)||selected.length!==review.sourceIds.length||
    new Set(selected.map(s=>s.owner)).size<2||typeof review.reason!=='string'||!review.reason.trim())
    throw Error('Rubric changes require a rationale and independent evidence from at least two sources');
  return {reason:review.reason, sources:selected.map(({id,owner,url})=>({id,owner,url}))};
}
