# Agent Checklist — Railway Production Deployment

**Task scope:** Prepare the existing MeritLane Node.js + SQLite backend and integrated React frontend for production hosting, deploy to a public URL where credentials and authorization permit, and verify the live application.

**Explicit constraints from the user:**
- Do not stop at deployment documentation or a plan.
- Preserve the existing backend architecture (Node HTTP server, SQLite application database, existing `/v1/api/*` routes) unless a change is genuinely necessary.
- Stop only at the specific step requiring the owner's credentials, account creation, payment or explicit authorization, and state exactly what is needed.
- Do not claim deployment succeeded until the public URL has been tested.

**Current outcome:** Production configuration, Docker validation, and **public Railway deployment** are complete at `https://meritlane-production.up.railway.app`. **Redeploy update:** the Community-removal build is live as deployment `197f01a7-4d76-4e38-b0a4-7a6214ca4ed3` (`SUCCESS`); see `docs/development/agent-checklists/community-removal-redeploy.md` for redeploy verification. Original deployment was `d7f3f087-7f92-4cd7-be66-a15713c7125f` (status `SUCCESS`, now `REMOVED`). Public pages, HTTPS headers, health check, public API routes, honest mail-missing behavior, and service restart with the `/data` volume attached were verified live. **Live email delivery/sign-in and authenticated live workflows remain explicitly pending** because no Resend API key, sender, or recipient inbox is configured; deployment was not blocked on Resend per the user's instruction, and authentication was not bypassed.

---

## Initial-state checks

| # | Check | Command | Status | Evidence |
|---|-------|---------|--------|----------|
| 1 | Current working directory | `pwd` | VERIFIED | `C:\Users\veto\Documents\MeritLane` |
| 2 | Current Git branch | `git branch --show-current` | VERIFIED | `codex/frontend-integration` |
| 3 | Git working-tree status | `git status --short --branch` | VERIFIED | Pre-existing modified/untracked work plus integration files; no staged changes |
| 4 | Latest commit | `git log -1 --oneline` | VERIFIED | `b0a3cd4 checkpoint: preserve current MeritLane implementation before visual redesign` |
| 5 | AGENTS.md present and read | `read AGENTS.md` | VERIFIED | Read in this session |
| 6 | Deployment guide read | `read docs/handover/D-deployment-infrastructure-guide.md` | VERIFIED | Read in full |
| 7 | Node.js version (24+) | `node --version` | VERIFIED | `v24.18.0` |
| 8 | All 14 test suites pass | `npm run test:v11` | VERIFIED | Baseline and post-change runs both 14 PASS lines (`deploy-baseline-v11.out`, `deploy-v11.out`) |

### Initial-state notes
- Existing server bound loopback only, rejected non-loopback Host headers, hardcoded `LOCAL_TEST_MODE:true`, used a file-only mail adapter, and set cookies without `Secure`. Minimal production-mode changes were required.
- No hosting provider credentials were present in the environment/CLI. `npx @railway/cli@5.91.2 status` returned `Unauthorized. Please login with railway login`.
- Docker Desktop was present at `D:\Docker\Desktop\Docker Desktop.exe` and the daemon became available (`docker version` reported server `29.10.1`).
- No `.env` / `.dev.vars` files existed in the repo root.

---

## Hosting evaluation

| # | Option | Assessment | Status |
|---|--------|------------|--------|
| 9 | Existing ChatGPT Site Worker | Cannot run persistent `node:http`, native `node:sqlite`, filesystem volume or child processes; handover guide requires separate Node host or rewrite. Rejected. | VERIFIED (code/config and handover inspection) |
| 10 | Vercel / Netlify / Cloudflare Workers | Serverless/edge runtime lacks durable local SQLite and persistent filesystem for existing Node server. Rejected. | VERIFIED (runtime constraint analysis) |
| 11 | Fly.io / Render | Compatible with Docker + persistent disk, but requires provider account/credentials and Render disk is paid. Viable alternatives, not selected. | NOT VERIFIED (no provider credentials) |
| 12 | Railway | Runs Docker/Node 24 service, supports persistent volume mounted at `/data`, env secrets, health checks, CLI deploy from local working tree (`railway up`), and HTTPS public domain. Selected. | VERIFIED (CLI help/config schema inspected; Docker image built/tested locally) |

---

