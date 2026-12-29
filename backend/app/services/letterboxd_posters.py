"""Letterboxd poster source for the prepared year store.

Poster URLs come from the film page itself (letterboxd.com/film/<slug>/), the
same image Letterboxd shows. The page is fetched once per slug (cached),
politely rate limited, and retried. The 600x900 URL is rewritten to the
230x345 rendition, which loads when hotlinked from movieswrapped.com. When
Letterboxd has no poster, callers may use a TMDB poster only as a last
resort, and only when the TMDB release year matches the film year.

This runs from a home IP (the laptop). Datacenter hosts get a Cloudflare
challenge, which stops the run as "blocked" instead of looking like missing
posters.
"""

from __future__ import annotations

import json
import logging
import os
import re
import tempfile
import time
from pathlib import Path
from typing import Any, Callable, Optional
from urllib.parse import urlparse

from app.services.diary_year import BASE_URL, FetchedPage, _default_fetch

logger = logging.getLogger("letterboxd_wrapped.letterboxd_posters")

FILM_PATH_RE = re.compile(r"/film/([^/?#]+)/?")
# Older posters: a.ltrbxd.com/resized/film-poster/1/2/3/<id>-<slug>-0-600-0-900-crop.jpg
POSTER_RE = re.compile(
    r"https://a\.ltrbxd\.com/resized/film-poster/(?:\d/)+(?P<name>[^/\"'\s?&]+?)"
    r"-0-(?P<w>\d+)-0-(?P<h>\d+)-crop\.jpg(?P<v>\?v=\w+)?"
)
# Newer posters live under /resized/sm/upload/ and only appear in the page's JSON-LD "image".
LD_IMAGE_RE = re.compile(
    r'"image"\s*:\s*"(?P<url>https://a\.ltrbxd\.com/resized/[^"]+?'
    r"-0-(?P<w>\d+)-0-(?P<h>\d+)-crop\.jpg(?:\?v=\w+)?)\""
)
POSTER_WIDTH = 230
POSTER_HEIGHT = 345
FILM_DELAY_SECONDS = 1.2
MAX_ATTEMPTS = 3
MAX_CONSECUTIVE_BLOCKS = 5
FILM_TIMEOUT_SECONDS = 20

Fetch = Callable[[str, int], FetchedPage]


class LetterboxdBlocked(Exception):
    """Letterboxd kept answering with a challenge: stop instead of hammering it."""


LETTERBOXD_POSTER_DOMAIN = "ltrbxd.com"
TMDB_POSTER_HOST = "image.tmdb.org"


def poster_source_for_url(url: Any) -> Optional[str]:
    """The source a poster URL carries by its host alone.

    Only a ltrbxd.com host is a Letterboxd poster. A TMDB image host is TMDB.
    Any other host is neither, so no label from a row can make it Letterboxd.
    """
    text = url.strip() if isinstance(url, str) else ""
    if not text:
        return None
    host = (urlparse(text).hostname or "").lower()
    if host == LETTERBOXD_POSTER_DOMAIN or host.endswith("." + LETTERBOXD_POSTER_DOMAIN):
        return "letterboxd"
    if host == TMDB_POSTER_HOST:
        return "tmdb"
    return None


def parse_release_year(value: Any) -> Optional[int]:
    """A four-digit year from an int or a TMDB ``release_date`` string."""
    if isinstance(value, bool) or value is None:
        return None
    if isinstance(value, int):
        return value if 1000 <= value <= 9999 else None
    text = str(value).strip()
    if len(text) >= 4 and text[:4].isdigit():
        year = int(text[:4])
        return year if 1000 <= year <= 9999 else None
    return None


def tmdb_year_matches(film_year: Any, tmdb_year: Any) -> bool:
    """True only when both years are known and equal.

    A missing year on either side skips the TMDB poster fallback, so a
    wrong-film hit cannot slip in.
    """
    film = parse_release_year(film_year)
    tmdb = parse_release_year(tmdb_year)
    return film is not None and tmdb is not None and film == tmdb


# TMDB posters cleared on 25 Dec 2026 as a different movie (poster audit 29 Dec).
# Their stored TMDB poster must never come back. Extend with MW_TMDB_POSTER_DENYLIST=slug,slug.
TMDB_POSTER_DENYLIST = frozenset({"blank-2023", "nesting-2", "singularity-2025", "the-tree-2015"})


