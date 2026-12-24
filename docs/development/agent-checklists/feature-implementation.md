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
| 1 | Current working directory | `pwd` | | |
| 2 | Current Git branch | `git branch --show-current` | | |
| 3 | Git working-tree status | `git status --short --branch` | | |
| 4 | Latest commit | `git log -1 --oneline` | | |
| 5 | AGENTS.md present and read | `read AGENTS.md` | | |
| 6 | Handover docs read (A–E) | `read docs/handover/*.md` | | |
| 7 | Relevant checkpoint read | `read docs/checkpoints/batch-XX.md` | | |
| 8 | Node.js version (24+) | `node --version` | | |

---

## Specification review

| # | Item | Source | Status | Evidence |
|---|------|--------|--------|----------|
| 9 | Master specification clauses for this feature | Private master DOCX / E ledger | | |
| 10 | Original batch number and cross-links | `E-requirements-traceability.md` | | |
| 11 | Existing related source files | `src/v1/` inspection | | |
| 12 | Existing related tests | `scripts/test-*.mjs` inspection | | |
| 13 | Migration requirements | `migrations/` inspection | | |

---

## Implementation acceptance criteria

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 14 | UI works as specified | | |
| 15 | Backend API works as specified | | |
| 16 | Persistence works as specified | | |
| 17 | Permissions/authorization checked | | |
| 18 | Failure states handled | | |
| 19 | Tests added and passing | | |
| 20 | `npm run test:v11` passes | | |
| 21 | `git diff --check` passes | | |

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

- Files created:
- Files modified:
- Pre-existing modified files untouched: yes/no
- All acceptance criteria satisfied: yes/no
- Status: VERIFIED / NOT VERIFIED / BLOCKED