## Pre-deployment implementation checks

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 13 | Production mode binds `0.0.0.0:$PORT`, local mode remains loopback | VERIFIED | `scripts/local/server.mjs`; Docker logs `Production server listening on 0.0.0.0:8080` |
| 14 | Request origin handling works behind HTTPS proxy; same-origin accepted for public origin and rejected for foreign origin | VERIFIED | `scripts/test-deployment.mjs` asserts `https://meritlane.test` accepted and `https://evil.example` POST returns 403 (`PASS`) |
| 15 | Session cookie includes `Secure` over HTTPS and retains `HttpOnly; SameSite=Strict` | VERIFIED | `src/v1/local-api.js` diff; `test:deployment` asserts `HttpOnly`, `SameSite=Strict`, `Secure` on verify and Secure + `Max-Age=0` on logout |
| 16 | `LOCAL_TEST_MODE` disabled in production and rejected if forced true | VERIFIED | `test:deployment` guard child exits non-zero with `LOCAL_TEST_MODE must not be enabled when NODE_ENV=production` |
| 17 | Real email delivery adapter implemented (Resend HTTP API); missing mail config fails honestly, never writes mail to disk in production | VERIFIED | `scripts/local/mailer.mjs`; `test:deployment` mock Resend receives code; Docker no-mail smoke `/v1/api/auth/request` returns 400 `Email delivery adapter unavailable`; production local-file rejected |
| 18 | Persistent data directory uses mounted volume for SQLite, mail/objects | VERIFIED (local persistence; live attachment) | `test:deployment` verifies SQLite/session/work/pipeline persist across process restart; Docker smoke shows `/data/application.sqlite*` and `/data/objects` owned `node:node`. Live Railway volume `meritlane-volume` (500 MB) is attached at `/data`, logs show `Mounting volume on: ...` and server startup with `data: /data`; live authenticated-write persistence is blocked on sign-in (item 36) |
| 19 | Health endpoint `/healthz` returns DB readiness | VERIFIED | `test:deployment` and Docker smoke return 200 `{"ok":true,"database":"ok","frontend":"built"}` |
| 20 | `Dockerfile`, entrypoint, `.dockerignore`, `railway.json` created | VERIFIED | Files exist; `docker build -t meritlane:local .` exit 0 |
| 21 | Frontend auth copy no longer claims local test outbox in production | VERIFIED | `App.tsx`, `live.ts`, `companyRoutes.ts`; production Docker browser test observed `Verification email sent. Check your inbox for the one-time code.` |
| 22 | Frontend production build succeeds | VERIFIED | `npm run build:frontend` exit 0 (`built in 583ms`); `tsc --noEmit` exit 0 |
| 23 | Production-mode local test verifies health, auth, secure cookie, origin rejection, API, persistence across restart | VERIFIED | `npm run test:deployment` PASS (`deploy-test.out`) |
| 24 | Existing `npm run test:v11` still passes after production changes | VERIFIED | 14 PASS lines (`deploy-v11.out`); browser tests also PASS |
| 25 | `git diff --check` state recorded | VERIFIED (not clean) | Command exits 2 only on pre-existing untouched `scripts/test-v1-browser.mjs` and `scripts/test-v11-operations.mjs` whitespace; warnings for CRLF-normalized existing files. No whitespace errors reported in new deployment files |
| 26 | No secrets/private data/.env included | VERIFIED | Only `.env.example` placeholders; no real key patterns; no `.env`/`.dev.vars` files; `.dockerignore` excludes local data/env/private docs |

### Additional local verification completed
- `docker build -t meritlane:local .` — exit 0.
- Docker no-mail smoke: `/healthz` 200, `/` and direct `/company/pipeline` SPA HTML with CSP/HSTS, legacy `/v1/` preserved, auth request honest 400.
- Docker production browser test with Resend mock: sign-in gate displayed delivery-aware message, verification token from email opened authenticated workspace, no uncaught browser errors/console errors (`PASS`).
- Container fetch to `https://api.resend.com/domains` succeeded (HTTP response received; CA/network working).

