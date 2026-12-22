# Meritlane — hosted professional assessment workspace

The public GitHub repository is the development source of truth. `v11-baseline` is the verified historical starting point. This branch is a local development checkpoint; do not deploy the existing live Site or modify production storage/settings without explicit owner authorization. Historical deployment notes below describe prior versions, not verification of current live capabilities.

## Source layout

- `src/index.html`: existing Meritlane frontend, including 62 scenarios across six tracks and two fictional employer-inspired cases.
- `src/catalog.json`: private server-side catalog, public presentation data, fictional SQLite fixtures and deterministic reference queries. Never serve the complete private catalog to the browser.
- `src/backend.js`: Cloudflare Worker API, NVIDIA inference, evidence-linked scoring, owner-scoped persistent records and SQL fixture execution.
- `scripts/generate-worker.mjs`: bundles the frontend and backend into the Worker ESM entry.
- `worker/index.js`: generated single-file Worker.
- `.openai/hosting.json`: permanent site identity, R2 storage, D1 SQL exercise binding.

## Build

```sh
node scripts/generate-worker.mjs
bash scripts/build.sh
node scripts/validate-artifact.mjs
node scripts/test-worker.mjs
```

## AI credentials

Set the hosted NVIDIA_API_KEY secret through Sites runtime environment configuration, or use the in-app browser-session connection. The in-app key is kept only in memory and transmitted over HTTPS in a same-origin request header, not persisted in the workspace or source. NVIDIA_LLM_MODEL can override the default model. The public pilot accepts guest identities. The development stabilization branch requires a verified signed ingress for platform identity headers; never trust client-supplied identity. See `docs/checkpoints/batch-01.md` before staging or deployment. Calls use browser speech recognition and synthesis; AI prospect replies and evaluation are generated via NVIDIA Nemotron. No mock evidence or score is served. Browser recognition support varies.

## Data

Private workspaces use guest or verified-platform identities and R2 conditional writes. The future transactional application DB must remain separate from the SQL exercise environment. D1 contains no private records and executes only bounded read-only queries against embedded fictional fixtures. Attempts can be deleted including linked calls.

This is a prototype for professional practice, not a calibrated certification or production recruitment service. Real API availability and voice recognition still need live user testing. Scenarios and company prospect accounts are fictional, independent demonstrations.

## Hiring post feed and standards research

`src/feed-posts.json` is the publisher-reviewed public feed; publish only direct
LinkedIn post URLs, actual publication timestamps, attribution, short original
summaries, and explicitly stated work location/eligibility. No profiles, job
boards, invented posts, or older fallback. The Worker enforces a 14-day window
and at most five items. User-saved posts are private and self-reviewed. No live
LinkedIn API/scraper is configured. For future publisher curation, use the same
fields as the authenticated feed/post endpoint (`scope` set to "public").

December 2026 standards research: three user-supplied practitioner exports were
used as research, not redistributed as a feed or treated as representative
market data. Examples informing prompt/rubric refinements:
- Rahul Wadhwa, December 16: automated call screeners.
  https://www.linkedin.com/posts/raahuulmwadhwa_prospeo-find-verified-emails-phone-numbers-activity-7538894489906536448-w8JN
- Eric Nowoslawski, December 16: relevance through account-specific evidence.
  https://www.linkedin.com/posts/outboundphd_weve-seen-as-much-as-a-3x-increase-in-responses-activity-7539026753684443137-MdST
- Michel Lieben, December 8: structured market segmentation, data signals, and validation.
  https://www.linkedin.com/posts/michel-lieben_the-anatomy-of-a-top-01-gtm-system-one-activity-7536024721247649792-JGzw
- Dan Fantasia, December 14: listening to feedback and team-oriented hiring.
  https://www.linkedin.com/posts/danfantasia_leadership-ceo-salesleadership-activity-7538320902782894080-WCG0

These are practitioner observations, not verified population statistics. New
rubric guidance does not change deterministic math/SQL, scoring maxima, or
prior assessed records.

