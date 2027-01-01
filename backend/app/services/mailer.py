"""Transactional email through Resend: the waitlist confirmation and the 2026 wrap.

Best effort only. A failed or skipped email never blocks a signup; the row is
already saved and the wrap send reads from Supabase, not from this module.

Both emails use the circles wrap look: orange, green and blue circles, a green
username tag. The HTML is built from tables and inline styles because email
clients (Gmail above all) drop <style> blocks, flexbox and web fonts. Circles
are hosted PNGs on movieswrapped.com, each a complete circle.

The inline default is a light paper field. Gmail on iOS fully inverts a dark
email into a washed light one, and Windows Outlook ignores prefers-color-scheme.
A light default survives style stripping and inverts into a dark field. Apple
Mail and clients that keep <style> get the charcoal wrap look from a dark
media query. Outlook.com gets the same charcoal rules under data-ogsc and
data-ogsb. Wrap emails show Letterboxd posters on the top rated films; the
film name stays in the row when images are off. Figtree loads where it can
(Apple Mail, iOS) and falls back to the system font.
"""

from __future__ import annotations

import asyncio
import hashlib
from datetime import datetime, timedelta, timezone
import hmac
import html
import logging
from typing import Any, Optional

import httpx

from app.config import settings
from app.services import mailer_copy

log = logging.getLogger(__name__)

RESEND_URL = "https://api.resend.com/emails"
RESEND_SUPPRESSIONS_URL = "https://api.resend.com/suppressions"
# Resend answers 429 when we go over the rate limit and 5xx when it has a bad moment.
# Both are safe to retry: the Idempotency-Key stops a second copy going out.
RETRY_STATUSES = frozenset({429, 500, 502, 503, 504})
SEND_ATTEMPTS = 3
MAX_RETRY_WAIT = 10.0
_sleep = asyncio.sleep  # patched in tests
# Resend error names that no retry fixes today. The batch sender stops on them.
QUOTA_ERRORS = ("daily_quota_exceeded", "monthly_quota_exceeded")
quota_exceeded: Optional[str] = None  # the last quota error seen, reset by the sender
SITE = "https://movieswrapped.com"
# Same public contact as the privacy page, FeedbackFab, and Film Twin opt-out.
PUBLIC_CONTACT = "semihmutlu220@gmail.com"

INK = "#111111"
PANEL = "#1b1f24"
LINE = "#2d333b"
MUTED = "#a3adb8"
BODY = "#f0f3f6"
GREEN = "#00e054"
ORANGE = "#ff8000"
BLUE = "#40bcf4"
LINK = "#7dffb3"
# Pure black/white high-contrast default. No linear-gradient background hacks:
# Gmail Dark Mode never inverts linear-gradient fills while inverting text,
# which caused white-on-white unreadable text. Plain background-color inverts cleanly.
PAGE = "#f5f5f5"
CARD = "#ffffff"
EDGE = "#d4d4d4"
TEXT = "#111111"
MUTED_L = "#4a4a4a"
GREEN_TEXT = "#0a6b32"
LINK_L = "#0a6b32"

# Complete circles, hosted with the static site so the URLs resolve after merge.
ORB_SRC = {
    "orange": f"{SITE}/email/orb-orange.png",
    "green": f"{SITE}/email/orb-green.png",
    "blue": f"{SITE}/email/orb-blue.png",
}
# Dark rules for clients that keep <style> (Apple Mail, iOS Mail, Outlook.com).
# Never use background-image:linear-gradient on text containers.
SCHEME_CSS = """
:root{color-scheme:light dark;supported-color-schemes:light dark}
body,.mw-page,.mw-hero,.mw-panel,.mw-btn,.mw-tag{color-scheme:light dark}
@media (prefers-color-scheme:dark){
body,.mw-page{background-color:#111418!important}
.mw-hero,.mw-panel{background-color:#1b1f24!important;border-color:#2d333b!important}
.mw-btn,.mw-tag{background-color:#ffffff!important}
.mw-btn a,.mw-tag p{color:#111111!important}
.mw-ink{color:#f0f3f6!important}
.mw-head,.mw-strong{color:#ffffff!important}
.mw-muted{color:#a3adb8!important}
.mw-link{color:#7dffb3!important}
.mw-green{color:#00e054!important}
.mw-line,.mw-rule{border-color:#2d333b!important}
.mw-bar0{background-color:#2d333b!important}
}
[data-ogsb] body,[data-ogsb] .mw-page{background-color:#111418!important}
[data-ogsb] .mw-hero,[data-ogsb] .mw-panel{background-color:#1b1f24!important;border-color:#2d333b!important}
[data-ogsb] .mw-btn,[data-ogsb] .mw-tag{background-color:#ffffff!important}
[data-ogsc] .mw-btn a,[data-ogsc] .mw-tag p{color:#111111!important}
[data-ogsc] .mw-ink{color:#f0f3f6!important}
[data-ogsc] .mw-head,[data-ogsc] .mw-strong{color:#ffffff!important}
[data-ogsc] .mw-muted{color:#a3adb8!important}
[data-ogsc] .mw-link{color:#7dffb3!important}
[data-ogsc] .mw-green{color:#00e054!important}
""".strip()

# Follow links in both emails (tracker #74). Label, URL.
FOLLOW = [
    ("Instagram @berdan4real", "https://www.instagram.com/berdan4real/"),
    ("Instagram @semihmutsuz", "https://www.instagram.com/semihmutsuz/"),
    ("Letterboxd @semihmutsuz", "https://letterboxd.com/semihmutsuz/"),
]
TAG_HANDLES = ("@berdan4real", "@semihmutsuz")
_AND = {"en": " & ", "tr": " ve "}

DISPLAY = (
    "font-family:Figtree,'Helvetica Neue',Roboto,Arial,sans-serif;font-weight:800;"
    "letter-spacing:-0.03em"
)
SANS = "font-family:Figtree,'Helvetica Neue',Helvetica,Roboto,Arial,sans-serif"

_MONTHS = {
    "en": ["January", "February", "March", "April", "May", "June", "July",
           "August", "September", "October", "November", "December"],
    "tr": ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz",
           "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"],
}