def tmdb_poster_denylist() -> frozenset[str]:
    extra = {s.strip() for s in os.getenv("MW_TMDB_POSTER_DENYLIST", "").split(",") if s.strip()}
    return TMDB_POSTER_DENYLIST | frozenset(extra)


def is_letterboxd_poster_url(url: Any) -> bool:
    """True only for a real Letterboxd film poster on a.ltrbxd.com.

    The empty-poster placeholder and backdrop crops are not film posters.
    """
    text = url.strip() if isinstance(url, str) else ""
    if not text or poster_source_for_url(text) != "letterboxd":
        return False
    host = (urlparse(text).hostname or "").lower()
    if host != "a.ltrbxd.com":
        return False
    lowered = text.lower()
    if "empty-poster" in lowered or "/backdrop" in lowered or "film-backdrop" in lowered:
        return False
    return True


def poster_cache_path(default: Optional[str] = None) -> Path:
    """The poster cache file: LETTERBOXD_POSTER_CACHE, then ``default``, then backend/tmdb_cache."""
    configured = os.getenv("LETTERBOXD_POSTER_CACHE", "").strip()
    if configured:
        return Path(configured)
    if default:
        return Path(default)
    return Path(__file__).resolve().parents[2] / "tmdb_cache" / "letterboxd_posters.json"


def truthful_poster_source(url: Any, declared: Any = None) -> Optional[str]:
    """The source to store beside this poster URL.

    A host decides the source. A declared ``letterboxd`` label on a non-ltrbxd
    URL is wrong and is replaced by the host's own source (or None).
    """
    by_host = poster_source_for_url(url)
    if by_host:
        return by_host
    if declared == "tmdb":
        return "tmdb"
    return None


def film_slug(film_url: Any) -> Optional[str]:
    match = FILM_PATH_RE.search(str(film_url or ""))
    return match.group(1) if match else None


def _resize(url: str, w: str, h: str) -> str:
    return url.replace(f"-0-{w}-0-{h}-crop", f"-0-{POSTER_WIDTH}-0-{POSTER_HEIGHT}-crop", 1)


def _portrait_crop(width: str, height: str) -> bool:
    try:
        return int(height) > int(width)
    except (TypeError, ValueError):
        return False


def _poster_from_match(url: str, width: str, height: str) -> Optional[str]:
    if not _portrait_crop(width, height):
        return None
    resized = _resize(url, width, height)
    return resized if is_letterboxd_poster_url(resized) else None


def poster_url_from_film_html(html: str, slug: str) -> Optional[str]:
    """The film's own poster, resized to 230x345.

    JSON-LD ``image`` is preferred when it is a portrait poster crop. Older
    pages still expose the poster in ``film-poster`` markup. Empty-poster
    placeholders, landscape backdrops, and ``og:image`` backdrops are ignored.
    """
    text = html or ""
    ld = LD_IMAGE_RE.search(text)
    if ld:
        poster = _poster_from_match(ld.group("url"), ld.group("w"), ld.group("h"))
        if poster:
            return poster
    preferred_230: Optional[str] = None
    best: Optional[re.Match[str]] = None
    for match in POSTER_RE.finditer(text):
        if not _portrait_crop(match.group("w"), match.group("h")):
            continue
        name = match.group("name")
        named = name.endswith("-" + slug) or name == slug
        if match.group("w") == str(POSTER_WIDTH) and match.group("h") == str(POSTER_HEIGHT) and named:
            preferred_230 = match.group(0)
            break
        if named:
            best = match
            break
        if best is None:
            best = match
        if (
            preferred_230 is None
            and match.group("w") == str(POSTER_WIDTH)
            and match.group("h") == str(POSTER_HEIGHT)
        ):
            preferred_230 = match.group(0)
    if best is not None:
        name = best.group("name")
        if name.endswith("-" + slug) or name == slug:
            return _poster_from_match(best.group(0), best.group("w"), best.group("h"))
    if preferred_230:
        return preferred_230 if is_letterboxd_poster_url(preferred_230) else None
    if best is None:
        return None
    return _poster_from_match(best.group(0), best.group("w"), best.group("h"))


def _looks_blocked(page: FetchedPage) -> bool:
    text = (page.text or "")[:2000].lower()
    return page.status_code in (403, 503) or "just a moment" in text


