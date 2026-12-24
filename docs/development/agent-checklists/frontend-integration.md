# Agent Checklist — Frontend Integration (Recovered React Frontend → MeritLane V1.1 Backend)

**Task scope:** Integrate the recovered Base44/React frontend into the existing MeritLane repository as the website, connected to the existing `/v1/api/*` backend. Phases 1–6.

**Explicit prohibitions:**
- No second independent app, no backend replacement, no demo-only data, no invented endpoints, no fake success
- No weakening of auth/privacy/validation
- No deploy, push, commit, or staging without explicit approval
- Preserve pre-existing uncommitted work and leave the recovered source folder untouched
- Do not commit `.env` files

---

## Initial-state checks

| # | Check | Command | Status | Evidence |
|---|-------|---------|--------|----------|
| 1 | Current working directory | `pwd` | VERIFIED | `C:\Users\veto\Documents\MeritLane` |
| 2 | Current Git branch | `git branch --show-current` | VERIFIED | `codex/frontend-integration` (created from `codex/v1.1-development`, HEAD `b0a3cd4`) |
| 3 | Git working-tree status | `git status --short --branch` | VERIFIED | Pre-existing modifications/untracked files recorded in Phase 1 of `docs/development/FRONTEND-INTEGRATION-STATUS.md`; unchanged at end except intended `package.json` frontend scripts/deps, `scripts/local/server.mjs` SPA serving, `src/v1/frontend/`, `docs/development/FRONTEND-INTEGRATION-STATUS.md`, this checklist |
| 4 | Latest commit | `git log -1 --oneline` | VERIFIED | `b0a3cd4` (no new commits made) |
| 5 | AGENTS.md present and read | `read AGENTS.md` | VERIFIED | Repository AGENTS.md applied |
| 6 | Handover docs read | `read docs/handover/*.md` | DOCUMENTED | Deployment guide `docs/handover/D-deployment-infrastructure-guide.md` read |
| 7 | Relevant checkpoint read | `read docs/checkpoints/batch-XX.md` | NOT APPLICABLE | No batch checkpoint for frontend integration |
| 8 | Node.js version (24+) | `node --version` | VERIFIED | `v24.18.0` |

---

## Specification review

| # | Item | Source | Status | Evidence |
|---|------|--------|--------|----------|
| 9 | Master specification clauses for this feature | Private master DOCX / E ledger | NOT APPLICABLE | Private master spec outside repository; not inspected per AGENTS.md |
| 10 | Original batch number and cross-links | `E-requirements-traceability.md` | NOT APPLICABLE | Not a numbered batch feature |
| 11 | Existing related source files | `src/v1/` inspection | VERIFIED | `local-api.js`, `hiring.js`, `talent.js`, `company.js`, `organization-foundation.js`, `competitions.js`, `learning.js`, `assessment-engine.js`, `scripts/local/server.mjs` read |
| 12 | Existing related tests | `scripts/test-*.mjs` inspection | VERIFIED | `npm run test:v11`, `npm run test:v1`, `npm run test:v1:browser`, `node scripts/test-homepage-browser.mjs` all executed |
| 13 | Migration requirements | `migrations/` inspection | VERIFIED | No schema migrations added; backend untouched; repeatable migration covered by `test-identity-foundation.mjs` PASS |

---

## Implementation acceptance criteria

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 14 | UI works as specified | VERIFIED | `npx tsc -p src/v1/frontend/tsconfig.json --noEmit` exit 0; `npx vite build --config src/v1/frontend/vite.config.ts` exit 0 (`built in 804ms`); Playwright smoke visits all 42 routes: 7 public pages + 404, 22 workspace routes, 13 company routes; all render without "Could not load page" or banned demo content; final `ISSUES: none` |
| 15 | Backend API works as specified | VERIFIED | All frontend calls map to existing `/v1/api/*` routes in `src/v1/frontend/src/apiClient.ts`; no backend source modified by this task; browser E2E exercised auth, profile, work, learning, practice, assessments, competitions, discover, shortlists, intros, pipeline, org, assessments, challenges |
| 16 | Persistence works as specified | VERIFIED | Browser E2E observed saved profile settings, work create/edit/version/delete, competition registration/submission, assessment attempts/evaluation, shortlist/intro, pipeline application stage move across reloads (`npm run test:v11` also PASS for persistence/owner isolation) |
| 17 | Permissions/authorization checked | VERIFIED | Logged-out gated routes show inline sign-in (`Sign in to MeritLane`); public link opens auth dialog then lands on target; company/talent accounts isolated in E2E; logout restores gate (`LOGOUT gate restored: true`); backend suite PASS for organization isolation, role permissions, assigned-only reviewer access, consent-filtered search |
| 18 | Failure states handled | VERIFIED | Bogus candidate/slugs show honest "Candidate not available"/"Learning path unavailable"; missing evaluator provider surfaces `review` with honest message; share with no linked org shows honest no-directory notice; API errors surface real messages, no fake success |
| 19 | Tests added and passing | VERIFIED | Playwright E2E scripts run outside repo (temp dir): `e2e1.mjs`, `e2e2.mjs`, `e2e3.mjs`, `smoke.mjs`; all final runs show `ISSUES: none` / `ERRORS: none` |
| 20 | `npm run test:v11` passes | VERIFIED | Re-run exit code 0; all suites print PASS (identity foundation, assessment engine, local API, learning, talent, company, hiring, competitions, v1 integration, v11 policy, lab, hackathons, ai, operations) |
| 21 | `git diff --check` passes | VERIFIED | `git diff --check` reported only pre-existing whitespace issues in `scripts/test-v1-browser.mjs` and `scripts/test-v11-operations.mjs` (user files untouched); no issues in files modified by this task |

