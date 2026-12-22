"""Author original operational work samples. Run once on pre-lab catalog, or rerun safely."""
import json, pathlib, math
P=pathlib.Path(__file__).resolve().parents[1]/'src/catalog.json'
d=json.loads(P.read_text())
S={}
def q(key,title,mission,policy,actions,rows,artifact,phase='post'):
    opts=[tuple(a.split('=',1)) for a in actions.split('|')]
    records=[]
    for i,line in enumerate(rows.strip().splitlines(),1):
        a,b,c,why=line.split('|')
        assert c in dict(opts),(key,c)
        records.append(dict(id=f'R{i:02}',name=a,evidence=b,correct=c,reason=why))
    assert len(records)==5
    S[key]=dict(kind='queue',title=title,mission=mission,policy=policy,options=opts,records=records,artifact=artifact,phase=phase)

# SDR: genuine operational outputs, not scripts. The queue is prepared before calls.
def s(n,t,m,p,a,r,o):q('sdr-'+str(n),t,m,p,a,r,o,'prep')
s(1,'Build tomorrow’s prospect queue','Choose who actually belongs in a research and outreach queue.','Contact only relevant accounts with an observed signal, verified contact and no opt-out; research missing evidence; suppress opt-outs; exclude bad fit.','contact=Ready for targeted contact|research=Research first|suppress=Suppress|exclude=Exclude',
'''Buckeye Precision|CNC machining; estimator hire yesterday; owner verified; no opt-out|contact|Relevant account and observed signal, with verified contact.
Pioneer Fabrication|Contract manufacturer; website form; owner role unknown|research|Confirm role and contact before activation.
Metro Print|Consumer print shop; no industrial quote workflow|exclude|Outside the defined ICP.
Granite Tool|Machine shop; verified GM; requested no contact last week|suppress|Explicit stop request overrides fit.
River Bend Machining|Manufacturer; claimed 3× RFQs in an unattributed note; no confirmed trigger|research|Unverified claims must not enter outreach.''','Produce the account priority register and a sourced hypothesis for the top account.')
s(2,'Route the first touch','Turn an outbound contact list into appropriate actions across phone, email and hold.','Use a permitted verified channel, prefer a verified phone for a buyer with stated phone preference, email for stated email preference, verify missing contact, suppress explicit opt-outs.','call=Queue call + screener prep|email=Queue personalized email|verify=Verify contact|stop=Suppress',
'''Dispatch director|Verified direct dial; asks for telephone contact; active fleet growth|call|Phone is verified and preferred.
Fleet owner|Verified email; explicitly prefers email; dispatch change observed|email|Honor the stated channel preference.
Operations lead|Only unverified number in CRM, no email|verify|Do not dial an unverified number.
Transport manager|Verified email and phone; negative reply: no more contact|stop|Respect opt-out across channels.
Regional logistics head|Verified email; old mobile recycled; requested written details|email|Use the verified requested channel.''','Write first-touch copy and a short screener opening based on your queue.')
s(3,'Map the buying group','Allocate evidence-led touchpoints for a security workflow sale.','Audit evidence owner handles operational pain; security lead validates control scope; finance owns spending; refer technical verification to solutions; suppress anyone who opted out.','ops=Evidence owner|security=Security validation|finance=Budget owner|se=Solutions verification|stop=Suppress',
'''GRC manager|Owns evidence collection week to week|ops|Operational owner.
CISO|Owns control effectiveness and security review|security|Security validator.
CFO|Approves net-new tooling spend|finance|Economic owner.
Platform engineer|Asks if a custom unsupported connector exists|se|Verify capability with technical team instead of guessing.
Compliance director|Requested no further outreach|stop|Respect contact preference.''','Produce a stakeholder map with evidence, one open question per role and a safe referral path.')
s(4,'Diagnose outbound cohort leakage','Allocate corrective experiments using actual funnel outcomes.','Use first matching issue: bounce >5% = verify; connects/dials <8% = contact/channel; qualified/connects <15% = message; accepted/qualified <60% = qualification; otherwise maintain.','verify=Contact quality|channel=Channel/time test|message=Relevance test|qualify=Qualification review|keep=Maintain',
'''North cohort|100 dials; 15 connects; 4 qualified; 3 accepted; bounce 8%|verify|Bounce threshold triggers first.
West cohort|200 dials; 10 connects; 2 qualified; 2 accepted; bounce 1%|channel|Connect rate is 5%.
East cohort|100 dials; 20 connects; 2 qualified; 2 accepted; bounce 2%|message|Qualification per connect is 10%.
Central cohort|100 dials; 20 connects; 5 qualified; 2 accepted; bounce 1%|qualify|Acceptance is 40%.
South cohort|100 dials; 15 connects; 4 qualified; 3 accepted; bounce 1%|keep|All thresholds met.''','Create a cohort experiment with a control, decision threshold and accepted outcomes.')
s(5,'Qualify procurement demand','Filter a skeptical procurement team’s requests into next steps.','No problem or committed change = nurture; incompatible must-have = no fit; explicit stop = suppress; urgent problem and owner willing to explore = discovery; vendor paperwork only = verify sponsor.','discover=Book scoped discovery|nurture=Nurture|nofit=Qualify out|verify=Verify sponsor|stop=Suppress',
'''Supplier quality director|Missing evidence delaying onboarding; owns problem; agreed exploration|discover|Problem and an owner are present.
Category lead|Happy with current process; no change planned|nurture|No clear current demand.
Procurement analyst|Mandatory on-premise deployment; product cloud-only|nofit|Hard product mismatch.
Vendor onboarding|Sent registration form; no sponsor or problem|verify|Paperwork alone is not qualification.
Sourcing chief|Asked never to call again|stop|Respect explicit stop.''','Produce an evidence-backed disposition and a dated next step only where justified.')
s(6,'Build a credible referral path','Route business-unit signals to the correct internal buyer and approval path.','Follow referred owner; research unconfirmed signal; request technical validation of implementation; route explicit budget questions to sponsor; suppress excluded contacts.','ref=Ask for owner referral|research=Verify signal|tech=Arrange technical validation|budget=Clarify budget with sponsor|stop=Suppress',
'''Facilities VP|Referred plant energy manager by name; permission to cite referral|ref|Use authorized referral.
Regional analyst|Anonymous claim of 28% savings, no source|research|Cannot assert fabricated outcome.
OT engineer|Asks whether meters support current gateway|tech|Validate integration first.
Business sponsor|Wants to know which subsidiary can fund pilot|budget|Budget ownership unclear.
Former manager|CRM marked do not contact|stop|Suppression overrides opportunity.''','Assemble a multi-unit referral map and one relevant hypothesis per stakeholder.')
s(7,'Recover a stalled pipeline','Decide which stalled records deserve recovery and which must leave active pipeline.','Explicit opt-out = suppress; confirmed loss = close; new verified trigger after stalled deal = reopen; no trigger = nurture; missing decision owner with active evaluation = qualify.','reopen=Reopen with new signal|nurture=Nurture with permission|close=Close lost|qualify=Requalify owner|stop=Suppress',
'''Rivermark AP|Previously no project; new controller announced a reconciliation initiative|reopen|A genuine changed condition justifies reopening.
Parkside Finance|No decision for six months; no renewed need|nurture|Do not create false urgency.
Bayshore Ledger|Selected another vendor and ended evaluation|close|Record actual outcome.
Stonebridge|Interested team evaluating; no authorized decision owner|qualify|Requalify process and authority.
Wexford|Unsubscribe recorded after prior touch|stop|Honor stop.''','Produce a recovery queue with reasons and a truthful reactivation message.')
s(8,'Branch a named-account sequence','Move each contact into the correct next stage using the most recent response.','Stop on negative; booked = handoff; referred = route; positive without booking = ask; no response and below cap = follow up.','stop=Stop sequence|handoff=AE handoff|route=Follow referral|ask=Propose specific next step|follow=Continue permitted sequence',
'''CloudHarbor FinOps|Positive reply: interested; no date agreed|ask|Interest is not a booked meeting.
Infrastructure director|Referred to FinOps owner with permission|route|Use referral rather than repeat pitch.
Cloud sourcing|Calendar invite accepted and business need noted|handoff|Meeting and need confirmed.
Finance analyst|No response to first permitted touch; cap 3|follow|Below cap, appropriate next touch.
IT director|Reply: remove me from your list|stop|Negative reply overrides sequence.''','Create a branch-by-branch cadence and auditable stop rules.')
s(9,'Qualify a buying committee','Build an executive briefing queue from conflicting stakeholder statements.','Do not claim readiness: validated pain = quantify; decision authority unknown = verify; explicit technical gate = validation; sponsor support only = champion plan; hard fit failure = disqualify.','quant=Quantify business impact|authority=Verify decision authority|technical=Technical gate|champion=Develop champion|nofit=Qualify out',
'''Plant operations head|Confirm downtime but has no baseline cost|quant|Need quantified impact.
Regional GM|Interested but says corporate approves purchase|authority|Confirm economic owner.
OT security|Must approve network segmentation before test|technical|Technical prerequisite.
Site supervisor|Willing to advocate; cannot authorize spend|champion|Coach sponsor access, not assume authority.
Facility director|Requires sensor feature unavailable and non-negotiable|nofit|Hard compatibility gap.''','Create the committee coverage register and a short executive outreach brief.')
s(10,'Defend pipeline allocation','Prioritize a constrained account queue under SLA, consent and opportunity conflicts.','Suppress opt-outs and active opportunities first; known hard mismatch = exclude; unverified signals = review; viable qualified buyer with new trigger = contact.','contact=Activate|review=Human review|suppress=Suppress/owner route|exclude=Exclude',
'''CipherWorks parent|Risk initiative verified this week; correct owner; permission; no active deal|contact|Fresh, qualified, permissible.
Division B|Strong trigger but CRM has open opportunity with AE|suppress|Avoid duplicate outreach; route to owner.
Division C|High AI score; source older than 180 days and contact unverified|review|Insufficient evidence despite score.
Division D|Required product capability explicitly absent|exclude|Hard bad fit.
Division E|New trigger plus do-not-contact flag|suppress|Consent beats signal.''','Defend the selected account queue, capacity tradeoffs, ownership and stop rules.')

