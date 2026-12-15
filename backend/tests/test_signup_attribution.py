"""Referrer, UTM, and heard-from cleaning. Same rules as the frontend helper."""

from app.services.signup_attribution import collect_attribution, header_country


def test_google_search_keeps_the_host_and_drops_the_query():
    fields = collect_attribution(referrer="https://www.google.com/search?q=secret")
    assert fields["source"] == "google"
    assert fields["referrer"] == "google.com"
    assert "secret" not in str(fields)


def test_campaign_token_wins_and_the_referrer_is_still_kept():
    fields = collect_attribution(campaign="share-ig", referrer="https://www.google.co.uk/search?q=x")
    assert fields["source"] == "share-ig"
    assert fields["referrer"] == "google.co.uk"


def test_utm_source_wins_when_there_is_no_campaign_token():
    fields = collect_attribution(
        utm_source="newsletter",
        utm_medium="email",
        utm_campaign="dec_launch",
        referrer="https://www.google.com/",
    )
    assert fields["source"] == "newsletter"
    assert fields["utm_source"] == "newsletter"
    assert fields["utm_medium"] == "email"
    assert fields["utm_campaign"] == "dec_launch"
    assert fields["referrer"] == "google.com"


def test_known_referrers_and_our_own_site():
    assert collect_attribution(referrer="https://chatgpt.com/c/abc")["source"] == "chatgpt"
    assert collect_attribution(referrer="https://t.co/abc")["source"] == "x"
    assert collect_attribution(referrer="https://l.instagram.com/")["source"] == "instagram"
    assert collect_attribution(referrer="https://gemini.google.com/")["source"] == "gemini"
    assert collect_attribution(referrer="android-app://com.google.android.googlequicksearchbox")["source"] == "google"
    own = collect_attribution(referrer="https://movieswrapped.com/year?email=fan@example.com")
    assert own == {"source": "direct"}
    assert "fan@example.com" not in str(own)
    preview = collect_attribution(referrer="https://deploy-preview-9--movieswrapped.netlify.app/join")
    assert preview == {"source": "direct"}
    unknown = collect_attribution(referrer="https://news.ycombinator.com/item?id=1")
    assert unknown["source"] == "direct"
    assert unknown["referrer"] == "news.ycombinator.com"


def test_garbage_tokens_fall_through_instead_of_being_stored():
    fields = collect_attribution(campaign="<script>", utm_source=" ", referrer="https://www.bing.com/")
    assert fields["source"] == "bing"
    assert "utm_source" not in fields


def test_heard_from_keeps_the_code_and_only_other_gets_detail():
    friend = collect_attribution(heard_from="Friend", heard_from_detail="Ada")
    assert friend["heard_from"] == "friend"
    assert "heard_from_detail" not in friend
    other = collect_attribution(heard_from="other", heard_from_detail="  a   podcast  ")
    assert other["heard_from_detail"] == "a podcast"
    assert len(collect_attribution(heard_from="other", heard_from_detail="x" * 200)["heard_from_detail"]) == 80
    dropped = collect_attribution(heard_from="email me", heard_from_detail="ada@example.com")
    assert "heard_from" not in dropped
    assert "ada@example.com" not in str(dropped)


def test_country_language_and_path_are_normalized():
    assert collect_attribution(country="es", header_country_code="TW")["country"] == "ES"
    assert collect_attribution(country="nope", header_country_code="tw")["country"] == "TW"
    assert "country" not in collect_attribution(header_country_code="XX")
    assert collect_attribution(browser_language="zh_TW")["browser_language"] == "zh-TW"
    assert "browser_language" not in collect_attribution(browser_language="<script>")
    assert collect_attribution(landing_path="/join")["landing_path"] == "/join"
    assert "landing_path" not in collect_attribution(landing_path="https://evil.test/join")
    assert header_country({"x-country": "US", "cf-ipcountry": "TR"}) == "US"
    assert header_country({"cf-ipcountry": "T1"}) is None