_COPY = {
    "en": {
        "subject": "You're on the list for your 2026 wrap",
        "preheader": "Your Letterboxd 2026 wrap for @{username} lands on January 1.",
        "ticket": "Admit one · Jan 1, 2027",
        "heading": "You're on the list.",
        "in": "You're in,",
        "body": "We'll email your Letterboxd 2026 wrap for @{username} on January 1.",
        "teaser": "Your public diary already shows {count} film logs this year.",
        "teaser_label": "film logs in 2026 so far",
        "teaser_label_one": "film log in 2026 so far",
        "seat": "Seat reserved",
        "position": "No. {position}",
        "keep": "Keep logging. Everything you watch until the drop counts.",
        "invite": "Bring a friend",
        "invite_line": "Wraps are better side by side. Send your friends the waitlist:",
        "footer": "You got this because you joined the waitlist at movieswrapped.com. "
        "We only use your email for this and delete it after the drop.",
        "privacy": "How we handle your data",
        "follow": "Follow us",
        "leave": "Unsubscribe and delete my email",
        "fan": "MoviesWrapped is an independent fan project, not affiliated with Letterboxd.",
        "share_tag": "Share your card on Instagram or anywhere else. Tag {handle} on Instagram.",
        "share_alt": "Your MoviesWrapped 2026 card for @{username}",
        "share_save": "Tap the card to open it, then save it and share it wherever you post.",
        "open_why": "Your full wrap has the rest of your year, from your first film, {first}, to your latest, {last}.",
        "open_why_short": "Your full wrap has the rest of your {count} film-log year.",
        "share_post": "Save a card from the wrap, then share it on Instagram or anywhere else. Tag {handle} if you post on Instagram.",
        "reply_line": "What was the film of your year? Just reply and tell us. We read every reply.",
        # 2026 wrap
        "wrap_subject": "@{username}, your 2026 in film is here",
        "wrap_preheader": "{count} film logs, your busiest month and your top rated. Your 2026 wrap is ready.",
        "wrap_preheader_empty": "Your 2026 wrap is ready.",
        "wrap_kicker": "MOVIESWRAPPED · 2026",
        "wrap_heading": "Your 2026, wrapped.",
        "films_label": "film logs in 2026",
        "film_label": "film log in 2026",
        "empty": "Your public diary has no 2026 logs. Log a few films on Letterboxd and check your wrap again any time.",
        "avg": "Average rating",
        "busiest": "Busiest month",
        "per_week": "Film logs a week",
        "first": "First log",
        "rewatches": "Rewatches",
        "months": "Month by month",
        "days": "You watched something on {days} days.",
        "big_day": "Your biggest was {day}, with {count} film logs.",
        "top": "Your top rated",
        "cta": "See your full wrap",
        "share_line": "Every stat, ready to share. Your wrap stays at this link:",
        "wrap_footer": "You got this because you joined the 2026 waitlist at movieswrapped.com. "
        "This is the only wrap email we send. Your email address is deleted now that it's out.",
        # No wrap (#94)
        "nowrap_subject": "@{username}, we couldn't make your 2026 wrap",
        "nowrap_preheader": "Here's why, and what you can still do.",
        "nowrap_heading": "We couldn't make your wrap.",
        "nowrap_private": "We couldn't open the Letterboxd diary for @{username}. The profile may be private, renamed or deleted.",
        "nowrap_private_next": "If you changed your username, join again with the new one and we'll make your wrap.",
        "nowrap_empty": "@{username}'s public diary has no 2026 films with a watch date. A wrap counts diary logs, not films only marked as watched.",
        "nowrap_empty_next": "You can still see your whole Letterboxd history: export your data from Letterboxd and drop the ZIP on MoviesWrapped.",
        "nowrap_cta_private": "Join with another username",
        "nowrap_cta_empty": "Upload your Letterboxd export",
        # After the drop: signups get their wrap within a few days
        "after_preheader": "Your Letterboxd 2026 wrap for @{username} is on its way.",
        "after_ticket": "Admit one · 2026",
        "after_body": "We'll email your Letterboxd 2026 wrap for @{username} within a few days.",
        "after_keep": "Late December logs count too, as long as they're dated 2026.",
        "after_footer": "You got this because you joined the list at movieswrapped.com. We only use your email for this and delete it once your wrap is sent.",
    },
    "tr": {
        "subject": "2026 wrap listesine girdin",
        "preheader": "@{username} için Letterboxd 2026 özetin 1 Ocak'ta e-postanda.",
        "ticket": "Tek kişilik giriş · 1 Ocak 2027",
        "heading": "Listedesin.",
        "in": "Listedesin,",
        "body": "@{username} için Letterboxd 2026 wrap'ini 1 Ocak'ta e-postayla göndereceğiz.",
        "teaser": "Herkese açık günlüğünde bu yıl şimdiden {count} film logu var.",
        "teaser_label": "2026'da şimdiye kadar film logu",
        "teaser_label_one": "2026'da şimdiye kadar film logu",
        "seat": "Yerin ayrıldı",
        "position": "No. {position}",
        "keep": "Loglamaya devam et. Çıkışa kadar izlediğin her film sayılır.",
        "invite": "Arkadaşını getir",
        "invite_line": "Özetler yan yana daha güzel. Bekleme listesini arkadaşlarına gönder:",
        "footer": "Bu e-postayı movieswrapped.com'daki bekleme listesine katıldığın için aldın. "
        "E-postanı yalnızca bunun için kullanıyor ve çıkıştan sonra siliyoruz.",
        "privacy": "Verilerini nasıl işliyoruz",
        "follow": "Bizi takip et",
        "leave": "Abonelikten çık ve e-postamı sil",
        "fan": "MoviesWrapped bağımsız bir hayran projesidir, Letterboxd ile bağlantılı değildir.",
        "share_tag": "Kartını Instagram'da veya başka bir yerde paylaş. Instagram'da {handle} hesaplarını etiketle.",
        "share_alt": "@{username} için MoviesWrapped 2026 kartın",
        "share_save": "Kartı açmak için dokun, sonra kaydet ve paylaştığın yerde paylaş.",
        "open_why": "Tam özetinde yılının geri kalanı var: ilk filmin {first}, son filmin {last}.",
        "open_why_short": "Tam özetinde {count} film logluk yılının geri kalanı var.",
        "share_post": "Özetten bir kart kaydet, sonra Instagram'da veya başka bir yerde paylaş. Instagram'da paylaşırsan {handle} hesaplarını etiketle.",
        "reply_line": "Yılının filmi hangisiydi? Yanıtla, bize anlat. Her yanıtı okuyoruz.",
        # 2026 wrap
        "wrap_subject": "@{username}, 2026 film yılın hazır",
        "wrap_preheader": "{count} film logu, en yoğun ayın ve en yüksek puanların. 2026 özetin hazır.",
        "wrap_preheader_empty": "2026 özetin hazır.",
        "wrap_kicker": "MOVIESWRAPPED · 2026",
        "wrap_heading": "2026 özetin hazır.",
        "films_label": "2026'da film logu",
        "film_label": "2026'da film logu",
        "empty": "Herkese açık günlüğünde 2026 logu yok. Letterboxd'da birkaç film logla, özetine istediğin zaman tekrar bak.",
        "avg": "Ortalama puan",
        "busiest": "En yoğun ay",
        "per_week": "Haftada film logu",
        "first": "İlk log",
        "rewatches": "Tekrar izleme",
        "months": "Ay ay",
        "days": "{days} gün film izledin.",
        "big_day": "En yoğun günün {day}: {count} film logu girdin.",
        "top": "En yüksek puanların",
        "cta": "Özetinin tamamını gör",
        "share_line": "Bütün istatistikler paylaşmaya hazır. Özetin bu linkte duruyor:",
        "wrap_footer": "Bu e-postayı movieswrapped.com'daki 2026 bekleme listesine katıldığın için aldın. "
        "Gönderdiğimiz tek özet e-postası bu. Özet çıktığı için e-posta adresini artık siliyoruz.",
        # No wrap (#94)
        "nowrap_subject": "@{username}, 2026 özetini hazırlayamadık",
        "nowrap_preheader": "Nedenini ve hâlâ neler yapabileceğini yazdık.",
        "nowrap_heading": "Özetini hazırlayamadık.",
        "nowrap_private": "@{username} için Letterboxd günlüğünü açamadık. Profil gizli olabilir, adı değişmiş ya da silinmiş olabilir.",
        "nowrap_private_next": "Kullanıcı adını değiştirdiysen yenisiyle tekrar katıl, özetini hazırlayalım.",
        "nowrap_empty": "@{username} kullanıcısının herkese açık günlüğünde izleme tarihi olan 2026 filmi yok. Özet, sadece izlendi olarak işaretlenen filmleri değil, günlük loglarını sayar.",
        "nowrap_empty_next": "Tüm Letterboxd geçmişini yine de görebilirsin: Letterboxd'dan verini dışa aktar, ZIP dosyasını MoviesWrapped'e bırak.",
        "nowrap_cta_private": "Başka bir kullanıcı adıyla katıl",
        "nowrap_cta_empty": "Letterboxd dışa aktarımını yükle",
        # After the drop: signups get their wrap within a few days
        "after_preheader": "@{username} için Letterboxd 2026 özetin yolda.",
        "after_ticket": "Tek kişilik giriş · 2026",
        "after_body": "@{username} için Letterboxd 2026 özetini birkaç gün içinde e-postayla göndereceğiz.",
        "after_keep": "2026 tarihli olduğu sürece Aralık sonu logları da sayılır.",
        "after_footer": "Bu e-postayı movieswrapped.com'daki listeye katıldığın için aldın. E-postanı yalnızca bunun için kullanıyor ve özetin gönderilince siliyoruz.",
    },
}


