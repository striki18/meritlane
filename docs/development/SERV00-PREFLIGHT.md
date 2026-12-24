# Serv00 isolated qualification

Status is BLOCKED pending approval. No candidate data, public registrations, DNS changes, paid add-ons or existing service credentials. Use a separate private staging origin. Stop if cost, data protection or provider rules cannot be met.

## Before starting the service

1. Confirm the free account permits the application, child processes, a long-running Node service, private storage and the planned test traffic. Record actual memory, thread, process, disk and inactivity limits. Do not run saturation tests on shared hosting without permission.
2. Build the reviewed revision in a clean checkout with Node 24 and locked dependencies. Run npm run build:frontend, node scripts/test-brevo.mjs and npm run test:v11 locally with MERITLANE_MAIL_MODE=local-file and no inherited data paths. Transfer the built frontend, server, runtime sources, migrations and required runtime dependencies outside the web root. Never copy local-data or development secrets.
3. On the host run node scripts/local/host-preflight.mjs /absolute/private/test-volume with an existing writable parent. This creates and removes only its own temporary directory. Record exit status and runtime. It checks WAL, a separate process reopening synthetic rows and bytes, a worker thread, an isolated SELECT, a disposable SQLite restore and damaged or missing object detection. It does not measure process ceilings or prove persistence across host restarts.
4. Restrict ingress to testers. Require TLS and a reverse proxy that replaces client forwarding headers. Configure NODE_ENV=production, LOCAL_TEST_MODE=false, PORT, MERITLANE_PUBLIC_ORIGIN (canonical HTTPS origin), MERITLANE_DATA_DIR (fresh private persistent directory), MERITLANE_MAIL_MODE=none. Keep AI off. Start node scripts/local/server.mjs under the supported supervisor. Check /readyz and /healthz, verify no direct public data directory or port access. If private ingress cannot be enforced, stop before enabling mail.

## Mail and persistence

Use a dedicated free Brevo account with verified sender and authenticated sending domain. Store BREVO_API_KEY only in the host secret store. Set MERITLANE_MAIL_FROM and switch MERITLANE_MAIL_MODE to brevo. Never log keys, codes, session cookies or share URLs. Verify actual delivery to a controlled address, one successful sign-in, replay denial, expiry and logout. Confirm outbound HTTPS, quota headroom and no automatic paid upgrade. No unrestricted registration.

Use synthetic Talent and Company identities. Follow the browser suite through learning, practice grading, private work, sharing, editing and revocation. Test actual upload and authorized playback. Restart the service and repeat reads. Check background work, concurrent SQL children, thread usage, memory and latency under permitted incremental load. Target 20 to 50 concurrent users with 5000 synthetic registrations only where permitted.

## Restore and rollback

Pause writers. Back up SQLite using the SQLite backup API and copy the matching objects directory while writes remain stopped. Encrypt and verify a separate off-host copy. Preserve required secrets separately. Restore into a new isolated private directory, never over the source. Run with MERITLANE_RECOVERY_DRILL=1 before accepting requests. Check counts, file hashes, authorized playback and owner access. A snapshot predating revocation can restore an old token. Keep access closed and invalidate restored sessions and share links before reopening, unless current revocations have been reconciled. The temporary drill retains no backup.

On failure stop the isolated instance, revoke test credentials and retain sanitized results. No cutover. Never point the test instance at existing infrastructure.
