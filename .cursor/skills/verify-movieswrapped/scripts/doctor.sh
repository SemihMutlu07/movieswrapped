#!/usr/bin/env bash
# Read-only preflight: is this checkout and verification instance worth driving?
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../../../.." && pwd)"
FRONTEND_PORT="${VERIFY_FRONTEND_PORT:-3110}"
BACKEND_PORT="${VERIFY_BACKEND_PORT:-8010}"
FRONTEND_URL="http://127.0.0.1:${FRONTEND_PORT}"
BACKEND_URL="http://127.0.0.1:${BACKEND_PORT}"
RUN_DIR="${VERIFY_RUN_DIR:-/tmp/verify-movieswrapped-run}"
fail=0

say() { printf '%s\n' "$*"; }
bad() { printf 'DOCTOR FAIL: %s\n' "$*"; fail=1; }
ok() { printf 'DOCTOR OK: %s\n' "$*"; }

need_file() {
  if [[ -e "$1" ]]; then ok "found $1"; else bad "missing $1"; fi
}

say "MoviesWrapped doctor"
say "repo: $ROOT"
say "frontend: $FRONTEND_URL"
say "backend:  $BACKEND_URL"

need_file "$ROOT/frontend/package.json"
need_file "$ROOT/frontend/scripts/seo-gate.mjs"
need_file "$ROOT/backend/app/main.py"
need_file "$ROOT/backend/data/year_wrapped/2026/index.json"
need_file "$ROOT/backend/data/year_wrapped/2026/semihmutsuz.json"

if command -v node >/dev/null 2>&1; then ok "node $(node -v)"; else bad "node is not on PATH"; fi
if command -v python3 >/dev/null 2>&1; then ok "python3 $(python3 -V 2>&1)"; else bad "python3 is not on PATH"; fi

if [[ -d "$ROOT/frontend/node_modules" ]]; then ok "frontend/node_modules present"; else bad "run: cd frontend && npm ci"; fi
if [[ -x "$ROOT/backend/.venv/bin/python" ]]; then
  ok "backend/.venv present"
elif python3 -c "import fastapi, uvicorn" >/dev/null 2>&1; then
  ok "system python has fastapi and uvicorn"
else
  bad "install backend deps: cd backend && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt"
fi

python3 - "$ROOT/backend/data/year_wrapped/2026/index.json" <<'PY' || fail=1
import json, sys
path = sys.argv[1]
data = json.load(open(path, encoding="utf-8"))
seed = data.get("seed")
if seed != "semihmutsuz":
    print(f"DOCTOR FAIL: year_wrapped index seed is {seed!r}, expected 'semihmutsuz'")
    sys.exit(1)
print("DOCTOR OK: prepared diary seed is semihmutsuz")
PY

port_owner() {
  local port="$1"
  if command -v ss >/dev/null 2>&1; then
    ss -ltnp 2>/dev/null | awk -v p=":${port}" '$4 ~ p {print}'
  else
    netstat -ltn 2>/dev/null | awk -v p=":${port}" '$4 ~ p {print}'
  fi
}

check_http() {
  local url="$1" expect="$2" label="$3"
  local body code
  body="$(mktemp)"
  code="$(curl -sS -o "$body" -w '%{http_code}' --max-time 8 "$url" || echo 000)"
  if [[ "$code" != "200" ]]; then
    bad "$label $url returned HTTP $code"
    rm -f "$body"
    return
  fi
  if ! grep -q "$expect" "$body"; then
    bad "$label $url body missing '$expect'"
    rm -f "$body"
    return
  fi
  ok "$label $url"
  rm -f "$body"
}

frontend_listen="$(port_owner "$FRONTEND_PORT" || true)"
backend_listen="$(port_owner "$BACKEND_PORT" || true)"

if [[ -z "$frontend_listen" && -z "$backend_listen" ]]; then
  say "DOCTOR NOTE: verification ports ${FRONTEND_PORT}/${BACKEND_PORT} are free. Launch before driving UI."
elif [[ -f "$RUN_DIR/frontend.pid" && -f "$RUN_DIR/backend.pid" ]]; then
  fp="$(cat "$RUN_DIR/frontend.pid")"
  bp="$(cat "$RUN_DIR/backend.pid")"
  if kill -0 "$fp" 2>/dev/null; then ok "frontend pid $fp is alive"; else bad "frontend pid $fp is not running"; fi
  if kill -0 "$bp" 2>/dev/null; then ok "backend pid $bp is alive"; else bad "backend pid $bp is not running"; fi
  check_http "$BACKEND_URL/health" '"status":"ok"' "backend health"
  check_http "$FRONTEND_URL/join" "Letterboxd" "join page"
  if curl -sS --max-time 8 -o /dev/null -w '%{http_code}' "$FRONTEND_URL/year-wrapped/2026/semihmutsuz.json" | grep -qx 200; then
    ok "prepared diary JSON is served at /year-wrapped/2026/semihmutsuz.json"
  else
    bad "prepared diary JSON missing; launch must copy the year store into frontend/public/year-wrapped"
  fi
else
  bad "ports ${FRONTEND_PORT}/${BACKEND_PORT} are in use but this run has no pid files in $RUN_DIR. Refusing to drive a shared instance."
fi

if [[ "$fail" -ne 0 ]]; then
  say "doctor: not worth driving"
  exit 1
fi
say "doctor: worth driving"
exit 0
