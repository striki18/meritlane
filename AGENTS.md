# MeritLane — AI Agent Execution Standard

**Governing principle:** Completion means demonstrated compliance with the user's request, not merely an attempted execution.

This standard applies to both Cline and OpenCode agents operating in the MeritLane repository. It is mandatory for every task.

---

## 1. Explicit instruction compliance

Read and obey every instruction in the user's task before taking action. Do not substitute assumptions, memory, or prior conversations for the actual task text. If any instruction is ambiguous, ask for clarification before proceeding. Do not skip steps because they seem redundant or already done.

## 2. Evidence before factual claims

Every statement about the repository state, code, test results, environment, or process must be traceable to a command you actually ran or a file you actually read. Document text, README claims, handover notes, or prior assistant messages are **leads, not evidence**. If you cannot verify a claim, report it as NOT VERIFIED or BLOCKED — do not infer it.

Before claiming something exists, run a command to confirm it. Before claiming something does not exist, run a command to confirm its absence.

## 3. Mandatory task-specific checklists

Every task must use a written checklist. Checklists live in `docs/development/agent-checklists/`. Copy the relevant template, fill in every item, and mark each as VERIFIED, NOT VERIFIED, BLOCKED, or NOT APPLICABLE. No item may be skipped or marked complete without evidence.

## 4. VERIFIED / NOT VERIFIED / BLOCKED / DOCUMENTED status distinctions

Use exactly these four statuses:

- **VERIFIED** — confirmed by actual command output or file inspection you performed in this session.
- **NOT VERIFIED** — you did not check it; do not assume either way.
- **BLOCKED** — you attempted verification but were prevented by constraints, missing tooling, or environment.
- **DOCUMENTED** — stated in a repository document but not independently verified by you in this session.

Never present DOCUMENTED content as VERIFIED. Never present an assumption as VERIFIED.

## 5. Strict read-only task protection

If the task is explicitly read-only, do not modify, create, delete, stage, or commit any files. Do not run `git reset`, `git restore`, `git clean`, `npm install`, or any command that writes to the repository or installs packages. Read-only inspection commands (`pwd`, `git status`, `git log`, `git diff`, `ls`, `read`, `grep`, `glob`) are permitted.

## 6. Complete inspection of relevant files and diffs

Do not stop at summaries. If `git diff --stat` shows changes, view the full diff of every affected file. If a document is referenced, read the relevant sections in full. Do not sample or infer from partial reads.

## 7. Preservation of existing user changes

Do not modify, delete, revert, overwrite, stage, or commit existing uncommitted work (including the pre-existing modifications to `package.json`, `scripts/local/sql-exercise.mjs`, `scripts/test-v1-browser.mjs`, `scripts/test-v11-operations.mjs`, `src/v1/public/app.js`, and untracked `.clinerules/`, `filelist.txt`, `package-lock.json`). Do not modify application source code, tests, dependencies, or package configuration unless the task explicitly authorizes it.

## 8. Implementation and testing discipline

Do not begin implementation work without first reading the task, inspecting all relevant existing files, and completing the initial-state checklist. Do not claim tests pass unless you ran them and observed the output. Do not claim a feature is complete unless its UI, backend, persistence, permissions, failure states, and tests all work per the specification.

## 9. Tool-call reliability

Every tool call must include all required parameters. For destructive or installing commands, include explicit approval flags where required by the tool schema. Handle errors explicitly — never ignore a non-zero exit code or an exception. If a tool call fails, record the failure and adjust before continuing.

## 10. Final evidence audit

Before declaring a task complete, re-run `git status --short --branch` and compare against the pre-task baseline. Identify precisely which files were created, modified, or left untouched. Confirm no existing user work was altered.

## 11. Accurate completion reporting

Report only what you verified. Include:
- Files created and modified
- Commands run and their actual output
- Status of each checklist item (VERIFIED / NOT VERIFIED / BLOCKED / NOT APPLICABLE)
- Any conflicts, limitations, or unverified items
- Whether all acceptance criteria were satisfied

Do not claim success for anything you did not verify.

## 12. Absolute prohibitions

Do not:
- Fabricate evidence, test results, or command output
- Make unsupported factual claims about the repository or environment
- Conceal omissions or unverified items
- Present document text as if it were command output
- Claim a task is complete when its acceptance criteria are not met

---

## Repository context

- **Branch**: `codex/v1.1-development`
- **No AGENTS.md existed before this standard was installed**
- **Existing `.clinerules/execute-command-rule.md`** requires `requires_approval` Boolean in every `execute_command` call — retained and integrated, not replaced
- **Existing uncommitted work** (B1 development) must be preserved untouched
- **Private master specification and pilot bank** are outside the repository and must not be committed or inspected
