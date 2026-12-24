# Agent Checklist — Community Feature Removal

**Task scope:** Remove the Community feature completely from the MeritLane website while preserving all existing uncommitted work, backend architecture, authentication, and non-community product functionality.

**Explicit constraints from owner task:**
- Remove the Community feature completely from the website.
- Do not break the product or regress what has been built so far.
- Preserve pre-existing uncommitted work (including deployment configuration and prior integration/deployment changes).
- Follow AGENTS.md evidence/status rules and keep deployment checklist/history intact.

---

## Initial-state checks

| # | Check | Command | Status | Evidence |
|---|-------|---------|--------|----------|
| 1 | Current working directory | `Get-Location` | VERIFIED | `C:\Users\veto\Documents\MeritLane` |
| 2 | Current Git branch | `git branch --show-current` | VERIFIED | `codex/frontend-integration` |
| 3 | Git working-tree status | `git status --short --branch` | VERIFIED | Pre-existing 11 modified files + untracked integration/deployment work present; no staged changes |
| 4 | Latest commit | `git log -1 --oneline` | VERIFIED | `b0a3cd4 checkpoint: preserve current MeritLane implementation before visual redesign` |
| 5 | AGENTS.md present and read | `read AGENTS.md` / session context | VERIFIED | Governing standard available and followed |
| 6 | Relevant handover/status docs read | `read docs/development/FRONTEND-INTEGRATION-STATUS.md`, `docs/development/DEPLOYMENT-RAILWAY.md` | VERIFIED | Read in session (integration status and live Railway deployment documented) |
| 7 | Relevant checklist/checkpoint read | `docs/development/agent-checklists/deployment-railway.md`, `frontend-integration.md` | VERIFIED | Read in session; prior deployment records must remain intact |
| 8 | Node.js / npm versions | `node --version; npm --version` | VERIFIED | `v24.18.0` / `11.16.0` |

---

## Specification / footprint review

| # | Item | Source | Status | Evidence |
|---|------|--------|--------|----------|
| 9 | Community references mapped across website source | `grep`/`Select-String` across `src/v1` | VERIFIED | SPA: `community.html`, `titles.json`, nav/footer links in 6 public pages, home Community section, How-it-works Community card/copy. Legacy Member Portal: Community feed section + `loadFeed` in `member.js`, Discussions & Q&A section, page/header copy. No `/v1/api/community` or Community DB tables found |
| 10 | Existing non-community build/features identified for preservation | file inspection | VERIFIED | 41 remaining SPA routes, legacy `/v1/` dashboard, Member Portal My Contributions + My Progress, all `/v1/api/*` routes/auth/deployment files untouched unless required for test updates |
| 11 | Existing related tests inspected | `read scripts/test-homepage-browser.mjs`, `test-v1-browser.mjs`, `test-deployment.mjs` | VERIFIED | `test-homepage-browser.mjs` currently expects `Community feed` and `Discussions & Q&A` in legacy Member Portal; must update to assert their absence while preserving contributions/progress assertions |
| 12 | Migration requirements | `Select-String migrations/*` | VERIFIED | No Community tables/columns; no migrations required or changed |

---

## Implementation acceptance criteria

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 13 | `/community` page removed from SPA (route file deleted, title removed, direct URL shows Page not found) | VERIFIED | `reference/pages/community.html` deleted; `/community` removed from `titles.json`; verified `page_count=41`, `community_file_exists=False`, `titles_count=41`, `community_title_present=False`; `test-homepage-browser.mjs` directly requested `/community`, observed `Page not found`, passed; built assets contain no community matches |
| 14 | All Community nav/footer links removed from every remaining reference page | VERIFIED | Removed header and footer `/community` links from `about.html`, `companies.html`, `get-started.html`, `home.html`, `how-it-works.html`, `talent.html`; repo scan reported `community_link_count=0` and no Community source matches in `src/v1/frontend/src` or `src/v1/public` |
| 15 | Community content removed/rewritten on home and how-it-works pages without breaking layout | VERIFIED | Removed home "The community" section including "Step into the room"/"In the room now"; removed how-it-works Community card and changed eyebrow to "Progress and hiring" with `lg:grid-cols-2`; `tsc --noEmit` exit 0, `npm run build:frontend` exit 0, public route/heading assertions passed in homepage browser test |
| 16 | Legacy Member Portal Community feed and Discussions/Q&A removed; work/progress portal still works | VERIFIED | `member.html` now contains only auth gate, My Contributions and My Progress with updated copy; `member.js` `loadFeed()` and `/feed` call removed; homepage browser test asserts `Community feed` and `Discussions & Q&A` heading counts are 0, no `community|discussions` body text, while My Contributions and My Progress headings are present; passed |
| 17 | No remaining website Community references/links/API calls | VERIFIED | Scan of `src/v1/frontend/src` and `src/v1/public` (html/ts/tsx/json/js/css) found only unrelated product copy: `company.html` "submissions feed straight into shortlists" and `company__shortlists.html` "activity feed". Built `dist/frontend/assets` scan returned `NO_COMMUNITY_MATCHES_IN_BUILT_ASSETS` |
| 18 | Frontend typecheck + production build succeed | VERIFIED | `npx tsc -p src/v1/frontend/tsconfig.json --noEmit` exit 0; `npm run build:frontend` exit 0 (Vite build completed, 66 modules, dist/frontend emitted) |
| 19 | Browser tests updated and passing: Community absent, non-community flows and routes intact | VERIFIED | Updated `scripts/test-homepage-browser.mjs`; ran `node scripts/test-homepage-browser.mjs` exit 0 with PASS message covering Community removal, `/community` Page not found, public routes and preserved flows; later verified `/community` new route check and all 6 public routes have no Community link/copy |
| 20 | `npm run test:v11` passes | VERIFIED | `npm run test:v11` exit 0; all 14 chained scripts printed PASS (identity, assessment, local API, learning, talent, company, hiring, competitions, integration, policy, lab, hackathons, AI, operations) |
| 21 | `npm run test:deployment` passes (production mode + SPA routes/persistence) | VERIFIED | `npm run test:deployment` exit 0; PASS: production mode health, SPA/direct routes, Secure session cookie, origin rejection, Resend email transport, core talent/company workflow and SQLite persistence across restart |
| 22 | Existing browser acceptance suites pass (`test-v1:browser`, homepage browser test) | VERIFIED | `npm run test:v1:browser` exit 0; PASS: guest/auth boundary, SDR/GTM navigation, mobile layout, exercise/work/profile/progress, logout, reload, no uncaught errors, no horizontal overflow. `node scripts/test-homepage-browser.mjs` exit 0 |
| 23 | No existing uncommitted work altered unintentionally | VERIFIED | Final `git status --short --branch` compared with baseline: same branch `codex/frontend-integration`, no staged changes; all 11 pre-existing modified files remain listed (including `member.html`, modified only within Community scope); untracked deployment/frontend/checklist/docs work preserved. New changes are confined to Community removal files and new checklist `community-removal.md` |
| 24 | `git diff --check` state recorded | VERIFIED | `git diff --check` exit 2 due only to pre-existing whitespace warnings in untouched files `scripts/test-v1-browser.mjs` (blank line EOF) and `scripts/test-v11-operations.mjs` (trailing whitespace), plus LF/CRLF warnings; no `git diff --check` errors reported for `src/v1/public/member.html` changes from this task |

