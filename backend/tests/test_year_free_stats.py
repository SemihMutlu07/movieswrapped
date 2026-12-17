"""Free year stats from diary rows and TMDB fields already on those rows.

No Letterboxd or TMDB request. Genres and hearts stay empty when the stored
diary does not carry them.
"""

from __future__ import annotations

import json
from pathlib import Path

from app.services.diary_year import compute_year_stats

ROOT = Path(__file__).resolve().parents[2]
SEMIH_DIARY = ROOT / "frontend" / "src" / "lib" / "story-lab" / "data" / "semihmutsuz-2026.json"

DUNE = {
    "title": "Dune",
    "release_year": 2021,
    "watch_date": "2026-12-07",
    "rating_fixed": 3.5,
    "rewatch": True,
    "slug": "dune-2021",
    "runtime": 155,
    "cast": ["Timothée Chalamet", "Zendaya", "Rebecca Ferguson", "Oscar Isaac"],
    "directors": ["Denis Villeneuve"],
    "tmdb_poster": "/d5NXSklXo0qyIYkgV94XAgMIckC.jpg",
}


def _semih_entries() -> list[dict]:
    films = json.loads(SEMIH_DIARY.read_text(encoding="utf-8"))
    return [
        {
            "title": film["title"],
            "release_year": film.get("release_year"),
            "watch_date": film["watch_date"],
            "rating_fixed": film.get("rating_fixed"),
            "rewatch": film.get("rewatch"),
            "slug": film.get("slug"),
            "runtime": film.get("runtime"),
            "cast": film.get("cast") or [],
            "directors": film.get("directors") or [],
            "tmdb_poster": film.get("tmdb_poster"),
        }
        for film in films
    ]


def test_semihmutsuz_2026_diary_matches_the_stored_film_file():
    stats = compute_year_stats(_semih_entries())
    assert stats["first_film"]["title"] == "CMXXIV"
    assert stats["first_film"]["watch_date"] == "2026-01-01"
    assert stats["last_film"]["title"] == "Wild Horse Nine"
    assert stats["top_director"] == {"name": "Alfred Hitchcock", "count": 5}
    assert stats["top_actor"] == {"name": "Robert Downey Jr.", "count": 7}
    assert stats["rewatch_count"] == 15
    assert stats["busiest_month"] == "2026-08"
    assert stats["busiest_month_count"] == 25
    assert stats["busiest_day"] == {"date": "2026-03-14", "count": 7}
    assert stats["longest_streak"] == {"days": 8, "start": "2026-02-11", "end": "2026-02-18"}
    assert stats["five_star_count"] == 14
    assert stats["longest_film"]["slug"] == "la-commune-paris-1871"
    assert stats["longest_film"]["runtime"] == 345
    assert stats["average_rating"] == 3.37
    # The diary file has credits and runtimes, not genres or Letterboxd likes.
    assert stats["top_genre"] is None
    assert stats["heart_count"] is None


def test_a_dec_7_dune_rewatch_is_the_last_film_and_the_16th_rewatch():
    stats = compute_year_stats([*_semih_entries(), DUNE])
    assert stats["last_film"]["title"] == "Dune"
    assert stats["last_film"]["watch_date"] == "2026-12-07"
    assert stats["last_film"]["rewatch"] is True
    assert stats["rewatch_count"] == 16
    assert stats["first_film"]["title"] == "CMXXIV"
    assert stats["five_star_count"] == 14
    assert stats["longest_film"]["runtime"] == 345


def test_genre_and_hearts_come_from_fields_already_on_the_row():
    entries = [
        {"title": "A", "watch_date": "2026-01-01", "rating": 5, "rewatch": False, "genres": ["Drama"], "liked": True, "runtime": 90},
        {"title": "B", "watch_date": "2026-01-02", "rating": 4, "rewatch": False, "genres": ["Drama", "Drama"], "liked": False},
        {"title": "C", "watch_date": "2026-01-03", "rating": 3, "rewatch": True, "genres": [{"name": "Comedy"}], "liked": True},
    ]
    stats = compute_year_stats(entries)
    assert stats["top_genre"] == {"name": "Drama", "count": 2}
    assert stats["heart_count"] == 2
    assert stats["five_star_count"] == 1
    assert stats["rewatch_count"] == 1


def test_empty_year_and_a_diary_without_tmdb_fields():
    empty = compute_year_stats([])
    assert empty["entry_count"] == 0
    assert empty["first_film"] is None
    assert empty["last_film"] is None
    assert empty["top_director"] is None
    assert empty["top_actor"] is None
    assert empty["top_genre"] is None
    assert empty["busiest_day"] is None
    assert empty["longest_streak"] is None
    assert empty["five_star_count"] == 0
    assert empty["longest_film"] is None
    assert empty["heart_count"] is None
    assert empty["average_rating"] is None
    assert empty["rewatch_count"] == 0

    tiny = compute_year_stats([
        {"title": "Heat", "watch_date": "2026-03-01", "rating": 4, "rewatch": False},
    ])
    assert tiny["first_film"]["title"] == "Heat"
    assert tiny["last_film"]["title"] == "Heat"
    assert tiny["top_director"] is None
    assert tiny["top_actor"] is None
    assert tiny["longest_film"] is None
    assert tiny["longest_streak"] == {"days": 1, "start": "2026-03-01", "end": "2026-03-01"}
    assert tiny["heart_count"] is None
