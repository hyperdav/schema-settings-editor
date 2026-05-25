#!/usr/bin/env bash
# Run Demo API only (free port 5273, build, then dotnet run).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if command -v lsof >/dev/null 2>&1; then
  OLD_PID="$(lsof -t -i:5273 2>/dev/null | head -1 || true)"
  if [[ -n "$OLD_PID" ]]; then
    echo "Stopping existing process on port 5273 (pid $OLD_PID)…"
    kill "$OLD_PID" 2>/dev/null || true
    sleep 1
  fi
fi

dotnet build demo/SettingsEditor.Demo.Api/SettingsEditor.Demo.Api.csproj -v q
exec dotnet run --project demo/SettingsEditor.Demo.Api/SettingsEditor.Demo.Api.csproj --no-build --urls http://localhost:5273
