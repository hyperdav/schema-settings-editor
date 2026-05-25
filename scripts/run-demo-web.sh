#!/usr/bin/env bash
# Start Vite demo web (Node 20 from repo .nvmrc when nvm is available).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT/demo/SettingsEditor.Demo.Web"

if [[ -f "$ROOT/.nvmrc" ]]; then
  export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
  if [[ -s "$NVM_DIR/nvm.sh" ]]; then
    # shellcheck source=/dev/null
    source "$NVM_DIR/nvm.sh"
    nvm use "$(tr -d '\r' < "$ROOT/.nvmrc")" >/dev/null
  fi
fi

# If API was started separately, wait briefly (no extra terminal).
if ! curl -sf "http://localhost:5273/api/v1/settings" >/dev/null 2>&1; then
  echo "Waiting for Demo API on http://localhost:5273…"
  bash "$(dirname "$0")/wait-for-demo-api.sh"
fi

exec npm run dev
