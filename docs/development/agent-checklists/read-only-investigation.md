# Agent Checklist — Read-Only Investigation

**Task scope:** Investigate repository state without modifying any files. No implementation, no staging, no commits.

**Explicit prohibitions:**
- Do not modify, create, delete, stage, or commit any files
- Do not run `git reset`, `git restore`, `git clean`, `npm install`, or any write command
- Do not start servers or execute test suites
- Do not install packages or browsers

---

## Initial-state checks

| # | Check | Command | Status | Evidence |
|---|-------|---------|--------|----------|
| 1 | Current working directory | `pwd` | | |
| 2 | Current Git branch | `git branch --show-current` | | |
| 3 | Latest Git commit | `git log -1 --format=...` | | |
| 4 | Git working-tree status | `git status --short --branch` | | |
| 5 | Top-level directories | `ls` or `Get-ChildItem` | | |

---

## Document inspection

| # | File | Purpose | Status | Evidence |
|---|------|---------|--------|----------|
| 6 | `AGENTS.md` | Agent execution standard | | |
| 7 | `.clinerules/execute-command-rule.md` | Cline command approval rule | | |
| 8 | `docs/handover/C-cline-nemotron-continuation.md` | Primary continuation instructions | | |
| 9 | `docs/handover/A-final-implementation-status.md` | Handover status | | |
| 10 | `docs/handover/B-remaining-work-master-plan.md` | Remaining batch plan | | |
| 11 | `docs/handover/D-deployment-infrastructure-guide.md` | Deployment guide | | |
| 12 | `docs/handover/E-requirements-traceability.md` | 692-ID requirements ledger | | |

---

## Environment checks

| # | Check | Command | Status | Evidence |
|---|-------|---------|--------|----------|
| 13 | Node.js version | `node --version` | | |
| 14 | FFmpeg availability | `ffmpeg -version` | | |
| 15 | Playwright package | `Test-Path node_modules/playwright` | | |
| 16 | Chromium browser | Check Playwright cache path | | |

---

## File and diff inspection

| # | Item | Command | Status | Evidence |
|---|------|---------|--------|----------|
| 17 | Modified tracked files diff | `git diff --stat` | | |
| 18 | Full diff of each modified file | `git diff <file>` | | |
| 19 | Untracked entries | `git status --short` | | |
| 20 | Untracked file contents | `Get-Content` / `read` | | |

---

## Acceptance criteria

- [ ] Working directory identified and reported
- [ ] Git branch identified and reported
- [ ] Latest commit identified and reported
- [ ] Working-tree status identified and reported
- [ ] Top-level directories listed and reported
- [ ] Handover document C read in full
- [ ] Next documented development task identified
- [ ] Acceptance criteria for next task identified
- [ ] All unverified items explicitly marked NOT VERIFIED or BLOCKED
- [ ] No files modified, created, deleted, staged, or committed
- [ ] Git status re-checked after investigation; tree unchanged

---

## Final verification

Re-run `git status --short --branch` and compare to the pre-task baseline. Confirm identical.

---

## Completion report

- Files created: none
- Files modified: none
- Pre-existing modified files untouched: yes
- Pre-existing untracked files untouched: yes
- Any unexpected changes: none
- All acceptance criteria satisfied: [yes/no]
- Status: VERIFIED / NOT VERIFIED / BLOCKED
