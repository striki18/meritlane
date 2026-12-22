# MeritLane — Talent, proven.

V1.1 development branch. **Not deployed.** Original main and v11-baseline retain the historical implementation. Only SDR and GTM Engineering are active in the new local application. No candidate fees, paid inference, paid fallback, lead marketplace or production changes.

## Run the actual local frontend and API

Use Node.js 24+ with built-in SQLite. On Windows PowerShell, run npm run dev:v1 and open http://127.0.0.1:8788/v1/. Local verification email tokens are written to ignored local-data/mail. The application database is local-data/application.sqlite; microphone objects are under local-data/objects. No real mail or AI is sent. The local server deliberately binds to loopback only. Use MERITLANE_LOCAL_DATA to choose separate development storage. Do not commit it.

Run npm run test:v11 for local service/HTTP verification, npm run test:v1:browser for browser verification (requires working Playwright Chromium), and node scripts/local/estimate-ai.mjs for the AI usage planner.

The local AI Gateway requires proof of permitted free commercial BYOK, a verified zero-charge account, server encryption secret and a configured adapter; all providers start unapproved. Official evaluation requires an explicitly calibrated configuration. A model is not chosen by this repository. The original public practice catalog is **not** an official private question bank. Import trusted private draft contracts from outside the repo only via node scripts/local/import-assessment-bank.mjs /private/bank.json.

## Source layout and boundaries

- src/v1/public/: active local Talent, Company, admin and assessment UI
- src/v1/local-api.js: authenticated same-origin loopback API
- src/v1/: relational service modules and AI Gateway
- migrations/: transactional application schema; fresh V1.1 installs exclude removed marketplace schema
- scripts/local/sql-exercise*.mjs: restricted disposable SQL exercise subprocess, never receives the application DB
- src/catalog.json, src/index.html, src/backend.js: preserved historical catalog (62 cases/workbenches), frontend and Worker. Historical code is NOT the active V1.1 runtime. Archive Worker generation is not a production release.
- docs/checkpoints/: engineering checkpoints, not launch certification.

Do not run the archived deployment flow against production. npm run build fails closed; only bash scripts/build.sh --legacy-archive explicitly regenerates historical artifacts. The application requires separate hosted identity, database, object storage, security, queue, provider, billing and deployment verification before production.

## Continuation handover

Read [the final V1.1 handover](docs/handover/A-final-implementation-status.md), [remaining batches](docs/handover/B-remaining-work-master-plan.md), [Cline continuation](docs/handover/C-cline-nemotron-continuation.md), [deployment guide](docs/handover/D-deployment-infrastructure-guide.md) and [692-ID ledger](docs/handover/E-requirements-traceability.md). Keep the private master specification and pilot bank outside the public repository.
