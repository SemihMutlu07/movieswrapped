"""Transactional email through Resend: the waitlist confirmation.

Best effort only. A failed or skipped email never blocks a signup; the row is
already saved and the Dec 31 send reads from Supabase, not from this module.
"""

from __future__ import annotations

import html
import logging

import httpx

from app.config import settings

log = logging.getLogger(__name__)

RESEND_URL = "https://api.resend.com/emails"

_COPY = {
    "en": {
        "subject": "You're on the list for your 2026 wrap",
        "heading": "You're on the list.",
        "body": "We'll email your Letterboxd 2026 wrap for @{username} on December 31.",
        "teaser": "Your public diary already shows {count} films this year.",
        "keep": "Keep logging. Everything you watch until the drop counts.",
        "footer": "You got this because you joined the waitlist at movieswrapped.com. "
        "We only use your email for this and delete it after the drop.",
        "privacy": "How we handle your data",
    },
    "tr": {
        "subject": "2026 wrap listesine girdin",
        "heading": "Listedesin.",
        "body": "@{username} için Letterboxd 2026 wrap'ini 31 Aralık'ta e-postayla göndereceğiz.",
        "teaser": "Herkese açık günlüğünde bu yıl şimdiden {count} film var.",
        "keep": "Loglamaya devam et. Çıkışa kadar izlediğin her film sayılır.",
        "footer": "Bu e-postayı movieswrapped.com'daki bekleme listesine katıldığın için aldın. "
        "E-postanı yalnızca bunun için kullanıyor ve çıkıştan sonra siliyoruz.",
        "privacy": "Verilerini nasıl işliyoruz",
    },
}


def build_confirmation(username: str, locale: str, film_count: int | None) -> dict[str, str]:
    """Subject, HTML and plain-text bodies for the waitlist confirmation."""
    c = _COPY.get(locale, _COPY["en"])
    user = html.escape(username)
    # URLs carry no language; ?lang= opens the page in the email's language.
    privacy_url = f"https://movieswrapped.com/privacy?lang={locale if locale in _COPY else 'en'}"
    lines = [c["body"].format(username=username)]
    if film_count:
        lines.append(c["teaser"].format(count=film_count))
    lines.append(c["keep"])

    text = "\n\n".join([c["heading"], *lines, f"{c['footer']}\n{c['privacy']}: {privacy_url}"])
    paragraphs = "".join(
        f'<p style="margin:0 0 14px;font-size:16px;line-height:1.5;color:#d8dee4">'
        f"{html.escape(line).replace('@' + user, '<strong>@' + user + '</strong>')}</p>"
        for line in lines
    )
    body_html = (
        '<div style="background:#14181c;padding:32px 16px;font-family:Helvetica,Arial,sans-serif">'
        '<div style="max-width:480px;margin:0 auto">'
        '<p style="margin:0 0 8px;font-size:12px;letter-spacing:2px;color:#ff8000;font-weight:bold">'
        "MOVIESWRAPPED · DEC 31, 2026</p>"
        f'<h1 style="margin:0 0 20px;font-size:28px;color:#ffffff">{html.escape(c["heading"])}</h1>'
        f"{paragraphs}"
        '<hr style="border:none;border-top:1px solid #2c3440;margin:24px 0">'
        f'<p style="margin:0;font-size:12px;line-height:1.5;color:#8899aa">{html.escape(c["footer"])} '
        f'<a href="{privacy_url}" style="color:#40bcf4">{html.escape(c["privacy"])}</a></p>'
        "</div></div>"
    )
    return {"subject": c["subject"], "html": body_html, "text": text}


async def send_waitlist_confirmation(
    email: str, username: str, locale: str, film_count: int | None
) -> bool:
    """Send the confirmation. Returns True when Resend accepted it."""
    if not settings.mail_enabled:
        log.info("waitlist email skipped: RESEND_API_KEY or MAIL_FROM not set")
        return False
    msg = build_confirmation(username, locale, film_count)
    payload = {
        "from": settings.mail_from,
        "to": [email],
        "subject": msg["subject"],
        "html": msg["html"],
        "text": msg["text"],
        "tags": [{"name": "kind", "value": "waitlist_confirmation"}],
    }
    if settings.mail_reply_to:
        payload["reply_to"] = settings.mail_reply_to
    headers = {
        "Authorization": f"Bearer {settings.resend_api_key}",
        # Same person + username never gets the confirmation twice, even on retries.
        "Idempotency-Key": f"waitlist-{username}-{email}"[:256],
    }
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(RESEND_URL, json=payload, headers=headers)
    except httpx.HTTPError as exc:
        log.warning("waitlist email failed for @%s: %s", username, exc)
        return False
    if resp.status_code >= 300:
        # Body has Resend's reason (e.g. domain not verified); never log the address.
        log.warning("waitlist email rejected for @%s: %s %s", username, resp.status_code, resp.text[:300])
        return False
    return True