## Operational benchmark 2026.12
The source catalog contains 60 level-specific workbenches and two fictional
employer-inspired workbenches. Research provenance and the authored case
generator are in `research/`. Each case includes an operational handoff or
artifact; the lab contributes 15 of 100 internal points, reallocated from
non-call qualitative rubric weights. The existing math, SQL and voice weights
are preserved, and all displayed rubric metrics remain out of 10.

Fifty-two work queues are candidate-assigned CRM or operations records with
deterministic per-record checks. Ten GTM Engineering workbenches execute four
ordered first-match conditions in the Worker and compare their action outputs
with reference outputs on both visible and withheld fixtures. SQL remains
separately checked on two actual SQLite variants. No candidate code or workflow
contacts a real prospect, modifies an external CRM or calls a paid provider.
Only authorized assessment owners may run or inspect their own practice outputs.

New assessments are tagged revgtm-2026.12. Stored scores remain unchanged;
a pre-upgrade draft with frozen call preparation should be restarted to use
the new workbench. Live external AI calls/evaluation still need configured
NVIDIA access; integration tests mock NVIDIA.

## Universal navigation, outbound duel and public evidence
The global header stays present in Feed, Talent, Recruiters, Partners and Tools.
Talent has Assessments, Earn and My progress; Recruiters have Hiring tests and
Candidates, and Partners have Campaigns and Lead review. Feature tabs preserve
existing functionality without duplicating main navigation. Coming soon is a
subtle global footer item.

Human vs AI uses three synthetic outbound scenarios. The server randomizes
record order/IDs and the numeric packet, stores a 15-minute deadline and a
three-starts-per-24-hours ledger. Human work locks before a separate NVIDIA
opponent request; the opponent gets only the same visible case. Three metrics
are code-checked, two use a separate comparative NVIDIA request with anonymized
A/B work and verbatim evidence validation. All five metrics and the overall
score are out of 10. A failed model response leaves the locked work pending;
no fallback score. No external AI SDR vendor, outbound messaging, paid model,
or live voice call is involved in this game. The rest of the live voice
assessment engine is unchanged. NVIDIA key/free endpoint availability varies.

Scored game and GTM workbench owners may preview and explicitly publish a
score-only or score-and-artifact permalink. Public R2 records contain no owner
ID, account identity, private recording or transcript; proof data is rendered
server-side with escaped markup and OpenGraph title/description. Revocation,
deleting underlying evidence and deletion of games remove the public proof.
Sharing opens an external user-initiated composer or copies a link/post text;
Meritlane does not post automatically to LinkedIn. Existing candidate evidence
remains private.

Universal Feed now includes signed-in, self-attested native hiring announcements
with actual publication time, author, location and original permalink. Employer
affiliation and opening status are self-reported, not verified; owner can
retract. Daily freshness/cap and existing private LinkedIn saves are preserved.
No live LinkedIn ingestion or automated recruitment outreach.

### Shared NVIDIA service and achievement cards

Set the hosted **secret** `NVIDIA_API_KEY` through Sites runtime configuration (never place an API key in the repository or frontend). Redeploy after configuring it. The default is NVIDIA Nemotron 3.5 Lightning, using NVIDIA's developer endpoint; no paid fallback is implemented. Key availability and the provider's terms/limits must be checked before production use. Optional positive integer runtime settings: `NVIDIA_DAILY_REQUEST_LIMIT` (150 requests by default) and `NVIDIA_USER_DAILY_REQUEST_LIMIT` (40 by default); limits reset at UTC midnight. Atomic R2 reservations occur before model requests, including unsuccessful upstream calls. Anonymous visitors cannot invoke paid/resource-consuming model routes.

