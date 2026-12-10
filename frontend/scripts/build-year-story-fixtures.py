"""Build anonymized year-story fixtures from the prepared diary store.

Usernames, fetch logs, and attempt traces are dropped. Film titles stay:
they are the public works in the diary. Letterboxd poster URLs are kept
when the store already has one. TMDB urls are not copied.
"""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
STORE = ROOT / "backend" / "data" / "year_wrapped" / "2026"
OUT = ROOT / "frontend" / "src" / "lib" / "story-year" / "fixtures"
LB = (
    "https://a.ltrbxd.com/resized/film-poster/1/1/7/7/4/8/9/"
    "1177489-100-meters-2025-0-230-0-345-crop.jpg?v=8624aa1018"
)


def load(name: str) -> dict:
    return json.loads((STORE / name).read_text(encoding="utf-8"))


def files() -> list[dict]:
    rows = []
    for path in sorted(STORE.glob("*.json")):
        if path.name == "index.json":
            continue
        rows.append(json.loads(path.read_text(encoding="utf-8")))
    return rows


def slug_of(row: dict) -> str:
    if row.get("slug"):
        return str(row["slug"])
    url = str(row.get("film_url") or "")
    marker = "/film/"
    if marker in url:
        return url.split(marker, 1)[1].strip("/").split("/")[0]
    return str(row.get("title") or "film")


def letterboxd(url: str | None) -> str | None:
    if url and "ltrbxd.com" in url and "tmdb.org" not in url:
        return url
    return None


def poster_for(entry: dict, tops: list[dict]) -> str | None:
    own = letterboxd(entry.get("poster_url"))
    if own:
        return own
    slug = slug_of(entry)
    for row in tops:
        if slug_of(row) == slug:
            return letterboxd(row.get("poster_url"))
    return None


def compact_entry(entry: dict, tops: list[dict], *, keep_rating: bool = True) -> dict:
    poster = poster_for(entry, tops)
    row = {
        "title": entry.get("title"),
        "release_year": entry.get("release_year"),
        "watch_date": entry.get("watch_date"),
        "rating": entry.get("rating") if keep_rating else None,
        "rewatch": bool(entry.get("rewatch")),
        "slug": slug_of(entry),
        "film_url": entry.get("film_url"),
    }
    if poster:
        row["poster_url"] = poster
        row["poster_source"] = "letterboxd"
    return row


def payload(username: str, entries: list[dict], *, source: str = "diary_html", status: str | None = None, extra: dict | None = None) -> dict:
    ratings = [row["rating"] for row in entries if isinstance(row.get("rating"), (int, float))]
    rewatches = sum(1 for row in entries if row.get("rewatch"))
    body = {
        "ok": True,
        "username": username,
        "year": 2026,
        "source": source,
        "stored": source != "unavailable",
        "stats": {
            "entry_count": len(entries),
            "unique_films": len({row.get("slug") for row in entries}),
            "rewatch_known": True,
            "rewatch_count": rewatches,
            "rated_count": len(ratings),
            "average_rating": round(sum(ratings) / len(ratings), 2) if ratings else None,
            "top_rated": [
                {
                    "title": row.get("title"),
                    "release_year": row.get("release_year"),
                    "rating": row.get("rating"),
                    "watch_date": row.get("watch_date"),
                    "film_url": row.get("film_url"),
                    **({"poster_url": row["poster_url"], "poster_source": "letterboxd"} if row.get("poster_url") else {}),
                }
                for row in sorted(entries, key=lambda item: (-(item.get("rating") or 0), item.get("title") or ""))
                if isinstance(row.get("rating"), (int, float))
            ][:5],
        },
        "entries": entries,
        "reviews": [],
    }
    if status:
        body["status"] = status
    if extra:
        body.update(extra)
    return body


def write(fixture_id: str, note: str, body: dict) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / f"{fixture_id}.json").write_text(
        json.dumps({"id": fixture_id, "sourceNote": note, "payload": body}, ensure_ascii=False, indent=1) + "\n",
        encoding="utf-8",
    )


def film(title: str, slug: str, date: str, rating: float | None, *, year: int = 2020, rewatch: bool = False, runtime: int | None = 100, cast: list[str] | None = None, directors: list[str] | None = None, poster: str | None = LB) -> dict:
    row = {
        "title": title,
        "release_year": year,
        "watch_date": date,
        "rating": rating,
        "rewatch": rewatch,
        "slug": slug,
        "film_url": f"https://letterboxd.com/film/{slug}/",
        "runtime": runtime,
        "cast": cast or [],
        "directors": directors or [],
    }
    if poster:
        row["poster_url"] = poster
        row["poster_source"] = "letterboxd"
    return row


