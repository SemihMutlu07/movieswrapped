"""Send the 2026 wrap emails to everyone on the 2026 waitlist. Run by hand, once.

DEFAULT IS DRY-RUN: it prints who would get an email and sends nothing.
Pass --send to actually send.

    cd backend
    python -m scripts.send_year_wraps                      # dry run, everyone
    python -m scripts.send_year_wraps --only watchthemengo --send   # test on one user
    python -m scripts.send_year_wraps --send --limit 50    # a first batch of 50 emails
    python -m scripts.send_year_wraps --send               # the rest
    python -m scripts.send_year_wraps --preview /tmp/mail  # dry run + sample emails as HTML

--limit counts emails, not rows: signups that are skipped do not use it up, so
the same command run again always moves on to the next people.

--send stops before the first email when movieswrapped.com/year still redirects
(the pre-drop redirects in netlify.toml), because every link in the emails would
open /join. --allow-closed-site overrides that for a test the day before, with --only.
It also stops when Resend says the daily or monthly quota is used up, or after
5 failed sends in a row. Rerun to continue; nobody gets it twice.

Reads year_requests (ops login, so SUPABASE_URL / SUPABASE_ANON_KEY /
SUPABASE_OPS_EMAIL / SUPABASE_OPS_PASSWORD must be set) and each user's prepared
diary from the Supabase year_wrapped table, falling back to the static file in
data/year_wrapped/2026/ (YEAR_WRAPPED_DIR overrides) when the table has no good
payload. So it works from any machine, not only the one that ran the batch.
--files-only skips Supabase and reads the folder alone. If the year_wrapped read
fails, nothing is sent. Needs RESEND_API_KEY and MAIL_FROM for --send.

Addresses on Resend's suppression list (earlier hard bounce or spam complaint)
are skipped and left as they are: Resend would drop them anyway but report the
send as accepted, which would mark the row sent. Reading that list needs a
full-access RESEND_API_KEY; a sending-only key gets restricted_api_key. If the
list cannot be read, --send stops. A dry run still prints who would get mail,
then prints a FAIL banner on stderr and exits 1 so the run is not mistaken
for a clean check.

Signups with a final "no wrap" answer in year_wrapped (private, renamed or
deleted profile; no dated 2026 diary logs) get a short email saying why and what
they can do (--skip-no-wrap-emails turns this off). Rows with no year_wrapped row,
or a failed / needs_rescrape one, are skipped: their diary is not fetched yet.

Safe to rerun:
- rows already 'sent' or 'removed' are never picked up again
- users with no prepared wrap are skipped and stay 'waiting', so a later run
  sends them once their diary has been fetched
- Resend's idempotency key (wrap-2026-<user>-<email>) stops a double send if
  the run dies between the send and the status update

After a successful send the row becomes 'sent' and its email address is
replaced with a placeholder: the emails promise we delete the address after
the drop. No addresses are printed; rows are referred to by id and username.
"""
from __future__ import annotations

import argparse
import asyncio
import sys
from collections import Counter
from pathlib import Path
from typing import Any, Awaitable, Callable, Optional

import httpx

from app import supabase_ops
from app.config import settings
from app.services import mailer, year_store
from app.services.diary_year import WRAPPED_YEAR, load_stored_year

TABLE = "year_requests"
PAGE = 1000  # PostgREST's default max rows per request
# Tally keys that stand for one email (sent, tried, or counted by the dry run).
EMAIL_KEYS = ("sent", "sent_nowrap", "failed", "would_send", "would_send_nowrap")
SENDABLE = "in.(waiting,fetched,failed)"
SECONDS_BETWEEN_SENDS = 0.6  # stays under Resend's default 2 requests/second
MAX_FAILURES_IN_A_ROW = 5  # something is wrong with the setup, not with one address
WRAP_COLUMNS = "username,status,payload"  # what this script reads from year_wrapped
WRAP_PAGE = 200  # payloads are whole diaries; smaller pages stay clear of the statement timeout

# Printed to stderr when a dry run cannot read Resend's suppression list.
# Keep this louder than a one-line warning: operators have treated that as a clean run.
SUPPRESSION_UNREAD_DRY_RUN_BANNER = """\
================================================================
FAIL: Resend suppression list could not be read.
GET /suppressions needs a full-access RESEND_API_KEY.
A sending-only key is rejected (restricted_api_key).
A missing key or a network error also fails this read.
This dry run is NOT a clean check. --send will stop.
================================================================"""