_COPY |= mailer_copy.COPY
_MONTHS |= mailer_copy.MONTHS
_AND |= mailer_copy.AND

# Signup page per language, for the invite link.
_JOIN_PATHS = {"en": "/join"}


def _lang(locale: str) -> str:
    code = (locale or "").strip().lower()
    return code if code in _COPY else "en"


def _site_lang(lang: str) -> str:
    """The site itself (privacy, year wrap) only speaks English and Turkish."""
    return lang if lang in ("en", "tr") else "en"


def _upper(text: str, lang: str) -> str:
    """Uppercase here, not in CSS: Gmail drops the lang attribute, so Turkish i would lose its dot."""
    if lang == "tr":
        text = text.replace("i", "İ").replace("ı", "I")
    return text.upper()


def _e(value: Any) -> str:
    return html.escape(str(value), quote=True)


def leave_token(username: str, email: str) -> Optional[str]:
    """Signature for one signup's leave link. The address itself never goes in the URL."""
    key = settings.leave_key
    if not key:
        return None
    msg = f"leave:{username.lower()}:{email.strip().lower()}".encode()
    return hmac.new(key, msg, hashlib.sha256).hexdigest()[:32]


def leave_url(username: str, email: str, locale: str) -> Optional[str]:
    """One-click "unsubscribe and delete me" link, or None when links can't be signed."""
    token = leave_token(username, email)
    if not token:
        return None
    return f"{SITE}/api/waitlist/leave?u={username}&t={token}&lang={_lang(locale)}"


# ---------------------------------------------------------------- building blocks


def _field(base: str = PAGE) -> str:
    """Plain solid fill so dark-mode clients invert background and text together."""
    return f"background-color:{base}"


def _orb(color: str, size: int) -> str:
    """A complete circle. Empty alt keeps the row quiet when images are off."""
    src = ORB_SRC[color]
    return (
        f'<img src="{src}" width="{size}" height="{size}" alt="" '
        f'style="display:block;width:{size}px;height:{size}px;border:0">'
    )


def _username_tag(username: str) -> str:
    """High-contrast handle pill readable in both light and dark clients."""
    return (
        '<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>'
        f'<td class="mw-tag" bgcolor="{INK}" style="background-color:{INK};border-radius:12px;padding:8px 14px">'
        f'<p style="margin:0;{SANS};font-size:20px;line-height:1.2;font-weight:800;color:#ffffff;'
        f'word-break:break-all">@{_e(username)}</p></td></tr></table>'
    )


def _count_block(number: str, label: str, lang: str) -> str:
    """The film count as a large number, not a sphere."""
    size = {1: 72, 2: 72, 3: 64, 4: 52}.get(len(number), 40)
    return (
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>'
        f'<td class="mw-panel" bgcolor="{CARD}" style="{_field(CARD)};border:1px solid {EDGE};border-radius:20px;padding:18px 16px 24px">'
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>'
        f'<td width="44" valign="top">{_orb("green", 36)}</td>'
        f'<td></td>'
        f'<td width="52" align="right" valign="top">{_orb("orange", 48)}</td>'
        "</tr></table>"
        f'<p class="mw-green" style="margin:8px 0 0;{DISPLAY};font-size:{size}px;line-height:1;color:{GREEN_TEXT};text-align:center">{_e(number)}</p>'
        f'<p class="mw-head" style="margin:10px 12px 0;{SANS};font-size:16px;line-height:1.3;font-weight:700;color:{TEXT};text-align:center">'
        f"{_e(label)}</p>"
        "</td></tr></table>"
    )


def _letterboxd_poster(url: Any) -> Optional[str]:
    """Letterboxd CDN posters only. Other hosts stay off the email."""
    if isinstance(url, str) and url.startswith(("https://a.ltrbxd.com/", "https://s.ltrbxd.com/")):
        return url
    return None


def _ticket_date(c: dict[str, str]) -> str:
    """The date already written on the ticket line, so the foot matches it."""
    parts = c["ticket"].split("·", 1)
    return parts[-1].strip() if len(parts) == 2 else c["ticket"]


def _button(label: str, url: str) -> str:
    return (
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>'
        f'<td class="mw-btn" align="center" bgcolor="{INK}" style="background-color:{INK};border-radius:99px">'
        f'<a href="{_e(url)}" target="_blank" style="display:block;padding:17px 24px;{SANS};font-size:17px;'
        f'line-height:22px;font-weight:800;color:#ffffff;text-decoration:none">{_e(label)}</a></td></tr></table>'
    )


def _heading(text: str, lang: str, size: int = 26) -> str:
    return (
        f'<p class="mw-head" style="margin:0;{DISPLAY};font-size:{size}px;line-height:1.1;color:{TEXT}">{_e(_upper(text, lang))}</p>'
    )


def _tone(color: str) -> str:
    if color in (MUTED, MUTED_L):
        return "mw-muted"
    if color in ("#ffffff", "#fff", TEXT):
        return "mw-head"
    return "mw-ink"


def _paragraph(text: str, color: str = TEXT, size: int = 16, align: str = "left") -> str:
    return (
        f'<p class="{_tone(color)}" style="margin:0 0 14px;{SANS};font-size:{size}px;line-height:1.55;color:{color};text-align:{align}">'
        f"{text}</p>"
    )


