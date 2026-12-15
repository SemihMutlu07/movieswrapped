from app.services.poster_proxy import allowed_poster_src
import pytest


def test_letterboxd_poster_is_allowed():
    url = "https://a.ltrbxd.com/resized/film-poster/1/2/heat-0-230-0-345-crop.jpg?v=1"
    assert allowed_poster_src(url) == url


def test_tmdb_and_other_hosts_are_refused():
    with pytest.raises(ValueError):
        allowed_poster_src("https://image.tmdb.org/t/p/w342/x.jpg")
    with pytest.raises(ValueError):
        allowed_poster_src("https://example.com/resized/a.jpg")
    with pytest.raises(ValueError):
        allowed_poster_src("https://a.ltrbxd.com/avatar/x.jpg")