def warn_suppression_unread_dry_run() -> None:
    print(SUPPRESSION_UNREAD_DRY_RUN_BANNER, file=sys.stderr)
    print("FAIL: Resend suppression list not read; dry run continues so you can still see who would be mailed.", file=sys.stderr)


async def load_rows(only: Optional[str] = None) -> Optional[list[dict[str, Any]]]:
    """Every sendable waitlist row. None when any page could not be read.

    A failed read must never look like the end of the list: the run would report
    nothing to do and exit 0.
    """
    rows: list[dict[str, Any]] = []
    offset = 0
    while True:
        params = {
            "select": "id,username,email,locale,status",
            "status": SENDABLE,
            "order": "id.asc",
            "limit": str(PAGE),
            "offset": str(offset),
        }
        if only:
            params["username"] = f"eq.{only}"
        page = await supabase_ops.select_strict(TABLE, params)
        if page is None:
            print(f"Could not read the waitlist (offset {offset}); nothing sent.")
            return None
        rows.extend(page)
        if len(page) < PAGE:
            return rows
        offset += PAGE


WrapLoader = Callable[[str, int], Optional[dict[str, Any]]]


StatusLookup = Callable[[str], Optional[str]]

# year_wrapped statuses that are a final answer: the batch reached the diary and
# there is nothing to wrap. These people get the no-wrap email (tracker #94).
# failed / needs_rescrape / no row at all mean "not fetched yet": they are skipped.
NOWRAP_STATUS = {
    "private": "private",
    "private_or_missing": "private",
    "empty": "empty",
    "empty_year": "empty",
    "diary_not_used": "empty",
}


def _is_servable_wrap(payload: Any) -> bool:
    """True only when a wrap payload has at least one film log to show."""
    if not isinstance(payload, dict) or payload.get("ok") is False:
        return False
    if "entries" in payload:
        return year_store.servable_payload(payload)
    return int((payload.get("stats") or {}).get("entry_count") or 0) > 0


async def supabase_wrap_loader(year: int) -> Optional[tuple[WrapLoader, StatusLookup]]:
    """Wraps from year_wrapped (static file as a fallback), plus each row's status.

    None when the read failed.
    """
    stored = await year_store.load_wrap_map(year, columns=WRAP_COLUMNS, page_size=WRAP_PAGE)
    if stored is None:
        return None
    by_name = {name.lower(): row for name, row in stored.items()}
    print(f"{len(by_name)} year_wrapped row(s) loaded from Supabase for {year}")

    def load(username: str, wrap_year: int) -> Optional[dict[str, Any]]:
        row = by_name.get(username.lower())
        # Same rule as the /year page: a stored diary counts even when the latest
        # re-fetch failed. ``status`` describes that attempt, not the kept diary.
        if row and year_store.servable_payload(row.get("payload")):
            return row["payload"]
        fallback = load_stored_year(username, wrap_year)
        return fallback if _is_servable_wrap(fallback) else None

    def status_of(username: str) -> Optional[str]:
        row = by_name.get(username.lower())
        return str(row.get("status") or "") if row else None

    return load, status_of


async def wrap_page_open() -> Optional[bool]:
    """False while /year still redirects to /join, None when the site can't be reached."""
    try:
        async with httpx.AsyncClient(timeout=20.0, follow_redirects=False) as client:
            resp = await client.get(f"{mailer.SITE}/year")
    except httpx.HTTPError as exc:
        print(f"Could not open {mailer.SITE}/year: {type(exc).__name__}")
        return None
    return resp.status_code == 200


def write_preview(folder: Path, name: str, msg: dict[str, str]) -> None:
    folder.mkdir(parents=True, exist_ok=True)
    (folder / f"{name}.html").write_text(msg["html"], encoding="utf-8")


async def _record(row_id: Any, username: str, ok: bool, tally: Counter, key: str, what: str) -> None:
    """Mark the row sent (and scrub the address) or failed after one send."""
    if ok:
        saved = await supabase_ops.update(
            TABLE, {"id": f"eq.{row_id}"}, {"status": "sent", "email": f"deleted-{row_id}"}
        )
        tally[key] += 1
        if not saved:
            tally["sent_status_not_saved"] += 1
        print(f"  sent  #{row_id} @{username} ({what}){'' if saved else ' — status NOT saved'}")
    else:
        await supabase_ops.update(TABLE, {"id": f"eq.{row_id}"}, {"status": "failed"})
        tally["failed"] += 1
        print(f"  FAILED  #{row_id} @{username} (see log for Resend's reason; rerun retries it)")