---

## Testing and acceptance (from `testing-acceptance.md`)

| # | Test suite | Command | Status | Evidence |
|---|------------|---------|--------|----------|
| 22 | Identity foundation … V1.1 operations (14 suites) | `npm run test:v11` | VERIFIED | Exit 0; every suite prints `PASS: ...` |
| 23 | V1 chain (9 suites) | `npm run test:v1` | VERIFIED | Exit 0; ran in this session |
| 24 | Existing V1 browser test | `npm run test:v1:browser` | VERIFIED | `PASS: extended browser acceptance — ...` exit 0 |
| 25 | Existing homepage browser test | `node scripts/test-homepage-browser.mjs` | VERIFIED | `PASS: homepage browser test ...` exit 0 |
| 26 | New frontend browser E2E | temp scripts `e2e1.mjs`, `e2e2.mjs`, `e2e3.mjs`, `smoke.mjs` | VERIFIED | Final smoke `ISSUES: none`; e2e2 `ERRORS: none`; e2e3 completed talent/company/intro/pipeline flows with `ERRORS: none`; screenshots saved in temp `shots/` |
| 27 | E ledger update | Private E ledger | BLOCKED | Private ledger outside repository; not inspected per AGENTS.md |

---

## Deployment readiness (from `deployment-release.md`)

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 28 | Deployment configuration inspected | VERIFIED | `scripts/build.sh` fails closed without `--legacy-archive` ("V1.1 production packaging is disabled pending hosted verification"); `.openai/hosting.json` present; `scripts/generate-worker.mjs` reads archive sources; `README.md` states not deployed; `docs/handover/D-deployment-infrastructure-guide.md` read |
| 29 | Environment variables | VERIFIED | `.gitignore` excludes `.env`, `.env.*`, `.dev.vars*`, `*.pem`, `*.key`; local server reads `MERITLANE_LOCAL_DATA`, `PORT`; no `.env` added |
| 30 | Production API config | BLOCKED | Frontend uses same-origin relative `/v1/api`; hosted backend/Worker transport not provisioned or compatible with local `node:sqlite`/`node:http` server (per handover guide); actual production deployment explicitly not authorized |
| 31 | Database migrations | VERIFIED | No migrations changed; repeatable migration and DB separation PASS in `npm run test:v11` |
| 32 | Auth cookies and sessions | VERIFIED (local) / BLOCKED (hosted) | Local `ml_local_session` cookie flow verified via Playwright + `test-local-api.mjs` PASS; hosted identity provider not configured |
| 33 | SPA route refresh and direct navigation | VERIFIED | `GET /workspace/pipeline` returns 200 `text/html` SPA shell; Playwright direct `page.goto` and `page.reload` on deep routes work, including unknown routes → 404 page |
| 34 | Static assets and fonts | VERIFIED | Google Fonts `@import` removed; only local assets (`public/favicon.png`, `images/*`, `meritlane/evidence.webp`); built assets served from `dist/frontend/assets/*`; CSP `default-src 'self'` passes with no console errors |
| 35 | Security headers and CORS | VERIFIED | `Invoke-WebRequest http://127.0.0.1:8788/` shows `content-security-policy: default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'`, `x-content-type-options: nosniff`, `referrer-policy: no-referrer`, `cache-control: no-store`; same-origin API only |
| 36 | Production build | VERIFIED (frontend) / BLOCKED (full release) | `dist/frontend/index.html` + hashed CSS/JS built; full Worker packaging disabled pending hosted verification and not attempted; no deploy performed |

---

## Evidence required

- Command output for each check: recorded in `docs/development/FRONTEND-INTEGRATION-STATUS.md`
- File contents read: backend route modules, server, build/validate scripts, handover docs, checklists
- Test results observed: listed above
- Git status before and after: run and recorded in status doc Phase 1 and final audit

---

## Final verification

`git status --short --branch` shows intended new `src/v1/frontend/`, `docs/development/FRONTEND-INTEGRATION-STATUS.md`, this checklist; modified `package.json` (frontend deps/scripts added; pre-existing user changes retained), `scripts/local/server.mjs` (SPA serving added; pre-existing B1 diff retained); all other pre-existing modified/untracked files untouched; no commits/staging; no deploy/push.

---

## Completion report

- Files created: `src/v1/frontend/**` (Vite/React frontend: config, `index.html`, public assets, `src/*.ts(x)`, cleaned `src/reference/pages/*`, `titles.json`, `site.css`), `docs/development/FRONTEND-INTEGRATION-STATUS.md`, `docs/development/agent-checklists/frontend-integration.md`
- Files modified: `package.json` (added frontend deps/scripts; preserved pre-existing user edits), `scripts/local/server.mjs` (SPA build serving + fallback + 503 + traversal guard; preserved pre-existing B1 edits)
- Pre-existing modified files untouched: yes (verified via `git status --short --branch`)
- All acceptance criteria satisfied: yes, except hosted deployment items marked BLOCKED (not authorized / needs hosted infrastructure) and private-master/E-ledger items NOT APPLICABLE/BLOCKED
- Status: VERIFIED for local integration; deployment readiness BLOCKED on hosted infrastructure and explicit approval
