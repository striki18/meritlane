# MeritLane V1 Launch Roadmap

## Current staging checkpoint superseding earlier deployment notes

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