async def run(
    *,
    send: bool,
    only: Optional[str] = None,
    limit: Optional[int] = None,
    load_wrap: Optional[WrapLoader] = None,
    wrap_status: Optional[StatusLookup] = None,
    nowrap_emails: bool = True,
    preview: Optional[Path] = None,
    sleep: Callable[[float], Awaitable[None]] = asyncio.sleep,
) -> Counter:
    if load_wrap is None:
        loaded = await supabase_wrap_loader(WRAPPED_YEAR)
        if loaded is None:
            print("Could not read year_wrapped from Supabase; nothing sent. Rerun, or pass --files-only.")
            return Counter({"wrap_read_failed": 1})
        load_wrap, wrap_status = loaded
    rows = await load_rows(only)
    if rows is None:
        return Counter({"waitlist_read_failed": 1})
    blocked = await mailer.suppressed_addresses()
    suppression_unread = blocked is None
    if suppression_unread:
        if send:
            # Fail closed: without the list a bounced or complained address would be mailed
            # again and its row marked sent while Resend silently drops it.
            print("Resend suppression list not read; nothing sent. Fix RESEND_API_KEY or retry later.")
            return Counter({"suppression_read_failed": 1})
        warn_suppression_unread_dry_run()
    else:
        print(f"{len(blocked)} address(es) on Resend's suppression list will be skipped")
    tally: Counter = Counter()
    locales: Counter = Counter()
    failures = 0  # in a row
    mailer.quota_exceeded = None
    print(f"{len(rows)} row(s) to process ({'SENDING' if send else 'dry run, nothing is sent'})")

    for row in rows:
        attempted = sum(tally[key] for key in EMAIL_KEYS)
        if limit is not None and attempted >= limit:
            print(f"--limit {limit} reached; run the same command again for the next batch")
            break
        username, row_id = row["username"], row["id"]
        wrap = load_wrap(username, WRAPPED_YEAR)
        if wrap is not None and not _is_servable_wrap(wrap):
            wrap = None
        if wrap is None:
            reason = NOWRAP_STATUS.get(wrap_status(username) or "") if wrap_status else None
            if not reason or not nowrap_emails:
                tally["no_wrap"] += 1
                print(f"  skip  #{row_id} @{username}: no prepared wrap yet")
                continue
            if blocked and str(row.get("email") or "").strip().lower() in blocked:
                tally["suppressed"] += 1
                print(f"  skip  #{row_id} @{username}: address is on Resend's suppression list")
                continue
            if not send:
                tally["would_send_nowrap"] += 1
                locales[row.get("locale") or "en"] += 1
                if preview:
                    lang = row.get("locale") or "en"
                    write_preview(preview, f"nowrap-{reason}-{lang}", mailer.build_nowrap(username, lang, reason))
                print(f"  would send no-wrap ({reason})  #{row_id} @{username}")
                continue
            ok = await mailer.send_nowrap_email(row["email"], username, row.get("locale") or "en", reason)
            if not ok and mailer.quota_exceeded:
                break
            await _record(row_id, username, ok, tally, "sent_nowrap", f"no-wrap ({reason})")
            failures = 0 if ok else failures + 1
            if failures >= MAX_FAILURES_IN_A_ROW or tally["sent_status_not_saved"]:
                break
            await sleep(SECONDS_BETWEEN_SENDS)
            continue
        if blocked and str(row.get("email") or "").strip().lower() in blocked:
            # Hard bounce or complaint before: Resend would drop it but report success.
            tally["suppressed"] += 1
            print(f"  skip  #{row_id} @{username}: address is on Resend's suppression list")
            continue
        logs = int((wrap.get("stats") or {}).get("entry_count") or 0)
        if not send:
            tally["would_send"] += 1
            locales[row.get("locale") or "en"] += 1
            if preview:
                lang = row.get("locale") or "en"
                write_preview(preview, f"wrap-{lang}", mailer.build_wrap(username, lang, wrap))
            print(f"  would send  #{row_id} @{username} ({row.get('locale')}, {logs} film logs)")
            continue

        ok = await mailer.send_wrap_email(row["email"], username, row.get("locale") or "en", wrap)
        if not ok and mailer.quota_exceeded:
            break
        await _record(row_id, username, ok, tally, "sent", f"{logs} film logs")
        failures = 0 if ok else failures + 1
        if failures >= MAX_FAILURES_IN_A_ROW or tally["sent_status_not_saved"]:
            break
        await sleep(SECONDS_BETWEEN_SENDS)

    if tally["sent_status_not_saved"]:
        print("STOPPED: the email went out but the row was NOT saved. Check that row before rerunning.")
    if mailer.quota_exceeded:
        tally["stopped_quota"] = 1
        print(f"STOPPED: Resend refused the send ({mailer.quota_exceeded}). Upgrade the plan or wait, then rerun.")
    elif failures >= MAX_FAILURES_IN_A_ROW:
        tally["stopped_failures"] = 1
        print(f"STOPPED: {failures} sends failed in a row. Check the log, fix the cause, then rerun.")
    if not send and locales:
        total = sum(locales.values())
        print("languages: " + ", ".join(f"{lang}={n}" for lang, n in locales.most_common()))
        print(f"{total} email(s) would go out, about {max(1, round(total * (SECONDS_BETWEEN_SENDS + 0.4) / 60))} minute(s) of sending")
        if preview:
            print(f"sample emails written to {preview}")
    if suppression_unread:
        tally["suppression_read_failed"] = 1
    print("done: " + (", ".join(f"{k}={v}" for k, v in sorted(tally.items())) or "nothing to do"))
    if suppression_unread:
        print("FAIL: suppression list was not read. This dry run is not a clean check.", file=sys.stderr)
        print(SUPPRESSION_UNREAD_DRY_RUN_BANNER, file=sys.stderr)
    return tally


