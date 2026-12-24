# Agent Checklist — Feature Implementation

**Task scope:** Implement a new feature in the MeritLane V1.1 application. Must follow master specification order (B1 → B2 → … → B9).

**Explicit prohibitions:**
- Do not start with a visual redesign, AI model migration, or production deploy
- Do not modify existing B1 work without explicit authorization
- Do not install packages or browsers
- Do not deploy to production or staging
- Do not send real outreach, contact real prospects, or spend money

---

## Initial-state checks

| # | Check | Command | Status | Evidence |
|---|-------|---------|--------|----------|
| 1 | Current working directory | `pwd` | VERIFIED | pwd MeritLane |
| 2 | Current Git branch | `git branch --show-current` | VERIFIED | codex/frontend-integration |
| 3 | Git working-tree status | `git status --short --branch` | VERIFIED | clean |
| 4 | Latest commit | `git log -1 --oneline` | VERIFIED | c931cb3 |
| 5 | AGENTS.md present and read | `read AGENTS.md` | VERIFIED | AGENTS.md |
| 6 | Handover docs read (A–E) | `read docs/handover/*.md` | NOT VERIFIED | Local feature review |
| 7 | Relevant checkpoint read | `read docs/checkpoints/batch-XX.md` | VERIFIED | batch-08 and v11-scope checked for usage |
| 8 | Node.js version (24+) | `node --version` | VERIFIED | Node 24.18.0 |

---

## Specification review

| # | Item | Source | Status | Evidence |
|---|------|--------|--------|----------|
| 9 | Master specification clauses for this feature | Private master DOCX / E ledger | DOCUMENTED | E ledger T09-R05 and user instructions. Private specification excluded |
| 10 | Original batch number and cross-links | `E-requirements-traceability.md` | VERIFIED | Batch 9 T09-R05 |
| 11 | Existing related source files | `src/v1/` inspection | VERIFIED | admin gateway learning assessment |
| 12 | Existing related tests | `scripts/test-*.mjs` inspection | VERIFIED | test-v11-ai and browser |
| 13 | Migration requirements | `migrations/` inspection | VERIFIED | 0011 reviewed |

---

## Implementation acceptance criteria

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 14 | UI works as specified | VERIFIED | Browser suite at 390px and legacy Admin |
| 15 | Backend API works as specified | VERIFIED | API tests |
| 16 | Persistence works as specified | VERIFIED | Meter snapshots and picker reload |
| 17 | Permissions/authorization checked | VERIFIED | 403 for signed out and candidate |
| 18 | Failure states handled | VERIFIED | Single source rejected and unavailable metadata handled |
| 19 | Tests added and passing | VERIFIED | Browser and AI and assessment tests |
| 20 | `npm run test:v11` passes | VERIFIED | 14 suites passed |
| 21 | `git diff --check` passes | VERIFIED | git diff --check |

---

## Evidence required

- Command output for each check
- File contents read
- Test results observed
- Git status before and after

---

## Status tracking

Use VERIFIED / NOT VERIFIED / BLOCKED / NOT APPLICABLE for every item above.

---

## Final verification

Re-run `git status --short --branch`. Confirm only intended new files were created; existing user work untouched.

---

## Completion report

- Added industry catalogue and UI, meter, migration 0016 and this checklist.
- Updated learning, assessments, gateway, adapter, local API, legacy Admin, tests, log and roadmap.
- Initial git status clean.
- Hosted validation and listening to each segment remain outstanding.
- VERIFIED locally for tested behaviours. See execution log.
