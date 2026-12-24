# Agent Checklist — B1 Commit & Push (codex/v1.1-development)

**Task scope:** Prepare B1-specific changes for commit and push on branch `codex/v1.1-development`. Stage only B1-specific files; do not touch the five pre-existing modified files; do not merge, deploy, start B2, or change external provider config.

## Phase 1 — Initial state inspection

| # | Check | Command | Status | Evidence |
|---|-------|---------|--------|----------|
| 1 | Working directory | `pwd` | VERIFIED | C:\Users\veto\Documents\MeritLane |
| 2 | Git branch | `git branch --show-current` | VERIFIED | codex/v1.1-development |
| 3 | Git status | `git status --short --branch` | VERIFIED | 5 modified tracked + 9 untracked entries |
| 4 | Complete diff inspected | `git diff` | VERIFIED | All 5 modified tracked files reviewed in full |
| 5 | B1-specific files identified | Inspection | VERIFIED | docs/handover/E-requirements-traceability.md (B1-01..B1-04 rows); scripts/test-v1-auth-logout.mjs (new companion test) |
| 6 | Five pre-existing files identified | AGENTS.md / git status | VERIFIED | package.json, scripts/local/sql-exercise.mjs, scripts/test-v1-browser.mjs, scripts/test-v11-operations.mjs, src/v1/public/app.js |
| 7 | Unrelated files/secrets check | grep + inspection | VERIFIED | debug-test.mjs (debug artifact), docs/development/ (agent checklists), .clinerules/, AGENTS.md, filelist.txt, package-lock.json — none staged; no secrets/credentials in B1 files |

## Phase 2 — Test execution

| # | Test suite | Command | Status | Evidence |
|---|------------|---------|--------|----------|
| 8 | Browser acceptance | `npm run test:v1:browser` | VERIFIED | PASS — extended browser acceptance: guest/auth boundary, SDR/GTM navigation, mobile layout, SDR objective exercise→My Work→profile→progress, logout, reload after logout, no uncaught client errors, no horizontal overflow |
| 9 | Auth logout | `node scripts/test-v1-auth-logout.mjs` | VERIFIED | PASS — cookie captured before/cleared after logout, post-logout 401 on /v1/api/progress and /v1/api/work, reload doesn't restore session, fresh guest 401, direct guest navigation exposes no protected content |

## Phase 3 — Stage, inspect, commit, push

| # | Check | Command | Status | Evidence |
|---|-------|---------|--------|----------|
| 10 | Stage only B1 files | `git add docs/handover/E-requirements-traceability.md scripts/test-v1-auth-logout.mjs` | VERIFIED | 2 files staged, 135 insertions, 0 deletions |
| 11 | Staged diff inspected | `git diff --cached --stat` | VERIFIED | Only E-requirements-traceability.md (+4 rows B1-01..B1-04) and test-v1-auth-logout.mjs (new); no pre-existing files |
| 12 | Commit | `git commit -m "test: verify B1 browser and auth acceptance"` | VERIFIED | Commit 11b76ef, 2 files changed, 135 insertions |
| 13 | Push | `git push origin codex/v1.1-development` | VERIFIED | 715497c..11b76ef codex/v1.1-development -> codex/v1.1-development |
| 14 | Post-push git status | `git status --short --branch` | VERIFIED | Branch in sync with origin; 5 pre-existing modified + untracked entries remain; B1 files committed |
| 15 | Five pre-existing files untouched | `git status` / diff | VERIFIED | package.json, scripts/local/sql-exercise.mjs, scripts/test-v1-browser.mjs, scripts/test-v11-operations.mjs, src/v1/public/app.js all remain modified-but-unstaged/untracked-in-commit; not in commit 11b76ef |

## Status tracking

Use VERIFIED / NOT VERIFIED / BLOCKED / NOT APPLICABLE for every item.