# AE: work inside the ongoing Harbor Services Group opportunity, not disconnected quizzes.
def ae(n,t,m,p,a,r,o):q('ae-'+str(n),t,m,p,a,r,o)
ae(1,'Discovery evidence register','Turn discovery notes into evidence-qualified CRM entries.','Classify direct buyer statements as confirmed; estimates as hypotheses; missing items as unknown; explicit exclusion as disqualified; follow-up commitments only with owner/date.','confirmed=Confirmed buyer fact|hypothesis=Hypothesis to validate|unknown=Unknown|reject=Do not pursue claim|next=Dated next step',
'''Workflow pain|Operations owner: reconciliation takes two days each month|confirmed|Direct buyer evidence.
Dollar benefit|Seller estimates $36k annually; no buyer baseline|hypothesis|Estimate not confirmed.
Economic buyer|Owner not identified by any stakeholder|unknown|Unknown decision authority.
Feature|Offline deployment is mandatory and product cannot support it|reject|Record incompatibility rather than promise it.
Follow-up|Ops owner accepts Tuesday 10am review with finance|next|Named owner and dated commitment.''','Create a discovery brief using situation, pain, impact, critical event and decision evidence.')
ae(2,'Demo and proof design','Triage what to demonstrate versus what must be validated before a demo.','Map confirmed pain to demonstration; measure uncertain outcomes; defer unsupported feature; technical validation for integration; book next step only if accepted.','demo=Demo confirmed workflow|metric=Define measurement|defer=Defer unsupported claim|tech=Validate integration|next=Confirm meeting',
'''Reconciliation|Buyer confirms error handling is key concern|demo|Demonstrate the actual workflow.
Time saved|Seller estimates 12 hours/month; baseline unmeasured|metric|Agree a baseline and measurement.
Auto-approval|Feature not in current scope, stakeholder asks if available|defer|No unverified promise.
ERP connector|Specific ERP version unknown|tech|Confirm technical compatibility.
Demo review|Buyer and champion accept Thursday review|next|Confirmed participants and date.''','Build a buyer-specific demo agenda with measurable success criteria.')
ae(3,'Mutual action plan','Assign owner and dependency for five deal milestones.','Customer owns their baseline and economic approval; seller SE owns integration check; legal reviews paper; jointly agree proof outcomes before evaluation.','buyer=Buyer owner|se=Seller SE|joint=Joint proof review|legal=Legal/procurement|finance=Economic buyer',
'''Baseline|Measure current reconciliation effort from internal logs|buyer|Customer owns data.
Integration|Validate supported ERP connector|se|Technical seller validates capability.
Proof criteria|Agree pass measure and test scope before pilot|joint|Both sides own criteria.
Contract|Review liability and data processing terms|legal|Legal/procurement gate.
Funding|Approve project budget|finance|Economic decision owner.''','Deliver a mutual action plan with owners, dependencies, dates and exit criteria.')
ae(4,'Technical validation and POC gate','Operate a proof-of-concept readiness register.','Ready only if baseline, measurable pass criterion, owner, security clearance and viable integration are all documented; hold for missing pieces; reject impossible mandatory constraints.','ready=Pilot ready|baseline=Collect baseline|security=Security gate|integration=Validate integration|nofit=No-go',
'''Unit A|Baseline documented; success measure signed; owner named; clearance + integration approved|ready|All gates confirmed.
Unit B|Owner agreed; criteria defined; actual baseline missing|baseline|Need baseline.
Unit C|Baseline and connector verified; security review pending|security|No pilot before clearance.
Unit D|Clearance approved; ERP version compatibility unknown|integration|Validate integration.
Unit E|Required data residency impossible under available architecture|nofit|Non-negotiable mismatch.''','Create a POC plan, pass/fail metrics, named sign-off and post-POC decision.')
ae(5,'Commercial exception desk','Route pricing and procurement requests without promising unauthorized terms.','Approved standard terms may send; discount beyond delegated limit needs approval; unsupported savings need baseline; redlines go legal; scope change needs new quote.','send=Send approved terms|approve=Seek commercial approval|verify=Verify value|legal=Route to legal|requote=Reprice scope',
'''Base proposal|Approved $24k subscription; $6k implementation|send|Within approved terms.
Discount|Buyer asks 20%; seller authority max 10%|approve|Outside delegated authority.
ROI slide|Buyer asks guarantee of $36k benefit; unverified baseline|verify|Cannot guarantee estimate.
DPA|Procurement requests changes to indemnity|legal|Legal decision.
Extra sites|Buyer asks three additional subsidiaries for same price|requote|New scope requires quote.''','Prepare a commercial proposal with evidence, approval path and explicit assumptions.')
ae(6,'Buying-group decision coverage','Fill the qualification gaps in a parent-level evaluation.','Route each gap to the responsible stakeholder; distinguish metrics, authority, champion and procurement.','metric=Ops baseline|economic=Finance decision|technical=Security validation|paper=Procurement/legal|champion=Champion alignment',
'''Metrics|No verified multi-unit cost baseline|metric|Ops owns impact.
Authority|Parent CFO must approve, has not met team|economic|Access economic owner.
Decision criteria|CISO requires incident logging validation|technical|Security decision criterion.
Paper process|Vendor agreement and DPA awaiting review|paper|Paper process gate.
Champion|Division manager supports project but not parent-level advocacy|champion|Develop and test champion.''','Create a MEDDPICC-style evidence register and stakeholder plan, marking unknowns.')
ae(7,'Slipped milestone recovery','Rebuild the action plan based on a missed implementation gate.','Escalate actual hard blocker; reschedule owned open task; revalidate date after blocker; confirmed done remains done; missing authority requires sponsor.','escalate=Escalate blocker|reschedule=Reset owner/date|revalidate=Revalidate go-live|complete=Mark complete|sponsor=Verify sponsor approval',
'''Connector test|Failed against required ERP version; technical owner available|escalate|Real implementation blocker.
Training review|Agreed owner missed Friday review|reschedule|Set new commitment.
Go-live|Original date depends on failed connector|revalidate|Do not forecast old date.
Security review|Signed off by security lead yesterday|complete|Document completed gate.
Funding|Original sponsor left; approval ownership unknown|sponsor|Re-establish authority.''','Produce a recovery plan with revised forecast, owners, dependencies and an honest buyer update.')
ae(8,'Negotiation give/get desk','Classify concessions and commitments with approvals and reciprocity.','Standard authorized terms can offer; concession requiring approval goes desk; exchange conditional scope/date for concession; hard incompatible demand no-go; noncommercial risks legal.','standard=Approved term|desk=Approval needed|trade=Propose conditional trade|nofit=Decline incompatible demand|legal=Legal review',
'''Payment|Annual prepay standard within authority|standard|Approved term.
Price|15% reduction; cap 10%|desk|Outside authority.
Pilot|Buyer requests phase-one scope at lower cost, willing to sign agreed scope|trade|Conditional scope/value exchange.
Hosting|Must be on-premise; no supported option|nofit|Do not promise impossible product.
Warranty|Buyer wants uncapped liability|legal|Legal gate.''','Produce a give/get matrix, negotiation brief and mutual risk controls.')
ae(9,'Executive decision pack','Determine which facts can go into a credible executive recommendation.','Use validated measured results; label assumptions; hold unresolved mandatory gates; flag authority gaps; report alternative/competition honestly.','validated=Verified proof|assume=Assumption|gate=Open gate|authority=Decision owner gap|competition=Alternative risk',
'''Pilot|Signed test: 25 processing minutes reduced to 15|validated|Measured result.
Annual savings|Extrapolated pilot benefit without validated volume|assume|Not yet an established value.
Security|Critical approval remains pending|gate|Do not mark ready.
Budget|Division approves recommendation; parent CFO not contacted|authority|Decision authority incomplete.
Alternative|Buyer evaluating internal build|competition|Record competition/status quo.''','Create a decision memo and executive call plan using proven facts only.')
ae(10,'Go/no-go deal desk','Close, hold, qualify out or hand off based on evidence rather than optimistic stage.','Closed won only signed agreement, budget and mandatory gates; open mandatory gate = hold; incompatible constraint = qualify out; signed scoped handoff without readiness = escalate onboarding blocker; all documents approved but signature absent = await signature.','won=Closed won + handoff|hold=Hold pending gate|out=Qualify out|escalate=Handoff with blocker|signature=Await signature',
'''Harbor unit A|Signed agreement; budget approved; security and implementation accepted|won|All close criteria met.
Harbor parent|Pilot passed; security review and legal redline open|hold|Material gates open.
Harbor unit B|Non-negotiable unsupported region hosting|out|Cannot meet requirements.
Harbor unit C|Signed scope; implementation owner reports unresolved migration issue|escalate|Contract exists but delivery risk must transfer.
Harbor unit D|Approvals complete; no executed contract|signature|No closed-won without signature.''','Prepare the decision and signed-scope handoff packet, including risk owners.')