def save_cache_file(path: Path, entries: dict[str, Optional[str]]) -> bool:
    """Merge ``entries`` into the cache file under a lock, with a unique temp file.

    Two processes can share one cache file (the batch and a repair script).
    The lock plus a read-merge-write keeps both sets of posters, and a unique
    temp name means two writers never replace each other's temp file. Errors
    are logged and returned as False: a cache save must never abort a run.
    """
    clean = {k: v for k, v in entries.items() if isinstance(v, str) and is_letterboxd_poster_url(v)}
    if not clean:
        return False
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        lock_path = path.with_name(path.name + ".lock")
        with open(lock_path, "a+", encoding="utf-8") as lock:
            try:
                import fcntl

                fcntl.flock(lock.fileno(), fcntl.LOCK_EX)
            except Exception:
                pass
            merged: dict[str, str] = {}
            try:
                loaded = json.loads(path.read_text(encoding="utf-8"))
                if isinstance(loaded, dict):
                    merged = {
                        k: v for k, v in loaded.items()
                        if isinstance(v, str) and is_letterboxd_poster_url(v)
                    }
            except (OSError, ValueError):
                merged = {}
            merged.update(clean)
            handle_fd, temp_name = tempfile.mkstemp(prefix=path.name + ".", suffix=".tmp", dir=str(path.parent))
            try:
                with os.fdopen(handle_fd, "w", encoding="utf-8") as handle:
                    json.dump(merged, handle, ensure_ascii=False, indent=1, sort_keys=True)
                os.replace(temp_name, path)
            except Exception:
                try:
                    os.unlink(temp_name)
                except OSError:
                    pass
                raise
        return True
    except Exception as exc:
        logger.warning("poster cache save failed for %s: %s", path, exc)
        return False


class PosterResolver:
    """slug -> poster URL (or None). One request per slug, cached in memory and on disk."""

    def __init__(
        self,
        *,
        fetch: Optional[Fetch] = None,
        delay: float = FILM_DELAY_SECONDS,
        sleeper: Callable[[float], None] = time.sleep,
        cache_path: Optional[Path] = None,
    ) -> None:
        self.fetch = fetch or _default_fetch
        self.delay = delay
        self.sleeper = sleeper
        self.cache_path = cache_path
        self.cache: dict[str, Optional[str]] = {}
        self.stats = {"fetched": 0, "cache_hits": 0, "not_found": 0, "no_poster": 0, "failed": 0}
        self._blocks = 0
        self._last_request = 0.0
        if cache_path and cache_path.exists():
            try:
                loaded = json.loads(cache_path.read_text(encoding="utf-8"))
                if isinstance(loaded, dict):
                    # A cache entry is a Letterboxd poster or nothing: never replay a foreign URL.
                    self.cache = {
                        k: v for k, v in loaded.items()
                        if isinstance(v, str) and is_letterboxd_poster_url(v)
                    }
            except (OSError, ValueError):
                self.cache = {}

    def _save(self) -> bool:
        if not self.cache_path:
            return False
        return save_cache_file(self.cache_path, dict(self.cache))

    def _wait_turn(self) -> None:
        gap = self.delay - (time.monotonic() - self._last_request)
        if gap > 0:
            self.sleeper(gap)
        self._last_request = time.monotonic()

    def resolve(self, slug: str) -> Optional[str]:
        if slug in self.cache:
            self.stats["cache_hits"] += 1
            return self.cache[slug]
        url = f"{BASE_URL}/film/{slug}/"
        for attempt in range(1, MAX_ATTEMPTS + 1):
            self._wait_turn()
            try:
                page = self.fetch(url, FILM_TIMEOUT_SECONDS)
            except Exception:
                page = None
            self.stats["fetched"] += 1
            if page is None or page.status_code in (0, 429) or page.status_code >= 500:
                if attempt < MAX_ATTEMPTS:
                    self.sleeper(2.0 * attempt)
                continue
            if _looks_blocked(page):
                self._blocks += 1
                if self._blocks >= MAX_CONSECUTIVE_BLOCKS:
                    raise LetterboxdBlocked("Letterboxd answered with a challenge %d times in a row" % self._blocks)
                if attempt < MAX_ATTEMPTS:
                    self.sleeper(5.0 * attempt)
                continue
            self._blocks = 0
            if page.status_code == 404:
                self.stats["not_found"] += 1
                return None
            poster = poster_url_from_film_html(page.text, slug)
            if poster and not is_letterboxd_poster_url(poster):
                poster = None
            if poster:
                self.cache[slug] = poster
                if len(self.cache) % 25 == 0:
                    self._save()
                return poster
            self.stats["no_poster"] += 1
            return None
        self.stats["failed"] += 1
        return None

    def close(self) -> None:
        self._save()
