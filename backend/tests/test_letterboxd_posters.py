import json

import pytest

from app.services.diary_year import FetchedPage
from app.services.letterboxd_posters import (
    LetterboxdBlocked,
    PosterResolver,
    film_slug,
    poster_url_from_film_html,
    tmdb_year_matches,
)

HTML = (
    '<img src="https://a.ltrbxd.com/resized/film-poster/1/2/3/4/5/12345-other-film-0-230-0-345-crop.jpg?v=aaa">'
    '<img src="https://a.ltrbxd.com/resized/film-poster/3/7/8/7/0/37870-another-woman-0-600-0-900-crop.jpg?v=5071148630">'
)


def _page(text="", status=200):
    return FetchedPage(status_code=status, text=text, headers={}, elapsed_ms=1, fetcher="test", url="u")


def test_film_slug_from_url():
    assert film_slug("https://letterboxd.com/film/another-woman/") == "another-woman"
    assert film_slug("https://letterboxd.com/film/a-bug-s-life") == "a-bug-s-life"
    assert film_slug(None) is None
    assert film_slug("https://letterboxd.com/semihmutsuz/") is None


def test_poster_prefers_the_slug_file_and_resizes_to_230():
    url = poster_url_from_film_html(HTML, "another-woman")
    assert url == "https://a.ltrbxd.com/resized/film-poster/3/7/8/7/0/37870-another-woman-0-230-0-345-crop.jpg?v=5071148630"


def test_poster_falls_back_to_first_poster_when_filename_differs():
    html = '<img src="https://a.ltrbxd.com/resized/film-poster/4/9/9/7/2/5/499725-bir-mac-gunlugu-0-600-0-900-crop.jpg?v=57e8">'
    url = poster_url_from_film_html(html, "a-soccer-game-journal")
    assert url and "499725-bir-mac-gunlugu-0-230-0-345-crop.jpg?v=57e8" in url


def test_tmdb_year_matches_requires_both_years_equal():
    assert tmdb_year_matches(2015, "2015-03-01") is True
    assert tmdb_year_matches(2015, "2018-01-01") is False
    assert tmdb_year_matches(None, "2015-01-01") is False
    assert tmdb_year_matches(2015, None) is False


def test_no_poster_in_html_returns_none():
    assert poster_url_from_film_html("<html></html>", "x") is None


def test_empty_poster_placeholder_is_rejected():
    html = '<img src="https://s.ltrbxd.com/static/img/empty-poster-1000-x.png">'
    assert poster_url_from_film_html(html, "nope") is None


def test_backdrop_and_og_image_are_not_used_as_posters():
    html = (
        '<meta property="og:image" content="https://a.ltrbxd.com/resized/sm/upload/aa/bb/cc/dd/'
        'backdrop-0-1000-0-563-crop.jpg?v=1">'
        '<script type="application/ld+json">{"image":"https://a.ltrbxd.com/resized/sm/upload/aa/bb/cc/dd/'
        'backdrop-0-1000-0-563-crop.jpg?v=1"}</script>'
        '<img src="https://a.ltrbxd.com/resized/film-poster/1/2/3/heat-0-230-0-345-crop.jpg?v=9">'
    )
    url = poster_url_from_film_html(html, "heat")
    assert url == "https://a.ltrbxd.com/resized/film-poster/1/2/3/heat-0-230-0-345-crop.jpg?v=9"


def test_landscape_json_ld_falls_through_to_markup_poster():
    html = (
        '<script type="application/ld+json">{"image":"https://a.ltrbxd.com/resized/sm/upload/kd/dn/w8/u2/'
        'wide-0-1000-0-563-crop.jpg?v=1"}</script>'
        '<img src="https://a.ltrbxd.com/resized/film-poster/3/7/8/7/0/37870-another-woman-0-600-0-900-crop.jpg?v=5071148630">'
    )
    url = poster_url_from_film_html(html, "another-woman")
    assert url == "https://a.ltrbxd.com/resized/film-poster/3/7/8/7/0/37870-another-woman-0-230-0-345-crop.jpg?v=5071148630"


def test_resolver_caches_by_slug_and_rate_limits():
    calls, sleeps = [], []

    def fetch(url, timeout):
        calls.append(url)
        return _page(HTML)

    resolver = PosterResolver(fetch=fetch, delay=1.0, sleeper=sleeps.append)
    first = resolver.resolve("another-woman")
    second = resolver.resolve("another-woman")
    assert first == second and first
    assert calls == ["https://letterboxd.com/film/another-woman/"]
    assert resolver.stats["cache_hits"] == 1


