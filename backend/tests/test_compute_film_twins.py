"""Film Twin matching: IDF, shrinkage, hub cap, cold-start, opt-out, posters."""

from __future__ import annotations

from pathlib import Path

from scripts.compute_film_twins import (
    MIN_SHARED_RATED,
    apply_twin_to_row,
    assign_twins,
    build_pool,
    compute_matches,
    document_frequency,
    hub_cap,
    idf,
    load_opt_out,
    main,
    pair_score,
    pick_signature_films,
    pick_unseen_favorites,
    rating_closeness,
    shrinkage,
)


POSTER = "https://a.ltrbxd.com/resized/film-poster/{slug}.jpg"


def _entry(slug: str, rating: float | None, title: str | None = None) -> dict:
    return {
        "slug": slug,
        "title": title or slug.replace("-", " ").title(),
        "rating": rating,
        "watch_date": "2026-03-01",
        "film_url": f"https://letterboxd.com/film/{slug}/",
        "poster_url": POSTER.format(slug=slug),
    }


def _row(username: str, films: list[tuple[str, float | None]], status: str = "ok") -> dict:
    entries = [_entry(slug, rating) for slug, rating in films]
    return {
        "username": username,
        "year": 2026,
        "status": status,
        "payload": {
            "ok": True,
            "username": username,
            "year": 2026,
            "entries": entries,
            "stats": {"entry_count": len(entries)},
        },
        "stats": {"entry_count": len(entries)},
    }


def _catalog(slugs: list[str], missing: set[str] | None = None) -> dict:
    missing = missing or set()
    films = {}
    for slug in slugs:
        films[slug] = {
            "slug": slug,
            "title": slug.replace("-", " ").title(),
            "poster_url": None if slug in missing else POSTER.format(slug=slug),
        }
    return films


SHARED = [
    ("heat", 4.5),
    ("past-lives", 5.0),
    ("aftersun", 4.5),
    ("columbus-2017", 4.0),
    ("showing-up", 4.5),
    ("first-cow", 4.0),
]


def test_idf_prefers_niche_films():
    assert idf("rare", {"rare": 1, "hit": 10}, 10) > idf("hit", {"rare": 1, "hit": 10}, 10)


def test_idf_weighting_ranks_niche_overlap_above_blockbuster_overlap():
    blockbusters = [(f"hit-{i}", 4.5) for i in range(6)]
    niche = [(f"rare-{i}", 4.5) for i in range(6)]
    extras = [(f"solo-{i}", 3.0) for i in range(4)]
    rows = [
        _row("ada", blockbusters + extras),
        _row("bea", blockbusters + extras),
        _row("cam", niche + extras),
        _row("dee", niche + extras),
    ]
    # Many other users logged the blockbusters, nobody else logged the niche set.
    for i in range(8):
        rows.append(_row(f"crowd{i}", blockbusters + [(f"other-{i}", 3.0)]))
    pool = build_pool(rows)
    df = document_frequency(pool)
    n = len(pool)
    hit = pair_score(pool["ada"], pool["bea"], df, n)
    rare = pair_score(pool["cam"], pool["dee"], df, n)
    assert hit is not None and rare is not None
    assert rare["score"] > hit["score"]


def test_shrinkage_and_minimum_shared_rated():
    assert shrinkage(5) == 5 / 10
    assert shrinkage(20) > shrinkage(5)
    left = {
        "ratings": {f"f{i}": 4.0 for i in range(4)},
        "watched": {f"f{i}" for i in range(4)},
        "mean": 4.0,
        "titles": {},
    }
    right = {
        "ratings": {f"f{i}": 4.0 for i in range(4)},
        "watched": {f"f{i}" for i in range(4)},
        "mean": 4.0,
        "titles": {},
    }
    df = {f"f{i}": 2 for i in range(4)}
    assert pair_score(left, right, df, 4) is None or pair_score(left, right, df, 4)["cold_start"] is True
    left["ratings"]["f4"] = 4.5
    right["ratings"]["f4"] = 4.5
    left["watched"].add("f4")
    right["watched"].add("f4")
    df["f4"] = 2
    scored = pair_score(left, right, df, 4)
    assert scored is not None
    assert scored["cold_start"] is False
    assert scored["shared_rated"] == MIN_SHARED_RATED


def test_mean_centered_closeness_ignores_generous_bias():
    # Both users are 0.5 above their own mean: closeness stays high even if raw stars differ.
    close = rating_closeness(5.0, 4.0, 4.5, 3.5)
    far = rating_closeness(5.0, 3.0, 4.5, 3.5)
    assert close > far
    assert close > 0.9


