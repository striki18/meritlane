# Batch 01 — stabilization and safety (development checkpoint)

Base: `4e70558e36fc847e4165cb921b112353c90a5be5` (`v11-baseline`). Branch: `codex/batch-01-stabilization`. No hosted deployment, production data migration, real company action or payout.

## Scope and verification

- `src/attempt-integrity.js`, `src/backend.js`: immutable canonical case/fixture/call-rubric snapshots, SHA-256 receipt, exact selected call/evidence snapshot, frozen integrity, evaluator pinning, explicit pending/failed/evaluated states, duplicate retry behavior. Legacy pending attempts capture saved evidence on retry with an explicit legacy marker; historical snapshots cannot be retroactively proven. Existing assessed records are not rescored.
- Calls: timestamped turn IDs, parent and individual deadlines, frozen evaluation evidence, bounded inflight evaluation, explicit expiry. Existing two-call assignment is preserved until specified Batch 3 changes it.
- `src/audio-validation.js`: validates container bytes/codec metadata/size/duration for audio-only WebM Opus, Ogg Opus, MP4 AAC/Opus; opaque identifier and hash, immutable upload, owner-only retrieval and access event. Full codec decoding, malware scanning, voice authenticity and supported-browser verification remain staging gates. Invalid/unrecognized legacy clips are retained but fail closed on retrieval.
- `src/index.html`: immutable submission receipt and read-only pending view, retry, close expired call, commercial disabled notice. Existing pages, 62 cases/workbenches, six tracks, 88 tools, all daily/weekly games and achievement features retained.
- Server-side identity: an arbitrary `oai-authenticated-user-id` is rejected unless its timestamp/method/URL HMAC is verified by the configured trusted ingress. This is a standalone development contract; the current Sites managed ingress documents identity headers but does not document this HMAC contract. **Do not deploy this build to existing hosting** until its ingress strips spoofed headers and a verified adapter is available or the durable account path supersedes it. No live ingress spoof test was performed.
- Commercial mutations disabled by default; existing manual test workflow is enabled only in explicit development test mode. Guest request limits and HTTP CSP/owner-scoped recording headers added; edge bot controls and production rate limits remain future gates.

## Commands and results (Node 24, local SQLite, in-memory R2 model, mocked AI)

- `node scripts/generate-worker.mjs` — passed.
- `node scripts/test-stabilization.mjs` — 2 test groups passed; actual synthetic files encoded via FFmpeg in WebM, Ogg, MP4; disguised text rejected; deadline, ownership, spoof, immutable receipt and failure retry tests passed.
- `node scripts/test-worker.mjs` — all 9 baseline regression groups passed, using signed test identity fixtures and explicit development commercial flag.
- `bash scripts/build.sh && node scripts/validate-artifact.mjs` — passed.
- `git diff --check` — passed.

## Remaining verification

No real provider, browser microphone, hosted edge, live R2 or D1 request was tested. Identity and provider live verification require staging credentials and a supported ingress. The pending/failed snapshots now contain only candidate-visible receipt fields in API responses; evaluator-only case/fixture contents are not returned. Public v11 source already contains historical practice answers; formal bank must remain external/private in Batch 3. Cross-object deletion/revocation is still a recoverable R2 concern, to be replaced by the transaction/outbox foundation in Batch 2.