# Full-cycle: a distinct operating desk at every stage of the continuing deal.
def fc(n,t,m,p,a,r,o,phase='post'):q('cycle-'+str(n),t,m,p,a,r,o,phase)
fc(1,'Launch a territory sprint','Select the first move for each target in a limited-capacity territory.','Ready only with fit, verified signal and allowed channel; unknown means research; existing deal routes to owner; opt-out suppress; bad fit exclude.','work=Activate|research=Research|route=Route to AE|stop=Suppress|no=Exclude',
'''Harbor Services|Multiple AP teams; verified controller; approved contact; late invoices disclosed|work|Clear fit and signal.
Bay Logistics|Payment workflow likely; no source or confirmed buyer|research|Verify signal and role.
Pine Services|Existing active opportunity under another owner|route|Preserve ownership.
Lake Advisory|Requested removal from sales communications|stop|Respect preference.
Eagle Consumer|Sole consumer reseller; no AP workflow need|no|Outside fit.''','Produce territory hypothesis, sourcing ledger, outreach and first-meeting plan.','prep')
fc(2,'Qualification to opportunity','Create an opportunity only when the necessary buying signals are verified.','Need, owner, timing and agreed meeting = qualify; unknown owner = verify; no timing = nurture; mismatch = out; accepted discovery without verified need = discovery.','qualified=Qualified opportunity|verify=Verify authority|nurture=Nurture|out=No fit|discover=Discovery',
'''Harbor unit A|Need documented; owner named; evaluation this month; meeting confirmed|qualified|Required evidence exists.
Unit B|Problem documented; no decision owner identified|verify|Authority not established.
Unit C|Fit but no change planned this year|nurture|No near-term intent.
Unit D|Mandatory unavailable functionality|out|Hard incompatibility.
New subsidiary|Agreed exploratory call; no confirmed need|discover|Meeting alone is not qualification.''','Produce opportunity record, discovery agenda and handoff from prospecting.')
fc(3,'Solution proof matrix','Translate requirements into buyer-owned test plans.','Confirmed requirement maps to proof; unmeasured impact needs baseline; mandatory security review gates; out-of-scope feature must be disclosed; signed criteria schedule test.','proof=Map solution proof|base=Baseline first|security=Security review|exclude=Disclose out-of-scope|test=Schedule test',
'''Reconciliation errors|Buyer needs exception handling validated|proof|Demonstrate known requirement.
Cycle time|Owner expects faster closes but no baseline|base|Define measurement first.
Data retention|Security lead requires review before data upload|security|Approval gate.
Custom vendor portal|Unavailable in current product scope|exclude|No invented capability.
Pilot unit|Success criterion, owner, baseline and clearance signed|test|Ready to execute.''','Deliver solution map and POC plan with measurable acceptance, scope and fallback.')
fc(4,'Consensus and value register','Set owners for competing business, technical and commercial issues.','Route measurable operational value to ops; funding to finance; integration to technical owner; process alignment to joint buyer/seller; legal obligation to legal.','ops=Operations owner|finance=Finance owner|tech=Technical owner|joint=Joint alignment|legal=Legal',
'''Manual AP effort|Operations lead can provide measured hours|ops|Value baseline.
Multi-unit budget|CFO authorizes capital allocation|finance|Funding owner.
ERP version|Integration dependency unresolved|tech|Technical validation.
Rollout priorities|Units disagree about first pilot location|joint|Joint scope and sequence.
DPA|Legal counsel requested redline|legal|Paper process.''','Prepare a stakeholder and value map including proof, finance and rollout decisions.')
fc(5,'Proposal approval and pricing','Run a proposal desk with stated discount and scope controls.','Send only approved scope/terms; >10% discount requires approval; extra scope requote; guarantee unsupported benefits prohibited; paper changes legal.','send=Send|approve=Approval|scope=Requote|verify=Evidence first|legal=Legal review',
'''Base proposal|Approved scope $24k + $6k setup|send|Approved figures.
Discount request|15% discount requested before signature|approve|Exceeds 10% authority.
Second region|Additional integration required|scope|Scope change.
ROI commitment|Asks guaranteed annual benefit without baseline|verify|Validate assumptions.
MSA|Buyer asks uncapped damages|legal|Legal decision.''','Produce a quote, give/get terms, total economics and approvals.')
fc(6,'Approval and procurement tracker','Identify the next owner for five gates in a complex deal.','Each gate must route to actual named function; approved gate mark complete; unapproved spend finance; security security; redlines legal; deployment readiness implementation.','done=Complete|finance=Finance|sec=Security|legal=Legal/procurement|impl=Implementation',
'''Pilot success|Joint sign-off completed|done|Document evidence.
Spend|Budget proposal, no CFO approval|finance|Funding gate.
Security|Pen-test evidence review outstanding|sec|Security owner.
Vendor agreement|Procurement requests revised term|legal|Paper process.
Rollout|No named migration owner yet|impl|Readiness owner missing.''','Deliver a dated mutual action plan and transparent forecast category.')
fc(7,'Reforecast a slipped deal','Recover the account with an evidence-led reforecast.','Remove eliminated work; escalate real technical blocker; renew owner after departure; hold dependent launch; rebook valid next meeting.','remove=Close lost scope|tech=Technical escalation|owner=Re-establish owner|hold=Hold dependent launch|rebook=Rebook',
'''Region A|Buyer canceled scope permanently|remove|Scope removed.
ERP migration|Failed supported-version check|tech|Technical issue.
Sponsor|Champion resigned last week|owner|New authority needed.
Go-live|Depends on unresolved migration|hold|Date not credible.
Review|Budget owner still interested, reschedule requested|rebook|Set new agreed date.''','Write a recovery and reforecast memo without fictitious dates.')
fc(8,'Close readiness register','Move signed and unsigned work into correct closing stages.','Only signature, budget and gates = closed won; risk after signature = onboarding escalation; awaiting signature = contract stage; unresolved gate = hold; impossible obligation = qualify out.','won=Close and hand off|risk=Handoff with risk|signature=Await signature|hold=Hold|out=Qualify out',
'''Unit A|Signed, paid approval, security accepted, named delivery owner|won|Close and hand off.
Unit B|Signed but still needs migration owner|risk|Do not conceal delivery risk.
Unit C|Approvals complete; contract not executed|signature|Not closed.
Unit D|Budget and quote approved but security pending|hold|Mandatory gate.
Unit E|Requires unsupported hosting, no workaround|out|Hard mismatch.''','Create close checklist and implementation handoff with promises, risks and owners.')
fc(9,'Activate the signed scope','Turn contracted scope into a delivery and adoption queue.','Assign known training needs to enablement, unresolved connector to technical, baseline tracking to customer success, unapproved new scope to commercial, completed gate to done.','train=Enablement|tech=Technical|cs=Success measurement|scope=Commercial change control|done=Complete',
'''AP team|Contracted users need training on exception queue|train|Enablement action.
Integration|ERP connection failed acceptance test|tech|Escalate actual blocker.
Value metric|Baseline exists; need 30-day measurement|cs|Track actual outcome.
Extra division|Not included in signed order|scope|Change control, no free scope.
Kickoff|Accepted plan and all owners named|done|Record complete.''','Produce kickoff handoff, 30-day adoption plan and value measurement.')
fc(10,'Renew or expand responsibly','Determine account actions from actual value, risk, scope and timing.','Verified value plus explicit expansion need = explore expansion; value but no growth need = renew; adoption failure = recover; no fit = exit; missing evidence = measure.','expand=Validate expansion|renew=Renew current scope|recover=Recovery plan|exit=Responsible exit|measure=Measure outcomes',
'''Unit A|Measured value and owner requested second workflow|expand|Expansion tied to need.
Unit B|Stable adoption, buyer wants same scope at renewal|renew|Renew scope.
Unit C|Usage fell 45%, unresolved blocker|recover|Resolve risk first.
Unit D|Mandatory replacement platform incompatible|exit|No fit.
Unit E|Usage high, no verified business outcome|measure|Do not claim realized ROI.''','Produce renewal forecast, expansion qualification and transition decision.')