---

## Final verification

Re-run `git status --short --branch` and compare to baseline. Confirm only intended website/community-removal files and new checklist changed; prior deployment files, tests, and user work remain intact. Rebuild frontend so local/live serving uses updated assets.

## Completion report

- Files created: `docs/development/agent-checklists/community-removal.md`
- Files modified: `src/v1/frontend/src/reference/pages/about.html`, `companies.html`, `get-started.html`, `home.html`, `how-it-works.html`, `talent.html`; `src/v1/frontend/src/reference/titles.json`; `src/v1/public/member.html`; `src/v1/public/member.js`; `scripts/test-homepage-browser.mjs`; regenerated frontend build output via `npm run build:frontend` (serving assets updated)
- Files deleted: `src/v1/frontend/src/reference/pages/community.html`
- Pre-existing modified files untouched: yes — all prior uncommitted work preserved; `src/v1/public/member.html` was already pre-existing modified and was changed only for Community removal in scope; `src/v1/public/member.js` was already pre-existing untracked and was changed only for Community removal in scope
- All acceptance criteria satisfied: yes (items 13–24 VERIFIED; no BLOCKED implementation items; live Railway redeploy not performed/requested)
- Status: VERIFIED

## Commands and observed results

- `npx tsc -p src/v1/frontend/tsconfig.json --noEmit` → exit 0
- `npm run build:frontend` → exit 0 (66 modules transformed; dist/frontend assets emitted)
- Built asset scan (`dist/frontend/assets`) → `NO_COMMUNITY_MATCHES_IN_BUILT_ASSETS`
- `node scripts/test-homepage-browser.mjs` → exit 0, PASS (Community page/links/copy removed; `/community` shows Page not found; preserved flows render)
- `npm run test:v1:browser` → exit 0, PASS
- `npm run test:v11` → exit 0, all chained suites PASS
- `npm run test:deployment` → exit 0, PASS
- Repo source scan (`src/v1/frontend/src`, `src/v1/public`) → no Community/Discussions/feed API references; only unrelated company "feed" wording in pipeline copy
- Route/file counts → `page_count=41`, `community_file_exists=False`, `titles_count=41`, `community_title_present=False`, `community_link_count=0`
- `git diff --check` → exit 2 only from pre-existing whitespace warnings in untouched `scripts/test-v1-browser.mjs` and `scripts/test-v11-operations.mjs`; no errors in this task's `member.html` changes
- `git status --short --branch` → branch `codex/frontend-integration`; no staged changes; prior untracked/modified work preserved; no commits/pushes made

## Limitations / notes

- Live Railway deployment (`https://meritlane-production.up.railway.app`) was not redeployed; changes are local until an explicit redeploy. Live email/authenticated workflows remain pending Resend credentials (unchanged).
- Existing `src/backend.js` / `src/index.html` root app contains separate universal/hiring "Feed" functionality; repo scan found no "Community" references there. It was left untouched as unrelated product functionality.
- Documentation/handover files that historically mention Community (e.g., `docs/development/FRONTEND-INTEGRATION-STATUS.md`, old checklists, traceability docs) were preserved as historical records; website UI/routes/content are clean.