### Live Railway verification completed
- `GET https://meritlane-production.up.railway.app/healthz` → 200 `{"ok":true,"database":"ok","frontend":"built"}` (before and after restart).
- `GET /` and direct SPA routes (`/company/pipeline`, `/learn`, `/practice`, `/labs`, `/tools`, `/companies`, `/hiring`) → 200 with `content-security-policy`, `strict-transport-security: max-age=31536000; includeSubDomains`, `x-content-type-options: nosniff`, `referrer-policy: no-referrer`.
- Legacy `GET /v1/` → 200 `text/html`.
- Public API: `/v1/api/learn`, `/v1/api/tools`, `/v1/api/practice`, `/v1/api/labs`, `/v1/api/assess`, `/v1/api/ai/estimate` → 200; `/v1/api/auth/me` → 200 `{"user":null}`; `/v1/api/work` → 401 `{"error":"Authentication required"}`.
- Auth request (same-origin POST) → 400 `{"error":"Email delivery adapter unavailable"}`; foreign-origin POST → 403 `{"error":"Origin rejected"}`.
- Live Playwright browser check: homepage title `MeritLane — Talent, Proven.`, homepage rendered, `/company/pipeline` displays `Sign in to MeritLane` auth gate, submitting an email shows alert `Email delivery adapter unavailable` and no success message; no page errors and no console errors on load (only browser network log for expected HTTP 400).
- `railway restart --service meritlane --yes --json` exit 0; `/healthz` 200 after restart; logs show `Mounting volume on: ...`, `Production server listening on 0.0.0.0:8080 (data: /data, mail: not configured)`, and email-not-configured warning. Volume `meritlane-volume` remains `Ready` at `/data`.
- Railway CLI notes: `railway init/add/domain/volume` required positional/interactive forms; `railway volume add --mount-path /data --service meritlane` is invalid in CLI 5.91.2 (`--service` unexpected), so service was linked first (`railway service link meritlane`) then `railway volume add --mount-path /data --json` succeeded. Railway warns `railway.json` config-as-code is deprecated (still valid until 2027-01-01); no migration was required for this deployment.

---

## Deployment execution

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 27 | Railway account/auth available | VERIFIED | Device login completed as `Vasanth Sundar (vasnt1808@gmail.com)`; `npx @railway/cli@5.91.2 status` shows linked project `meritlane` |
| 28 | Railway project/service created | VERIFIED | Project `meritlane` ID `6977a91c-17b4-436d-9084-850682eb52bc`; service `meritlane` ID `b3782324-cef9-4dd4-8f76-5f11e2c9d21c`; environment `production` ID `0894b782-5346-4a76-9f5e-59d664de1e61` |
| 29 | Persistent volume attached at `/data` | VERIFIED | `railway volume list --json`: `meritlane-volume` ID `901e4818-1ebf-47a9-8864-395c9da43986`, `mountPath: /data`, `sizeMB: 500`, `status: Ready`; logs show `Mounting volume on: ...` and `data: /data` |
| 30 | Environment variables configured (origin, mail, optional AI key encryption, no local test mode) | VERIFIED (mail intentionally unset) | `railway variable list --json` shows only `MERITLANE_PUBLIC_ORIGIN=https://meritlane-production.up.railway.app` plus Railway-provided variables; `LOCAL_TEST_MODE` absent; no fake Resend values. Server logs `mail: not configured`. Resend key remains pending owner (item 35) |
| 31 | Deployment uploaded and built | VERIFIED | First upload failed Railway Dockerfile validation (`docker VOLUME at Line 34 is not supported, use Railway Volumes`); removed `VOLUME ["/data"]` (volume already attached via Railway) and redeployed. `railway up --service meritlane --ci` exit 0; deployment list status `SUCCESS`, ID `d7f3f087-7f92-4cd7-be66-a15713c7125f` |
| 32 | Public HTTPS domain assigned | VERIFIED | `railway domain --service meritlane --json` → `https://meritlane-production.up.railway.app` |
| 33 | Public URL `/healthz` returns healthy | VERIFIED | Live `GET https://meritlane-production.up.railway.app/healthz` → 200 `{"ok":true,"database":"ok","frontend":"built"}`; still 200 after restart |
| 34 | Public URL homepage and direct SPA routes return expected HTML | VERIFIED | Live `GET /`, `/company/pipeline`, `/learn`, `/practice`, `/labs`, `/tools`, `/companies`, `/hiring` all 200; CSP/HSTS headers present; legacy `/v1/` 200. Live Playwright: title `MeritLane — Talent, Proven.`, homepage rendered, workspace route shows `Sign in to MeritLane` auth gate |
| 35 | Live sign-in verification email delivered and session works | BLOCKED | No `RESEND_API_KEY`, `MERITLANE_MAIL_FROM`, or recipient inbox configured (explicitly deferred per user instruction). Live `/v1/api/auth/request` same-origin returns honest 400 `{"error":"Email delivery adapter unavailable"}` and live browser shows alert with that message, no fake success. Local Resend-mock test and Docker browser test passed |
| 36 | Live database persistence verified across service restart | BLOCKED (authenticated data-write persistence); volume attachment + restart health VERIFIED | `railway restart --service meritlane --yes --json` exit 0; `/healthz` returned 200 `{"ok":true,"database":"ok","frontend":"built"}` after restart; logs show same volume mounted and server startup. Live SQLite user-data write persistence could not be tested without authenticated session (item 35); local process-restart persistence test passed |
| 37 | Live core talent and company workflows verified | BLOCKED (authenticated live workflows); public live probes VERIFIED | Live public probes: `/v1/api/learn`, `/v1/api/tools`, `/v1/api/practice`, `/v1/api/labs`, `/v1/api/assess`, `/v1/api/ai/estimate` return 200; `/v1/api/work` without session returns 401 `Authentication required`; `/v1/api/auth/me` returns `{"user":null}`; foreign-origin POST returns 403 `Origin rejected`. Authenticated learning→work→profile→org→share→discover→intro→requisition→pipeline flow verified locally in production mode (`test:deployment`) but requires live sign-in email to test on Railway |
| 38 | Rollback/cleanup plan documented | VERIFIED | `docs/development/DEPLOYMENT-RAILWAY.md` rollback/data safety section; updated to note live `/data` volume now exists and must not be deleted during rollback |
| 39 | Deployment metadata recorded (Git SHA/tree, release files) | VERIFIED | Branch `codex/frontend-integration`, HEAD `b0a3cd4`, dirty/uncommitted working tree; project/service/environment/volume/deployment IDs, URL, and env state recorded above and in `docs/development/DEPLOYMENT-RAILWAY.md` |

