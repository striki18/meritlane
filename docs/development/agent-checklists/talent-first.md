# Agent Checklist — Feature Implementation

## Journey follow-up

VERIFIED — clean codex/frontend-integration at 27ca34a. Inspected learningRoutes, submission snapshots, private work and publication filtering. Preserve all assessment gates. Test the GTM lesson through anonymous viewing and revocation. Hosted verification BLOCKED by missing mail settings.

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
| 1 | Current working directory | `pwd` | VERIFIED | C:/Users/veto/Documents/MeritLane |
| 2 | Current Git branch | `git branch --show-current` | VERIFIED | codex/frontend-integration |
| 3 | Git working-tree status | `git status --short --branch` | VERIFIED | clean |
| 4 | Latest commit | `git log -1 --oneline` | VERIFIED | f96c608 |
| 5 | AGENTS.md present and read | `read AGENTS.md` | VERIFIED | AGENTS.md |
| 6 | Handover docs read (A–E) | `read docs/handover/*.md` | NOT VERIFIED | B and E portfolio sections only |
| 7 | Relevant checkpoint read | `read docs/checkpoints/batch-XX.md` | VERIFIED | batch-05.md |
| 8 | Node.js version (24+) | `node --version` | VERIFIED | v24.18.0 |

---

## Specification review

| # | Item | Source | Status | Evidence |
|---|------|--------|--------|----------|
| 9 | Master specification clauses for this feature | Private master DOCX / E ledger | NOT APPLICABLE | Private document excluded |
| 10 | Original batch number and cross-links | `E-requirements-traceability.md` | VERIFIED | Batch 5 P128 |
| 11 | Existing related source files | `src/v1/` inspection | VERIFIED | talent.js and workspaceRoutes |
| 12 | Existing related tests | `scripts/test-*.mjs` inspection | VERIFIED | test-v1-integration |
| 13 | Migration requirements | `migrations/` inspection | VERIFIED | 0004 requires additive link storage |

---

## Implementation acceptance criteria

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 14 | UI works as specified | VERIFIED | Local browser, HTTP and regression runs in EXECUTION-LOG.md |
| 15 | Backend API works as specified | VERIFIED | Local browser, HTTP and regression runs in EXECUTION-LOG.md |
| 16 | Persistence works as specified | VERIFIED | Local browser, HTTP and regression runs in EXECUTION-LOG.md |
| 17 | Permissions/authorization checked | VERIFIED | Local browser, HTTP and regression runs in EXECUTION-LOG.md |
| 18 | Failure states handled | VERIFIED | Local browser, HTTP and regression runs in EXECUTION-LOG.md |
| 19 | Tests added and passing | VERIFIED | Local browser, HTTP and regression runs in EXECUTION-LOG.md |
| 20 | `npm run test:v11` passes | VERIFIED | Local browser, HTTP and regression runs in EXECUTION-LOG.md |
| 21 | `git diff --check` passes | VERIFIED | Local browser, HTTP and regression runs in EXECUTION-LOG.md |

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

VERIFIED locally for the document portfolio. See EXECUTION-LOG.md for tests and remaining hosted checks. Initial tree clean, only roadmap, log, checklist, migration, portfolio, API, workspace and test files changed.