Scored Human vs AI matches and GTM work samples can be published with explicit consent. Their public links render the same stored scores into a 1200×627 PNG at `/proof/<id>/card.png`, with Open Graph image metadata and an image-download action. The PNG contains no private artifact, transcript, account identity, or API key. Revocation or source deletion also removes access to the PNG; independently saved copies cannot be recalled. These are work-sample scores, not certifications. Glyphs use rasterized Lato by Łukasz Dziedzic (SIL OFL 1.1); `scripts/generate-card-font.py` is optional for rebuilding the checked-in font atlas.

### Daily ranked competition (v1)

The Talent workspace and public home link to `/?page=game`. Three 15-minute ranked challenges (SDR, AE, GTM Engineering) reset at 00:00 UTC; a fourth 48-hour GTM build opens each Monday UTC. Date-derived scenarios rotate across fourteen synthetic industry contexts with independently varied verified facts, row order and calculations. Ten independent weekly SQLite briefs rotate with date-specific thresholds, scoped queries and synthetic, referentially consistent visible/hidden IDs. The weekly lab executes four routing rules against visible and hidden fixtures. No jobs or actual prospects are contacted.

A signed-in account receives exactly one ranked start per role per period. The lock survives deletion. Up to two unranked replays are allowed after the ranked result, expiry or abandonment. Timer and answer locks are server-side. The first scorer creates one real NVIDIA work product and immutable benchmark under the period's R2 CAS reservation. Every subsequent participant is assessed independently against the same rubric and pinned model, compared with that benchmark, and receives objective and evidence-linked AI metrics out of 10. AI failure leaves the submission pending; no result is invented. Existing global/person model request limits apply to shared-key use.

Boards are opt-in and expose a random per-round player alias, score, AI score and outcome, never names, source work, emails, account IDs or transcripts. Private history statistics summarize retained ranked matches. The existing public proof/card flow supports each role and indicates ranked/practice and round date. Full artifact publication is held until the round plus its maximum timer has ended; score-only cards can be published immediately. Board participation and proof links can be revoked; source deletion also removes them. Separate randomized SDR practice and all existing skill levels remain intact.

A case is reconstructed by its round identity and version (`daily-v1`); treat that generator and sector data as immutable after publication. If a future rubric/case generator changes, introduce a new version and retain the prior implementation for historical matches. For uninterrupted clock-based rotation, no scheduler or paid external job is required.

### Anonymous participation and persistent API connections

The public Site does not require a ChatGPT account or any other sign-in. A first-party Secure, HttpOnly, SameSite=Lax cookie identifies a private browser workspace; an already-present, verified platform identity continues to identify an existing workspace. Guest workspace and personal connection data are owner-scoped. Keep the cookie to resume on the same browser (renewed for one year). Deleting cookies or using another browser may create a new workspace.

Settings -> API connection supports NVIDIA, Groq, Gemini and Grok. A small verification call is made only when connecting or changing a key. The key is encrypted using AES-GCM under a secret derived from the random browser token; only encrypted key material and provider/model metadata are persisted in R2. It is never returned to the browser, placed in local storage, or included in public artifacts. Disconnect removes the encrypted record. Provider limits, pricing and credits may change; there is no automatic provider or paid-plan fallback. An optional shared environment key remains subject to the existing workspace and global limits. Live voice uses browser speech recognition and synthesis.

The daily challenge's inputs remain consistent across providers. Each provider/model has its own immutable AI benchmark and ranked bracket; a submitted match is fixed to its original model for retries. Published scores are opt-in and include the model. Losing browser data can lose access to a guest workspace: this design is suitable for the public pilot, not durable cross-device account recovery or identity verification in employer hiring.

## Development checkpoint

See `docs/checkpoints/batch-01.md`. Run `node scripts/test-stabilization.mjs` (requires FFmpeg installed) after generating the Worker. The fixture-only provider tests are not live provider health checks. Commercial mutations are disabled by default; `MERITLANE_ENVIRONMENT=development` and `MERITLANE_ENABLE_COMMERCIAL_TESTS=true` are only for isolated test environments, never a live deployment. The current managed hosting identity trust boundary requires staging verification; no production configuration changed.
