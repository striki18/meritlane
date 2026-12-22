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
