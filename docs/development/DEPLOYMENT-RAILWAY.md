# MeritLane Production Deployment — Railway

**Current status:** **deployed live on Railway at `https://meritlane-production.up.railway.app`** (deployment `197f01a7-4d76-4e38-b0a4-7a6214ca4ed3`, status `SUCCESS`) with the `/data` volume attached. This redeploy includes the verified Community feature removal: live `/community` shows Page not found, public pages have no Community nav links/copy, and the legacy Member Portal has no Community feed/Discussions while Contributions/Progress remain. Public pages, health check, HTTPS/security headers, public API routes, honest missing-mail behavior, and existing Worker Feed source/tests were verified; the previous deployment `d7f3f087-7f92-4cd7-be66-a15713c7125f` is now `REMOVED`. **Live email delivery/sign-in and authenticated live workflows remain pending** because `RESEND_API_KEY` and `MERITLANE_MAIL_FROM` are not configured (deferred per owner instruction); authentication was not bypassed and no fake success is shown.

## Hosting choice

| Option | Compatibility with existing Node + SQLite + frontend | Decision |
|---|---|---|
| Existing ChatGPT Site Worker | Cannot run persistent `node:http`, native `node:sqlite`, filesystem volumes or child processes (documented in `docs/handover/D-deployment-infrastructure-guide.md`). | Rejected |
| Vercel / Netlify / Cloudflare Workers | Serverless/edge runtime does not provide durable local SQLite or a persistent filesystem for the existing server. Requires a rewrite. | Rejected |
| Fly.io / Render | Compatible with Docker + persistent disk, but requires provider account/token/CLI and Render disks are paid. | Viable alternative |
| **Railway** | Runs the existing Node 24 server in Docker, mounts a persistent volume at `/data` for SQLite/objects, injects secrets, health-checks `/healthz`, provides HTTPS public domain, and supports local working-tree deploys with the CLI. | **Chosen** |

The backend architecture is preserved: the same `src/v1/local-api.js` routes, SQLite schema/migrations, `sql-exercise` subprocess isolation, and seed modules run unchanged in production. Only deployment-required runtime configuration was added.

## Production changes implemented

- `scripts/local/server.mjs`
  - Binds `0.0.0.0:$PORT` when `NODE_ENV=production`; local mode remains loopback `127.0.0.1` only.
  - Validates same-origin mutations against the public HTTPS origin (`MERITLANE_PUBLIC_ORIGIN` / Railway forwarded headers).
  - Sets `Secure` session cookies over HTTPS (local HTTP keeps non-Secure local behavior), retains `HttpOnly; SameSite=Strict`.
  - Disables `LOCAL_TEST_MODE` in production and refuses to start if `LOCAL_TEST_MODE=true` is forced with `NODE_ENV=production`.
  - Adds `GET /healthz` (SQLite + frontend build readiness), HSTS in production, immutable caching for hashed `/assets/*`, request timeouts, production auth-request rate limit, `SIGTERM` graceful shutdown, and structured startup logging without secrets.
  - Uses persistent data directory from `MERITLANE_DATA_DIR` (default `/data` in Docker) for `application.sqlite` and private recording objects.
- `scripts/local/mailer.mjs`
  - Local mode keeps the private file outbox (`local-data/mail` / temp dir).
  - Production supports Resend HTTP email delivery (`RESEND_API_KEY`, `MERITLANE_MAIL_FROM`). Verification codes and membership invitations are sent in the email; tokens are never returned to the browser.
  - Production refuses the local file adapter. If no mail provider is configured, the server still starts and serves the website/health endpoint, while sign-in/invitation requests return `Email delivery adapter unavailable` honestly.
- `src/v1/local-api.js`
  - Session cookie adds `Secure` when the request URL is HTTPS; all routes and auth behavior otherwise unchanged.
- `src/v1/frontend/src/App.tsx`, `live.ts`, `companyRoutes.ts`
  - Authentication copy is delivery-aware: production shows "Verification email sent. Check your inbox for the one-time code."; local outbox wording only appears for local file delivery.