# RevOps: operational operations, where denominators, ownership and data lineage matter.
def ro(n,t,m,p,a,r,o):q('revops-'+str(n),t,m,p,a,r,o)
ro(1,'Funnel operations queue','Correct the measurement issue on each cohort.','Missing denominator needs source; duplicate meeting dedup; completed but unaccepted classify; accepted with owner count; invalid test records exclude.','source=Fix denominator|dedup=Deduplicate|review=Disposition review|count=Count accepted|exclude=Exclude',
'''Cohort A|240 leads; meeting table missing source query|source|Trace denominator.
Meeting 124|Same contact and meeting ID twice|dedup|Deduplicate event.
Meeting 126|Occurred but AE marked no fit|review|Not accepted pipeline.
Meeting 129|Occurred, accepted by AE, opportunity created|count|Count accepted event.
Meeting 130|Internal demo test record|exclude|Exclude test.''','Deliver funnel reconciliation and definitions for each metric.')
ro(2,'Lifecycle and SLA routing','Apply stage transition and routing policy to five records.','Opt-out suppress; duplicate merge; accepted owner routes; high fit new inbound assign; unclear source hold.','assign=Assign SDR|route=Route existing owner|merge=Merge|hold=Investigate|stop=Suppress',
'''L-100|Inbound high-fit, no owner, verified contact|assign|Assign fresh inbound.
L-101|Accepted opp already owned by AE|route|Preserve ownership.
L-102|Same verified email as existing contact|merge|Duplicate.
L-103|External form source missing, unknown consent|hold|Verify provenance.
L-104|Opted out|stop|Suppress.''','Publish lifecycle definition, routing rules and SLA owners.')
ro(3,'Source attribution reconciliation','Classify events using linked IDs and evidence.','Exact contact/opportunity link supports attribution; duplicate dedup; ambiguous identity review; missing touch unassigned; existing opportunity touch attributed as influence only.','source=Attribute source|dedup=Dedup event|review=Identity review|unknown=Unknown source|influence=Influence only',
'''O-01|Verified inbound form contact linked before opportunity|source|Traceable initial source.
O-02|Same event ID imported twice|dedup|One event only.
O-03|Two contacts same name, different companies, no ID|review|Cannot assume identity.
O-04|Opportunity has no known prior touch|unknown|Do not make up source.
O-05|Email campaign touch after opportunity opened|influence|Influence, not original source.''','Deliver attribution register, join keys and missing-source reconciliation.')
ro(4,'Pipeline leakage incident desk','Identify which team owns the next corrective action.','Stale handoff goes SDR lead; no decision process AE; invalid enrichment data ops; failed integration solutions; accepted and timely keep.','sdr=SDR handoff|ae=AE qualification|data=RevOps data|se=Solutions|keep=No intervention',
'''O-22|Qualified meeting never assigned to AE|sdr|Handoff leakage.
O-23|Negotiation stage; no verified decision owner|ae|Requalification required.
O-24|Wrong company domain from enrichment|data|Correct lineage.
O-25|Test blocked by unsupported connector|se|Technical dependency.
O-26|Accepted opportunity, dated next action, timely|keep|No corrective action.''','Produce funnel leakage root-cause report and measurable intervention.')
ro(5,'Forecast category review','Post stage and weighted-pipeline decisions based on evidence.','Signed = won; final approval and signature due with confirmed buyer plan = commit; open qualification = pipeline; missed gate = at risk; explicit loss = lost.','won=Won|commit=Commit|pipe=Pipeline|risk=At risk|lost=Lost',
'''F-1|Executed contract and approved scope|won|Confirmed booking.
F-2|All approvals done; buyer confirms signature Friday|commit|Strong dated plan.
F-3|Exploration, budget owner unknown|pipe|Early stage.
F-4|Security blocker and slipped target date|risk|Forecast must reflect gate.
F-5|Buyer selected competitor|lost|Confirmed loss.''','Publish evidence-based forecast, weighted model and variance.')
ro(6,'Territory and routing conflicts','Resolve conflicting ownership while preserving customer experience.','Open deal current owner; verified incumbent account route account team; new region owner assign; conflicts review; DNC suppress.','deal=Existing opportunity owner|account=Account team|new=New regional owner|review=Resolve conflict|stop=Suppress',
'''North division|Active opportunity with Casey|deal|Retain deal ownership.
East division|Existing customer; expansion referred|account|Account team.
New West|New fit inbound, no owner, region known|new|Assign territory.
Global account|Two owner rules overlap, same parent|review|Resolve before duplicate outreach.
South lead|DNC set; owner unset|stop|Suppress.''','Design routing decision matrix and owner exceptions.')
ro(7,'Forecast reconciliation','Reconcile operational forecast changes before leadership reporting.','Signed source wins; duplicate delete from report; buyer-confirmed slip revise dates; missing evidence review; closed lost exclude.','won=Update booked|dedup=Remove duplicate|slip=Reforecast|verify=Verify|lost=Remove lost',
'''O-70|Signed contract in billing, CRM still negotiation|won|Reconcile booked.
O-71|Duplicate same opp ID in export|dedup|One opportunity only.
O-72|Buyer moves decision into next quarter|slip|Update date.
O-73|Rep says verbal yes; no buyer confirmation|verify|No commit based on claim alone.
O-74|Explicit closed lost recorded|lost|Exclude from active forecast.''','Create a forecast recovery ledger and exception owners.')
ro(8,'CRM migration QA','Map migration records into deterministic validation outcomes.','Opt-out retained; same source ID merge; missing required IDs quarantine; valid mapped record migrate; unmapped stage review.','migrate=Migrate|merge=Merge|quarantine=Quarantine|review=Map stage|stop=Preserve suppression',
'''C-01|Valid contact/company IDs and stage mapping|migrate|Meets schema.
C-02|Same source contact ID twice|merge|Merge safely.
C-03|Missing account ID and contact email|quarantine|Required reference missing.
C-04|Legacy stage X has no mapping|review|Resolve mapping.
C-05|Valid record opted out in legacy CRM|stop|Preserve suppression.''','Produce migration mapping, validation and reconciliation SOP.')
ro(9,'Executive operating review','Choose the correct response to five dashboard discrepancies.','Source mismatch reconcile; low acceptance diagnose; capacity issue plan coverage; verified value report; unreliable cohort caveat.','recon=Reconcile source|quality=Diagnose quality|capacity=Capacity plan|report=Report verified|caveat=Flag uncertainty',
'''Bookings|Billing signed contract differs from CRM sum|recon|Reconcile sources.
SDR funnel|280 meetings, accepted share down from 70% to 40%|quality|Meeting quality issue.
Lead queue|SLA aging rising; owners at max workload|capacity|Coverage constraint.
Renewals|Signed renewals reconcile with billing|report|Verified result.
New product|Only two accounts in sample|caveat|Insufficient sample for broad claim.''','Deliver operating review with reliable metrics, forecast and decisions.')
ro(10,'Revenue system control room','Resolve cross-system exceptions with clear owners and guardrails.','Consent conflict suppress; missing join quarantine; duplicate attempt idempotent skip; active opp route owner; approved valid event sync.','stop=Suppress and reconcile|quarantine=Quarantine|skip=Idempotent skip|route=Route owner|sync=Sync verified event',
'''E-01|CRM opt-out, enrichment vendor suggests valid email|stop|Consent source overrides contact.
E-02|Webhook missing stable account key|quarantine|Unreliable join.
E-03|Event UUID already processed|skip|Prevent double write.
E-04|New intent signal on active opportunity|route|Do not open duplicate opportunity.
E-05|Reviewed event, consent valid, stable keys, no conflict|sync|Safe to propagate.''','Produce integration architecture, audit log, control owners and rollback.')

