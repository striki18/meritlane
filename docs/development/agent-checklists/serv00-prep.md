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
| 1 | Current working directory | `pwd` | VERIFIED | C:/Users/veto/Documents/MeritLane |
| 2 | Current Git branch | `git branch --show-current` | VERIFIED | codex/frontend-integration |
| 3 | Git working-tree status | `git status --short --branch` | VERIFIED | clean |
| 4 | Latest commit | `git log -1 --oneline` | VERIFIED | cb122a5 |
| 5 | AGENTS.md present and read | `read AGENTS.md` | VERIFIED | AGENTS.md |
| 6 | Deployment guide read | `read docs/handover/D-deployment-infrastructure-guide.md` | VERIFIED | D guide runtime compatibility and staging target |
| 7 | Node.js version (24+) | `node --version` | VERIFIED | v24.18.0 |
| 8 | All 14 test suites pass | `npm run test:v11` | VERIFIED | npm run test:v11 |

---

## Pre-deployment verification

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 9 | All acceptance criteria met for the release | BLOCKED | Local qualification only |
| 10 | E ledger rows individually evidenced or explicitly blocked | NOT APPLICABLE | Local qualification only |
| 11 | `git diff --check` passes | VERIFIED | git diff --check |
| 12 | Private bank, credentials, .env excluded from repo | NOT VERIFIED | Local qualification only |
| 13 | Staging environment verified (if deploying to staging) | BLOCKED | Local qualification only |
| 14 | Rollback plan documented | VERIFIED | LAUNCH-ROADMAP.md |

---

## Release acceptance criteria

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 15 | Owner authorization obtained for production cutover | NOT APPLICABLE | Local qualification only |
| 16 | Staging validated end-to-end | BLOCKED | Local qualification only |
| 17 | Rollback tested | NOT VERIFIED | Local qualification only |
| 18 | Deployment metadata recorded (Git tree, SHA) | NOT APPLICABLE | Local qualification only |
| 19 | No live user data deleted | VERIFIED | Isolated temporary databases only |
| 20 | No billing or paid inference activated | VERIFIED | Offline simulation only |

---
