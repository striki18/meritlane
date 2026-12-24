# Agent Checklist — Community Removal Production Redeploy

**Task scope:** Redeploy the verified Community removal to the existing Railway production service (`meritlane`), verify the live website has no Community pages/nav/links/references, and confirm existing Feed functionality remains intact.

**Explicit constraints from user:**
- Review exact changes and confirm only intended Community functionality was removed.
- Preserve all existing uncommitted work.
- Run the production build and deployment tests.
- Deploy to the existing Railway service.
- Verify live website has no Community pages, navigation links or references.
- Confirm existing Feed functionality remains intact.
- Report deployment ID, live URL, and verification results.
- Do not reset Git, discard changes, or deploy unrelated unfinished work.
- Do not commit or push without approval.

---

## Initial-state checks

| # | Check | Command | Status | Evidence |
|---|-------|---------|--------|----------|
| 1 | Working directory | session env / commands | VERIFIED | `C:\Users\veto\Documents\MeritLane` |
| 2 | Git branch + HEAD | `git branch --show-current`, `git rev-parse --short HEAD` | VERIFIED | `codex/frontend-integration`, `b0a3cd4` |
| 3 | Working-tree status | `git status --short --branch` | VERIFIED | Pre-existing 11 modified tracked files + untracked deployment/integration work; no staged changes |
| 4 | Railway CLI auth/link | `npx --yes @railway/cli@5.91.2 status`, `whoami` | VERIFIED | Logged in as Vasanth Sundar; project `meritlane` (`6977a91c-17b4-436d-9084-850682eb52bc`), environment `production`, linked service `meritlane` (`b3782324-cef9-4dd4-8f76-5f11e2c9d21c`), URL `https://meritlane-production.up.railway.app`, volume `/data`, current deployment `d7f3f087-7f92-4cd7-be66-a15713c7125f` |
| 5 | Prior deployment runbook/checklist reviewed | `read docs/development/DEPLOYMENT-RAILWAY.md`, `deployment-railway.md` | VERIFIED | Read in full; existing service/volume/env notes and redeploy commands reviewed |
| 6 | Community removal checklist reviewed | `read docs/development/agent-checklists/community-removal.md` | VERIFIED | All implementation criteria 13–24 VERIFIED; no commit/push/redeploy yet |
| 7 | Versions | `node --version`, `npm --version` | VERIFIED | Node `v24.18.0`, npm `11.16.0` |

---

## Exact change review (scope guard)

| # | Check | Status | Evidence |
|---|-------|--------|----------|
| 8 | Only Community-removal files changed since prior repo state | VERIFIED | `src`/`scripts` mtime audit: latest modifications are only `test-homepage-browser.mjs`, `member.js`, `member.html`, `titles.json`, and 6 reference pages (`about`, `companies`, `get-started`, `home`, `how-it-works`, `talent`) at 09:34–09:35; earlier 02:xx files are pre-existing integration/deployment work already deployed previously; `community.html` deleted |
| 9 | `/community` removed from SPA route set | VERIFIED | `community_html_exists=False`; page count 41; titles count 41; `/community` title absent; source scan of `src/v1/frontend/src` and `src/v1/public` returns `NO_COMMUNITY_OR_DISCUSSION_REFS` |
| 10 | Community content/nav/footer/Member Portal sections removed | VERIFIED | Community removal checklist rows 13–17 VERIFIED; `member.html` diff shows only auth/sidebar pre-existing layout + Community feed/Discussions removal; home "The community" section and how-it-works Community card removed; nav/footer `/community` links removed |
| 11 | No unrelated source/scripts work staged for deployment | VERIFIED | Dockerfile copies only `package.json`, `package-lock.json`, `src`, `migrations`, `scripts`, `docker-entrypoint.sh`; untracked docs/screenshots/design/debug files excluded by `.dockerignore`/Dockerfile; no backend/Worker Feed files changed (`git diff --name-only -- src/backend.js src/index.html scripts/test-worker.mjs scripts/generate-worker.mjs` empty) |
| 12 | Existing Feed functionality identified for verification | VERIFIED | Root legacy Worker app `src/backend.js` / `src/index.html` Feed endpoints/UI and `scripts/test-worker.mjs` Feed assertions unchanged; unrelated company pipeline "activity feed"/"feed into shortlists" copy retained; `src/v1/apiClient.ts` has no Community/feed API |

---