# CS: intervention queues tied to activation, adoption, renewal and outcomes.
def cs(n,t,m,p,a,r,o):q('cs-'+str(n),t,m,p,a,r,o)
cs(1,'Kickoff readiness desk','Route onboarding tasks to the responsible owner.','Configuration technical; missing baseline measure; training enablement; owner missing align; confirmed completed record.','tech=Technical owner|measure=Baseline|train=Training|owner=Name owner|done=Complete',
'''Workspace|SSO config not validated|tech|Technical prerequisite.
Goal|Champion wants faster workflow, no baseline|measure|Establish baseline.
User group|12 of 30 active; no training scheduled|train|Enablement needed.
Sponsor|No implementation owner named|owner|Assign owner.
Kickoff|Agenda accepted and roles named|done|Completed gate.''','Deliver kickoff plan with activation event, owners and dates.')
cs(2,'Adoption friction triage','Identify intervention for actual usage and blocker signals.','Access error technical; no activation despite access enablement; no business outcome measure; explicit dissatisfaction escalate; healthy monitor.','tech=Technical fix|train=Enablement|measure=Measure value|risk=Escalate risk|healthy=Monitor',
'''AP staff|Unable to log in due to SSO error|tech|Access blocker.
Analyst|Access works; never uploaded first invoice|train|Activation coaching.
Controller|High usage but no business metric baseline|measure|Measure value.
Champion|Says workflow failing and considering cancellation|risk|Escalate account risk.
Team B|Activation achieved; outcomes measured|healthy|Monitor.''','Produce an activation cohort plan and escalation notes.')
cs(3,'Stakeholder alignment register','Assign resolution action for competing customer goals.','Conflict between owners joint alignment; missing metric evidence measure; technical constraint escalate; sponsor departure replace; agreement record.','align=Joint alignment|measure=Baseline|tech=Technical resolution|owner=Replace sponsor|done=Record agreement',
'''Ops vs Finance|Disagree on priority of faster close vs controls|align|Joint success definition.
BI analyst|Dashboard adoption, no validated savings|measure|Measure baseline.
Platform|Required data connector fails|tech|Technical owner.
Sponsor|Original sponsor transferred to other company|owner|Rebuild champion map.
Owner|Both teams approved first workflow metric|done|Record agreement.''','Create joint success plan with metrics and escalation owner.')
cs(4,'Renewal evidence ledger','Classify evidence supporting a healthy renewal.','Signed renewal book; verbal interest not signature; adoption decline recover; unknown value measure; cancellation intent escalate.','book=Record signed renewal|pending=Pending confirmation|recover=Recover adoption|measure=Measure value|risk=Escalate churn risk',
'''A|Renewal agreement executed|book|Confirmed renewal.
B|Champion says yes; procurement not signed|pending|Not booked.
C|Active users fell 40%|recover|Investigate adoption.
D|Usage stable but value unmeasured|measure|Need outcome evidence.
E|Buyer intends to terminate|risk|Escalate churn.''','Deliver renewal forecast and a documented success review.')
cs(5,'Escalation and service recovery','Classify incident tasks without overstating fault or outcomes.','Technical fault route engineering; trained users low enablement; critical operational outage escalate immediately; unverified data loss investigate; known resolved communicate.','eng=Engineering|train=Enablement|critical=Incident escalation|verify=Investigate facts|communicate=Customer update',
'''Depot 1|Connector intermittent, logs collected|eng|Technical investigation.
Depot 2|Training completion 40%; access healthy|train|Enablement.
Depot 3|Critical workflow blocked, production stopped|critical|Escalate incident.
Depot 4|User alleges data loss, no verified evidence|verify|Investigate before claiming.
Depot 5|Fix deployed, customer validates recovery|communicate|Close loop with confirmed facts.''','Create recovery plan, status update, escalation ownership and follow-up.')
cs(6,'Health and sponsor transition','Prioritize customer health actions under renewal pressure.','Sponsor departure = replace; missing evidence = measure; declining usage = adoption recovery; discount only = value review; verified success = monitor.','sponsor=Rebuild sponsor map|measure=Measure value|adopt=Adoption recovery|value=Value/renewal review|monitor=Monitor',
'''Parent sponsor|Departing company this month|sponsor|Rebuild authority.
Usage metric|No measurement of business outcome|measure|Validate actual value.
Unit A|Usage declining 25%|adopt|Investigate friction.
Procurement|Requests discount before renewal discussion|value|Review value and options.
Unit C|Stable usage, measured benefit, named owner|monitor|Healthy.''','Deliver account health review and sponsor/renewal plan.')
cs(7,'Renewal recovery queue','Resolve blocked invoices and failed integration in correct order.','Critical integration issue technical; invoicing dependent hold; customer concern communicate facts; missing data-loss evidence investigate; resolved issue record.','tech=Technical escalation|hold=Hold dependent action|update=Customer update|verify=Investigate|done=Record resolved',
'''Integration|Failed on required connector, invoices blocked|tech|Primary blocker.
Renewal commitment|Approval depends on invoice recovery|hold|Do not promise renewal.
Finance sponsor|Requests an ETA not yet confirmed by engineering|update|Communicate known facts and next update date.
Data concern|No evidence of lost records|verify|Verify before assertion.
Unit B|Invoice processing restored and confirmed|done|Record validated recovery.''','Build recovery action plan tied to renewal risk and a transparent timeline.')
cs(8,'Executive business review','Choose what belongs in an evidence-based six-unit success review.','Confirmed metric report; missing baseline measure; weak adoption recover; incompatible proposed scope reject; explicit need and value qualify expansion.','report=Report verified|measure=Measure baseline|recover=Adoption intervention|reject=Decline scope|expand=Qualify expansion',
'''Unit A|Verified cycle improvement with baseline|report|Real evidence.
Unit B|High usage, no outcome measure|measure|Do not infer ROI.
Unit C|30% adoption, users blocked|recover|Intervene before expansion.
Unit D|Requested unsupported capability|reject|Cannot promise.
Unit E|Verified results, new sponsor asks similar workflow|expand|Validate expansion opportunity.''','Deliver executive review with outcome evidence and scoped recommendations.')
cs(9,'Expansion and competitive risk','Qualify expansion using current scope, adoption and decision evidence.','Verified need/value = qualify; low usage = recover; new owner unknown = sponsor; competing platform = investigate decision; no fit = decline.','qualify=Explore expansion|recover=Recover adoption|sponsor=Identify authority|compete=Review competitive risk|decline=No fit',
'''Unit A|Current value confirmed and asks second use case|qualify|Genuine need.
Unit B|10% active licenses, failures unresolved|recover|Fix existing adoption.
Unit C|Executive sponsor departed; buyer owner unknown|sponsor|Rebuild relationships.
Unit D|Competitor offered migration; buyer comparing options|compete|Understand decision.
Unit E|Needs unsupported product by contract deadline|decline|Poor fit.''','Produce responsible expansion business case and competitive response.')
cs(10,'Portfolio retention control desk','Set account actions according to measured risk and committed outcomes.','Critical unresolved risk = recovery; loss confirmed = exit; stable value and signed renewal book; new scope only with buyer need validate; unknown impact measure.','recover=Recovery|exit=Exit plan|renew=Record renewal|expand=Validate expansion|measure=Measure outcomes',
'''Region North|Technical debt blocking critical workflow; 90-day renewal|recover|Risks before expansion.
Region East|Customer formally elects termination|exit|Responsible transition.
Region South|Value verified, renewal executed|renew|Confirmed renewal.
Workflow B|New owner requests scoped rollout after proven success|expand|Qualify real demand.
Workflow C|Usage widespread, no value baseline|measure|Measure impact.''','Make portfolio go/no-go decisions, retention forecast and customer transition plan.')

