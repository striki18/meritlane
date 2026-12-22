#!/usr/bin/env bash
set -euo pipefail
# Legacy archive packaging is opt-in; it is not the V1.1 release artifact.
[[ "${1:-}" == "--legacy-archive" ]] || { echo "V1.1 production packaging is disabled pending hosted verification. Use npm run dev:v1 for local development."; exit 1; }
node scripts/generate-worker.mjs

project_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
dist_root="$project_root/dist"

rm -rf "$dist_root"
mkdir -p "$dist_root/server" "$dist_root/.openai"
cp "$project_root/worker/index.js" "$dist_root/server/index.js"
cp "$project_root/.openai/hosting.json" "$dist_root/.openai/hosting.json"

echo "Built $dist_root"