def _share_handles(lang: str) -> str:
    return _AND[lang].join(TAG_HANDLES)


def _follow_html(label: str) -> str:
    links = " &nbsp;·&nbsp; ".join(
        f'<a class="mw-head" href="{_e(url)}" target="_blank" style="color:{TEXT};text-decoration:none;font-weight:700">{_e(name)}</a>'
        for name, url in FOLLOW
    )
    return (
        f'<p class="mw-muted" style="margin:0 0 14px;{SANS};font-size:13px;line-height:1.6;color:{MUTED_L}">'
        f'<span class="mw-green" style="{SANS};font-size:13px;font-weight:800;color:{GREEN_TEXT}">'
        f"{_e(label)}</span><br>{links}</p>"
    )


def _reply_ready() -> bool:
    """Show the reply invitation only when a Reply-To address is configured."""
    return bool(settings.mail_reply_to.strip())


def _footer_text(c: dict[str, str], footer: str, leave: Optional[str], lang: str) -> str:
    """Plain-text tail shared by both emails: follow links, why you got this, leave + privacy."""
    parts = [c["follow"] + ":\n" + "\n".join(f"{name}: {url}" for name, url in FOLLOW), f"{footer} {c['fan']}"]
    if leave:
        parts.append(f"{c['leave']}: {leave}")
    parts.append(f"{c['privacy']}: {SITE}/privacy?lang={_site_lang(lang)}")
    return "\n\n".join(parts)


def _shell(lang: str, preheader: str, inner: str, footer_text: str, leave: Optional[str] = None) -> str:
    c = _COPY[lang]
    privacy_url = f"{SITE}/privacy?lang={_site_lang(lang)}"
    leave_html = (
        f'<a class="mw-link" href="{_e(leave)}" style="color:{LINK_L};text-decoration:underline">{_e(c["leave"])}</a> &nbsp;·&nbsp; '
        if leave
        else ""
    )
    # Zero-width spacers keep the inbox preview from pulling in body text after the preheader.
    pad = "&#847;&zwnj;&nbsp;" * 60
    style = f"<style type=\"text/css\">{SCHEME_CSS}</style>"
    return (
        "<!DOCTYPE html>"
        f'<html lang="{mailer_copy.HTML_LANG.get(lang, lang)}"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1">'
        '<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">'
        f"{style}"
        '<link href="https://fonts.googleapis.com/css2?family=Figtree:ital,wght@0,400;0,600;0,700;0,800;1,900&amp;display=swap" rel="stylesheet">'
        "<title>MoviesWrapped</title></head>"
        f'<body class="body mw-page" style="margin:0;padding:0;{_field()}" bgcolor="{PAGE}">'
        f"{style}"
        f'<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:{PAGE}">{_e(preheader)}{pad}</div>'
        f'<table class="mw-page" role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="{PAGE}" style="width:100%;max-width:100%;{_field()}">'
        '<tr><td align="center" style="padding:16px 12px 36px">'
        f'<table role="presentation" lang="{mailer_copy.HTML_LANG.get(lang, lang)}" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:520px">'
        f"{inner}"
        f'<tr><td class="mw-rule" style="padding:28px 4px 0;border-top:1px solid {EDGE}">'
        f'<p class="mw-head" style="margin:0 0 10px;{SANS};font-size:18px;font-weight:800;letter-spacing:-0.02em;color:{TEXT}">movieswrapped</p>'
        f"{_follow_html(c['follow'])}"
        f'<p class="mw-muted" style="margin:0 0 10px;{SANS};font-size:12px;line-height:1.6;color:{MUTED_L}">{_e(footer_text)} {_e(c["fan"])}</p>'
        f'<p class="mw-muted" style="margin:0;{SANS};font-size:12px;line-height:1.6;color:{MUTED_L}">{leave_html}'
        f'<a class="mw-link" href="{privacy_url}" style="color:{LINK_L};text-decoration:underline">{_e(c["privacy"])}</a></p>'
        "</td></tr></table></td></tr></table></body></html>"
    )


def _row(content: str, padding: str = "0") -> str:
    return f'<tr><td style="padding:{padding}">{content}</td></tr>'


def _hero_size(heading: str, lang: str) -> int:
    """48px, or smaller when one long word (HAZIRLAYAMADIK.) would run off a 360px phone.

    Chinese wraps between characters. Keep the size large enough that a leftover
    single character does not sit alone on the next line.
    """
    if lang == "zh-tw":
        n = len(heading)
        if n <= 8:
            return 40
        if n <= 12:
            return 32
        return 28
    longest = max((len(word) for word in heading.split()), default=1)
    return min(48, int(300 / (0.62 * longest)))


def _hero(kicker: str, heading: str, username: str, lang: str) -> str:
    size = _hero_size(heading, lang)
    wrap = "keep-all" if lang == "zh-tw" else "normal"
    return (
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>'
        f'<td class="mw-hero mw-panel" bgcolor="{CARD}" style="{_field(CARD)};border:1px solid {EDGE};border-radius:20px;padding:22px 16px 20px">'
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>'
        f'<td valign="middle"><p class="mw-head" lang="en" style="margin:0;{SANS};font-size:13px;font-weight:800;letter-spacing:0.08em;color:{TEXT}">{_e(kicker)}</p></td>'
        f'<td width="92" align="right" valign="top">{_orb("orange", 84)}</td>'
        "</tr></table>"
        f'<p class="mw-head" style="margin:16px 0;{DISPLAY};font-size:{size}px;line-height:1;color:{TEXT};word-break:{wrap}">'
        f"{_e(_upper(heading, lang))}</p>"
        f"{_username_tag(username)}"
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:14px"><tr>'
        f'<td valign="bottom">{_orb("green", 28)}</td>'
        f'<td align="right" valign="bottom">{_orb("blue", 36)}</td>'
        "</tr></table>"
        "</td></tr></table>"
    )


def _fmt_number(value: float, lang: str) -> str:
    text = f"{value:.1f}"
    return text if lang in ("en", "zh-tw") else text.replace(".", ",")


def _fmt_day(iso: Optional[str], lang: str) -> Optional[str]:
    if not iso or len(iso) < 10:
        return None
    try:
        month, day = int(iso[5:7]), int(iso[8:10])
        name = _MONTHS[lang][month - 1]
    except (ValueError, IndexError):
        return None
    if lang in mailer_copy.DAY_FORMAT:
        return mailer_copy.DAY_FORMAT[lang].format(day=day, month=name)
    return f"{day} {name}" if lang == "tr" else f"{name[:3]} {day}"


def _year_bookends(entries: Any, year: int) -> tuple[Optional[str], Optional[str]]:
    """First and last dated titles. The email lists neither film."""
    dated: list[tuple[str, str]] = []
    for entry in entries if isinstance(entries, list) else []:
        if not isinstance(entry, dict):
            continue
        day, title = entry.get("watch_date"), entry.get("title")
        if isinstance(day, str) and day.startswith(f"{year}-") and isinstance(title, str) and title.strip():
            dated.append((day[:10], title.strip()))
    if len(dated) < 2:
        return None, None
    dated.sort()
    first, last = dated[0][1], dated[-1][1]
    if first == last:
        return None, None
    return first, last