# GTM: execute first-match decision programs on fixed visible and withheld test data.
def p(n,title,mission,policy,cols,rules,rows,hidden,default,artifact):
    fields=cols.split()
    def parse_rows(data,prefix):
        out=[]
        for i,line in enumerate(data.strip().splitlines(),1):
            values=line.split('|')
            assert len(values)==len(fields),(n,line,fields)
            out.append({'id':f'{prefix}{i:02}',**dict(zip(fields,[json.loads(x) if x in ('true','false','null') or x.lstrip('-').isdigit() else x for x in values]))})
        return out
    rr=[]
    for i,line in enumerate(rules.strip().splitlines(),1):
        label,field,op,value,action=line.split('|')
        assert field in fields
        rr.append(dict(id=f'r{i}',label=label,field=field,op=op,value=json.loads(value) if value in ('true','false','null') or value.lstrip('-').isdigit() else value,action=action))
    assert len(rr)==5
    S['gtm-'+str(n)]=dict(kind='pipeline',title=title,mission=mission,policy=policy,columns=fields,rules=rr,records=parse_rows(rows,'V'),hidden=parse_rows(hidden,'H'),default=default,correct_order=['r1','r2','r3','r4'],artifact=artifact,phase='post')
p(1,'Eligibility automation','Configure a four-step first-match outbound gate.','Suppress opt-outs first; exclude non-ICP second; hold unverified contact third; activate intent score ≥70 fourth; otherwise nurture.','opt_out icp verified score',
'''Opted out → suppress|opt_out|eq|true|Suppress
Not ICP → exclude|icp|eq|false|Exclude
Unverified contact → review|verified|eq|false|Review
Score ≥70 → activate|score|gte|70|Activate
Score ≥50 → activate early|score|gte|50|Activate''',
'''false|true|true|82
true|true|true|91
false|false|false|92
false|true|false|79
false|true|true|60''',
'''true|false|false|100
false|false|true|75
false|true|false|70
false|true|true|70
false|true|true|69''','Nurture','Export the execution log; explain a consent-first enrichment chain.')
p(2,'Signal freshness and priority','Implement a deterministic score-to-queue policy.','Suppress active deals first; reject unconfirmed fit second; review signals older than 30 days third; priority if fit × intent score ≥16; otherwise nurture.','active fit_confirmed signal_age score',
'''Active opportunity → owner route|active|eq|true|Route owner
Fit not validated → exclude|fit_confirmed|eq|false|Exclude
Signal older than 30d → review|signal_age|gt|30|Review
Score ≥16 → prioritize|score|gte|16|Priority
Score ≥10 → prioritize|score|gte|10|Priority''',
'''false|true|5|20
true|true|2|25
false|false|2|20
false|true|45|20
false|true|0|12''',
'''true|false|100|25
false|false|35|17
false|true|31|16
false|true|30|16
false|true|2|15''','Nurture','Compare visible and hidden priority logic; defend signal provenance and refresh cadence.')
p(3,'Deduplication and CRM sync','Build a first-match contact-upsert workflow with suppression.','Opt-out first; missing stable identity second; repeated event third; duplicate verified contact fourth; else create.','opt_out stable_id event_seen duplicate',
'''Opt-out → suppress|opt_out|eq|true|Suppress
Missing stable key → quarantine|stable_id|eq|false|Quarantine
Event already seen → skip|event_seen|eq|true|Skip idempotently
Duplicate contact → merge|duplicate|eq|true|Merge
Duplicate contact → create anyway|duplicate|eq|true|Create''',
'''false|true|false|false
true|true|true|true
false|false|false|true
false|true|true|true
false|true|false|true''',
'''true|false|true|false
false|false|true|false
false|true|true|false
false|true|false|true
false|true|false|false''','Create','Produce deduplication SOP, stable-key mapping and idempotency log.')
p(4,'Regional routing','Configure contact assignment and owner-conflict handling.','Suppress consent invalid first; retain existing owner second; EMEA third; APAC fourth; otherwise Americas queue.','consent owned region priority',
'''No consent → suppress|consent|eq|false|Suppress
Existing owner → retain|owned|eq|true|Retain owner
EMEA → regional desk|region|eq|EMEA|EMEA
APAC → regional desk|region|eq|APAC|APAC
High priority → send to Americas|priority|eq|true|Americas''',
'''true|false|EMEA|true
false|true|APAC|false
true|true|EMEA|true
true|false|APAC|false
true|false|AMER|true''',
'''false|true|EMEA|true
true|true|APAC|false
true|false|EMEA|false
true|false|APAC|true
true|false|AMER|false''','Americas','Export regional assignments and explain race-condition prevention and ownership fallback.')
p(5,'Engagement classification','Create a reply router to preserve customer intent.','Opt-out first; confirmed meeting second; referral third; positive reply fourth; no response remains cadence.','negative booked referred positive',
'''Negative → suppress|negative|eq|true|Suppress
Meeting booked → handoff|booked|eq|true|Handoff
Referral → route|referred|eq|true|Referral
Positive reply → ask|positive|eq|true|Ask for next step
Positive reply → mark handoff|positive|eq|true|Handoff''',
'''false|false|false|true
true|false|true|true
false|true|false|true
false|false|true|true
false|false|false|false''',
'''true|true|true|true
false|true|true|true
false|false|true|false
false|false|false|true
false|false|false|false''','Continue cadence','Implement evidence-backed dispositions with CRM writeback and sequence stops.')
p(6,'SLA breach automation','Route time-sensitive inbound items based on eligibility and assignment.','Suppress declined contact first; route already accepted owner second; if hours ≥24 escalate; if hours ≥4 reminder; else normal queue.','declined accepted hours high_fit',
'''Declined → suppress|declined|eq|true|Suppress
Accepted → retain|accepted|eq|true|Retain owner
Age ≥24h → escalate|hours|gte|24|Escalate
Age ≥4h → remind|hours|gte|4|Reminder
High fit → escalate immediately|high_fit|eq|true|Escalate''',
'''false|false|30|true
true|true|55|true
false|true|40|true
false|false|6|false
false|false|1|true''',
'''true|false|100|true
false|true|24|false
false|false|24|false
false|false|4|true
false|false|3|true''','Normal queue','Deliver an SLA event router and alert deduplication/monitoring design.')
p(7,'Human-in-the-loop qualified rollup','Set up reviewer queues for candidate accounts.','Suppress opt-out; quarantine invalid source; human review confidence below 80; ready if qualified contacts ≥2; otherwise research.','opt_out source_valid confidence qualified',
'''Opt-out → suppress|opt_out|eq|true|Suppress
Source invalid → quarantine|source_valid|eq|false|Quarantine
Confidence <80 → human review|confidence|lt|80|Human review
Qualified contacts ≥2 → ready|qualified|gte|2|Ready
Confidence ≥90 → ready even without contacts|confidence|gte|90|Ready''',
'''false|true|92|3
true|true|95|4
false|false|93|4
false|true|65|2
false|true|95|1''',
'''true|false|50|4
false|false|50|4
false|true|79|3
false|true|80|2
false|true|100|0''','Research','Show reviewer queue, confidence tests and human approval thresholds.')
p(8,'Forecast exception workflow','Execute a forecast routing policy alongside your SQL weighted rollup.','Closed lost → remove first; signed → booked second; open mandatory gate → risk third; verified probability ≥80 → commit review fourth; else pipeline.','lost signed gate_open probability',
'''Closed lost → remove|lost|eq|true|Remove
Signed → booked|signed|eq|true|Booked
Gate open → risk|gate_open|eq|true|At risk
Probability ≥80 → commit review|probability|gte|80|Commit review
Probability ≥50 → commit review|probability|gte|50|Commit review''',
'''false|false|false|90
true|false|true|95
false|true|false|100
false|false|true|95
false|false|false|60''',
'''true|true|true|100
false|true|true|80
false|false|true|81
false|false|false|80
false|false|false|79''','Pipeline','Export forecast exception records and reconcile with SQL rollup without falsely booking revenue.')
p(9,'Deliverability and suppression controls','Create a first-match send-protection workflow.','Opt-out first; hard bounce second; current customer or active deal third; unverified channel fourth; otherwise eligible.','opt_out hard_bounce existing verified',
'''Opt-out → suppress|opt_out|eq|true|Suppress
Hard bounce → invalid channel|hard_bounce|eq|true|Block address
Existing customer/deal → route owner|existing|eq|true|Route owner
Unverified contact → verify|verified|eq|false|Verify
Verified contact → immediately send|verified|eq|true|Send''',
'''false|false|false|true
true|true|false|true
false|true|true|true
false|false|true|false
false|false|false|false''',
'''true|true|true|false
false|true|true|false
false|false|true|true
false|false|false|false
false|false|false|true''','Eligible for human-reviewed send','Build suppression-aware outbound approval and report exception rate.')
p(10,'Integrated event-to-revenue control room','Design a safe first-match event pipeline with reviewer and idempotency controls.','Consent denied first; duplicate event second; active deal route third; unreviewed enrichment fourth; otherwise sync eligible event.','consent event_seen active_deal reviewed source_score',
'''Consent denied → suppress|consent|eq|false|Suppress
Previously processed → skip|event_seen|eq|true|Skip idempotently
Active deal → current owner|active_deal|eq|true|Route owner
Not reviewed → reviewer queue|reviewed|eq|false|Human review
High source score → sync without review|source_score|gte|80|Sync''',
'''true|false|false|true|96
false|true|true|false|99
true|true|true|false|88
true|false|true|false|90
true|false|false|false|99''',
'''false|true|true|true|100
true|true|false|true|100
true|false|true|true|95
true|false|false|false|100
true|false|false|true|50''','Sync approved event','Deliver an executable queue and explain logs, input contract, recovery, approval and measurable outcome.')