def test_hub_cap_falls_back_to_next_candidate():
    shared = SHARED + [("gift-a", 5.0)]
    rows = []
    # One hub shares the same diary with everyone.
    hub_films = shared + [("hub-gift", 5.0)]
    rows.append(_row("hub", hub_films))
    for i in range(8):
        films = list(SHARED) + [(f"gift-{i}", 5.0), (f"extra-{i}", 3.0)]
        # Give each user a unique gift the hub has not logged, and a personal extra.
        rows.append(_row(f"user{i}", films + [("hub-gift", 4.5)]))
    # A near-twin for user0 who is not the hub.
    rows.append(_row("near", list(SHARED) + [("gift-0", 4.0), ("near-gift", 5.0), ("hub-gift", 4.5)]))
    films = _catalog(
        [slug for row in rows for slug, _rating in [(e["slug"], e["rating"]) for e in row["payload"]["entries"]]]
        + ["hub-gift", "near-gift"]
    )
    # Ensure gift films exist in catalog with posters.
    for row in rows:
        for entry in row["payload"]["entries"]:
            films.setdefault(entry["slug"], {"slug": entry["slug"], "title": entry["title"], "poster_url": POSTER.format(slug=entry["slug"])})
    result = compute_matches(rows, films)
    assigned_to_hub = [name for name, twin in result["twins"].items() if twin and twin["twin_username"] == "hub"]
    assert result["hub_cap"] == hub_cap(result["pool_size"])
    assert len(assigned_to_hub) <= result["hub_cap"]
    assert result["hubs"].get("hub", 0) <= result["hub_cap"]


def test_cold_start_omits_when_overlap_is_thin():
    rows = [
        _row("ada", [("heat", 4.5), ("solo-a", 5.0)]),
        _row("bea", [("past-lives", 5.0), ("solo-b", 4.5)]),
        _row("cam", [("aftersun", 4.0)]),
    ]
    films = _catalog(["heat", "solo-a", "past-lives", "solo-b", "aftersun"])
    result = compute_matches(rows, films)
    assert result["twins"]["ada"] is None
    assert result["twins"]["bea"] is None
    assert result["omitted"] == 3


def test_cold_start_uses_watched_overlap_when_ratings_are_scarce():
    shared = [(f"watch-{i}", None) for i in range(8)]
    rows = [
        _row("ada", shared + [("ada-gift-src", 5.0), ("core-a", 4.5), ("wild-a", 4.5)]),
        _row("bea", shared + [("bea-gift", 5.0), ("core-a", 4.5), ("wild-a", 4.0)]),
        _row("cam", [("other", 3.0), ("cam-gift", 5.0)]),
    ]
    # Give both ada and bea two shared favorites so signature films can be picked,
    # plus gifts the other did not log.
    rows[0]["payload"]["entries"].extend([
        _entry("core-b", 5.0),
        _entry("wild-b", 4.5),
        _entry("bea-gift", None),
    ])
    # ada must not have logged bea-gift
    rows[0]["payload"]["entries"] = [e for e in rows[0]["payload"]["entries"] if e["slug"] != "bea-gift"]
    rows[1]["payload"]["entries"].extend([
        _entry("core-b", 4.5),
        _entry("wild-b", 4.0),
        _entry("ada-only-gift", 5.0),
    ])
    slugs = []
    for row in rows:
        slugs.extend(entry["slug"] for entry in row["payload"]["entries"])
    films = _catalog(slugs)
    pool = build_pool(rows)
    df = document_frequency(pool)
    scored = pair_score(pool["ada"], pool["bea"], df, len(pool))
    assert scored is not None
    twins = assign_twins(pool, films, df)
    # Cold-start may still omit if signature films cannot be filled; overlap itself must score.
    assert scored["cold_start"] is True
    assert scored["shared_watched"] >= 8
    assert "ada" in twins


