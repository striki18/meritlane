# Agent Checklist — Deployment and Release

**Task scope:** Prepare for or execute deployment/release activities for MeritLane V1.1.

**Explicit prohibitions:**
- **No production deployment** without explicit owner authorization
- Do not change production DNS/settings
- Do not spend money or create paid subscriptions
- Do not send real outreach or contact real prospects
- Do not modify existing B1 work
- Do not install packages or browsers

---

## Initial-state checks

| # | Check | Command | Status | Evidence |
|---|-------|---------|--------|----------|
| 1 | Current working directory | `pwd` | | |
| 2 | Current Git branch | `git branch --show-current` | | |
| 3 | Git working-tree status | `git status --short --branch` | | |
| 4 | Latest commit | `git log -1 --oneline` | | |
| 5 | AGENTS.md present and read | `read AGENTS.md` | | |
| 6 | Deployment guide read | `read docs/handover/D-deployment-infrastructure-guide.md` | | |
| 7 | Node.js version (24+) | `node --version` | | |
| 8 | All 14 test suites pass | `npm run test:v11` | | |

---

## Pre-deployment verification

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 9 | All acceptance criteria met for the release | | |
| 10 | E ledger rows individually evidenced or explicitly blocked | | |
| 11 | `git diff --check` passes | | |
| 12 | Private bank, credentials, .env excluded from repo | | |
| 13 | Staging environment verified (if deploying to staging) | | |
| 14 | Rollback plan documented | | |

---

## Release acceptance criteria

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 15 | Owner authorization obtained for production cutover | | |
| 16 | Staging validated end-to-end | | |
| 17 | Rollback tested | | |
| 18 | Deployment metadata recorded (Git tree, SHA) | | |
| 19 | No live user data deleted | | |
| 20 | No billing or paid inference activated | | |

---

## Evidence required

- Owner authorization (explicit, in writing)
- Test results for all 14 suites
- Staging validation results
- Rollback test results
- Deployment metadata (tree, SHA)
- Git status before and after

---

## Status tracking

Use VERIFIED / NOT VERIFIED / BLOCKED / NOT APPLICABLE for every item above.

---

## Final verification

Re-run `git status --short --branch`. Confirm no production changes were made without authorization.

---

## Completion report

- Files created:
- Files modified:
- Pre-existing modified files untouched: yes/no
- Production deployment: yes/no (requires explicit authorization)
- All acceptance criteria satisfied: yes/no
- Status: VERIFIED / NOT VERIFIED / BLOCKED
