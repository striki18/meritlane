# Deploy and operate V1.1 safely (not deployed)
## Verified current state
Existing URL https://meritlane.vasanth-ss-1400.chatgpt.site/ still has successfully published Site version 11 (saved rollback version and archive). No Site modification, configuration mutation, data copy or redeployment in this handover. Site publication status was checked; no V1.1 hosted feature/functionality test was possible. Existing Site's version is not the local development branch. Snapshot and test legacy state before any future cutover.

## Runtime compatibility
Managed ChatGPT Sites supports static delivery or a Cloudflare Worker default fetch handler, outbound HTTP, D1 binding DB, R2 binding BUCKET, and schema migrations through the supported mechanism. Worker isolate has bounded memory; it does not run a persistent arbitrary Node HTTP server, local disk, native node:sqlite process or child processes. Existing Sites manifest uses DB for legacy exercise data and BUCKET for state; do not reuse these for application data. No separately provisioned APP_DB is evidenced; src/v1/db.js explicitly refuses using DB as APP_DB. Current server uses node:http, fs, node:sqlite, subprocess SQL runner and FFmpeg inspection. It also refuses non-loopback Host headers. npm run build intentionally fails closed; bash scripts/build.sh --legacy-archive only generates historical artifacts, not V1.1. Hence publishing the archive or just HTML would misrepresent a working deployment.

## Least disruptive target retaining the existing URL
With owner's future approval, stage an independently hosted Node 24 HTTPS service with persistent encrypted app database/volume, scoped private objects and isolated candidate SQL execution. Development server is NOT a public production server. Implement a production adapter with request-size/time/rate limits, trusted authenticated ingress, correct verified origin/session/CSRF policy, secure cookies, TLS, secret vault, access logs redacted, worker/outbox and backups. Keep current ChatGPT Site Worker as front door: preserve original routes and objects; route staged /v1 and /v1/api/* to securely authorized HTTPS backend. Serve matching UI/JS through same origin. Do not forward arbitrary cookie/header/path data or allow direct untrusted backend requests. Test a separate staging deployment before routing the existing URL. Whether platform permits this exact proxy config and custom binding must be verified with a non-production staging project; no assumption of arbitrary multiple D1 bindings. Alternative Worker-native adapter requires independent APP_DB and separate external isolated SQL execution, plus reworking Node/FFmpeg dependencies. Avoid this rewrite unless master permits and owner approves. External host, identity/email, private objects, secure SQL sandbox and queues are genuine dependencies; no purchase made.

## Current local configuration (not live production)
| Setting/binding | Current behavior / production requirement |
|---|---|
| PORT | 8788 default; loopback only |
| MERITLANE_LOCAL_DATA | local-data, ignored; persistent application.sqlite, mail, objects; fresh temp directory for tests |
| MERITLANE_CREDENTIAL_MASTER_KEY | optional 64 hex chars (32 bytes AES-GCM); secret injection; absent = refuse credential encryption; never commit, print or place in frontend |
| APP_DB | explicit env injection via SQLite adapter; independent application DB, bound queries + transactions; production needs durable independently provisioned relational storage |
| DB | legacy exercise only; never APP_DB |
| SQL.run | local disposable subprocess fixtures; production separate resource-limited runner, no network/files/application credentials |
| OBJECTS | local mode-restricted object storage under local-data/objects, recording keys validated; production private durable storage and scoped playback with consent/retention |
| MAILER | local-file-test-adapter writes ignored mail; no real email. Production real verified sender, scoped one-use links and durable retry/outbox |
| AI_ADAPTERS | provider transport interface; explicit approval, no default live account |
| AI_ACCOUNT_VERIFIER | verified commercial free/no-charge account required; no production verifier configured |
| authorizeFormalAttempt | injected permission gate; formal invitation and fixed calibrated official configuration |
| LOCAL_TEST_MODE | true only in local runtime; do not configure production to bypass live requirements |
| MERITLANE_CHROMIUM | optional actual Chromium executable for test:v1:browser |

The master controls real authentication/identity configuration, verification and provider requirements. There is no verified Google/OAuth or real transactional mail configuration in current hosted V1.1. Provider keys and encryption secrets stay server-side; per-user BYOK stored encrypted only with approved accounts; no paid use, automatic paid fallback, billing or subscriptions. Pilot first measures tokens, model and calls with approved free provider; use `node scripts/local/estimate-ai.mjs` for estimator only, not verified charges. Calibrate official evaluator separately; do not mark pending results official.

## Local build and staged release checklist
```sh
node --version # 24+
npm run test:v11
npm run test:v1:browser # needs Playwright Chromium
npm run dev:v1 # local-only
```
No working production build/deploy command exists for V1.1; do not invent one. On provisioned staging, implement and document reproducible build/deploy command, pin exact Git tree and SHA in deployment metadata, verify fresh schema and upgrades, migrate on cloned backup with counts/hashes, validate persistent data across process restart, sign-in/recovery and role denial, cross-session workflow, recording consent, isolation of SQL environment, provider denial and official gate. Test actual frontend/mobile, database backups/restore, ops monitoring, private storage/crypto rotation, latency/load and failure handling.

## Rollback and data safety
- Preserve existing saved Site v11 and deployment metadata. Do not create a new deployment unless qualified. Before future changes, export authorized legacy backups and verify restore in a staging environment. Use Site saved version restore/publish according to supported UI as code rollback; code rollback does not undo DB migration or state.
- Record remote development SHA/tree, previous Site version, backend release artifact hash and schema revision. Use additive backward-compatible migrations and tested downgrade/restore path. Keep prior backend version and database snapshot; restore only with explicit authorization and data-loss reconciliation. Never overwrite original state with a test DB.
- If new /v1 integration fails, remove only new route to restore previous front door after authorization; detach backend safely, preserve user data. No DNS/custom-domain change required if same-origin proxy works. No paid service ordered or live verification performed.
