#!/usr/bin/env bash
# From a fresh clone, or yesterday's, to a working and checked environment.
set -euo pipefail
cd "$(dirname "$0")"
for tool in node docker; do command -v "$tool" >/dev/null || { echo "ERROR  $tool is missing"; exit 1; }; done
# Again after a pull that changed the packages.
[ frontend/node_modules/.package-lock.json -nt frontend/package-lock.json ] && [ -f backend/.env ] && [ -f frontend/.env.local ] || npm run --silent setup
npm run --silent check
npm run --silent test
echo "Ready. Next: see claude-progress.md"