---

## Release acceptance criteria

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 40 | Owner authorization obtained for production deployment | VERIFIED | User's deployment request explicitly authorizes execute deployment where credentials and authorization permit; account creation/payment left to owner |
| 41 | All acceptance criteria met or blockers explicitly reported | VERIFIED | Implementation/local tests complete; deployment blockers reported in items 27–37 and final report |
| 42 | No pre-existing uncommitted work altered by deployment changes | VERIFIED (with scope note) | Unrelated pre-existing modified files (`sql-exercise.mjs`, `test-v1-browser.mjs`, `test-v11-operations.mjs`, `src/v1/public/*`) retain pre-task mtimes; `package.json`/`scripts/local/server.mjs` retain prior integration/pre-existing content with only deployment additions; `src/v1/local-api.js` modified only for Secure cookie as genuinely required |
| 43 | No billing or paid inference activated | VERIFIED | No paid account/payment created; no inference provider activated; no deployment charges incurred |
| 44 | Final `git status --short --branch` re-checked | VERIFIED | Branch `codex/frontend-integration`; 11 tracked modified files (8 pre-existing/integration + `local-api.js` + deployment edits to `package.json`/`server.mjs`), new untracked deployment files; no staged/committed changes |

---

## Final verification

Re-ran `git status --short --branch` after live deployment and doc updates. Branch `codex/frontend-integration`, HEAD `b0a3cd4`; all deployment changes remain uncommitted/untracked as required (no commit/push performed). Ports 8788/18991/18992/18995–18997 remain closed; local test container removed.

## Completion report

- Files created: `Dockerfile`, `docker-entrypoint.sh`, `.dockerignore`, `railway.json`, `.env.example`, `scripts/local/mailer.mjs`, `scripts/test-deployment.mjs`, `docs/development/DEPLOYMENT-RAILWAY.md`, `docs/development/agent-checklists/deployment-railway.md`
- Files modified: `scripts/local/server.mjs`, `src/v1/local-api.js`, `package.json`, `src/v1/frontend/src/App.tsx`, `src/v1/frontend/src/live.ts`, `src/v1/frontend/src/companyRoutes.ts`; `Dockerfile` line `VOLUME ["/data"]` removed after Railway validator rejected it
- Pre-existing modified files untouched: yes for unrelated files; prior content in `package.json`/`server.mjs` preserved
- Production deployment: **yes — live at `https://meritlane-production.up.railway.app` (deployment `d7f3f087-7f92-4cd7-be66-a15713c7125f`, `SUCCESS`)**
- Live email sign-in/authenticated workflows: **BLOCKED — pending Resend credentials/sender/recipient; explicitly not blocking deployment per user instruction**
- All acceptance criteria satisfied: **yes for deployment of the app with current available credentials; live email verification and authenticated live workflow/persistence verification remain explicitly pending**
- Status: **DEPLOYED; EMAIL VERIFICATION PENDING**
