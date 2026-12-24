# MeritLane V1 Launch Roadmap

## Infrastructure decision pending

Oracle ARM is a candidate only. Require native load plus grading, durable uploads, off-host restore and a verified free-only account before cutover. Serv00 has a free signup form but insufficient verified capacity. Keep the current environment isolated from experiments. Roll back experiments by discarding the separate test host, with no shared writes or DNS changes.

Brevo requires MERITLANE_MAIL_MODE=brevo, BREVO_API_KEY, MERITLANE_MAIL_FROM and MERITLANE_PUBLIC_ORIGIN on the alternative host. Use a verified sender, HTTPS origin and a free account without paid add-ons. Run node scripts/test-brevo.mjs for offline checks. Confirm real delivery, expiry and quota behavior before onboarding. At 300 messages/day, 5,000 first logins take at least 17 days even without retries. Provide an additional sign-in method before opening unrestricted registration.

## Talent-first release order

Launch for 2,000–5,000 SDR and GTM professionals. Every milestone must work with zero employers. Preserve existing Company features, tenant boundaries and regression coverage. Defer advanced hiring expansion until candidates are active.

1. Learn — show a path by role, resume the next lesson and save practical outputs.
2. Practice — take a realistic sales or GTM brief through a workbench, revisions and feedback.
3. Assess — preserve immutable submissions, rubric context and clear evaluation status.
4. My Work — select real work samples, preview exactly what others see, share one external link with recruiters or on LinkedIn and revoke access.
5. Tools Library and Academy — connect each tool to a workflow and hands-on exercise.
6. Progress and profile — show skill growth, evidence history and independent privacy choices.
7. Interview preparation and career intelligence — use saved work to explain decisions against role expectations.
8. Competitions and GTM Hackathons — add optional challenges with explicit evidence consent.

### Capacity and spending gates

Plan for 200–500 daily users and 20–50 simultaneous sessions. Select no host until representative deployments pass mixed load, SQL, uploads, recovery and restart tests. Preserve the Node 24 subprocess boundary, private object storage and persistent database. Compare an eligible free VM with local Docker. Ephemeral disks cannot hold the only copy. Check free mail quotas against sign-in bursts and test delivery. Require off-host encrypted backups and a populated restore. No automatic billing, paid fallback or platform-funded inference. AI credentials are optional. Keep GitHub authoritative.

## Talent-first implementation checkpoint

VERIFIED locally — GTM eligible outbound lesson through level-one practice, submission, evaluation, private workflow and safeguards, explicit publication, signed-out mobile reading, editing and revocation. Original sample attribution confirms submission origin only. Next validate with a hosted candidate, a real email inbox, LinkedIn link handling and an SDR buyer session. Defer unrelated expansion.

VERIFIED locally — candidate documents can be previewed, published by version and revoked. Link recipients need no account. External platform handling and verified assessment extracts remain NOT VERIFIED. The first two local capacity runs passed at 20 and 50 clients. Next measure sustained workbench and recording traffic on a candidate host, verify recovery and test email bursts before selection.

## Earlier staging checkpoint

Staging runs b128b11. Mail mode is automatic. Save the verified sender and sending key together. Test two inboxes, company review, consent, shortlist, pipeline and revocation. Repeat responsive checks with populated hosted accounts.

For a single writer, set MERITLANE_RECOVERY_DRILL=1 before startup to check a temporary SQLite restore and compare object bytes. Remove the flag afterwards. The first hosted drill passed with zero objects. Retained off-host backups and recovery with populated data remain NOT VERIFIED.

Updated: 2026-12-24

The product goal is a professional ecosystem that helps Talent learn, practise, prove ability, build a portfolio and reach hiring opportunities while giving Companies clear evidence and a permissioned hiring workflow.