def main(argv: Optional[list[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Send the 2026 wrap emails to the waitlist.")
    parser.add_argument("--send", action="store_true", help="actually send (default is a dry run)")
    parser.add_argument("--only", help="only this Letterboxd username (for a test send)")
    parser.add_argument("--limit", type=int, help="stop after this many emails (skipped signups do not count)")
    parser.add_argument(
        "--skip-no-wrap-emails", action="store_true",
        help="do not email signups whose diary is private or has no 2026 logs (default: email them why)",
    )
    parser.add_argument(
        "--files-only", action="store_true",
        help="read wraps only from data/year_wrapped/2026/, not from Supabase year_wrapped",
    )
    parser.add_argument("--preview", type=Path, metavar="DIR", help="dry run only: write one sample email per language here")
    parser.add_argument(
        "--allow-closed-site", action="store_true",
        help="with --only: send although /year still redirects to /join (day-before test)",
    )
    args = parser.parse_args(argv)
    if args.allow_closed_site and not args.only:
        parser.error("--allow-closed-site only works together with --only")
    if args.limit is not None and args.limit < 1:
        parser.error("--limit must be at least 1")

    if not settings.supabase_enabled:
        print("Supabase ops credentials are not set; cannot read the waitlist.", file=sys.stderr)
        return 2
    if args.send and not settings.mail_enabled:
        print("RESEND_API_KEY / MAIL_FROM are not set; cannot send.", file=sys.stderr)
        return 2
    if args.send and not args.allow_closed_site and not asyncio.run(wrap_page_open()):
        print(
            f"{mailer.SITE}/year is not open yet, so every email link would miss the wrap. Nothing sent. "
            "Remove the pre-drop redirects (PR #235), wait for the Netlify deploy, then rerun.",
            file=sys.stderr,
        )
        return 3
    only = args.only.strip().lstrip("@").lower() if args.only else None
    loader = load_stored_year if args.files_only else None
    tally = asyncio.run(run(
        send=args.send, only=only, limit=args.limit, load_wrap=loader,
        nowrap_emails=not args.skip_no_wrap_emails,
        preview=None if args.send else args.preview,
    ))
    stopped = tally["wrap_read_failed"] or tally["stopped_quota"] or tally["stopped_failures"]
    unsafe = tally["waitlist_read_failed"] or tally["suppression_read_failed"] or tally["sent_status_not_saved"]
    return 1 if tally["failed"] or stopped or unsafe else 0


if __name__ == "__main__":
    raise SystemExit(main())