def test_opt_out_excludes_username_from_pool_and_twins(tmp_path: Path):
    films_a = SHARED + [("gift-b", 5.0), ("gift-a", 5.0)]
    rows = [
        _row("ada", SHARED + [("gift-b", None), ("ada-only", 5.0)]),
        _row("bea", SHARED + [("gift-a", None), ("bea-only", 5.0)]),
        _row("opted", SHARED + [("gift-a", 5.0), ("gift-b", 5.0), ("opted-only", 5.0)]),
    ]
    # ada logged gift-b unrated so it is watched; gift for ada is bea-only.
    rows[0] = _row("ada", SHARED + [("bea-watch", 3.0)])
    rows[1] = _row("bea", SHARED + [("ada-watch", 3.0)])
    # Fix gifts: each twin needs a 4.5 the other did not log.
    rows[0]["payload"]["entries"].append(_entry("ada-love", 5.0))
    rows[1]["payload"]["entries"].append(_entry("bea-love", 5.0))
    slugs = [entry["slug"] for row in rows for entry in row["payload"]["entries"]]
    films = _catalog(slugs)
    opt_path = tmp_path / "opt.txt"
    opt_path.write_text("# comment\n@opted\n", encoding="utf-8")
    opt_out = load_opt_out(opt_path)
    assert "opted" in opt_out
    result = compute_matches(rows, films, opt_out)
    assert "opted" not in result["twins"]
    for twin in result["twins"].values():
        if twin:
            assert twin["twin_username"] != "opted"


def test_signature_films_are_distinct_and_require_posters():
    user = {
        "username": "ada",
        "watched": {"heat", "past-lives", "aftersun", "columbus-2017", "showing-up"},
        "ratings": {"heat": 5.0, "past-lives": 4.5, "aftersun": 4.0, "columbus-2017": 4.5, "showing-up": 4.0},
        "titles": {},
        "mean": 4.4,
    }
    twin = {
        "username": "bea",
        "watched": {"heat", "past-lives", "aftersun", "columbus-2017", "showing-up", "gift-film"},
        "ratings": {
            "heat": 5.0,
            "past-lives": 4.5,
            "aftersun": 4.5,
            "columbus-2017": 4.0,
            "showing-up": 4.5,
            "gift-film": 5.0,
        },
        "titles": {"gift-film": "Gift Film"},
        "mean": 4.5,
    }
    df = {slug: 2 for slug in user["watched"] | twin["watched"]}
    df["showing-up"] = 1
    df["gift-film"] = 1
    films = _catalog(list(df))
    picked = pick_signature_films(user, twin, films, df, 8)
    assert picked is not None
    slugs = {picked["core_film"]["slug"], picked["wildcard_film"]["slug"], picked["gift_film"]["slug"]}
    assert len(slugs) == 3
    assert picked["gift_film"]["slug"] == "gift-film"
    assert picked["core_film"]["poster"]
    assert picked["wildcard_film"]["poster"]
    assert picked["gift_film"]["poster"]

    no_poster = _catalog(list(df), missing={"gift-film", "heat", "past-lives", "aftersun", "columbus-2017", "showing-up"})
    assert pick_signature_films(user, twin, no_poster, df, 8) is None


def test_posterless_gift_is_skipped_for_the_next_candidate():
    user = {
        "username": "ada",
        "watched": {"heat", "past-lives"},
        "ratings": {"heat": 5.0, "past-lives": 4.5},
        "titles": {},
        "mean": 4.75,
    }
    twin = {
        "username": "bea",
        "watched": {"heat", "past-lives", "blank-gift", "real-gift"},
        "ratings": {"heat": 5.0, "past-lives": 4.5, "blank-gift": 5.0, "real-gift": 4.5},
        "titles": {},
        "mean": 4.75,
    }
    df = {"heat": 2, "past-lives": 2, "blank-gift": 1, "real-gift": 2}
    films = _catalog(["heat", "past-lives", "blank-gift", "real-gift"], missing={"blank-gift"})
    picked = pick_signature_films(user, twin, films, df, 4)
    assert picked is not None
    assert picked["gift_film"]["slug"] == "real-gift"
    assert picked["gift_film"]["poster"]
    assert picked["gift_film"]["film_url"] == "https://letterboxd.com/film/real-gift/"
    assert picked["unseen_favorites"] == []


def test_apply_twin_writes_stats_and_payload_stats():
    row = _row("ada", SHARED)
    twin = {"twin_username": "bea", "match_pct": 80}
    updated = apply_twin_to_row(row, twin)
    assert updated["stats"]["film_twin"]["twin_username"] == "bea"
    assert updated["payload"]["stats"]["film_twin"]["twin_username"] == "bea"
    cleared = apply_twin_to_row(row, None)
    assert cleared["stats"]["film_twin"] is None
    assert cleared["payload"]["stats"]["film_twin"] is None


def test_non_ok_rows_are_excluded():
    rows = [
        _row("ada", SHARED, status="ok"),
        _row("bea", SHARED, status="needs_rescrape"),
        _row("cam", [], status="ok"),
    ]
    pool = build_pool(rows)
    assert set(pool) == {"ada"}


