#!/usr/bin/env bash
# Tear down only the processes and scaffolding this verification run started.
# Evidence under /tmp/verify-movieswrapped-evidence is kept.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../../../.." && pwd)"
RUN_DIR="${VERIFY_RUN_DIR:-/tmp/verify-movieswrapped-run}"
EVIDENCE_DIR="${VERIFY_EVIDENCE_DIR:-/tmp/verify-movieswrapped-evidence}"

stop_tree() {
  local pid="$1"
  local child
  for child in $(ps -o pid= --ppid "$pid" 2>/dev/null || true); do
    stop_tree "$child"
  done
  if kill -0 "$pid" 2>/dev/null; then
    kill "$pid" 2>/dev/null || true
  fi
}

stop_pidfile() {
  local file="$1" label="$2"
  if [[ ! -f "$file" ]]; then
    echo "cleanup: no $label pid file"
    return
  fi
  local pid
  pid="$(cat "$file")"
  if kill -0 "$pid" 2>/dev/null; then
    stop_tree "$pid"
    kill -- "-$pid" 2>/dev/null || true
    for _ in $(seq 1 20); do
      kill -0 "$pid" 2>/dev/null || break
      sleep 0.25
    done
    if kill -0 "$pid" 2>/dev/null; then
      stop_tree "$pid"
      kill -9 -- "-$pid" 2>/dev/null || true
      kill -9 "$pid" 2>/dev/null || true
    fi
    echo "cleanup: stopped $label pid $pid"
  else
    echo "cleanup: $label pid $pid already stopped"
  fi
  rm -f "$file"
}

stop_pidfile "$RUN_DIR/frontend.pid" "frontend"
stop_pidfile "$RUN_DIR/backend.pid" "backend"

if [[ -f "$RUN_DIR/copied-year-store" ]]; then
  rm -rf "$ROOT/frontend/public/year-wrapped"
  rm -f "$RUN_DIR/copied-year-store"
  echo "cleanup: removed verification copy of frontend/public/year-wrapped"
fi

rm -f "$RUN_DIR/frontend.url" "$RUN_DIR/backend.url"

if [[ -d "$EVIDENCE_DIR" ]]; then
  echo "cleanup: evidence kept at $EVIDENCE_DIR"
  find "$EVIDENCE_DIR" -type f | wc -l | awk '{print "cleanup: evidence files:", $1}'
else
  echo "cleanup: no evidence directory at $EVIDENCE_DIR"
fi