## Pre-deployment verification

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 13 | Frontend typecheck passes | VERIFIED | `npx tsc -p src/v1/frontend/tsconfig.json --noEmit` exit 0 |
| 14 | Production frontend build succeeds and contains no Community references | VERIFIED | `npm run build:frontend` exit 0 (66 modules; assets `index-BL1UUqFa.js`, `index-dhxffKEH.css`); built assets scan returned `NO_COMMUNITY_MATCHES_IN_BUILT_ASSETS` |
| 15 | Deployment test suite passes | VERIFIED | `npm run test:deployment` exit 0; PASS: production mode health, SPA/direct routes, Secure session cookie, origin rejection, Resend email transport, core talent/company workflow and SQLite persistence across restart |
| 16 | Existing Feed/Worker test remains intact | VERIFIED | Generated ignored `worker/index.js` via `node scripts/generate-worker.mjs`, ran `node scripts/test-worker.mjs` exit 0; PASS lines include recent social post validation/feed owner isolation, native self-attested universal hiring posts/retraction, and frontend render harness universal Feed composer; removed generated `worker/` dir afterward (`worker_dir_exists=False`) |
| 17 | Community absence browser test passes locally | VERIFIED | `node scripts/test-homepage-browser.mjs` exit 0; PASS: Community page/links/copy removed, `/community` shows Page not found, member portal Contributions/Progress intact, all non-community flows render |

---

## Railway deployment

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 18 | Deployed to existing `meritlane` production service | VERIFIED | `npx --yes @railway/cli@5.91.2 up --service meritlane --ci` exit 0; snapshot `sha256:0ae00936983524b6d0bd3e790558f88b19dda2d905947cd146fa628193bcb670`; Docker build succeeded with frontend assets `index-BL1UUqFa.js` / `index-dhxffKEH.css`; output `Deploy complete` |
| 19 | New deployment status `SUCCESS` and deployment ID recorded | VERIFIED | `railway deployment list --service meritlane --json`: ID `197f01a7-4d76-4e38-b0a4-7a6214ca4ed3`, status `SUCCESS`, createdAt `2026-12-24T04:11:09.114Z`, image digest `sha256:0ec02fd2d0ea19699c2be9eaeed49fe3259a721583faeb4c3fc5d33f1218fabd`, volume mount `/data`; previous deployment `d7f3f087-7f92-4cd7-be66-a15713c7125f` now `REMOVED`; `railway status` shows deployment ID `197f01a7-4d76-4e38-b0a4-7a6214ca4ed3`, service Online |
| 20 | Live service healthy after deployment | VERIFIED | Live `GET https://meritlane-production.up.railway.app/healthz` → 200 `{"ok":true,"database":"ok","frontend":"built"}`; Railway logs show `Mounting volume on: .../vol_oqvfpi4ibc89fx7a` and `Production server listening on 0.0.0.0:8080 (data: /data, mail: not configured)` |

---

## Live verification (post-deployment)

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 21 | Live website has no `/community` page (renders Page not found) | VERIFIED | Live Playwright `GET /community` → 200 SPA shell, heading `Page not found` present, title `Page not found — MeritLane`; `PASS live /community shows Page not found` |
| 22 | Live public pages render with no Community nav links or Community text/copy | VERIFIED | Live Playwright visited `/`, `/how-it-works`, `/talent`, `/companies`, `/about`, `/get-started`; all 200, no `Page not found`, zero `/community` anchors, no `/community/i` visible body copy; titles `MeritLane — Talent, Proven.`, `How MeritLane works — MeritLane`, `For Talent — MeritLane`, `For Companies — MeritLane`, `About — MeritLane`, `Get started — MeritLane`; how-it-works heading `Development you can see, opportunities you can earn.` retained |
| 23 | Live legacy Member Portal has no Community feed / Discussions sections; Contributions + Progress remain | VERIFIED | Live Playwright `/v1/member.html`: `Member Portal` heading present, `#feedSection` count 0, `#discussSection` count 0, headings `Community feed`/`Discussions & Q&A` count 0, visible text has no `community|discussions`, `#workSection` first heading `My Contributions`, `#progressSection` first heading `My Progress`, `Sign in to continue` auth gate shown; live `/v1/member.html` and `/v1/member.js` fetched and verified no feed/community code while `loadWork`/`loadProgress` retained |
| 24 | Live built assets contain no Community page/title/references | VERIFIED | Live HTML links `index-BL1UUqFa.js` and `index-dhxffKEH.css`; fetched live JS/CSS 200 and asserted no `community|Step into the room|Discussion theme|Discussions &|loadFeed|/v1/api/feed`; output `PASS live built assets contain no Community references` |
| 25 | Live existing non-Community functionality healthy (health, public routes/APIs, SPA, legacy `/v1/`, honest auth behavior) | VERIFIED | Live probes: `/healthz` 200; `/`, `/v1/`, `/company/pipeline`, `/learn`, `/practice`, `/labs`, `/tools`, `/companies`, `/hiring` 200 with CSP/HSTS/nosniff; public APIs `/v1/api/learn`, `/tools`, `/practice`, `/labs`, `/assess`, `/ai/estimate` 200; `/v1/api/auth/me` `{"user":null}`; `/v1/api/work` 401; same-origin auth request 400 `Email delivery adapter unavailable`; foreign-origin POST 403 `Origin rejected`; live browser `/company/pipeline` shows `Sign in to MeritLane`, honest alert `Email delivery adapter unavailable`, no fake success; no uncaught page errors |
| 26 | Existing Feed functionality remains intact | VERIFIED | `git diff --name-only -- src/backend.js src/index.html scripts/test-worker.mjs scripts/generate-worker.mjs` empty; `src/feed-posts.json` unmodified; generated ignored Worker via `node scripts/generate-worker.mjs` and ran `node scripts/test-worker.mjs` exit 0 — PASS includes `recent social post validation, five-item limit, direct URL deduplication, explicit eligibility, private owner isolation and removal`, `native self-attested universal hiring posts, original permalinks and retraction`, and `frontend render harness ... universal Feed composer`; removed generated `worker/` afterward. Root Worker Feed is separate from Railway-hosted V1 and was not modified/deployed over |

