#!/usr/bin/env bash
# Builds unpacked PointWise Companion bundles:
#   - extension-companion/dist          (Chrome, Edge, Safari Web Extension MV3)
#   - extension-companion/dist-firefox  (Firefox Add-on with sidebar_action & gecko id)
set -euo pipefail
cd "$(dirname "$0")"
TSC="${TSC:-../backend/node_modules/typescript/bin/tsc}"
TSNODE="../backend/node_modules/.bin/ts-node"

rm -rf dist dist-firefox
# SKIP_GEN=1 (the web app's image): the generated lists are in the repository, and the backend is not at hand to make them again
if [ -z "${SKIP_GEN:-}" ]; then
node "$TSNODE" --project ../backend/tsconfig.json --transpile-only scripts/gen-programs.ts > src/programs.generated.ts
node "$TSNODE" --project ../backend/tsconfig.json --transpile-only scripts/gen-issuers.ts > src/issuers.generated.ts
node "$TSNODE" --project ../backend/tsconfig.json --transpile-only scripts/gen-merchants.ts > src/merchants.generated.ts
fi

node "$TSC" -p tsconfig.json
cp manifest.json popup.html panel.html connect.html panel.css popup.css cards.css connect.css dist/
mkdir -p dist/icons && cp icons/*.png dist/icons/

mkdir -p dist-firefox
cp -R dist/. dist-firefox/
cp manifest.firefox.json dist-firefox/manifest.json

echo "Built extension-companion/dist (Chrome/Edge/Safari) and extension-companion/dist-firefox (Firefox)"
