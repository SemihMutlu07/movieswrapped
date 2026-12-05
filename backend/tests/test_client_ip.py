"""Rate limits must key on the real visitor, not Render's proxy."""
from __future__ import annotations

from starlette.requests import Request

from app.security import client_key


def _request(xff: str | None = None, peer: str = "10.0.0.7") -> Request:
    headers = [(b"x-forwarded-for", xff.encode())] if xff is not None else []
    return Request({"type": "http", "headers": headers, "client": (peer, 1234)})


def test_socket_peer_when_not_behind_a_proxy(monkeypatch):
    monkeypatch.delenv("RENDER", raising=False)
    monkeypatch.delenv("TRUSTED_PROXY_HOPS", raising=False)
    # Off Render the header is client-controlled, so it is ignored.
    assert client_key(_request("203.0.113.9")) == "10.0.0.7"


def test_render_uses_the_address_render_appended(monkeypatch):
    monkeypatch.setenv("RENDER", "true")
    monkeypatch.delenv("TRUSTED_PROXY_HOPS", raising=False)
    assert client_key(_request("203.0.113.9")) == "203.0.113.9"


def test_render_ignores_a_spoofed_left_entry(monkeypatch):
    monkeypatch.setenv("RENDER", "true")
    monkeypatch.delenv("TRUSTED_PROXY_HOPS", raising=False)
    assert client_key(_request("1.2.3.4, 203.0.113.9")) == "203.0.113.9"


def test_render_without_header_falls_back_to_peer(monkeypatch):
    monkeypatch.setenv("RENDER", "true")
    monkeypatch.delenv("TRUSTED_PROXY_HOPS", raising=False)
    assert client_key(_request()) == "10.0.0.7"


def test_explicit_hops_override(monkeypatch):
    monkeypatch.delenv("RENDER", raising=False)
    monkeypatch.setenv("TRUSTED_PROXY_HOPS", "2")
    assert client_key(_request("1.2.3.4, 203.0.113.9, 198.51.100.1")) == "203.0.113.9"