def test_cli_defaults_to_dry_run(tmp_path: Path, capsys):
    folder = tmp_path / "year"
    folder.mkdir()
    for username, extra in (("ada", "bea-love"), ("bea", "ada-love")):
        entries = [_entry(slug, rating) for slug, rating in SHARED]
        entries.append(_entry(extra, 5.0))
        (folder / f"{username}.json").write_text(
            __import__("json").dumps({
                "ok": True,
                "username": username,
                "year": 2026,
                "entries": entries,
                "stats": {"entry_count": len(entries)},
            }),
            encoding="utf-8",
        )
    code = main(["--year", "2026", "--from-dir", str(folder), "--opt-out-file", str(tmp_path / "missing.txt")])
    captured = capsys.readouterr()
    assert code == 0
    assert "dry-run: nothing written" in captured.out
    assert "pool 2" in captured.out


def test_only_people_who_opted_in_are_matched():
    rows = [_row(name, SHARED) for name in ("ada", "bea", "cam")]
    assert set(build_pool(rows, opt_in={"ada", "bea"})) == {"ada", "bea"}
    assert build_pool(rows, opt_in=set()) == {}


def test_unseen_favorites_are_high_rated_unwatched_and_need_posters():
    user = {
        "username": "ada",
        "watched": {"heat", "past-lives", "aftersun"},
        "ratings": {"heat": 5.0, "past-lives": 4.5, "aftersun": 4.0},
        "titles": {},
        "years": {"heat": 1995},
        "mean": 4.5,
    }
    twin = {
        "username": "bea",
        "watched": {"heat", "past-lives", "aftersun", "gift-film", "seen-low", "unseen-high", "unseen-mid", "blank-unseen", "already-logged"},
        "ratings": {
            "heat": 5.0,
            "past-lives": 4.5,
            "aftersun": 4.5,
            "gift-film": 5.0,
            "seen-low": 3.5,
            "unseen-high": 5.0,
            "unseen-mid": 4.0,
            "blank-unseen": 4.5,
            "already-logged": 5.0,
        },
        "titles": {
            "gift-film": "Gift Film",
            "unseen-high": "Unseen High",
            "unseen-mid": "Unseen Mid",
        },
        "years": {"unseen-high": 2019, "unseen-mid": 2001, "gift-film": 2025},
        "mean": 4.6,
    }
    user["watched"].add("already-logged")
    df = {slug: 2 for slug in user["watched"] | twin["watched"]}
    df["unseen-high"] = 1
    films = _catalog(list(df), missing={"blank-unseen"})
    films["unseen-high"]["year"] = 2019
    films["unseen-mid"]["year"] = 2001
    films["gift-film"]["year"] = 2025
    picked = pick_unseen_favorites(user, twin, films, df, 8, exclude={"gift-film"})
    slugs = [row["slug"] for row in picked]
    assert slugs == ["unseen-high", "unseen-mid"]
    assert picked[0]["twin_rating"] == 5.0
    assert picked[0]["year"] == 2019
    assert picked[0]["poster"]
    assert picked[0]["film_url"] == "https://letterboxd.com/film/unseen-high/"
    assert "gift-film" not in slugs
    assert "already-logged" not in slugs
    assert "seen-low" not in slugs
    assert "blank-unseen" not in slugs
    signature = pick_signature_films(
        {
            **user,
            "watched": {"heat", "past-lives", "aftersun", "columbus-2017", "showing-up"},
            "ratings": {"heat": 5.0, "past-lives": 4.5, "aftersun": 4.0, "columbus-2017": 4.5, "showing-up": 4.0},
        },
        {
            **twin,
            "ratings": {
                **twin["ratings"],
                "columbus-2017": 4.0,
                "showing-up": 4.5,
            },
        },
        _catalog(["heat", "past-lives", "aftersun", "columbus-2017", "showing-up", "gift-film", "unseen-high", "unseen-mid"]),
        {slug: 2 for slug in ["heat", "past-lives", "aftersun", "columbus-2017", "showing-up", "gift-film", "unseen-high", "unseen-mid"]},
        8,
    )
    assert signature is not None
    unseen = [row["slug"] for row in signature["unseen_favorites"]]
    assert "unseen-high" in unseen
    assert signature["gift_film"]["slug"] not in unseen
    assert len(unseen) <= 5


def test_commit_refuses_without_consent(tmp_path: Path, capsys):
    empty = tmp_path / "in.txt"
    empty.write_text("# nobody yet\n", encoding="utf-8")
    assert main(["--commit"]) == 2
    assert main(["--commit", "--opt-in-file", str(empty)]) == 2
    assert "without agreeing" in capsys.readouterr().out