def _open_reason(
    c: dict[str, str],
    count: int,
    stats: dict[str, Any],
    top: list[dict[str, Any]],
    lang: str,
    entries: Any = None,
    year: int = 2026,
) -> str:
    """Tease wrap-only story. Do not repeat the highlight stats already in the email."""
    del stats, top, lang
    first, last = _year_bookends(entries, year)
    if count and first and last:
        return c["open_why"].format(first=first, last=last)
    if count:
        return c["open_why_short"].format(count=count)
    return ""


def _fmt_month(ym: Optional[str], lang: str) -> Optional[str]:
    if not ym or len(ym) < 7:
        return None
    try:
        return _MONTHS[lang][int(ym[5:7]) - 1]
    except (ValueError, IndexError):
        return None


def _weeks_logged(first: Optional[str], last: Optional[str]) -> Optional[float]:
    """Weeks from Jan 1 to the last log, at least one."""
    from datetime import date

    try:
        start = date(int(first[:4]), 1, 1) if first else None
        end = date.fromisoformat(last[:10]) if last else None
    except (TypeError, ValueError):
        return None
    if not start or not end or end < start:
        return None
    return max(1.0, ((end - start).days + 1) / 7)


def _month_counts(entries: Any, year: int) -> tuple[list[int], dict[str, int]]:
    """Films per month and per day from the saved diary rows. Rows with odd dates are skipped."""
    months, days = [0] * 12, {}
    for entry in entries if isinstance(entries, list) else []:
        day = entry.get("watch_date") if isinstance(entry, dict) else None
        if not isinstance(day, str) or not day.startswith(f"{year}-") or not _fmt_day(day, "en"):
            continue
        months[int(day[5:7]) - 1] += 1
        days[day[:10]] = days.get(day[:10], 0) + 1
    return months, days


def _month_chart(months: list[int], lang: str) -> str:
    top = max(months)
    cells = []
    for i, n in enumerate(months):
        best = n == top
        fill = (
            f"background:{GREEN}"
            if best
            else f"background-color:{ORANGE};background-image:linear-gradient(0deg,#a83c00 0%,#ff8000 55%,#ffb35c 100%)"
        )
        bar = (
            f'<div style="height:{max(6, round(120 * n / top))}px;border-radius:7px;{fill};font-size:0;line-height:0">&nbsp;</div>'
            if n
            else f'<div class="mw-bar0" style="height:3px;border-radius:2px;background:{EDGE};font-size:0;line-height:0">&nbsp;</div>'
        )
        tone = GREEN_TEXT if best else TEXT
        tone_class = ' class="mw-green"' if best else ' class="mw-head"'
        cells.append(
            f'<td width="8.33%" valign="bottom" align="center" style="padding:0 3px">'
            f'<p{tone_class} style="margin:0 0 5px;{SANS};font-size:12px;line-height:1;font-weight:700;color:{tone}">{n or "&nbsp;"}</p>{bar}'
            f'<p class="mw-muted" style="margin:7px 0 0;{SANS};font-size:12px;line-height:1;color:{MUTED_L}">{i + 1 if lang == "zh-tw" else _MONTHS[lang][i][0].upper()}</p></td>'
        )
    return (
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="table-layout:fixed">'
        f'<tr>{"".join(cells)}</tr></table>'
    )


def _stars(rating: Optional[float]) -> str:
    if not isinstance(rating, (int, float)) or rating <= 0:
        return ""
    whole = int(rating)
    return "★" * whole + ("½" if rating - whole >= 0.5 else "")


# ---------------------------------------------------------------- waitlist confirmation


# The 2026 drop: midnight in Istanbul (same moment as the site's countdown).
DROP_AT = datetime(2027, 1, 1, tzinfo=timezone(timedelta(hours=3)))


def _confirmation_copy(lang: str, now: Optional[datetime] = None) -> dict[str, str]:
    """The confirmation strings; from the drop on, the after_* versions (no "on January 1")."""
    c = _COPY[lang]
    if (now or datetime.now(timezone.utc)) < DROP_AT:
        return c
    return {**c, **{key[len("after_"):]: value for key, value in c.items() if key.startswith("after_")}}


def build_confirmation(
    username: str,
    locale: str,
    film_count: int | None,
    capped: bool = False,
    leave: Optional[str] = None,
    now: Optional[datetime] = None,
    position: Optional[int] = None,
) -> dict[str, str]:
    """Subject, HTML and plain-text bodies for the waitlist confirmation.

    `leave` is the signed unsubscribe link (leave_url); without it the link is left out.
    `now` is for tests; after the Jan 1 drop the copy promises the wrap "within a few days".
    `position` is the ticket number, same as on /join; without it the ticket shows the drop date.
    """
    lang = _lang(locale)
    c = _confirmation_copy(lang, now)
    user = _e(username)
    invite_url = f"{SITE}{_JOIN_PATHS.get(lang, '/' + lang)}?from=email"
    count_text = f"{film_count}+" if film_count and capped else str(film_count or "")

    lines = [c["body"].format(username=username)]
    if film_count:
        lines.append(c["teaser"].format(count=count_text))
    lines.append(c["keep"])
    number = c["position"].format(position=position) if position else None
    ticket_text = [f"{c['seat']} · {number}"] if number else []
    text = "\n\n".join(
        [c["heading"], *ticket_text, *lines, f"{c['invite_line']} {invite_url}", _footer_text(c, c["footer"], leave, lang)]
    )

    perforation = f"border-top:2px dashed {EDGE}"
    ticket = (
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate">'
        f'<tr><td class="mw-panel mw-line" bgcolor="{CARD}" style="{_field(CARD)};border-radius:14px;padding:22px 22px 18px;border:1px solid {EDGE}">'
        f'<p class="mw-green" style="margin:0;{SANS};font-size:14px;font-weight:700;color:{GREEN_TEXT}">{_e(c["ticket"])}</p>'
        f'<div style="height:16px;font-size:0;line-height:0">&nbsp;</div>'
        f"{_username_tag(username)}"
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:22px">'
        f'<tr><td class="mw-head mw-rule" style="{perforation};padding-top:14px;{SANS};font-size:14px;font-weight:700;color:{TEXT}">{_e(c["seat"])}</td>'
        f'<td class="mw-head mw-rule" align="right" style="{perforation};padding-top:12px;{DISPLAY};font-size:22px;'
        f'line-height:1;color:{TEXT};white-space:nowrap">{_e(number or _ticket_date(c))}</td></tr></table>'
        "</td></tr></table>"
    )

    teaser_block = ""
    if film_count:
        label = c["teaser_label_one"] if film_count == 1 and not capped else c["teaser_label"]
        teaser_block = _count_block(count_text, label, lang)

    html_lines = [line for line in lines if not (film_count and line == c["teaser"].format(count=count_text))]
    body_html = "".join(
        _paragraph(_e(line).replace("@" + user, f'<strong class="mw-strong" style="color:{TEXT}">@{user}</strong>'))
        for line in html_lines
    )

    inner = (
        _row(_hero(c["wrap_kicker"], c["heading"], username, lang))
        + _row(body_html, "18px 8px 12px")
        + _row(ticket, "6px 0 26px")
        + (_row(teaser_block, "10px 0 28px") if teaser_block else "")
        + _row(_paragraph(_e(c["invite_line"]), TEXT, 16) + _button(c["invite"], invite_url), "0 8px 34px")
    )
    preheader = c["preheader"].format(username=username)
    return {
        "subject": c["subject"],
        "html": _shell(lang, preheader, inner, c["footer"], leave),
        "text": text,
    }


