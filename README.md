# Meritlane — hosted professional assessment workspace

This project is hosted as a private ChatGPT Site. The Site source repository is the durable source of truth; publish subsequent versions to the existing project rather than creating new sites.

## Source layout

- `src/index.html`: existing Meritlane frontend, including two full SDR campaigns and 100 practice challenges.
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

Set the hosted NVIDIA_API_KEY secret through Sites runtime environment configuration, or use the in-app browser-session connection. The in-app key is kept only in memory and transmitted over HTTPS in a same-origin request header, not persisted in the workspace or source. NVIDIA_LLM_MODEL can override the default model. The owner-private app requires a signed-in visitor identity for APIs. Calls use browser speech recognition and synthesis; AI prospect replies and evaluation are generated via NVIDIA Nemotron. No mock evidence or score is served. Browser recognition support varies.

## Data

Private workspaces are scoped to the authenticated visitor ID and persisted in R2 with conditional writes. D1 contains no private records and executes only bounded read-only queries against embedded fictional fixtures. Attempts can be deleted including linked calls.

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
