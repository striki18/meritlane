# MeritLane Product Stabilization Checklist

## Initial state

| Check | Status | Evidence |
|---|---|---|
| Working directory, branch, HEAD and status recorded | VERIFIED | `git rev-parse --show-toplevel`, `git status --short --branch`, `git rev-parse HEAD`; C:/Users/veto/Documents/MeritLane, codex/frontend-integration, a3200d0dcf29f65521aa4136383ed093a43c2c2e, clean. |
| AGENTS.md and applicable Cline rules read | VERIFIED | Read `AGENTS.md`, `.clinerules/agents-md-integration.md`, `.clinerules/execute-command-rule.md`. |
| Relevant bug-fix checklist read | VERIFIED | Read `docs/development/agent-checklists/bug-fixing.md`. |
| Relevant runtime and frontend files inspected | VERIFIED | Inspected `scripts/local/server.mjs`, `src/v1/frontend/src/App.tsx`, `connectApp.ts`, `live.ts`, reference pages and legacy public files. |
| Existing implementation baseline tests run | VERIFIED | `npm run test:v11`, `npm run test:v1:browser`, `npm run build:frontend` passed before edits. |
| Production data and repository changes preserved | VERIFIED | Initial `git status --short --branch` was clean; local browser/server work used isolated temporary data. |

## Verified defect baseline

| Finding | Status | Evidence |
|---|---|---|
| D1 modern tablet/mobile navigation does not open | VERIFIED | Isolated browser click left `aria-expanded=false` at 768px and 390px. |
| D2 legacy member header overlaps sidebar | VERIFIED | At 768px sidebar begins at x=0 and overlays the full-width header. |
| D3 legacy primary link text matches its background | VERIFIED | Computed foreground and background both rgb(61, 92, 235). |
| D4 member sign-in links have no destination | VERIFIED | Three `href="#signin"` anchors with no matching target. |
| D5 legacy public sign-in/join links have no destination | VERIFIED | Four `#signin`/`#join` anchors with no matching target. |
| D6 legacy Learn hash does not open Learn | VERIFIED | `/v1/#learn` rendered the dashboard. |
| D7 legacy tablet header overflows viewport | VERIFIED | At 768px document width was 806px. |
| D8 legacy root navigation makes header excessively tall | VERIFIED | `/v1/` header measured 783px high; nav 750px. |
| D9 production auth copy describes local test outbox | VERIFIED | Sign-in UI rendered local-only wording. |
| D10 legacy search opens prompt/alert stub | VERIFIED | Search click invoked the native prompt. |
| D11 unknown routes and missing public assets return SPA HTML 200 | VERIFIED | `/robots.txt`, `/sitemap.xml`, `/favicon.ico`, and unknown path returned 200 HTML. |
| D12 public pages reuse duplicate SVG gradient IDs | VERIFIED | Two `id=ml-logo` occurrences in one rendered public page. |

## Implementation and retest

| Criterion | Status | Evidence |
|---|---|---|
| Fix only reproduced launch defects | VERIFIED | Implemented changes correspond to D1–D12; browser checks cover menu, links/hash, layout, contrast, search, route responses and logo IDs. |
| Re-run `npm run build:frontend` | VERIFIED | Build passed after the latest UI/API change; Vite reports the existing 1.14 MB JS chunk warning. |
| Re-run `npm run test:v11` | VERIFIED | Full suite passed after Company profile and verified-company share/admin approval updates; local integration includes backup/restore and end-to-end HTTP journey. |
| Re-run `npm run test:v1:browser` | VERIFIED | Passed after the latest frontend/profile change; it authenticated two isolated local test users, checked all 35 protected routes, and verified Company profile and requisition persistence. |
| Retest the 12 defects in an isolated browser/local server | VERIFIED | `scripts/test-v1-browser.mjs` now checks the reproduced route, navigation, responsive, contrast, search, hash, icon and SVG defects on temporary local data. |
| `git diff --check` passes | VERIFIED | Exit 0 after final code edits; Git emitted only line-ending normalization warnings. |
| Final status compared with baseline | VERIFIED | Final status is clean on `codex/frontend-integration`; HEAD and origin both equal `17af0a3dc78f629655be434ded84b4d0096c731b`. All changes are committed and pushed. |
| Staging authentication and end-to-end account journeys | BLOCKED | Isolated Railway staging exists and has its own empty volume. Staging mail is explicitly off; no Resend API key or verified sender is available. |

## Final deployment and remaining blocker

| Check | Status | Evidence |
|---|---|---|
| Tested change committed and pushed | VERIFIED | `2c969cf` contains implementation; `17af0a3` records preview verification. Final local and origin HEAD match. |
| Isolated staging preview is reachable | VERIFIED | Railway deployment `4dea3979-dcef-4676-b116-1fd3ab1536c4` reported SUCCESS/RUNNING; public root returned HTTP 200. |
| Production was left untouched | VERIFIED | Explicit `railway up --environment staging --service meritlane`; no production deployment command was run. |
| Authenticated staging journeys | BLOCKED | Staging mail mode is `none`; deployment log says email is not configured. Need staging-only `RESEND_API_KEY` and `MERITLANE_MAIL_FROM` for a verified sender. |
| Full desktop/tablet/mobile Talent and Company visual journey | NOT VERIFIED | Local browser checks cover route/auth/persistence and public/mobile basics. Hosted authenticated journeys and full route-by-route viewport checks remain. |