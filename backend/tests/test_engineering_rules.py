"""Lock the Dec 1 production path: static diaries + ZIP, no live scrape worker."""

from pathlib import Path

RULE = Path(__file__).resolve().parents[2] / ".cursor" / "rules" / "engineering.mdc"


def test_static_diaries_and_zip_are_the_profile_path():
    text = RULE.read_text(encoding="utf-8").lower()
    assert "prepared static diaries" in text
    assert "zip upload" in text
    assert "do not ship live letterboxd html scrape" in text
    assert "/api/worker/*" in text
    assert "safari_worker.py" in text
    assert "worker_token" in text
    assert "grok only" in text
    assert "do not add opus or sonnet" in text


def test_rule_still_forbids_proxies_rss_library_and_fake_datacenter_scrapes():
    text = RULE.read_text(encoding="utf-8").lower()
    assert "paid proxies, scraperapi" in text
    assert "rss-as-library" in text
    assert "presenting a datacenter scrape" in text
    assert "as a working profile fetch" in text
    assert "desktop/x370 worker" in text


def test_rule_does_not_restore_live_html_scrape_for_gaps():
    text = RULE.read_text(encoding="utf-8").lower()
    assert "do not restore a live server html scrape" in text