# Employer-inspired, fictional and explicitly not endorsed.
q('gushwork-sdr','Manufacturing RFQ desk','Build a research-backed queue for the hypothetical Gushwork hiring assessment.','Use relevant industrial fit + confirmed quote problem + verified buyer; unknown review; opt-out suppress; bad fit exclude.','ready=Ready|review=Research|stop=Suppress|no=Exclude',
'''Apex Precision|CNC; verified owner; six RFQs monthly; estimator hire|ready|Specific fit and signal.
Meridian Industrial|Distributor; uncertain quote workflow and buyer|review|Verify before pitching.
Bright Retail|Consumer boutique; no industrial RFQ process|no|Outside target.
Alloy Works|Good fit; do not contact request|stop|Suppression.
Stone Forge|High fit; unsupported claim of 400% traffic growth|review|Verify, no fabricated stats.''','Output a prioritization ledger and RFQ-relevance message.','prep')
q('sprinto-sdr','Compliance qualification desk','Prepare a research-backed security compliance prospect queue in the fictional assessment.','Verified SaaS audit trigger and owner = prioritize; unverified = research; explicit opt-out = stop; incompatible fit = out.','ready=Prioritize|review=Research|stop=Suppress|no=Exclude',
'''Northstar API|B2B SaaS; customer requests SOC 2; GRC owner verified|ready|Real stated trigger.
HarborCloud|Enterprise expansion mentioned; audit timing uncertain|review|Verify need.
Coastal Grocery|Consumer retail, no relevant compliance workflow|no|Outside specified fit.
Delta SaaS|Audit owner verified; requested no outreach|stop|Respect opt-out.
Vertex Data|Claims audit guarantee from unknown source|review|Do not repeat unsupported guarantee.''','Output buyer-specific compliance queue and evidence-based opener.','prep')

