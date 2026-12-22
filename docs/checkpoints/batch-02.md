# Batch 02 — relational identity foundation (partial development checkpoint)

This is not a completed Batch 2 or launch-ready application. It is deliberately not merged into main. The stable v11 runtime retains the Batch 1 changes; the new relational modules have not been connected to browser routes or the live hosted datastore.

## Delivered independent development work

- `migrations/0001_identity_foundation.sql`: application-only tables, constraints and indexes for users, guest records, identity links, verification/recovery tokens, session lifecycle, organizations, memberships, role permissions, invitations, consent, append-only audit, notifications/preferences, outbox, privacy request tracking, artifact ownership and per-record v11 import reconciliation.
- `src/v1/db.js`: prepared queries, transactional batch helper, strict distinct application binding check.
- `src/v1/identity-foundation.js`: hashed one-time verification/recovery tokens, durable session creation/revocation/rotation, guest linking and hash-bound idempotent legacy workspace import. The R2 import helper reads only the validated guest workspace object. The v11 import table preserves individual source records and hashes, but remains a reconciliation stage, not the complete authoritative domain model.
- `src/v1/organization-foundation.js`: organization creation, membership permission checks, verified-org commercial gate (live actions always disabled), email-bound expiring/revocable invites, member access revocation, audit events.
- `src/v1/operations-foundation.js`: idempotent durable notification and outbox entry, consent and privacy request records; no fake external delivery or completed export/deletion status.
- `docs/architecture-decisions/0001-database-boundary.md`: D1 versus PostgreSQL comparison, conditional D1-compatible application foundation, isolation requirement, documented provisioning blocker.

## Verified

`node scripts/test-identity-foundation.mjs`: passed using actual local on-disk SQLite and separately allocated in-memory SQL exercise DB, with a D1-shaped local transaction adapter. Tested repeatable migration, one-time tokens, guest imported exactly once and transferred only to consenting account, cross-account private read denial, two-org membership isolation, role scopes, invite expiry/revocation/replay, session rotation/recovery/revocation, durable idempotent notification, consent/privacy request, append-only audit and actual SQLite backup/restore. No real email, hosted transaction, hosted network/service isolation, provider health or browser signup was tested.

## Genuine blockers and remaining implementation

1. Managed Sites presently documents one D1 binding, already used for candidate SQL. Do not place application tables there. To integrate and validate the required runtime, provision an independent staging application datastore and an isolated SQL execution service/binding with no app credential or shared connection, and supply the corresponding development configuration. No production resource changes authorized. The local distinct-binding check is not a proof of deployment isolation.
2. Secure trusted ingress is required for the signed identity contract in Batch 1, or the new first-party session middleware must be integrated before relying on account access. The actual Sites edge spoof test is not performed. A configured sandbox email delivery adapter is necessary to operate verification/recovery/invitation across devices. Token delivery is server-only by design, not a browser-exposed fake login.
3. Pending engineering: wire first-party auth and organizations to actual APIs and screens; add encrypted mail delivery jobs, retry/dead-letter delivery, session cookies and resource authorization; enforce tenant checks transactionally; private signed artifact routes and lifecycle; full normalized domain import and authoritative read/write migration from legacy R2; reconcile guest identity, private share/recording/trial/credential data without duplication; prove restore/restart in staging.
4. Batch 3 formal variants must be authored and stored in a private service outside the intentionally public GitHub repository. Human-reviewed calibration data is required. Batch 9 requires sandbox payment provider configuration and qualified legal/operational review. None of these were invented or treated as completed.

Later batches are not implementation-ready until their required preceding acceptance gates pass. No live Site, production manifest, secrets, DNS, payment, campaign or data modified.
