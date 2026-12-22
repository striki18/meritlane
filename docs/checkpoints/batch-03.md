# Batch 3 — local assessment engine checkpoint (partial)
Scope: versioned templates/scenarios/rubrics/fixtures; locked attempts; mandatory calls; explicit evidence/uncertainty; isolated objective evaluation; review records; local development API.
 
Implemented and locally tested:
- Dedicated application SQLite adapter and forward migrations; read-only candidate SQL in a bounded restricted subprocess with its own in-memory database and authorizer. No application connection or path is passed to the child. This is a local test architecture, not a claim of hardened production sandbox deployment.
- Immutable assessment versions, attempt snapshots, submissions and results; owner/visibility checks; server-side attempt and call deadlines; six-to-eight candidate turns; SDR three/four distinct mandatory persona IDs, no retry substitution; individual retry record.
- Numeric/exact and isolated SQL checks using two fixtures; separate capability, outcome and integrity records; qualitative provider contract and evidence identifiers, uncertain results go to review. Appeals preserve original results.
- Local HTTP API and browser assessment screen; email verification uses an explicitly labelled local file test adapter. Separate server-side buyer and evaluator interfaces, OpenAI-compatible NVIDIA chat adapter (not live verified).
 
Not complete: formal private bank content for all tracks, validated level-specific competency rubrics and threshold calibration, human rescore revisions/results, complete evaluation provenance and analytics, audio/transcript recording integration into V2, real adaptive voice, formal invitations, grading-job retry/recovery, full accessible UI and legacy migration. Local buyer/evaluator tests use explicit test adapters, not live AI. Outcome is explicitly unobserved pending a reliable commercial outcome evaluator. No percentile or employment claim. Existing v11 remains intact.
 
Run: `node scripts/test-assessment-engine.mjs`, `node scripts/test-local-api.mjs`, `node scripts/test-identity-foundation.mjs`. Local development only: `node scripts/local/server.mjs`, loopback 8788, data under ignored local-data/; provide private JSON through `node scripts/local/import-assessment-bank.mjs /private/bank.json`. Do not publish private bank or test outbox. No deployment.
