from app.services import batch_year
from app.services.batch_year import default_upsert, group_rows_by_keys


def test_group_rows_by_keys_splits_partial_rows():
    full = {"slug": "a", "poster_url": "p", "cast": ["x"]}
    partial = {"slug": "b", "poster_url": "q"}
    groups = group_rows_by_keys([full, partial, dict(full, slug="c")])
    assert sorted(len(g) for g in groups) == [1, 2]
    for g in groups:
        assert len({frozenset(r) for r in g}) == 1
    assert partial in [r for g in groups for r in g]
    assert "cast" not in partial  # not padded with null


def test_default_upsert_posts_uniform_batches(monkeypatch):
    posted = []

    class Resp:
        def raise_for_status(self):
            return None

    class Client:
        async def post(self, url, headers=None, params=None, json=None):
            posted.append(json)
            return Resp()

    class Ctx:
        async def __aenter__(self):
            return Client()

        async def __aexit__(self, *a):
            return False

    async def fake_client():
        return Ctx()

    from app import supabase_ops
    from app.config import settings

    monkeypatch.setattr(supabase_ops, "_client", fake_client)
    monkeypatch.setattr(settings, "supabase_url", "https://example.supabase.co")
    rows = [
        {"slug": "a", "poster_url": "p", "cast": [], "runtime": 90},
        {"slug": "b", "poster_url": "q"},
        {"slug": "c", "poster_url": "r", "cast": [], "runtime": 100},
    ]
    assert default_upsert("films", rows, "slug") is True
    assert len(posted) == 2
    for batch in posted:
        assert len({frozenset(r) for r in batch}) == 1
    assert all("cast" in r or "runtime" in r or r["slug"] == "b" for b in posted for r in b)
