# Cline Integration — AGENTS.md Shared Standard

**Purpose:** Ensure Cline loads and follows the shared AI Agent Execution Standard in `AGENTS.md`, while retaining all existing `.clinerules/` instructions.

## Integration rule

Cline must treat `AGENTS.md` (repository root) as the shared mandatory execution standard for all tasks in this repository. The 12 rules in AGENTS.md apply to every Cline session:

1. Explicit instruction compliance
2. Evidence before factual claims
3. Mandatory task-specific checklists
4. VERIFIED / NOT VERIFIED / BLOCKED / DOCUMENTED status distinctions
5. Strict read-only task protection
6. Complete inspection of relevant files and diffs
7. Preservation of existing user changes
8. Implementation and testing discipline
9. Tool-call reliability
10. Final evidence audit
11. Accurate completion reporting
12. Absolute prohibitions against fabricated evidence, unsupported claims and concealed omissions

**Governing principle:** Completion means demonstrated compliance with the user's request, not merely an attempted execution.

## Retained existing rules

The existing `.clinerules/execute-command-rule.md` remains in force:

- Every `execute_command` tool call MUST include `"requires_approval": false` (boolean, no quotes) for safe read/test commands, or `"requires_approval": true` for destructive/install commands. Never omit `requires_approval`.

## Command risk classification

**Safe (requires_approval: false):** `pwd`, `git branch --show-current`, `git log`, `git status`, `git diff`, `git diff --stat`, `ls`/`Get-ChildItem`, `read`, `grep`, `glob`, `node --version`, `ffmpeg -version`, `Test-Path`

**Destructive/install (requires_approval: true):** `git reset`, `git restore`, `git clean`, `npm install`, `npx playwright install`, any command that writes to the repository or installs packages

**Read-only task protection:** If the task is explicitly read-only, do not run any command classified as destructive/install, and do not modify, create, delete, stage, or commit any files.

## Tool-call error handling

- Every tool call must include all required parameters
- Handle errors explicitly — never ignore non-zero exit codes or exceptions
- If a tool call fails, record the failure and adjust before continuing

## Repository preservation

- Do not modify application source code, tests, dependencies, or package configuration unless explicitly authorized
- Do not modify existing B1 work (pre-existing modifications to `package.json`, `scripts/local/sql-exercise.mjs`, `scripts/test-v1-browser.mjs`, `scripts/test-v11-operations.mjs`, `src/v1/public/app.js`)
- Do not modify existing untracked entries (`.clinerules/`, `filelist.txt`, `package-lock.json`)
- Pre-existing useful rules in `.clinerules/` are retained and not replaced

## Checklist usage

For every task, copy the relevant template from `docs/development/agent-checklists/`, complete every item, and mark each as VERIFIED, NOT VERIFIED, BLOCKED, or NOT APPLICABLE.

## Final audit

Before declaring a task complete, re-run `git status --short --branch` and compare to the pre-task baseline. Report exactly which files were created, modified, or left untouched.