# Install in the catalog, preserving objective weights and existing calls/SQL.
assert set(S)==set(d['catalog']),set(d['catalog'])^set(S)
for key,lab in S.items():
    c=d['catalog'][key]
    # Reproducible if author later adjusts a lab (restore unweighted base first).
    if 'lab' in c:
        c['fields']=[f for f in c['fields'] if f.get('group')!='lab']
        c['checks']=[x for x in c['checks'] if not x['key'].startswith('lab_')]
        for r in c['rubric']:
            if 'base_max' in r:r['max']=r['base_max']
    pool=[r for r in c['rubric'] if r['source']!='call']
    total=sum(r['max'] for r in pool)
    # Deduct exactly 15 rubric points, leave existing math, SQL and voice unchanged.
    deductions=[15*r['max']/total for r in pool]
    cuts=[int(z) for z in deductions]
    for i in sorted(range(len(pool)),key=lambda i:deductions[i]-cuts[i],reverse=True)[:15-sum(cuts)]:cuts[i]+=1
    for r,cut in zip(pool,cuts):
        r['base_max']=r['max'];r['max']-=cut
        assert r['max']>0
    # Independent outcome-oriented tasks. Public UI never receives checks or hidden fixture.
    if lab['kind']=='queue':
        for idx,row in enumerate(lab['records']):
            k='lab_'+row['id'].lower()
            row['key']=k
            opts=lab['options'];offset=((c['level'] or 1)+idx)%len(opts);opts=opts[offset:]+opts[:offset]
            c['fields'].append(dict(key=k,label=row['name'],prompt=row['evidence'],kind='choice',group='lab',options=opts))
            c['checks'].append(dict(key=k,type='lab_choice',expected=row['correct'],max=3,label='Desk · '+row['name'],reason=row['reason']))
    else:
        opts=[(x['id'],x['label']) for x in lab['rules']]
        offset=c['level']%len(opts);opts=opts[offset:]+opts[:offset]
        for i in range(1,5):
            c['fields'].append(dict(key='lab_rule_'+str(i),label='Rule '+str(i),prompt='Evaluate first matching rule; remaining records continue.',kind='choice',group='lab',options=opts))
        c['checks'].append(dict(key='lab_workflow',type='lab_workflow',max=15,label='Executable workflow · visible and hidden fixtures'))
    c['lab']=lab
    c['standards']='revgtm-2026.12'
    c['teaser']=lab['title']+' · '+lab['mission']
    pub=d['public_catalog']['challenges'][key]
    pub['teaser']=c['teaser'];pub['lab_title']=lab['title'];pub['lab_kind']=lab['kind']
    pub['skills']=[x for x in pub['skills'] if x!='Operational workbench' and x!='Executable workflow testing']+[('Executable workflow testing' if lab['kind']=='pipeline' else 'Operational workbench')]
    # Keep original strict floors, test separately. Existing score values remain stored, not rewritten.
    assert sum(x['max'] for x in c['checks']+c['rubric'])==100,key
P.write_text(json.dumps(d,separators=(',',':'),ensure_ascii=False)+'\n')
print(f'Installed {len(S)} unique labs ({sum(x["kind"]=="pipeline" for x in S.values())} executable rule builders).')
