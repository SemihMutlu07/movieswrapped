"""Signup attribution for the waitlist.

``source`` is the first usable signal: the ``from`` campaign token, then
``utm_source``, then a known referrer host, then ``direct``. The referrer
column stores the host only (no path, query, or IP).

The same rules live in ``frontend/src/lib/signupAttribution.ts``.
"""

from __future__ import annotations

import re
from typing import Any, Mapping
from urllib.parse import urlparse

_TOKEN = re.compile(r"^[a-z0-9_-]{1,40}$")
_LANG = re.compile(r"^[a-z]{2,3}(-[A-Za-z0-9]{2,8}){0,3}$")
_PATH = re.compile(r"^/(?:[A-Za-z0-9_-]+(?:/[A-Za-z0-9_-]+)*)?$")
_HOST = re.compile(r"^[a-z0-9.-]+$")
_SKIP_COUNTRIES = {"XX", "T1", "A1"}
_COUNTRY_HEADERS = ("x-country", "x-nf-country", "cf-ipcountry")
HEARD_FROM = frozenset({
    "google",
    "chatgpt",
    "x",
    "instagram",
    "tiktok",
    "letterboxd",
    "friend",
    "other",
})
# First match wins. gemini and copilot are checked before the google label.
_HOST_SUFFIXES: tuple[tuple[str, str], ...] = (
    ("bing.com", "bing"),
    ("duckduckgo.com", "duckduckgo"),
    ("yahoo.com", "yahoo"),
    ("yahoo.co.jp", "yahoo"),
    ("chatgpt.com", "chatgpt"),
    ("chat.openai.com", "chatgpt"),
    ("perplexity.ai", "perplexity"),
    ("claude.ai", "claude"),
    ("x.com", "x"),
    ("twitter.com", "x"),
    ("t.co", "x"),
    ("instagram.com", "instagram"),
    ("tiktok.com", "tiktok"),
    ("letterboxd.com", "letterboxd"),
    ("facebook.com", "facebook"),
    ("fb.com", "facebook"),
    ("reddit.com", "reddit"),
    ("youtube.com", "youtube"),
    ("youtu.be", "youtube"),
    ("linkedin.com", "linkedin"),
    ("whatsapp.com", "whatsapp"),
    ("wa.me", "whatsapp"),
)


def clean_token(value: object) -> str | None:
    if not isinstance(value, str):
        return None
    token = value.strip().lower()
    return token if _TOKEN.fullmatch(token) else None


def clean_language(value: object) -> str | None:
    if not isinstance(value, str):
        return None
    raw = value.strip().replace("_", "-")
    if not raw or len(raw) > 35:
        return None
    parts = raw.split("-")
    primary = parts[0]
    if not primary.isalpha() or not 2 <= len(primary) <= 3:
        return None
    rest: list[str] = []
    for part in parts[1:]:
        if not part.isalnum() or not 2 <= len(part) <= 8:
            return None
        rest.append(part.upper() if len(part) == 2 else part.lower())
    cleaned = "-".join([primary.lower(), *rest])
    return cleaned if _LANG.fullmatch(cleaned) else None


def clean_country(value: object) -> str | None:
    if not isinstance(value, str):
        return None
    code = value.strip().upper()
    if len(code) != 2 or not code.isalpha() or code in _SKIP_COUNTRIES:
        return None
    return code


def clean_path(value: object) -> str | None:
    if not isinstance(value, str):
        return None
    path = value.strip()
    if not path or len(path) > 80 or not _PATH.fullmatch(path):
        return None
    return path


def clean_heard_from(value: object) -> str | None:
    if not isinstance(value, str):
        return None
    code = value.strip().lower()
    return code if code in HEARD_FROM else None


def clean_detail(value: object) -> str | None:
    if not isinstance(value, str):
        return None
    text = "".join(ch for ch in value[:500] if ch.isprintable())
    text = " ".join(text.split())
    return text[:80] or None


def _matches(host: str, root: str) -> bool:
    return host == root or host.endswith("." + root)


def _is_own(host: str) -> bool:
    if host in {"localhost", "127.0.0.1"}:
        return True
    if host == "movieswrapped.com" or host.endswith(".movieswrapped.com"):
        return True
    return host == "netlify.app" or host.endswith(".netlify.app")


def referrer_bucket(host: str) -> str | None:
    if _matches(host, "gemini.google.com"):
        return "gemini"
    if _matches(host, "copilot.microsoft.com"):
        return "copilot"
    if "google" in host.split("."):
        return "google"
    for root, name in _HOST_SUFFIXES:
        if _matches(host, root):
            return name
    return None


def referrer_host(value: object) -> str | None:
    """Hostname of a referrer, or None for empty, own-site, or unusable values."""
    if not isinstance(value, str):
        return None
    raw = value.strip()
    if not raw or len(raw) > 2000 or raw.lower().startswith(("javascript:", "data:")):
        return None
    if "://" not in raw:
        raw = "https://" + raw
    host = (urlparse(raw).hostname or "").lower().rstrip(".")
    if host.startswith("www."):
        host = host[4:]
    if not host or len(host) > 253 or ".." in host or not _HOST.fullmatch(host):
        return None
    if _is_own(host):
        return None
    return host


def meaningful_source(campaign: str | None, utm_source: str | None, host: str | None) -> str:
    if campaign:
        return campaign
    if utm_source:
        return utm_source
    if host:
        bucket = referrer_bucket(host)
        if bucket:
            return bucket
    return "direct"


def header_country(headers: Mapping[str, str]) -> str | None:
    """Country from a proxy geo header, when one is present. No IP is read."""
    for name in _COUNTRY_HEADERS:
        country = clean_country(headers.get(name))
        if country:
            return country
    return None


def collect_attribution(
    *,
    campaign: object = None,
    referrer: object = None,
    utm_source: object = None,
    utm_medium: object = None,
    utm_campaign: object = None,
    landing_path: object = None,
    browser_language: object = None,
    country: object = None,
    header_country_code: object = None,
    heard_from: object = None,
    heard_from_detail: object = None,
) -> dict[str, Any]:
    """Columns to store. Always includes ``source``. Omits empty optional fields.

    A bad value is dropped. It never rejects the signup.
    """
    campaign_token = clean_token(campaign)
    utm_source_token = clean_token(utm_source)
    host = referrer_host(referrer)
    fields: dict[str, Any] = {
        "source": meaningful_source(campaign_token, utm_source_token, host),
    }
    if host:
        fields["referrer"] = host
    if utm_source_token:
        fields["utm_source"] = utm_source_token
    medium = clean_token(utm_medium)
    if medium:
        fields["utm_medium"] = medium
    campaign_name = clean_token(utm_campaign)
    if campaign_name:
        fields["utm_campaign"] = campaign_name
    path = clean_path(landing_path)
    if path:
        fields["landing_path"] = path
    language = clean_language(browser_language)
    if language:
        fields["browser_language"] = language
    country_code = clean_country(country) or clean_country(header_country_code)
    if country_code:
        fields["country"] = country_code
    heard = clean_heard_from(heard_from)
    if heard:
        fields["heard_from"] = heard
        if heard == "other":
            detail = clean_detail(heard_from_detail)
            if detail:
                fields["heard_from_detail"] = detail
    return fields
