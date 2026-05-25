#!/usr/bin/env bash
# Start demo API (background) then Vite in one terminal. Ctrl+C stops both.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

API_PID=""
cleanup() {
  if [[ -n "$API_PID" ]] && kill -0 "$API_PID" 2>/dev/null; then
    echo ""
    echo "Stopping Demo API (pid $API_PID)…"
    kill "$API_PID" 2>/dev/null || true
    wait "$API_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM

# Stale API on 5273 survives editor restarts — Vite keeps proxying to the old binary.
if command -v lsof >/dev/null 2>&1; then
  OLD_PID="$(lsof -t -i:5273 2>/dev/null | head -1 || true)"
  if [[ -n "$OLD_PID" ]]; then
    echo "Stopping existing process on port 5273 (pid $OLD_PID)…"
    kill "$OLD_PID" 2>/dev/null || true
    sleep 1
  fi
fi

echo "Building Demo API…"
dotnet build demo/SettingsEditor.Demo.Api/SettingsEditor.Demo.Api.csproj -v q

echo "Starting Demo API on http://localhost:5273"
dotnet run --project demo/SettingsEditor.Demo.Api/SettingsEditor.Demo.Api.csproj --urls http://localhost:5273 &
API_PID=$!

bash "$ROOT/scripts/wait-for-demo-api.sh"

echo "Starting Vite on http://localhost:5173"
exec bash "$ROOT/scripts/run-demo-web.sh"
