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
| 2 | Current Git branch | `git branch --show-current` | VERIFIED | git branch codex/frontend-integration |
| 3 | Git working-tree status | `git status --short --branch` | VERIFIED | clean |
| 4 | Latest commit | `git log -1 --oneline` | VERIFIED | 0ec1c90 |
| 5 | AGENTS.md present and read | `read AGENTS.md` | VERIFIED | AGENTS.md |
| 6 | Handover docs read (A–E) | `read docs/handover/*.md` | NOT VERIFIED | Local navigation |
| 7 | Relevant checkpoint read | `read docs/checkpoints/batch-XX.md` | NOT VERIFIED | Local navigation |
| 8 | Node.js version (24+) | `node --version` | VERIFIED | node 24.18.0 |

---

## Specification review

| # | Item | Source | Status | Evidence |
|---|------|--------|--------|----------|
| 9 | Master specification clauses for this feature | Private master DOCX / E ledger | NOT VERIFIED | Local navigation |
| 10 | Original batch number and cross-links | `E-requirements-traceability.md` | NOT VERIFIED | Local navigation |
| 11 | Existing related source files | `src/v1/` inspection | VERIFIED | App.tsx connectApp and live |
| 12 | Existing related tests | `scripts/test-*.mjs` inspection | VERIFIED | test-v1-browser |
| 13 | Migration requirements | `migrations/` inspection | VERIFIED | No schema change |

---

## Implementation acceptance criteria

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 14 | UI works as specified | VERIFIED | Desktop and 390px browser journey |
| 15 | Backend API works as specified | VERIFIED | Existing auth endpoints exercised |
| 16 | Persistence works as specified | VERIFIED | Verification and reload, track on back |
| 17 | Permissions/authorization checked | VERIFIED | Guest and signed in contexts isolated |
| 18 | Failure states handled | VERIFIED | Browser tests for 404 and logged out states |
| 19 | Tests added and passing | VERIFIED | test-v1-browser passed |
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

- Added talentHome.ts, talentHome.css and this checklist.
- Public entry, dashboard, learning, sign-in, browser tests, roadmap and log updated.
- Initial git status clean.
- Owner shortcut tested separately on 19871. A previous local preview occupied 8791. No shared hosted credential.
- VERIFIED for local flows. Cross-host access NOT VERIFIED.
