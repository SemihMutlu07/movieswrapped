"""Vercel function: public Letterboxd diary for one year.

Imports the backend service so the preview runs the same parser as FastAPI.
"""

from __future__ import annotations

import json
import re
import sys
import time
from collections import defaultdict, deque
from http.server import BaseHTTPRequestHandler
from pathlib import Path
from urllib.parse import parse_qs, urlparse

def _backend_root() -> Path:
    here = Path(__file__).resolve()
    for parent in here.parents:
        candidate = parent / "backend" / "app" / "services" / "diary_year.py"
        if candidate.is_file():
            return parent / "backend"
    raise RuntimeError("backend/app/services/diary_year.py is not in this deployment")


sys.path.insert(0, str(_backend_root()))

from app.services.diary_year import DiaryYearError, WRAPPED_YEAR, get_year_wrapped  # noqa: E402

_USERNAME = re.compile(r"^[a-z0-9_]{1,30}$")
_HITS: dict[str, deque[float]] = defaultdict(deque)
_STATUS = {
    "user_not_found": 404,
    "private_diary": 403,
    "scrape_blocked": 403,
    "rate_limited": 429,
    "timeout": 504,
    "scrape_failed": 502,
}


def _limited(ip: str) -> bool:
    now = time.monotonic()
    hits = _HITS[ip]
    while hits and hits[0] <= now - 60:
        hits.popleft()
    if len(hits) >= 8:
        return True
    hits.append(now)
    return False


class handler(BaseHTTPRequestHandler):
    def _send(self, status: int, payload: dict, *, cache: bool) -> None:
        body = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header(
            "Cache-Control",
            "public, s-maxage=300, stale-while-revalidate=3600" if cache else "no-store",
        )
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:  # noqa: N802 - Vercel handler name
        forwarded = self.headers.get("x-forwarded-for", "")
        ip = forwarded.split(",")[0].strip() or (self.client_address[0] if self.client_address else "unknown")
        if _limited(ip):
            self._send(429, {
                "ok": False,
                "error_code": "rate_limited",
                "message": "Too many wrapped requests from this network. Try again in a minute.",
            }, cache=False)
            return
        query = parse_qs(urlparse(self.path).query)
        username = (query.get("username") or [""])[0].strip().lstrip("@").lower()
        raw_year = (query.get("year") or [str(WRAPPED_YEAR)])[0]
        try:
            year = int(raw_year)
        except ValueError:
            year = 0
        if not _USERNAME.match(username):
            self._send(400, {
                "ok": False,
                "error_code": "invalid_username",
                "message": "Enter a Letterboxd username (letters, numbers, underscores).",
            }, cache=False)
            return
        if year < 2010 or year > WRAPPED_YEAR:
            self._send(400, {
                "ok": False,
                "error_code": "invalid_year",
                "message": f"Year must be between 2010 and {WRAPPED_YEAR}.",
            }, cache=False)
            return
        try:
            payload = get_year_wrapped(username, year)
        except DiaryYearError as exc:
            self._send(_STATUS.get(exc.code, 502), {
                "ok": False,
                "error_code": exc.code,
                "message": exc.message,
                "username": username,
                "year": year,
                "evidence": exc.evidence,
            }, cache=False)
            return
        self._send(200, payload, cache=bool(payload.get("ok")))

    def log_message(self, fmt: str, *args) -> None:
        return
