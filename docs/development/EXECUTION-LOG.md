# MeritLane V1 Launch Execution Log

## Free hosting qualification from 63b8c7e

Local Docker Desktop ARM64 emulation on x64, 2 CPU and 2 GiB per test container, network disabled. Built the real Dockerfile. Production simulation with mock Resend and restart passed. Separate mock Brevo test passed sign-in, replay denial, invitation and 401/429/500 handling. No live mail sent.

Capacity test seeded 5,000 synthetic users and 25,000 documents. Local outbox and raised test-only request limit. 20 clients completed 1,000 requests at p95 2,429 ms. 50 completed 2,500 at p95 2,345 ms. SQLite restore passed with zero uploaded objects. Docker x64 at 512 MiB passed at p95 211/387 ms, but adding a 15 PID cap timed out on startup. Docker counts threads. Neither result predicts a provider's performance.

ARM assessment score assertion failed twice under contention. A simple isolated query took 1.87 seconds with startup included. Separated bounded worker startup from the two-second execution budget and deferred scoring on worker startup errors. Two concurrent ARM assessment suite runs passed on rebuilt image. Capacity run preceded this fix and excluded SQL grading. Host Node regression and deployment simulation passed. No infrastructure provisioning, real credentials, production operations or billing.

## Candidate journey after 27ca34a

VERIFIED — build, TypeScript, test:v11, test:v1:browser, test-deployment.mjs and diff check passed locally. Fixed blank edit content. The browser used local OTP, completed the GTM lesson and practice evaluation, published selected workflow text, opened the link in a separate signed-out 390px browser, edited privately and revoked access. Sample creation checks submission ownership, practice scope, result presence and snapshot digest. No formal certification implied. Hosted login BLOCKED by missing mail settings. No deployment or real messages.

## Talent-first portfolio and capacity

- Baseline f96c608 clean. Added migration 0015 and an opt-in public portfolio independent of company membership. One replaceable link per user, one to six candidate documents. Raw evidence stays private. Browser checks covered mobile anonymous viewing, private edits and revocation. HTTP tests rejected foreign samples, missing consent and source evidence, replaced links and deleted work.
- Local Node 24.18 synthetic bursts via node scripts/test-talent-capacity.mjs. Each run seeded 5,000 users and 25,000 work items, then authenticated 50 accounts through the local mail adapter. Mixed profile, learning, progress, tool, practice catalogue and work requests. At 20 clients p95 was 72 then 51 ms. At 50 clients p95 was 171 then 104 ms. Both runs completed 3,500 requests each, confirmed 350 new work items and 350 learning records and passed SQLite recovery. No objects present. These short local runs exclude SQL subprocess load, real mail and uploads.
- Build, TypeScript, browser, deployment simulation, test:v11 and diff checks passed. No host selected or deployed. Check real link handling on LinkedIn before launch.

## Staging recovery and mail follow-up

- VERIFIED — 150f652 differed from 2c969cf only in docs. Deployed Git archive b128b11e9d02fb6d17673824694454ba4895625e to staging as 81f96c6d-2a0b-4a1d-aa89-51c5dae44ec2. Railway reported SUCCESS. A transient 502 cleared and two health checks returned ok.
- VERIFIED — removed the staging mail override. The deployment test initially failed on an unverified employer. It now uses a separate local reviewer and passed with mock Resend, sharing, discovery, shortlist and pipeline persistence after restart.
- VERIFIED — staging recovery drill restored SQLite to temporary storage and passed integrity and foreign key checks. Zero objects available. Removed the drill flag. No backup retained.
- VERIFIED — temporary Playwright width checks found no document overflow on 35 local authenticated routes at 390, 768 and 1280 pixels. Staging homepage navigation passed at those widths.
- BLOCKED — both staging mail settings absent. Hosted accounts and real delivery await sender, key and two accessible test inboxes.

## 2026-12-24

