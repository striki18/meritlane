// Planning assumptions, not measured results or provider limits. No price/model selection.
export const activities=[
 // label, workload, sessions (minimum/normal/heavy), requests/session, input/request, output/request, context, evaluation flag, audio minutes/session
 ['Learning explanations','research',[10,35,80],1,1200,500,3000,false,0],
 ['Company and account research','research',[10,20,60],2,2200,550,6000,false,0],
 ['ICP and personalization','research',[10,25,60],1,1800,320,5000,false,0],
 ['SDR mandatory buyer simulations','simulation',[20,20,20],[6,7,8],3000,180,6400,false,8],
 ['SDR optional retries','simulation',[0,20,60],[6,7,8],3000,180,6400,false,8],
 ['Call feedback and scoring','evaluation',[20,40,80],1,6600,650,12000,true,0],
 ['Ten level written assessment feedback','evaluation',[10,10,10],1,8500,1200,16000,true,0],
 ['GTM Academy and technical explanations','technical',[10,30,80],1,2200,800,7000,false,0],
 ['GTM SQL, API, automation feedback','technical',[10,20,60],1,3000,650,10000,false,0],
 ['Workflow Replication Lab: replicate/modify/build','technical',[3,12,36],2,4000,800,12000,false,0],
 ['GTM competency evaluation','evaluation',[7,10,20],1,6500,1000,16000,true,0],
 ['Daily Human vs AI (ranked)','simulation',[0,14,30],8,3000,180,6400,false,8],
 ['Daily ranked evaluation','evaluation',[0,14,30],1,6600,650,12000,true,0],
 ['Weekly GTM challenge build','technical',[0,2,8],4,5000,1000,16000,false,0],
 ['Weekly challenge evaluation (optional AI)','evaluation',[0,2,8],1,8000,1000,20000,true,0],
 ['Hackathon technical assistance (optional)','technical',[0,1,4],8,6000,1200,20000,false,0],
 ['Competition/hackathon judging (optional AI)','evaluation',[0,1,4],1,10000,1500,24000,true,0],
 ['Official retakes after 60 days','evaluation',[0,0,10],1,8500,1200,16000,true,0],
 ['Retake buyer calls (up to eight per retaken level)','simulation',[0,0,80],8,3000,180,6400,false,8],
 ['Retake call feedback','evaluation',[0,0,80],1,6600,650,12000,true,0],
 ['Additional practice conversations','simulation',[0,12,60],8,3000,180,6400,false,8],
 ['Additional practice feedback','evaluation',[0,12,60],1,6600,650,12000,true,0],
 ['Additional GTM practice','technical',[0,12,60],2,4000,800,12000,false,0],
 ['Employer assessment feedback (candidate account only)','evaluation',[0,1,4],1,8500,1200,16000,true,0]
];
export function estimateUsage({mode='normal',days=30,peakFraction=.1,activeMinutes=120,latencySeconds=4}={}){
 const idx=['minimum','normal','heavy'].indexOf(mode);if(idx<0||days<=0||activeMinutes<=0||peakFraction<=0||peakFraction>1||latencySeconds<=0)throw Error('Invalid planning inputs');
 const breakdown=activities.map(([activity,workload,sessions,per,input,output,maxContext,evaluation,audio])=>{const n=sessions[idx],perSession=Array.isArray(per)?per[idx]:per,requests=n*perSession;return {activity,workload,sessions:n,requests,inputTokens:requests*input,outputTokens:requests*output,maxContext,turns:workload==='simulation'?perSession:0,evaluationRequests:evaluation?requests:0,audioMinutes:n*audio}});
 const workloads={};for(const x of breakdown){const w=workloads[x.workload]??={requests:0,inputTokens:0,outputTokens:0,maxContext:0,audioMinutes:0};for(const k of ['requests','inputTokens','outputTokens','audioMinutes'])w[k]+=x[k];w.maxContext=Math.max(w.maxContext,x.maxContext)}
 const total=Object.values(workloads).reduce((a,w)=>{for(const k of ['requests','inputTokens','outputTokens','audioMinutes'])a[k]=(a[k]??0)+w[k];return a},{});
 const aggregate=[100,1000,10000].map(candidates=>{const requests=candidates*total.requests,tokens=candidates*(total.inputTokens+total.outputTokens),peakRPM=Math.ceil(requests/days*peakFraction/activeMinutes),peakTPM=Math.ceil(tokens/days*peakFraction/activeMinutes);return {candidates,requests,tokens,requestsPerDay:Math.ceil(requests/days),peakRPM,peakTPM,estimatedConcurrentRequests:Math.ceil(peakRPM*latencySeconds/60),audioMinutes:candidates*total.audioMinutes}});
 return {kind:'estimate — no live measurements',assumptions:{mode,days,peakFraction,activeMinutes,latencySeconds,notes:'Average token estimates include prior transcript and instructions; maximum context is a planning ceiling. Audio minutes represent conversation duration, not measured audio tokens; speech conversion is provider-dependent. Retakes are hypothetical only after cooldown. No platform-paid requests. Candidate quotas apply separately.'},breakdown,workloads,total,aggregate}
}