---

## Final audit

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 27 | Existing uncommitted work preserved; no reset/discard/commit/push | VERIFIED | Final `git status --short --branch`: branch `codex/frontend-integration`, HEAD `b0a3cd4`, no staged changes; same 11 pre-existing modified tracked files as baseline; untracked deployment/integration/docs work preserved; no Git reset/restore/clean/commit/push performed; `worker_dir_exists=False`; `community_html_exists=False` |
| 28 | Deployment/checklist docs updated with new deployment metadata/evidence | VERIFIED | Updated untracked `docs/development/DEPLOYMENT-RAILWAY.md` current status/deployment metadata/Community-redeploy section, added redeploy note to untracked `docs/development/agent-checklists/deployment-railway.md`, and completed this new checklist |

## Completion report

- Files created: `docs/development/agent-checklists/community-removal-redeploy.md` (plus temporary external verification script outside repo, not committed)
- Files modified: untracked docs only — `docs/development/DEPLOYMENT-RAILWAY.md`, `docs/development/agent-checklists/deployment-railway.md`, `docs/development/agent-checklists/community-removal-redeploy.md`; no application source/scripts changed during this deployment task (pre-existing Community removal changes preserved)
- Files deleted: `src/v1/frontend/src/reference/pages/community.html` (from prior verified Community removal; still absent)
- Deployment ID / URL: `197f01a7-4d76-4e38-b0a4-7a6214ca4ed3` (`SUCCESS`) at `https://meritlane-production.up.railway.app`; service `meritlane` (`b3782324-cef9-4dd4-8f76-5f11e2c9d21c`), project `meritlane` (`6977a91c-17b4-436d-9084-850682eb52bc`), environment `production` (`0894b782-5346-4a76-9f5e-59d664de1e61`), volume `/data`
- Live verification: PASS — `/healthz` 200 `{"ok":true,"database":"ok","frontend":"built"}`; `/community` shows `Page not found`; `/`, `/how-it-works`, `/talent`, `/companies`, `/about`, `/get-started` render with no `/community` links and no Community copy; live assets `index-BL1UUqFa.js` / `index-dhxffKEH.css` contain no Community references; `/v1/member.html` has no Community feed/Discussions and retains My Contributions/My Progress; SPA/legacy/public API/auth honesty checks passed; no uncaught browser page errors
- Feed verification: PASS — Worker/Feed source files (`src/backend.js`, `src/index.html`, `scripts/test-worker.mjs`, `scripts/generate-worker.mjs`, `src/feed-posts.json`) unchanged; `node scripts/test-worker.mjs` exit 0 including Feed validation/publish/retract and frontend universal Feed composer; generated ignored `worker/` removed after test
- Git status / no commit or push: pre-existing dirty working tree preserved; no staged changes; no commit/push/reset/discard performed
- Status: DEPLOYED — VERIFIED (live email/authenticated workflows remain pending Resend credentials as before)