- `Dockerfile`, `docker-entrypoint.sh`, `.dockerignore`, `railway.json`, `.env.example`
  - Multi-stage Node 24 image builds the React/Vite frontend and runs the existing server as non-root user `node` after fixing persistent volume ownership.
  - Railway config: Dockerfile builder, `/healthz` healthcheck, required mount path `/data`, restart on failure.
- `scripts/test-deployment.mjs` + `npm run test:deployment`
  - Production-mode integration test using a local Resend-compatible mock endpoint.

## Environment variables for Railway

Set these on the Railway service (never commit real values):

| Variable | Required | Value / purpose |
|---|---|---|
| `NODE_ENV` | yes (Dockerfile sets it) | `production` |
| `PORT` | Railway injects | Server listens on it; Dockerfile default `8080` |
| `MERITLANE_DATA_DIR` | yes (Dockerfile sets it) | `/data` (matches Railway volume mount) |
| `MERITLANE_PUBLIC_ORIGIN` | yes | `https://<railway-domain>` — canonical origin for CSRF/origin checks and email links |
| `RESEND_API_KEY` | pending (required for live sign-in) | Resend API key — **not set yet**; sign-in/invitation requests fail honestly until configured |
| `MERITLANE_MAIL_FROM` | pending (required for live sign-in) | Verified sender, e.g. `MeritLane <onboarding@resend.dev>` (test sender only delivers to the Resend account owner's email) — **not set yet** |
| `MERITLANE_MAIL_MODE` | optional | `resend` (auto-detected when `RESEND_API_KEY` is present) |
| `MERITLANE_CREDENTIAL_MASTER_KEY` | optional | 64 hex chars (32 bytes) for AI BYOK key encryption; not needed for sign-in/hiring |
| `MERITLANE_ALLOWED_HOSTS` | optional | Comma-separated host allowlist; defaults to the `MERITLANE_PUBLIC_ORIGIN` host |
| `MERITLANE_AUTH_RATE_LIMIT` | optional | Per-IP verification requests per 15 minutes; default `20` |

Do **not** set `LOCAL_TEST_MODE=true` in production. Do not configure the local file mail adapter in production.

## Verified locally in this session

- `node --check scripts/local/server.mjs scripts/local/mailer.mjs scripts/test-deployment.mjs src/v1/local-api.js` — passed.
- `npx tsc -p src/v1/frontend/tsconfig.json --noEmit` — exit 0.
- `npm run build:frontend` — exit 0; built `dist/frontend` assets.
- `npm run test:deployment` — PASS: production health, SPA/direct routes, CSP/HSTS, `Secure` cookie, foreign-origin rejection, Resend email transport (mock), learning→work→profile→organisation→consented share→discovery→introduction→requisition→pipeline workflow, and SQLite/session persistence across server restart.
- `npm run test:v11` — all 14 suites PASS after changes.
- `npm run test:v1:browser` — PASS.
- `node scripts/test-homepage-browser.mjs` — PASS.
- `docker build -t meritlane:local .` — exit 0 (Node 24 image, frontend build, non-root runtime, gosu volume ownership).
- Docker container smoke (no mail env): `/healthz` 200 `{"ok":true,"database":"ok","frontend":"built"}`, `/` and direct `/company/pipeline` returned SPA HTML with CSP/HSTS, `/v1/api/auth/request` returned honest 400 `Email delivery adapter unavailable`, `/data` SQLite files created and owned by `node:node`. Container network reached `https://api.resend.com`.

## Railway deployment — completed

Live deployment metadata:

| Item | Value |
|---|---|
| Public URL | `https://meritlane-production.up.railway.app` |
| Railway project | `meritlane` — `6977a91c-17b4-436d-9084-850682eb52bc` |
| Railway service | `meritlane` — `b3782324-cef9-4dd4-8f76-5f11e2c9d21c` |
| Environment | `production` — `0894b782-5346-4a76-9f5e-59d664de1e61` |
| Volume | `meritlane-volume` — `901e4818-1ebf-47a9-8864-395c9da43986`, mount `/data`, 500 MB, `Ready` |
| Deployment | `197f01a7-4d76-4e38-b0a4-7a6214ca4ed3` — `SUCCESS` (Railway `plan: trial`); previous `d7f3f087-7f92-4cd7-be66-a15713c7125f` now `REMOVED` |
| Source state | Branch `codex/frontend-integration`, HEAD `b0a3cd4`, uncommitted dirty working tree including verified Community removal changes |
| Configured env | `MERITLANE_PUBLIC_ORIGIN=https://meritlane-production.up.railway.app` only (plus Railway built-ins); mail unset; `LOCAL_TEST_MODE` absent |
| Image | `node:24-bookworm-slim` multi-stage build; frontend assets `index-BL1UUqFa.js` / `index-dhxffKEH.css`; image digest `sha256:0ec02fd2d0ea19699c2be9eaeed49fe3259a721583faeb4c3fc5d33f1218fabd` |

Commands actually used (run from repo root):

```powershell
npx --yes @railway/cli@5.91.2 login --browserless   # device flow approved by owner as Vasanth Sundar
npx --yes @railway/cli@5.91.2 init --name meritlane --json
npx --yes @railway/cli@5.91.2 add --service meritlane --json
npx --yes @railway/cli@5.91.2 service link meritlane
npx --yes @railway/cli@5.91.2 domain --service meritlane --json   # https://meritlane-production.up.railway.app
npx --yes @railway/cli@5.91.2 volume add --mount-path /data --json  # volume add has no --service flag in CLI 5.91.2
npx --yes @railway/cli@5.91.2 variable set "MERITLANE_PUBLIC_ORIGIN=https://meritlane-production.up.railway.app" --service meritlane --skip-deploys
npx --yes @railway/cli@5.91.2 up --service meritlane --ci
npx --yes @railway/cli@5.91.2 deployment list --service meritlane --json
npx --yes @railway/cli@5.91.2 logs --service meritlane
npx --yes @railway/cli@5.91.2 restart --service meritlane --yes --json
```

Notes:
- First `railway up` failed Railway Dockerfile validation: `docker VOLUME at Line 34 is not supported, use Railway Volumes`. Removed `VOLUME ["/data"]` from `Dockerfile` (Railway volume is attached at `/data`); second deploy succeeded.
- Railway CLI 5.91.2 warns that `railway.json` config-as-code is deprecated (existing files keep working until 2027-01-01); it is still applied for builder/healthcheck/restart settings.

### Community-removal redeploy (2026-12-24)

- Command: `npx --yes @railway/cli@5.91.2 up --service meritlane --ci` → exit 0; deployment `197f01a7-4d76-4e38-b0a4-7a6214ca4ed3` status `SUCCESS`.
- Pre-deploy checks passed: `npx tsc -p src/v1/frontend/tsconfig.json --noEmit`, `npm run build:frontend`, `npm run test:deployment`, `node scripts/test-homepage-browser.mjs`, and generated Worker `node scripts/test-worker.mjs` (including Feed checks).
- Live verification passed: `/healthz` 200; live assets `index-BL1UUqFa.js` / `index-dhxffKEH.css` contain no Community references; `/community` renders `Page not found`; `/`, `/how-it-works`, `/talent`, `/companies`, `/about`, `/get-started` render with no `/community` links or Community copy; `/v1/member.html` has no Community feed/Discussions and retains My Contributions/My Progress; live auth gate shows honest `Email delivery adapter unavailable` alert; no uncaught page errors.
- Existing Worker Feed files (`src/backend.js`, `src/index.html`, `scripts/test-worker.mjs`, `scripts/generate-worker.mjs`, `src/feed-posts.json`) are unchanged; Worker tests including universal Feed composer/publish/retract pass.
- Checklist: `docs/development/agent-checklists/community-removal-redeploy.md`.

## Live Railway verification completed

- `GET /healthz` → 200 `{"ok":true,"database":"ok","frontend":"built"}` before and after restart; `railway restart` exit 0.
- `GET /`, `/company/pipeline`, `/learn`, `/practice`, `/labs`, `/tools`, `/companies`, `/hiring` → 200 with CSP, HSTS (`max-age=31536000; includeSubDomains`), nosniff, no-referrer headers. Legacy `/v1/` → 200.
- Public API: `/v1/api/learn`, `/v1/api/tools`, `/v1/api/practice`, `/v1/api/labs`, `/v1/api/assess`, `/v1/api/ai/estimate` → 200. `/v1/api/auth/me` → 200 `{"user":null}`. `/v1/api/work` unauthenticated → 401 `Authentication required`.
- Same-origin `POST /v1/api/auth/request` → 400 `{"error":"Email delivery adapter unavailable"}`; foreign-origin POST → 403 `{"error":"Origin rejected"}`.
- Live Playwright check: homepage title `MeritLane — Talent, Proven.` and rendered content; `/company/pipeline` auth gate shows honest `Email delivery adapter unavailable` alert on request and no fake success; no page errors or console errors on load (only expected HTTP 400 network log).
- Post-restart logs: `Mounting volume on: ...`, `Production server listening on 0.0.0.0:8080 (data: /data, mail: not configured)`, email-not-configured warning.

## Enabling live email sign-in later (pending owner credentials)

1. Create/verify Resend sender (e.g. `onboarding@resend.dev` for owner-only test delivery or a verified domain sender) and obtain `RESEND_API_KEY`.
2. Set service variables and redeploy:
   ```powershell
   npx --yes @railway/cli@5.91.2 variable set MERITLANE_MAIL_MODE=resend MERITLANE_MAIL_FROM="MeritLane <sender>" --service meritlane --skip-deploys
   # Read the key from owner-provided secure storage and pipe it via stdin without echoing it:
   npx --yes @railway/cli@5.91.2 variable set RESEND_API_KEY --stdin --service meritlane --skip-deploys
   npx --yes @railway/cli@5.91.2 up --service meritlane --ci
   ```
3. Verify sign-in email delivery, `Secure` session cookie, authenticated talent/company workflows, and SQLite write persistence across `railway restart`. Do not bypass auth or set `LOCAL_TEST_MODE=true` in production.

## Rollback and data safety

- The live Railway `/data` volume (`meritlane-volume`) is now the only persistent application data store and contains the production SQLite database created by the running service.
- Roll back code by redeploying the previous Railway deployment (`railway redeploy` / dashboard rollback) without deleting the volume.
- Do not delete or recreate the `/data` volume during rollback; SQLite migrations are additive (`migrations/`) and schema changes should be reviewed before rollback.
- If a future deployment fails before verification, remove only the service/domain created for that change; do not alter unrelated projects, the live volume, or the historical ChatGPT Site.
- Backups: SQLite WAL mode files remain on `/data`; copy `/data/application.sqlite` and `/data/objects` while the service is stopped (or via a consistent backup procedure) before major changes.
- To remove this deployment entirely (destructive; owner approval required): delete the Railway service and then the `meritlane-volume` volume, and remove the `meritlane` project only if no other services use it.

## Known non-deployment blockers preserved honestly

- No AI provider is approved/configured for production; simulation/speech and qualitative evaluation remain unavailable/pending unless the owner completes provider approval and credentials.
- Company formal assessment live publication remains disabled by existing policy (`enableLocalTest` requires `LOCAL_TEST_MODE`; no hosted publication workflow exists). Existing requisition/pipeline/hiring workflow works; do not bypass the gate by enabling local test mode in production.
- No paid services were purchased; Railway account and Resend account are free-tier/owner-created. No inference billing is activated.