# ---------------------------------------------------------------- 2026 wrap


def wrap_url(username: str, locale: str) -> str:
    return f"{SITE}/year?u={username}&lang={_site_lang(_lang(locale))}"


def share_image_url(wrap: dict[str, Any]) -> Optional[str]:
    """Hosted share card for this wrap (tracker #93), if the batch has rendered one."""
    url = wrap.get("share_image_url")
    return url if isinstance(url, str) and url.startswith("https://") else None


def build_wrap(username: str, locale: str, wrap: dict[str, Any], leave: Optional[str] = None) -> dict[str, str]:
    """Subject, HTML and plain text for the 2026 wrap email.

    `wrap` is the payload from diary_year.get_year_wrapped (`stats`, plus an
    optional `share_image_url` once #93 renders the cards). `leave` is the
    signed unsubscribe link (leave_url); without it the link is left out.
    """
    lang = _lang(locale)
    c = _COPY[lang]
    stats = wrap.get("stats") or {}
    count = int(stats.get("entry_count") or 0)
    url = wrap_url(username, lang)

    tiles: list[tuple[str, str]] = []
    avg = stats.get("average_rating")
    if isinstance(avg, (int, float)) and avg > 0:
        tiles.append((c["avg"], f"{_fmt_number(avg, lang)} ★"))
    month = _fmt_month(stats.get("busiest_month"), lang)
    if month:
        tiles.append((c["busiest"], month))
    if stats.get("rewatch_known") and stats.get("rewatch_count"):
        tiles.append((c["rewatches"], str(stats["rewatch_count"])))
    elif count >= 2:
        weeks = _weeks_logged(stats.get("first_watch"), stats.get("last_watch"))
        if weeks:
            tiles.append((c["per_week"], _fmt_number(count / weeks, lang)))
    first = _fmt_day(stats.get("first_watch"), lang)
    if first:
        tiles.append((c["first"], first))
    tiles = tiles[:4]

    top = [t for t in (stats.get("top_rated") or []) if isinstance(t, dict) and t.get("title")][:5]

    months, days = _month_counts(wrap.get("entries") if count else None, int(wrap.get("year") or 2026))
    day_line = ""
    if len(days) >= 3:
        day_line = c["days"].format(days=len(days))
        big_day, big_count = max(days.items(), key=lambda item: item[1])
        if big_count >= 3:
            day_line += " " + c["big_day"].format(day=_fmt_day(big_day, lang), count=big_count)

    # Plain text
    text_parts = [c["wrap_heading"], f"@{username}: {count} {c['film_label'] if count == 1 else c['films_label']}"]
    if count == 0:
        text_parts.append(c["empty"])
    text_parts += [f"{label}: {value}" for label, value in tiles]
    if day_line:
        text_parts.append(day_line)
    if top:
        text_parts.append(
            c["top"] + "\n" + "\n".join(f"{i}. {t['title']} {_stars(t.get('rating'))}" for i, t in enumerate(top, 1))
        )
    image = share_image_url(wrap) if count else None
    reason = _open_reason(c, count, stats, top, lang, wrap.get("entries") if count else None, int(wrap.get("year") or 2026))
    if reason:
        text_parts.append(reason)
    text_parts.append(f"{c['cta']}: {url}")
    if count:
        if image:
            text_parts.append(f"{c['share_tag'].format(handle=_share_handles(lang))}\n{image}")
        else:
            text_parts.append(c["share_post"].format(handle=_share_handles(lang)))
    if count and _reply_ready():
        text_parts.append(c["reply_line"])
    text_parts.append(_footer_text(c, c["wrap_footer"], leave, lang))
    text = "\n\n".join(text_parts)

    # HTML
    hero = _count_block(str(count), c["film_label"] if count == 1 else c["films_label"], lang)
    if count == 0:
        hero += f'<div style="height:22px"></div>{_paragraph(_e(c["empty"]), TEXT, 16, "center")}'

    chart_html = ""
    if sum(1 for n in months if n) >= 2:
        chart_html = _heading(c["months"], lang) + '<div style="height:20px"></div>' + _month_chart(months, lang)
    if day_line:
        chart_html += ('<div style="height:20px"></div>' if chart_html else "") + _paragraph(_e(day_line))

    tile_html = ""
    if tiles:
        accents = (ORANGE, GREEN, BLUE, ORANGE)
        cells = []
        for i, (label, value) in enumerate(tiles):
            cells.append(
                f'<td width="50%" valign="top" style="padding:5px">'
                f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>'
                f'<td class="mw-panel" bgcolor="{CARD}" style="{_field(CARD)};border-radius:16px;padding:18px 16px 16px;'
                f'border:1px solid {EDGE};border-top:4px solid {accents[i]}">'
                f'<p class="mw-head" style="margin:0;{DISPLAY};font-size:28px;line-height:1.05;color:{TEXT}">{_e(value)}</p>'
                f'<p class="mw-muted" style="margin:6px 0 0;{SANS};font-size:14px;line-height:1.3;font-weight:600;color:{MUTED_L}">{_e(label)}</p>'
                "</td></tr></table></td>"
            )
        if len(cells) % 2:
            cells.append('<td width="50%" style="padding:5px"></td>')
        rows = "".join(f"<tr>{cells[i]}{cells[i + 1]}</tr>" for i in range(0, len(cells), 2))
        tile_html = (
            '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="table-layout:fixed">'
            f"{rows}</table>"
        )

    top_html = ""
    if top:
        items = []
        for i, t in enumerate(top, 1):
            title = _e(t["title"])
            link = t.get("film_url")
            if isinstance(link, str) and link.startswith("https://letterboxd.com/"):
                title = f'<a class="mw-head" href="{_e(link)}" target="_blank" style="color:{TEXT};text-decoration:none">{title}</a>'
            poster = _letterboxd_poster(t.get("poster_url"))
            poster_cell = ""
            if poster:
                poster_cell = (
                    f'<td width="52" valign="top" style="padding:10px 10px 10px 0">'
                    f'<img src="{_e(poster)}" width="46" height="69" alt="" '
                    f'style="display:block;width:46px;height:69px;border:0;border-radius:4px;background:{CARD}"></td>'
                )
            border = f"border-top:1px solid {EDGE};" if i > 1 else ""
            rule = " mw-rule" if i > 1 else ""
            items.append(
                f'<tr><td width="28" valign="top" class="mw-green {rule.strip()}" style="{border}padding:13px 0;{DISPLAY};font-size:22px;line-height:24px;color:{GREEN_TEXT}">{i}</td>'
                f"{poster_cell}"
                f'<td class="mw-head{rule}" valign="middle" style="{border}padding:14px 8px 14px 0;{SANS};font-size:16px;line-height:22px;font-weight:700;color:{TEXT}">{title}</td>'
                f'<td class="mw-green {rule.strip()}" align="right" valign="middle" style="{border}padding:14px 0;{SANS};font-size:15px;line-height:22px;'
                f'color:{GREEN_TEXT};white-space:nowrap">{_stars(t.get("rating"))}</td></tr>'
            )
        top_html = (
            f'{_heading(c["top"], lang)}<div style="height:8px"></div>'
            f'<table class="mw-panel" role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="{CARD}" '
            f'style="{_field(CARD)};border:1px solid {EDGE};border-radius:16px;padding:4px 12px">'
            f"{''.join(items)}</table>"
        )

    share_html = ""
    if image:
        share_html = (
            f'<a href="{_e(image)}" target="_blank" style="text-decoration:none">'
            f'<img src="{_e(image)}" width="100%" alt="{_e(c["share_alt"].format(username=username))}" '
            f'style="display:block;width:100%;max-width:520px;height:auto;border:0;border-radius:12px"></a>'
            f'<p class="mw-head" style="margin:14px 0 4px;{SANS};font-size:18px;font-weight:800;line-height:1.3;color:{TEXT};text-align:center">'
            f'{_e(c["share_tag"].format(handle=_share_handles(lang)))}</p>'
            + _paragraph(_e(c["share_save"]), MUTED_L, 13, "center")
        )

    handles = _share_handles(lang)
    reason_html = _paragraph(_e(reason), TEXT, 16, "center") if reason else ""
    share_step = ""
    if count and not image:
        share_step = _paragraph(_e(c["share_post"].format(handle=handles)), TEXT, 16, "center")

    inner = (
        _row(_hero(c["wrap_kicker"], c["wrap_heading"], username, lang))
        + _row(hero, "4px 0 34px")
        + (_row(chart_html, "0 8px 20px") if chart_html else "")
        + (_row(tile_html, "0 3px 34px") if tile_html else "")
        + (_row(top_html, "0 8px 30px") if top_html else "")
        + (_row(reason_html, "0 8px 12px") if reason_html else "")
        + _row(_button(c["cta"], url), "0 8px 16px")
        + (_row(share_step, "0 8px 10px") if share_step else "")
        + (_row(
            _paragraph(
                f'{_e(c["share_line"])}<br><a class="mw-link" href="{_e(url)}" style="color:{LINK_L};text-decoration:underline">'
                f"movieswrapped.com/year?u={_e(username)}</a>",
                MUTED_L,
                13,
                "center",
            ),
            "0 0 26px",
        ) if count else _row("", "0 0 12px"))
        + (_row(share_html, "0 0 30px") if share_html else "")
        + (_row(_paragraph(_e(c["reply_line"]), TEXT, 16, "center"), "0 8px 26px") if count and _reply_ready() else "")
    )
    preheader = (c["wrap_preheader"] if count else c["wrap_preheader_empty"]).format(count=count)
    return {
        "subject": c["wrap_subject"].format(username=username),
        "html": _shell(lang, preheader, inner, c["wrap_footer"], leave),
        "text": text,
    }