def test_resolver_retries_server_errors_then_succeeds():
    responses = [_page("", 503 - 3), _page("", 500), _page(HTML)]
    seen = []

    def fetch(url, timeout):
        seen.append(url)
        return responses[len(seen) - 1]

    resolver = PosterResolver(fetch=fetch, delay=0, sleeper=lambda _s: None)
    assert resolver.resolve("another-woman")
    assert len(seen) == 3


def test_resolver_gives_up_after_three_failures_without_caching():
    resolver = PosterResolver(fetch=lambda u, t: _page("", 500), delay=0, sleeper=lambda _s: None)
    assert resolver.resolve("x") is None
    assert resolver.stats["failed"] == 1
    assert "x" not in resolver.cache


def test_resolver_404_is_not_found():
    resolver = PosterResolver(fetch=lambda u, t: _page("Not found", 404), delay=0, sleeper=lambda _s: None)
    assert resolver.resolve("nope") is None
    assert resolver.stats["not_found"] == 1


def test_resolver_stops_when_letterboxd_keeps_challenging():
    resolver = PosterResolver(
        fetch=lambda u, t: _page("<title>Just a moment...</title>", 403),
        delay=0,
        sleeper=lambda _s: None,
    )
    with pytest.raises(LetterboxdBlocked):
        for slug in ("a", "b", "c", "d", "e", "f"):
            resolver.resolve(slug)


def test_resolver_cache_file_round_trip(tmp_path):
    path = tmp_path / "cache.json"
    first = PosterResolver(fetch=lambda u, t: _page(HTML), delay=0, sleeper=lambda _s: None, cache_path=path)
    first.resolve("another-woman")
    first.close()
    second = PosterResolver(fetch=lambda u, t: pytest.fail("should come from cache"), cache_path=path)
    assert second.resolve("another-woman")


def _store(tmp_path, monkeypatch, poster):
    monkeypatch.setenv("YEAR_WRAPPED_DIR", str(tmp_path))
    from app.services.follower_refresh import import_prepared_export

    import_prepared_export({
        "owner": "semihmutsuz",
        "semihmutsuz_diary": {
            "username": "semihmutsuz",
            "entries": [
                {"title": "Another Woman", "release_year": 1988, "film_url": "https://letterboxd.com/film/another-woman/", "watch_date": "2026-02-12", "rating": 5.0},
                {"title": "Nope", "release_year": 2000, "film_url": "https://letterboxd.com/film/nope/", "watch_date": "2026-02-13", "rating": 4.5},
            ],
        },
        "backfill": {"users": []},
    })
    path = tmp_path / "2026" / "semihmutsuz.json"
    doc = json.loads(path.read_text(encoding="utf-8"))
    for row in doc["stats"]["top_rated"]:
        row["poster_url"] = poster
    path.write_text(json.dumps(doc), encoding="utf-8")
    return path


def _resolver():
    def fetch(url, timeout):
        return _page(HTML) if url.endswith("/another-woman/") else _page("Not found", 404)

    return PosterResolver(fetch=fetch, delay=0, sleeper=lambda _s: None)


def test_enrich_letterboxd_overwrites_tmdb_and_keeps_existing_when_letterboxd_has_none(monkeypatch, tmp_path):
    path = _store(tmp_path, monkeypatch, "https://image.tmdb.org/t/p/w342/old.jpg")
    monkeypatch.delenv("TMDB_API_KEY", raising=False)
    from app.services.follower_refresh import enrich_letterboxd_posters

    report = enrich_letterboxd_posters(2026, only=["semihmutsuz"], overwrite=True, resolver=_resolver())
    rows = {r["title"]: r for r in json.loads(path.read_text(encoding="utf-8"))["stats"]["top_rated"]}
    assert rows["Another Woman"]["poster_url"].startswith("https://a.ltrbxd.com/")
    assert rows["Another Woman"]["poster_source"] == "letterboxd"
    assert rows["Nope"]["poster_url"] == "https://image.tmdb.org/t/p/w342/old.jpg"
    assert rows["Nope"]["poster_source"] == "tmdb"
    assert report["counts"] == {"letterboxd": 1, "tmdb_fallback": 0, "kept_existing": 1, "missing": 0}


def test_enrich_letterboxd_without_overwrite_upgrades_a_tmdb_poster(monkeypatch, tmp_path):
    path = _store(tmp_path, monkeypatch, "https://image.tmdb.org/t/p/w342/old.jpg")
    from app.services.follower_refresh import enrich_letterboxd_posters

    report = enrich_letterboxd_posters(2026, only=["semihmutsuz"], overwrite=False, resolver=_resolver())
    rows = {r["title"]: r for r in json.loads(path.read_text(encoding="utf-8"))["stats"]["top_rated"]}
    assert rows["Another Woman"]["poster_url"].startswith("https://a.ltrbxd.com/")
    assert rows["Another Woman"]["poster_source"] == "letterboxd"
    assert rows["Nope"]["poster_url"].endswith("old.jpg")
    assert report["counts"]["letterboxd"] == 1