def main() -> None:
    diaries = files()
    one = next(row for row in diaries if row.get("username") == "watchthemengo")
    three = next(row for row in diaries if len(row.get("entries") or []) == 3)
    heavy = next(row for row in diaries if len(row.get("entries") or []) >= 500)
    no_rewatch = min(
        (row for row in diaries if len(row.get("entries") or []) >= 12 and all(not entry.get("rewatch") for entry in row["entries"]) and any(entry.get("rating") is not None for entry in row["entries"])),
        key=lambda row: len(row["entries"]),
    )
    with_rewatch = min(
        (row for row in diaries if 20 <= len(row.get("entries") or []) <= 40 and any(entry.get("rewatch") for entry in row["entries"])),
        key=lambda row: len(row["entries"]),
    )

    tops = one.get("stats", {}).get("top_rated") or []
    one_entries = [compact_entry(entry, tops) for entry in one["entries"]]
    write("tiny-one", "One dated 2026 diary entry. Username removed. Poster is the Letterboxd image already on that film.", payload("deniz", one_entries))

    three_tops = three.get("stats", {}).get("top_rated") or []
    write("tiny-three", "Three dated 2026 diary entries. Username removed.", payload("ece", [compact_entry(entry, three_tops) for entry in three["entries"]]))

    write("empty", "Stored diary with zero 2026 entries. Username removed.", payload("nida", []))

    heavy_tops = heavy.get("stats", {}).get("top_rated") or []
    heavy_entries = [compact_entry(entry, heavy_tops) for entry in heavy["entries"][:520]]
    write("heavy", "500+ dated 2026 diary entries. Username removed. Letterboxd posters kept where the store had them.", payload("kuzey", heavy_entries))

    base_entries = [compact_entry(entry, with_rewatch.get("stats", {}).get("top_rated") or []) for entry in with_rewatch["entries"]]
    write("no-credits", "Dated diary with ratings and rewatches. No cast, directors, reviews, or runtimes in the store.", payload("poyraz", base_entries))

    bare = []
    for entry in base_entries:
        row = dict(entry)
        row.pop("poster_url", None)
        row.pop("poster_source", None)
        bare.append(row)
    write("missing-posters", "Same shape as a stored diary with every poster removed, so cards use the title fallback.", payload("defne", bare))

    quiet_tops = no_rewatch.get("stats", {}).get("top_rated") or []
    write("no-rewatches", "Dated diary whose rewatch flags are all false. Username removed.", payload("lina", [compact_entry(entry, quiet_tops) for entry in no_rewatch["entries"]]))

    unrated = [compact_entry(entry, quiet_tops, keep_rating=False) for entry in no_rewatch["entries"][:8]]
    write("no-ratings", "Eight dated films with the ratings stripped. Derived status is no_ratings.", payload("mare", unrated))

    write("private", "No prepared diary. The screen treats this as private or missing.", {
        "ok": True,
        "username": "ada",
        "year": 2026,
        "source": "unavailable",
        "stored": False,
        "message": "No prepared 2026 diary.",
        "stats": {"entry_count": 0, "top_rated": []},
        "entries": [],
    })

    undated = [
        {"title": "Heat", "release_year": 1995, "watch_date": None, "rating": 5, "rewatch": False, "slug": "heat", "film_url": "https://letterboxd.com/film/heat/"},
        {"title": "Ali: Fear Eats the Soul", "release_year": 1974, "watch_date": None, "rating": 4, "rewatch": False, "slug": "ali-fear-eats-the-soul", "film_url": "https://letterboxd.com/film/ali-fear-eats-the-soul/"},
    ]
    write("diary-not-used", "Films logged with no diary date. The year cannot be ordered.", payload("sarp", undated))

    partial_films = [
        film(f"Partial {month}", f"partial-{month}", f"2026-{month:02d}-02", 5 if month == 1 else 4, year=1990 + month)
        for month in range(1, 11)
    ]
    write("partial", "RSS-shaped partial year. Cards use the rows we have and say the year is incomplete.", payload(
        "kiyi",
        partial_films,
        source="rss",
        extra={"coverage": {"partial": True, "source": "rss", "oldest_watch": "2026-01-02", "newest_watch": "2026-10-02", "feed_items": 10}},
    ))

    english = [
        film("Heat", "heat", "2026-01-04", 5, year=1995, runtime=170),
        film("Past Lives", "past-lives", "2026-02-11", 4.5, year=2023, runtime=106),
        film("Aftersun", "aftersun", "2026-03-08", 5, year=2022, runtime=102),
        film("Columbus", "columbus-2017", "2026-04-02", 4, year=2017, runtime=104),
        film("First Cow", "first-cow", "2026-06-14", 3.5, year=2019, runtime=122, rewatch=True),
        film("Showing Up", "showing-up", "2026-08-19", 4, year=2022, runtime=108),
        film("Old Joy", "old-joy", "2026-09-03", 3, year=2006, runtime=76),
        film("Wendy and Lucy", "wendy-and-lucy", "2026-11-21", 4, year=2008, runtime=80),
    ]
    english_body = payload("nisa", english)
    english_body["reviews"] = [
        {"title": "Heat", "date": "2026-01-04", "lang": "en", "text": "The ending still wrecks me."},
        {"title": "Past Lives", "date": "2026-02-11", "lang": "en", "text": "I laughed through the whole credits."},
    ]
    write("english-reviews", "English review lines. No cast list, so the actor and joke slots stay hidden.", english_body)

    actor = "Greta Lee"
    director = "Celine Sciamma"
    credits = [
        film("Heat", "heat", "2026-01-04", 5, year=1995, runtime=170, cast=[actor, "Al Pacino"], directors=[director]),
        film("Past Lives", "past-lives", "2026-02-11", 4.5, year=2023, runtime=106, cast=[actor, "Teo Yoo"], directors=["Celine Song"]),
        film("Aftersun", "aftersun", "2026-03-08", 5, year=2022, runtime=102, cast=[actor, "Paul Mescal"], directors=[director]),
        film("Petite Maman", "petite-maman", "2026-04-04", 4, year=2021, runtime=72, cast=[actor], directors=[director]),
        film("Columbus", "columbus-2017", "2026-05-05", 3.5, year=2017, runtime=104, cast=["John Cho"]),
        film("Showing Up", "showing-up", "2026-06-06", 4, year=2022, runtime=108, rewatch=True),
        film("First Cow", "first-cow", "2026-07-07", 3, year=2019, runtime=122),
        film("Wendy and Lucy", "wendy-and-lucy", "2026-08-08", 4, year=2008, runtime=80),
        film("Old Joy", "old-joy", "2026-09-09", 3.5, year=2006, runtime=76),
        film("Meek's Cutoff", "meeks-cutoff", "2026-10-10", 4, year=2010, runtime=104),
        film("Certain Women", "certain-women", "2026-11-11", 4.5, year=2016, runtime=107),
        film("Night Moves", "night-moves", "2026-11-20", 2, year=2013, runtime=112, poster=None),
    ]
    credits[-1]["poster_url"] = "https://image.tmdb.org/t/p/w342/night-moves.jpg"
    credits[-1]["poster_source"] = "tmdb"
    credits_body = payload("yeliz", credits)
    credits_body["reviews"] = [
        {"title": "Heat", "date": "2026-01-04", "lang": "en", "text": "The ending still wrecks me."},
        {"title": "Past Lives", "date": "2026-02-11", "lang": "en", "text": "Greta Lee is the reason I stayed."},
        {"title": "Certain Women", "date": "2026-11-11", "lang": "en", "text": "A quiet film, and I mean that kindly."},
    ]
    write("with-credits", "Synthetic diary: one actor in four films, a review line that names them, Letterboxd posters, and one TMDB-only poster that must not be used.", credits_body)

    quiet = [
        film("Heat", "heat", "2026-01-04", 4, year=1995, runtime=170),
        film("Past Lives", "past-lives", "2026-03-02", 3.5, year=2023, runtime=106),
        film("Aftersun", "aftersun", "2026-04-08", 4.5, year=2022, runtime=102),
        film("Columbus", "columbus-2017", "2026-05-02", 4, year=2017, runtime=104),
        film("First Cow", "first-cow", "2026-06-14", 3, year=2019, runtime=122),
        film("Showing Up", "showing-up", "2026-08-19", 4, year=2022, runtime=108),
        film("Old Joy", "old-joy", "2026-09-03", 3.5, year=2006, runtime=76),
        film("Wendy and Lucy", "wendy-and-lucy", "2026-11-21", 4, year=2008, runtime=80),
    ]
    write("no-reviews", "Ratings and runtimes, and an explicit no_reviews status. Review cards stay off.", payload("berk", quiet, status="no_reviews"))

    names = [
        "tiny-one", "tiny-three", "empty", "heavy", "no-credits", "missing-posters",
        "no-rewatches", "no-ratings", "private", "diary-not-used", "partial",
        "english-reviews", "with-credits", "no-reviews",
    ]
    print("wrote", len(names), "fixtures")
    for name in names:
        size = (OUT / f"{name}.json").stat().st_size
        print(f"  {name}: {size} bytes")


if __name__ == "__main__":
    main()