- Verified repository `C:\Users\veto\Documents\MeritLane`, branch `codex/frontend-integration`, initial HEAD `a3200d0dcf29f65521aa4136383ed093a43c2c2e`, initially clean.
- Read `AGENTS.md`, `.clinerules/agents-md-integration.md`, `.clinerules/execute-command-rule.md`, the bug-fixing checklist, frontend and deployment documentation.
- Reproduced the 12 launch defects captured in `docs/development/agent-checklists/product-stabilization.md` before fixes.
- Fixed responsive public navigation, duplicate SVG gradient IDs, legacy navigation links/hash routing, legacy member layout and CTA contrast, tablet overflow, legacy navigation height, auth delivery copy, search navigation and unknown-route/SEO responses.
- Added browser acceptance checks for responsive navigation, public route metadata, legacy search/hash/layout behavior, all 22 Talent and 13 Company SPA routes, one-time-code local sign-in, Company creation/profile update, and Hiring Pipeline requisition persistence.
- Added permission-checked Company profile updates to the service/API/UI and service coverage for unauthorized edits.
- `npm run build:frontend`: VERIFIED; build succeeds with existing large-JavaScript-chunk warning.
- `npm run test:v11`: VERIFIED before the Company profile change; rerun after final edits.
- `node scripts/test-company.mjs`: VERIFIED after profile update; permissions and persistence passed.
- `npm run test:v1:browser`: VERIFIED after all current UI fixes; local authenticated route and persistence coverage passed.
- Railway access verified. Created isolated `staging` environment with separate empty volume and hostname `https://meritlane-staging.up.railway.app`; corrected staging `MERITLANE_PUBLIC_ORIGIN`; explicitly set `MERITLANE_MAIL_MODE=none`. No deployment yet. Production environment and volume were not changed.
- ChatGPT Sites capabilities inspected. Current platform supports static and Cloudflare Worker hosting with D1/R2; the existing app's Node server, local SQLite, filesystem and child-process boundaries prevent a direct migration. No Site was created or changed.
- Remaining external dependency: a staging-only Resend API key and verified sender (`RESEND_API_KEY`, `MERITLANE_MAIL_FROM`). No account secrets were found in staging configuration and no real mail was sent.
- Next: finish final regression suite, inspect the complete diff, fetch/check GitHub branch, commit and push the verified changes, deploy the exact SHA to staging, then recheck the hosted public preview. Authenticated staging testing remains BLOCKED until mail credentials are supplied.
- Final regression after verified-company sharing and admin review changes: `npm run test:v11` passed all service/API suites, including backup/restore and the full local HTTP journey. `npm run test:v1:browser` passed local route, auth and persistence checks for all 22 Talent and 13 Company routes. `npm run build:frontend`, TypeScript no-emit, JavaScript syntax checks and `git diff --check` passed; the frontend bundle-size warning remains.
- The local Work flow now lists verified companies and requires exact-version consent; admins can approve/reject company verification requests. Hosted testing of these new paths remains pending staging deployment and legitimate email delivery.- Pushed commit `2c969cf389e6fe6a690aa767e44d29677ad25b9d` to `origin/codex/frontend-integration` with no divergence. Deployed that exact tested tree to Railway staging deployment `4dea3979-dcef-4676-b116-1fd3ab1536c4`; Railway reports SUCCESS/RUNNING. `https://meritlane-staging.up.railway.app/` returns HTTP 200 and the built app. Production was not deployed or changed.
- Staging authentication is still BLOCKED: container logs report email delivery is not configured. The staging environment has `MERITLANE_MAIL_MODE=none`; `RESEND_API_KEY` and `MERITLANE_MAIL_FROM` are absent. Need a Resend key and verified sender configured only in staging before authenticated hosted journeys can proceed.

## Serv00 preparation from cb122a5

Clean initial codex/frontend-integration. Local only. Bound public samples to their publication token in one read, showed shared versions in My Work, restricted Brevo origins and sanitized network failures. Added disposable host and recovery probes.

VERIFIED npm run build:frontend, npm run test:v11, node scripts/test-v1-browser.mjs, node scripts/test-brevo.mjs and node scripts/local/host-preflight.mjs. Isolated build and browser runs used a temporary copy with local dependencies and local-file mail. Browser widths included 390, 768 and 1280. Mobile edit and revoke ran at 390. Standalone ffmpeg and ffprobe were unavailable on PATH. Current audio inspection uses container checks, not full decoding.

BLOCKED hosted checks and live email. No external deployment or paid resources. See SERV00-PREFLIGHT.md and agent-checklists/serv00-prep.md.

## Industry learning, standards and usage privacy

From c931cb3, clean branch. Added one shared catalogue, 13 listening windows, six dated Pulse cards, corroboration checks and persisted review evidence, admin-only meter and CSV. Removed raw usage data and planner access from candidate responses. Tested build, browser suite and all 14 test:v11 suites in an isolated copy. New checks cover track switching, 390px overflow, session permissions, CSV, single-source rejection and two-source publication. No real provider calls or hosted deployments. Publisher chapter markers reviewed, playback alignment NOT VERIFIED. See agent-checklists/industry.md.

## Workspace entry and navigation

From 0ec1c90, clean baseline. Separated returning sign-in and first activity selection, added mobile access and moved the six steps under About. Reworked Talent home around the next lesson, measured progress, private portfolio and track selection. Browser tests exercised the dialog, mobile menu, history, lesson and two signed-in tracks. Build, test:v11, browser acceptance and diff checks passed. Two-session launcher tested on an isolated port to avoid interrupting the active preview. No shared authentication override or hosted deployment.
