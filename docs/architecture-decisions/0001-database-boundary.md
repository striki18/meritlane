# ADR 0001 — application database and SQL exercise isolation

Status: provisional local foundation; hosted provisioning unresolved. The owner specification requires physical isolation. The existing Sites manifest documents a single D1 binding (`DB`) used by synthetic exercises. It does not document a second D1 binding or an isolated worker credential. Do not apply application migrations to `DB`, and do not edit the production manifest/bindings.

| Criterion | D1 (SQLite) | PostgreSQL over HTTP |
|---|---|---|
| Worker fit | Native binding, existing SQL dialect, no TCP | Requires separately provisioned service, credentials, HTTP adapter |
| Transactions | Ordered `batch()` prepared statements commit together; no interactive transaction control from Worker binding | Richer transaction/isolation features; HTTP providers may restrict interactive transactions |
| Migration/relational constraints | Ordered SQLite migrations, unique keys and foreign keys | Mature constraint/index/transaction tooling |
| Ops/recovery | Native D1 Time Travel exists; staging restore still must be verified | Provider-dependent regional latency, backups, cost and ops |
| Current hosting | One documented application binding; existing exercise binding must not be reused | External host required; no provider or connection authorized/configured |

Choose D1-compatible transactional foundation for local development, with a distinct `APP_DB` binding and independent SQL exercise service, **conditional on separate staging provisioning**. If the managed platform cannot provide the separate service/binding, the specification-preserving alternative is a separately authorized application DB service reachable over HTTPS and an isolated exercise service. The decision is not permission to spend money, use the production D1, or migrate live data. A production deploy is prohibited until physical isolation, secure ingress, mail delivery, restore and end-to-end verification pass.

Evidence references: https://developers.cloudflare.com/d1/sql-api/sql-statements/ (batch transactions); https://developers.cloudflare.com/d1/reference/time-travel/ (provider restore); https://neon.com/docs/serverless/serverless-driver (HTTP versus interactive transaction support); current Sites storage capability contract inspected 22 December 2026.

`migrations/0001_identity_foundation.sql` is application-only. Existing R2 data is retained. `v11_import_records` is a non-authoritative, per-item reconciliation staging table; it does not pretend that the legacy Worker already uses transactional identity or domain storage. Never attach application DB credentials to a candidate SQL process.