# ---------------------------------------------------------------- leave page


_LEAVE_COPY = {
    "en": {
        "title": "Leave the 2026 waitlist?",
        "ask": "This removes @{username} from the MoviesWrapped waitlist and deletes your email address. "
        "You won't get the January 1 wrap email.",
        "button": "Unsubscribe and delete my email",
        "done_title": "You're off the list.",
        "done": "Your email address is deleted and we won't email you again. "
        "Your wrap is still on the site whenever you want it.",
        "bad": "This link is broken or incomplete. Open it straight from the email, or reply to that email and we'll remove you.",
        "bad_contact": "This link is broken or incomplete. Open it straight from the email, or write to {email} and we'll remove you.",
        "back": "Back to MoviesWrapped",
    },
    "tr": {
        "title": "2026 bekleme listesinden çıkılsın mı?",
        "ask": "Bu işlem @{username} hesabını MoviesWrapped bekleme listesinden çıkarır ve e-posta adresini siler. "
        "1 Ocak özet e-postası gelmez.",
        "button": "Abonelikten çık ve e-postamı sil",
        "done_title": "Listeden çıktın.",
        "done": "E-posta adresin silindi, sana bir daha e-posta göndermeyeceğiz. "
        "Özetin istediğin zaman sitede duruyor.",
        "bad": "Bu link bozuk ya da eksik. Doğrudan e-postadan aç ya da o e-postayı yanıtla, seni biz çıkaralım.",
        "bad_contact": "Bu link bozuk ya da eksik. Doğrudan e-postadan aç ya da {email} adresine yaz, seni biz çıkaralım.",
        "back": "MoviesWrapped'e dön",
    },
}


_LEAVE_COPY |= mailer_copy.LEAVE_COPY


def build_leave_page(locale: str, state: str, username: str = "", action: str = "") -> str:
    """Small web page for /api/waitlist/leave. state: 'ask' (with a POST form), 'done' or 'bad'."""
    lang = _lang(locale)
    c = _LEAVE_COPY[lang]
    if state == "ask":
        heading = c["title"]
        body = (
            _paragraph(_e(c["ask"].format(username=username)), BODY, 17)
            + f'<form method="post" action="{_e(action)}" style="margin:22px 0 0">'
            f'<button type="submit" style="width:100%;padding:16px 20px;border:0;border-radius:99px;background:{GREEN};'
            f'color:{INK};{SANS};font-size:17px;font-weight:800;cursor:pointer">'
            f'{_e(c["button"])}</button></form>'
        )
    elif state == "done":
        heading = c["done_title"]
        body = _paragraph(_e(c["done"]), BODY, 17)
    else:
        heading = c["title"]
        bad = c["bad"] if _reply_ready() else c["bad_contact"].format(email=PUBLIC_CONTACT)
        body = _paragraph(_e(bad), BODY, 17)
    return (
        "<!DOCTYPE html>"
        f'<html lang="{mailer_copy.HTML_LANG.get(lang, lang)}"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1">'
        '<meta name="robots" content="noindex">'
        f"<title>{_e(heading)} · MoviesWrapped</title>"
        '<link href="https://fonts.googleapis.com/css2?family=Figtree:ital,wght@0,400;0,700;0,800;1,900&amp;display=swap" rel="stylesheet">'
        "</head>"
        f'<body style="margin:0;padding:0 20px 56px;min-height:100vh;box-sizing:border-box;{_field(INK)}" bgcolor="{INK}">'
        '<div style="max-width:460px;margin:0 auto">'
        f'<p style="margin:0;padding:24px 0 48px;{SANS};font-size:18px;font-weight:800;letter-spacing:-0.02em;color:#ffffff">movieswrapped</p>'
        f'<h1 style="margin:0 0 24px;{DISPLAY};font-size:42px;line-height:1.02;color:#ffffff">'
        f"{_e(_upper(heading, lang))}</h1>"
        f"{body}"
        f'<p style="margin:28px 0 0;{SANS};font-size:15px"><a href="{SITE}/?lang={lang}" style="color:{LINK}">{_e(c["back"])}</a></p>'
        "</div></body></html>"
    )


