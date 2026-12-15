"""Allow-list for hotlinked Letterboxd posters so a share PNG can read the pixels."""

from urllib.parse import urlparse

ALLOWED_POSTER_HOSTS = {"a.ltrbxd.com"}


def allowed_poster_src(src: str) -> str:
    parsed = urlparse((src or "").strip())
    host = (parsed.hostname or "").lower()
    if parsed.scheme != "https" or host not in ALLOWED_POSTER_HOSTS:
        raise ValueError("poster host is not allowed")
    if ".." in parsed.path or not parsed.path.startswith("/resized/"):
        raise ValueError("poster path is not allowed")
    query = f"?{parsed.query}" if parsed.query else ""
    return f"https://{host}{parsed.path}{query}"
