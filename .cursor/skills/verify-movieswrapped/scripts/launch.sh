#!/usr/bin/env bash
# Start an isolated MoviesWrapped frontend + backend for verification.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../../../.." && pwd)"
FRONTEND_PORT="${VERIFY_FRONTEND_PORT:-3110}"
BACKEND_PORT="${VERIFY_BACKEND_PORT:-8010}"
FRONTEND_URL="http://127.0.0.1:${FRONTEND_PORT}"
BACKEND_URL="http://127.0.0.1:${BACKEND_PORT}"
RUN_DIR="${VERIFY_RUN_DIR:-/tmp/verify-movieswrapped-run}"
EVIDENCE_DIR="${VERIFY_EVIDENCE_DIR:-/tmp/verify-movieswrapped-evidence}"
LOG_DIR="$RUN_DIR/logs"

mkdir -p "$RUN_DIR" "$LOG_DIR" "$EVIDENCE_DIR"

port_busy() {
  local port="$1"
  python3 - "$port" <<'PY'
import socket, sys
port = int(sys.argv[1])
s = socket.socket()
s.settimeout(0.4)
try:
    s.connect(("127.0.0.1", port))
except OSError:
    sys.exit(1)
else:
    sys.exit(0)
finally:
    s.close()
PY
}

if [[ -f "$RUN_DIR/frontend.pid" ]] && kill -0 "$(cat "$RUN_DIR/frontend.pid")" 2>/dev/null; then
  echo "launch: verification frontend already running (pid $(cat "$RUN_DIR/frontend.pid"))"
  echo "frontend: $FRONTEND_URL"
  echo "backend:  $BACKEND_URL"
  echo "evidence: $EVIDENCE_DIR"
  exit 0
fi

if port_busy "$FRONTEND_PORT"; then
  echo "launch: refusing to start; port $FRONTEND_PORT is already taken by another process" >&2
  exit 1
fi
if port_busy "$BACKEND_PORT"; then
  echo "launch: refusing to start; port $BACKEND_PORT is already taken by another process" >&2
  exit 1
fi

if [[ ! -d "$ROOT/frontend/node_modules" ]]; then
  echo "launch: frontend/node_modules missing. Run: cd frontend && npm ci" >&2
  exit 1
fi

PYTHON="python3"
if [[ -x "$ROOT/backend/.venv/bin/python" ]]; then
  PYTHON="$ROOT/backend/.venv/bin/python"
fi

# Verification scaffolding: next dev does not run prebuild, so copy prepared diaries.
if [[ ! -d "$ROOT/frontend/public/year-wrapped" ]]; then
  echo "copied" > "$RUN_DIR/copied-year-store"
fi
( cd "$ROOT/frontend" && node scripts/copy-year-store.mjs )

export TMDB_API_KEY="${TMDB_API_KEY:-verify-local-tmdb-key}"
export BACKEND_PORT
export NEXT_PUBLIC_API_BASE="$BACKEND_URL"

(
  cd "$ROOT/backend"
  exec setsid "$PYTHON" -m uvicorn app.main:app --host 127.0.0.1 --port "$BACKEND_PORT"
) >"$LOG_DIR/backend.log" 2>&1 </dev/null &
echo $! > "$RUN_DIR/backend.pid"

(
  cd "$ROOT/frontend"
  exec setsid npx next dev --turbopack --hostname 127.0.0.1 --port "$FRONTEND_PORT"
) >"$LOG_DIR/frontend.log" 2>&1 </dev/null &
echo $! > "$RUN_DIR/frontend.pid"

echo "$FRONTEND_URL" > "$RUN_DIR/frontend.url"
echo "$BACKEND_URL" > "$RUN_DIR/backend.url"
echo "$EVIDENCE_DIR" > "$RUN_DIR/evidence.dir"

ready=0
for _ in $(seq 1 90); do
  backend_ok=0
  frontend_ok=0
  if curl -sS --max-time 2 "$BACKEND_URL/health" 2>/dev/null | grep -q '"status":"ok"'; then
    backend_ok=1
  fi
  join_code="$(curl -sS --max-time 2 -o /dev/null -w '%{http_code}' "$FRONTEND_URL/join" 2>/dev/null || echo 000)"
  diary_code="$(curl -sS --max-time 2 -o /dev/null -w '%{http_code}' "$FRONTEND_URL/year-wrapped/2026/semihmutsuz.json" 2>/dev/null || echo 000)"
  if [[ "$join_code" == "200" && "$diary_code" == "200" ]]; then
    frontend_ok=1
  fi
  if [[ "$backend_ok" -eq 1 && "$frontend_ok" -eq 1 ]]; then
    ready=1
    break
  fi
  sleep 1
done

if [[ "$ready" -ne 1 ]]; then
  echo "launch: servers did not become ready. See $LOG_DIR" >&2
  tail -n 40 "$LOG_DIR/backend.log" >&2 || true
  tail -n 40 "$LOG_DIR/frontend.log" >&2 || true
  exit 1
fi

echo "launch: ready"
echo "frontend: $FRONTEND_URL"
echo "backend:  $BACKEND_URL"
echo "join:     $FRONTEND_URL/join"
echo "wrap:     $FRONTEND_URL/u/semihmutsuz"
echo "evidence: $EVIDENCE_DIR"
echo "pids:     frontend=$(cat "$RUN_DIR/frontend.pid") backend=$(cat "$RUN_DIR/backend.pid")"