| Priority | Work | Status | Evidence / next action |
|---|---|---|---|
| Stabilize | Reproduced navigation, route, search, legacy layout, contrast and SVG defects | VERIFIED | The browser acceptance suite checks all 12 audit defects locally. Staging deployment from `2c969cf` returned HTTP 200 at the preview URL. |
| Unlock testing | Isolated staging environment and stable hostname | VERIFIED | Railway `staging` environment has its own empty 500 MB volume and `https://meritlane-staging.up.railway.app`; production unchanged. Deployed tested commit `2c969cf` to staging; public preview returned HTTP 200. Keep GitHub source of truth and deploy only to staging. |
| Unlock testing | Real staging email verification | BLOCKED | No Resend API key or verified sender is available. Need `RESEND_API_KEY` and `MERITLANE_MAIL_FROM` in staging only, then test delivery and verified sessions. |
| Core journey | Learn → Practice → Assess → My Work → Talent Discovery → Hiring Pipeline | NOT VERIFIED | Local HTTP integration suite covers Learn → work → discovery → consented introduction → pipeline → formal assessment → progress. The complete authenticated hosted UI journey still needs staging mail and verified Company access. |
| Company experience | Organization setup, profile editing, route access and requisition persistence | VERIFIED | Browser and service tests run on isolated data; only display name and business details are editable. |
| Trust | Candidate privacy, company verification, evidence sharing and role permissions | NOT VERIFIED | Local service and HTTP tests verify role checks, verified-company directory approval, consented evidence sharing and revocation. Hosted least-privilege behavior remains unverified. |
| Portfolio | Candidate can select verified companies from a directory to share evidence | NOT VERIFIED | Implemented permission-safe verified-company directory and admin review UI; service tests verify approval gates. Hosted UI journey remains unverified. |
| Product ecosystem | Interview preparation, role expectations, career and compensation intelligence, integrated tool guidance | NOT VERIFIED | Existing code search did not verify these capabilities as complete. Prioritize after core journey and trust. |
| Data operations | Durable hosted database, backups, restore drill, object storage and retention | BLOCKED | Local SQLite backup/restore test passes. Staging restore and persistent object tests remain unverified; hosted recovery ownership needs confirmation. |
| Responsive quality | Public, Talent and Company layouts across desktop/tablet/mobile | VERIFIED | Browser suite checks public responsive menu, legacy tablet overflow and desktop nav; route-by-route Talent/Company tablet and mobile coverage remains NOT VERIFIED. |
| Infrastructure independence | Local app independent from Railway; keep deployment provider adapters portable | VERIFIED | Local Node server and isolated SQLite work without Railway. ChatGPT Sites is not a drop-in host for the current Node/SQLite/child-process runtime. |
| Controlled pilot | Small Talent and Company cohort with support, privacy and incident process | BLOCKED | Need staging email, verified company onboarding, privacy/retention and backup procedures, and pilot operating owner. |

## Hosting decision

Keep Railway as the current production host and use the isolated Railway staging environment for the first hosted preview. ChatGPT Sites can host a static site or Cloudflare Worker using D1/R2, but MeritLane currently depends on a Node HTTP server, a persistent application SQLite database, local file objects, child-process SQL isolation and native runtime services. Replacing those with Worker and D1/R2 adapters is a separate migration. Do not route traffic or move production data until a separate backend/data migration has passed staging tests and restore checks.

GitHub remains the code source of truth. Railway source auto-deploy was not enabled because Railway sources apply at service level across environments; an accidental branch push could affect production. After pushing a reviewed commit, deploy that exact commit to staging explicitly and record its SHA.

## Local qualification while hosting approval is pending

VERIFIED locally on Node 24.18.0, Windows x64. The frontend build, 14 test:v11 suites, browser suite, simulated Brevo transport and host preflight passed. Browser coverage includes private GTM practice, published versions, mobile editing and revocation. A restored synthetic database served the selected version and rejected replaced and revoked tokens at the respective snapshot times. Missing and same-size damaged file tests ran separately.

BLOCKED on actual host approval, verified sender and private staging configuration. Follow [Serv00 qualification](SERV00-PREFLIGHT.md). Keep existing hosting unchanged. Require live delivery, restart, measured capacity and encrypted off-host recovery before any pilot.

## Industry evidence and learning

Use Learn on /workspace/learn for the track selector, Learn from the Best and Industry Pulse / Benchmarks. The single editorial catalogue lives in src/v1/industry.js. Its eight SDR and five GTM segments link to publisher episodes. Use publisher chapter starts, original short summaries and 60 to 90 second windows. Default recommended_clip_count is 5 with a lower bound of 3 and no padding. Check audio alignment, availability and regional access before release. Dates marked Reviewed indicate the review date of undated material.

Maintain four streams covering interviews, social posts, benchmarks and hiring evidence. The source owner identifies the underlying research or speaker. Treat reposts and syndicated studies as one owner. A change to an existing assessment rubric needs review.sourceIds and review.reason at offline publication. Record evidence with the rubric version. An editor must confirm independence, scope and relevance. No automatic rubric updates. Reserve the MeritLane standard badge for a formally reviewed, published standard. No such claim is seeded.

Under /v1/ use Admin for the internal library and AI Usage Meter. CSV exports the current page of up to 100 requests. Requested and provider-reported models are separate. Missing provider details remain unknown. Quotas are configured rolling daily limits, not external account balances. Automatic gateway retries are zero under the current single-dispatch policy. Test with synthetic providers only until verified free provider approval.

## Entry experience

Returning users can choose their destination at sign-in. New users can start in Learn or Company. Keep old guide links working and show the six steps under About. Preview access remains local. Hosted accounts must authenticate through verified email or a future trusted identity provider. Never grant implicit roles across environments.
