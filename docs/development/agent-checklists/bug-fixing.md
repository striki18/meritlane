# Agent Checklist — Bug Fixing

**Task scope:** Diagnose and fix a defect in the MeritLane V1.1 application. Fix verified regressions only.

**Explicit prohibitions:**
- Do not fix unverified issues
- Do not modify existing B1 work without explicit authorization
- Do not introduce new features while fixing bugs
- Do not install packages or browsers
- Do not deploy

---

## Initial-state checks

| # | Check | Command | Status | Evidence |
|---|-------|---------|--------|----------|
| 1 | Current working directory | `pwd` | | |
| 2 | Current Git branch | `git branch --show-current` | | |
| 3 | Git working-tree status | `git status --short --branch` | | |
| 4 | Latest commit | `git log -1 --oneline` | | |
| 5 | AGENTS.md present and read | `read AGENTS.md` | | |
| 6 | Relevant handover docs read | `read docs/handover/C-cline-nemotron-continuation.md` | | |

---

## Reproduce the defect

| # | Step | Command / Action | Status | Evidence |
|---|------|------------------|--------|----------|
| 7 | Observe the failing behavior | Run relevant test or inspect output | | |
| 8 | Capture error message | Exact text from command output | | |
| 9 | Identify root cause | Inspect source files | | |
| 10 | Confirm the defect is real | Reproduce consistently | | |

---

## Inspect relevant files

| # | File | Purpose | Status | Evidence |
|---|------|---------|--------|----------|
| 11 | Source file(s) containing the bug | `src/v1/` | | |
| 12 | Related test file(s) | `scripts/test-*.mjs` | | |
| 13 | Related migration(s) | `migrations/` | | |
| 14 | Full diff of any modified files | `git diff <file>` | | |

---

## Fix acceptance criteria

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 15 | Defect reproduced before fix | | |
| 16 | Root cause identified | | |
| 17 | Fix applied to correct file(s) | | |
| 18 | Defect no longer reproduces | | |
| 19 | No new defects introduced | | |
| 20 | `npm run test:v11` passes | | |
| 21 | `git diff --check` passes | | |

---

## Evidence required

- Before-fix command output showing the defect
- After-fix command output showing resolution
- File contents before and after change
- Git status before and after

---

## Status tracking

Use VERIFIED / NOT VERIFIED / BLOCKED / NOT APPLICABLE for every item above.

---

## Final verification

Re-run `git status --short --branch`. Confirm only intended files were modified; existing user work untouched.

---

## Completion report

- Files created:
- Files modified:
- Pre-existing modified files untouched: yes/no
- All acceptance criteria satisfied: yes/no
- Status: VERIFIED / NOT VERIFIED / BLOCKED