# ---------------------------------------------------------------- sending


def _list_headers(leave: Optional[str]) -> dict[str, str]:
    """RFC 8058 one-click unsubscribe, which Gmail and Yahoo look for on bulk mail."""
    if not leave:
        return {}
    return {"List-Unsubscribe": f"<{leave}>", "List-Unsubscribe-Post": "List-Unsubscribe=One-Click"}


def _retry_wait(resp: httpx.Response, attempt: int) -> float:
    """Seconds to wait before the next try: Resend's Retry-After if it sent one, else 1s, 2s, ..."""
    try:
        wait = float(resp.headers.get("retry-after", ""))
    except ValueError:
        wait = float(attempt)
    return max(0.0, min(wait, MAX_RETRY_WAIT))


async def _send(
    email: str,
    username: str,
    msg: dict[str, str],
    kind: str,
    idempotency_key: str,
    leave: Optional[str] = None,
) -> bool:
    if not settings.mail_enabled:
        log.info("%s email skipped: RESEND_API_KEY or MAIL_FROM not set", kind)
        return False
    payload = {
        "from": settings.mail_from,
        "to": [email],
        "subject": msg["subject"],
        "html": msg["html"],
        "text": msg["text"],
        "tags": [{"name": "kind", "value": kind}],
    }
    if settings.mail_reply_to:
        payload["reply_to"] = settings.mail_reply_to
    if leave:
        payload["headers"] = _list_headers(leave)
    headers = {
        "Authorization": f"Bearer {settings.resend_api_key}",
        "Idempotency-Key": idempotency_key[:256],
    }
    global quota_exceeded
    for attempt in range(1, SEND_ATTEMPTS + 1):
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(RESEND_URL, json=payload, headers=headers)
        except httpx.HTTPError as exc:
            log.warning("%s email failed for @%s: %s", kind, username, exc)
            return False
        quota = next((name for name in QUOTA_ERRORS if resp.status_code == 429 and name in resp.text), None)
        if quota:
            quota_exceeded = quota
            break
        if resp.status_code not in RETRY_STATUSES or attempt == SEND_ATTEMPTS:
            break
        wait = _retry_wait(resp, attempt)
        log.info("%s email for @%s got %s; retrying in %.1fs", kind, username, resp.status_code, wait)
        await _sleep(wait)
    if resp.status_code >= 300:
        # Body has Resend's reason (e.g. domain not verified); never log the address.
        log.warning("%s email rejected for @%s: %s %s", kind, username, resp.status_code, resp.text[:300])
        return False
    return True


async def suppressed_addresses() -> Optional[set[str]]:
    """Every address on Resend's suppression list (hard bounces, complaints, manual), lowercased.

    Resend skips these itself, but then the send looks successful. None when the
    list could not be read; the sender then refuses to send (dry runs continue
    and exit 1). GET /suppressions needs a full-access key.
    """
    if not settings.resend_api_key:
        return None
    headers = {"Authorization": f"Bearer {settings.resend_api_key}"}
    found: set[str] = set()
    after: Optional[str] = None
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            for _ in range(200):  # 20,000 entries is far more than we will ever have
                params = {"limit": "100", **({"after": after} if after else {})}
                resp = await client.get(RESEND_SUPPRESSIONS_URL, params=params, headers=headers)
                if resp.status_code >= 300:
                    log.warning("suppression list unavailable: %s %s", resp.status_code, resp.text[:200])
                    return None
                body = resp.json()
                page = body.get("data") or []
                for item in page:
                    email = str(item.get("email") or "").strip().lower()
                    if email:
                        found.add(email)
                if not body.get("has_more") or not page:
                    return found
                after = page[-1].get("id")
    except (httpx.HTTPError, ValueError) as exc:
        log.warning("suppression list unavailable: %s", exc)
        return None
    return found


async def send_waitlist_confirmation(
    email: str,
    username: str,
    locale: str,
    film_count: int | None,
    capped: bool = False,
    position: Optional[int] = None,
) -> bool:
    """Send the confirmation. Returns True when Resend accepted it."""
    leave = leave_url(username, email, locale)
    msg = build_confirmation(username, locale, film_count, capped, leave, position=position)
    # Same person + username never gets the confirmation twice, even on retries.
    return await _send(email, username, msg, "waitlist_confirmation", f"waitlist-{username}-{email}", leave)


# Why a signup has no wrap (year_wrapped.status), and the next step we offer.
NOWRAP_REASONS = ("private", "empty")


def build_nowrap(username: str, locale: str, reason: str, leave: Optional[str] = None) -> dict[str, str]:
    """Subject, HTML and plain text for a signup we could not build a wrap for (tracker #94).

    `reason` is "private" (diary could not be opened: private, renamed or deleted)
    or "empty" (no dated 2026 diary logs). Anything else is treated as "empty".
    """
    lang = _lang(locale)
    c = _COPY[lang]
    reason = reason if reason in NOWRAP_REASONS else "empty"
    why = c[f"nowrap_{reason}"].format(username=username)
    nxt = c[f"nowrap_{reason}_next"]
    if reason == "private":
        cta, url = c["nowrap_cta_private"], f"{SITE}{_JOIN_PATHS.get(lang, '/' + lang)}?from=nowrap"
    else:
        cta, url = c["nowrap_cta_empty"], f"{SITE}/upload?from=nowrap"
    text = "\n\n".join([
        c["nowrap_heading"],
        why,
        nxt,
        f"{cta}: {url}",
        _footer_text(c, c["wrap_footer"], leave, lang),
    ])
    inner = (
        _row(_hero(c["wrap_kicker"], c["nowrap_heading"], username, lang))
        + _row(_paragraph(_e(why)), "4px 8px 14px")
        + _row(_paragraph(_e(nxt), MUTED_L), "0 8px 26px")
        + _row(_button(cta, url), "0 8px 30px")
    )
    return {
        "subject": c["nowrap_subject"].format(username=username),
        "html": _shell(lang, c["nowrap_preheader"], inner, c["wrap_footer"], leave),
        "text": text,
    }


async def send_nowrap_email(email: str, username: str, locale: str, reason: str) -> bool:
    """Tell a signup why there is no wrap. Returns True when Resend accepted it."""
    leave = leave_url(username, email, locale)
    msg = build_nowrap(username, locale, reason, leave)
    return await _send(email, username, msg, "year_nowrap", f"nowrap-2026-{username}-{email}", leave)


async def send_wrap_email(email: str, username: str, locale: str, wrap: dict[str, Any]) -> bool:
    """Send the 2026 wrap. Returns True when Resend accepted it."""
    leave = leave_url(username, email, locale)
    msg = build_wrap(username, locale, wrap, leave)
    return await _send(email, username, msg, "year_wrap", f"wrap-2026-{username}-{email}", leave)