def test_enrich_letterboxd_uses_tmdb_only_as_fallback(monkeypatch, tmp_path):
    path = _store(tmp_path, monkeypatch, None)
    monkeypatch.setenv("TMDB_API_KEY", "test-key")
    monkeypatch.setattr(
        "app.services.follower_refresh._tmdb_poster",
        lambda title, year: "https://image.tmdb.org/t/p/w342/" + title.lower().replace(" ", "-") + ".jpg",
    )
    from app.services.follower_refresh import enrich_letterboxd_posters

    report = enrich_letterboxd_posters(2026, only=["semihmutsuz"], overwrite=True, resolver=_resolver())
    rows = {r["title"]: r for r in json.loads(path.read_text(encoding="utf-8"))["stats"]["top_rated"]}
    assert rows["Another Woman"]["poster_source"] == "letterboxd"
    assert rows["Nope"]["poster_source"] == "tmdb"
    assert rows["Nope"]["poster_url"].endswith("/nope.jpg")
    assert report["counts"]["tmdb_fallback"] == 1


def test_enrich_letterboxd_reports_a_block_and_keeps_files(monkeypatch, tmp_path):
    path = _store(tmp_path, monkeypatch, "https://image.tmdb.org/t/p/w342/old.jpg")
    from app.services.follower_refresh import enrich_letterboxd_posters

    blocked = PosterResolver(fetch=lambda u, t: _page("<title>Just a moment...</title>", 403), delay=0, sleeper=lambda _s: None)
    blocked._blocks = 4
    report = enrich_letterboxd_posters(2026, only=["semihmutsuz"], overwrite=True, resolver=blocked)
    assert report["blocked"] is True
    rows = json.loads(path.read_text(encoding="utf-8"))["stats"]["top_rated"]
    assert all(r["poster_url"].endswith("old.jpg") for r in rows)

def test_poster_from_json_ld_when_markup_has_no_film_poster_url():
    html = (
        '<script type="application/ld+json">/* <![CDATA[ */ {"image":"https://a.ltrbxd.com/resized/sm/upload/kd/dn/w8/u2/'
        '2qAgGeYdLjelOEqjW9FYvPHpplC-0-600-0-900-crop.jpg?v=4c238c1082","@type":"Movie"}<\/script>'
        '<img src="https://s.ltrbxd.com/static/img/empty-poster-1000-x.png">'
    )
    url = poster_url_from_film_html(html, "braveheart")
    assert url == "https://a.ltrbxd.com/resized/sm/upload/kd/dn/w8/u2/2qAgGeYdLjelOEqjW9FYvPHpplC-0-230-0-345-crop.jpg?v=4c238c1082"


def test_enrich_letterboxd_includes_diary_files_missing_from_the_index(monkeypatch, tmp_path):
    path = _store(tmp_path, monkeypatch, "https://image.tmdb.org/t/p/w342/old.jpg")
    (tmp_path / "2026" / "index.json").write_text(json.dumps({"seed": "someoneelse", "followers": []}), encoding="utf-8")
    from app.services.follower_refresh import _stored_usernames, enrich_letterboxd_posters

    assert _stored_usernames(2026) == ["semihmutsuz"]
    enrich_letterboxd_posters(2026, overwrite=True, resolver=_resolver())
    rows = {r["title"]: r for r in json.loads(path.read_text(encoding="utf-8"))["stats"]["top_rated"]}
    assert rows["Another Woman"]["poster_source"] == "letterboxd"


def test_enrich_letterboxd_keeps_generated_at_and_fetch_fields(monkeypatch, tmp_path):
    path = _store(tmp_path, monkeypatch, "https://image.tmdb.org/t/p/w342/old.jpg")
    doc = json.loads(path.read_text(encoding="utf-8"))
    doc.update({"generated_at": "2026-12-04T11:47:30Z", "fetch_ms": 7215, "cached": False})
    path.write_text(json.dumps(doc), encoding="utf-8")
    from app.services.follower_refresh import enrich_letterboxd_posters

    enrich_letterboxd_posters(2026, only=["semihmutsuz"], overwrite=True, resolver=_resolver())
    after = json.loads(path.read_text(encoding="utf-8"))
    assert (after["generated_at"], after["fetch_ms"], after["cached"]) == ("2026-12-04T11:47:30Z", 7215, False)
