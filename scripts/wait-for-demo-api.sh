#!/usr/bin/env bash
# Wait until the demo API responds (used before starting Vite).
set -euo pipefail
URL="${1:-http://localhost:5273/api/v1/settings}"
MAX_ATTEMPTS="${2:-60}"

for ((i = 1; i <= MAX_ATTEMPTS; i++)); do
  if curl -sf "$URL" >/dev/null 2>&1; then
    if command -v python3 >/dev/null 2>&1; then
      if curl -sf "$URL" | python3 -c "
import json, sys
d = json.load(sys.stdin)
keys = sorted(d.get('editorSchema', {}).keys())
if 'consignors' not in d.get('editorSchema', {}):
    print('editorSchema keys:', keys, file=sys.stderr)
    print('Missing consignors — stop any old API on :5273, then: dotnet build demo/SettingsEditor.Demo.Api', file=sys.stderr)
    sys.exit(1)
" 2>/dev/null; then
        exit 0
      fi
    else
      exit 0
    fi
  fi
  sleep 0.5
done

echo "Demo API did not become ready at $URL within $((MAX_ATTEMPTS / 2))s." >&2
exit 1
