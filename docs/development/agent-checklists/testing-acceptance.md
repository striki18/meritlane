# Agent Checklist — Testing and Acceptance

**Task scope:** Run tests, verify acceptance criteria, and record results for a MeritLane V1.1 batch or feature.

**Explicit prohibitions:**
- Do not claim tests pass without running them and observing output
- Do not modify test files to make them pass artificially
- Do not run tests requiring prohibited tooling (e.g., browser without Chromium)
- Do not deploy to production or staging

---

## Initial-state checks

| # | Check | Command | Status | Evidence |
|---|-------|---------|--------|----------|
| 1 | Current working directory | `pwd` | | |
| 2 | Current Git branch | `git branch --show-current` | | |
| 3 | Git working-tree status | `git status --short --branch` | | |
| 4 | Latest commit | `git log -1 --oneline` | | |
| 5 | AGENTS.md present and read | `read AGENTS.md` | | |
| 6 | Node.js version (24+) | `node --version` | | |
| 7 | FFmpeg availability | `ffmpeg -version` | | |
| 8 | Playwright package (if browser tests) | `Test-Path node_modules/playwright` | | |
| 9 | Chromium browser (if browser tests) | Check Playwright cache path | | |

---

## Test execution

| # | Test suite | Command | Status | Evidence |
|---|------------|---------|--------|----------|
| 10 | Identity foundation | `node scripts/test-identity-foundation.mjs` | | |
| 11 | Assessment engine | `node scripts/test-assessment-engine.mjs` | | |
| 12 | Local API | `node scripts/test-local-api.mjs` | | |
| 13 | Learning | `node scripts/test-learning.mjs` | | |
| 14 | Talent | `node scripts/test-talent.mjs` | | |
| 15 | Company | `node scripts/test-company.mjs` | | |
| 16 | Hiring | `node scripts/test-hiring.mjs` | | |
| 17 | Competitions | `node scripts/test-competitions.mjs` | | |
| 18 | V1 integration | `node scripts/test-v1-integration.mjs` | | |
| 19 | V1.1 policy | `node scripts/test-v11-policy.mjs` | | |
| 20 | V1.1 lab | `node scripts/test-v11-lab.mjs` | | |
| 21 | V1.1 hackathons | `node scripts/test-v11-hackathons.mjs` | | |
| 22 | V1.1 AI | `node scripts/test-v11-ai.mjs` | | |
| 23 | V1.1 operations | `node scripts/test-v11-operations.mjs` | | |
| 24 | Full chain | `npm run test:v11` | | |
| 25 | Browser (if Chromium available) | `npm run test:v1:browser` | | |

---

## Acceptance criteria verification

| # | Criterion (from E ledger / master) | Status | Evidence |
|---|-------------------------------------|--------|----------|
| 26 | | | |
| 27 | | | |
| 28 | | | |

---

## E ledger update

| # | Requirement ID | State | Test reference | Command | Result |
|---|----------------|-------|----------------|---------|--------|
| 29 | | | | | |
| 30 | | | | | |

---

## Evidence required

- Command output for every test run
- Pass/fail status for each suite
- E ledger row IDs covered (exact IDs, not inferred)
- Git status before and after

---

## Status tracking

Use VERIFIED / NOT VERIFIED / BLOCKED / NOT APPLICABLE for every item above.

If browser binary is blocked, mark BLOCKED and continue source/API acceptance; do not claim pass.

---

## Final verification

Re-run `git status --short --branch`. Confirm test-related changes (if any) are intentional and existing user work is untouched.

---

## Completion report

- Files created:
- Files modified:
- Pre-existing modified files untouched: yes/no
- All 14 suites run: yes/no
- Browser tests run: yes/no / BLOCKED
- All acceptance criteria satisfied: yes/no
- Status: VERIFIED / NOT VERIFIED / BLOCKED
