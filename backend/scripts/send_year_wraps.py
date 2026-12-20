"""Send the Dec 31 wrap emails to everyone on the 2026 waitlist. Run by hand, once.

DEFAULT IS DRY-RUN: it prints who would get an email and sends nothing.
Pass --send to actually send.

    cd backend
    python -m scripts.send_year_wraps                      # dry run, everyone
    python -m scripts.send_year_wraps --only watchthemengo --send   # test on one user
    python -m scripts.send_year_wraps --send               # the real drop

Reads year_requests (ops login, so SUPABASE_URL / SUPABASE_ANON_KEY /
SUPABASE_OPS_EMAIL / SUPABASE_OPS_PASSWORD must be set) and each user's prepared
diary from the Supabase year_wrapped table, falling back to the static file in
data/year_wrapped/2026/ (YEAR_WRAPPED_DIR overrides) when the table has no good
payload. So it works from any machine, not only the one that ran the batch.
--files-only skips Supabase and reads the folder alone. If the year_wrapped read
fails, nothing is sent. Needs RESEND_API_KEY and MAIL_FROM for --send.

Addresses on Resend's suppression list (earlier hard bounce or spam complaint)
are skipped and left as they are: Resend would drop them anyway but report the
send as accepted, which would mark the row sent.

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
from typing import Any, Awaitable, Callable, Optional

from app import supabase_ops
from app.config import settings
from app.services import mailer, year_store
from app.services.diary_year import WRAPPED_YEAR, load_stored_year

TABLE = "year_requests"
PAGE = 1000  # PostgREST's default max rows per request
SENDABLE = "in.(waiting,fetched,failed)"
SECONDS_BETWEEN_SENDS = 0.6  # stays under Resend's default 2 requests/second


async def load_rows(only: Optional[str] = None) -> list[dict[str, Any]]:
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
        page = await supabase_ops.select(TABLE, params)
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


async def supabase_wrap_loader(year: int) -> Optional[tuple[WrapLoader, StatusLookup]]:
    """Wraps from year_wrapped (static file as a fallback), plus each row's status.

    None when the read failed.
    """
    stored = await year_store.load_wrap_map(year)
    if stored is None:
        return None
    by_name = {name.lower(): row for name, row in stored.items()}
    print(f"{len(by_name)} year_wrapped row(s) loaded from Supabase for {year}")

    def load(username: str, wrap_year: int) -> Optional[dict[str, Any]]:
        row = by_name.get(username.lower())
        if row and year_store.payload_is_good(row.get("payload"), row.get("status")):
            return row["payload"]
        return load_stored_year(username, wrap_year)

    def status_of(username: str) -> Optional[str]:
        row = by_name.get(username.lower())
        return str(row.get("status") or "") if row else None

    return load, status_of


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
    sleep: Callable[[float], Awaitable[None]] = asyncio.sleep,
) -> Counter:
    if load_wrap is None:
        loaded = await supabase_wrap_loader(WRAPPED_YEAR)
        if loaded is None:
            print("Could not read year_wrapped from Supabase; nothing sent. Rerun, or pass --files-only.")
            return Counter({"wrap_read_failed": 1})
        load_wrap, wrap_status = loaded
    rows = await load_rows(only)
    blocked = await mailer.suppressed_addresses()
    if blocked is None:
        print("Resend suppression list not read; suppressed addresses are not pre-skipped (Resend still drops them).")
    else:
        print(f"{len(blocked)} address(es) on Resend's suppression list will be skipped")
    if limit is not None:
        rows = rows[:limit]
    tally: Counter = Counter()
    print(f"{len(rows)} row(s) to process ({'SENDING' if send else 'dry run, nothing is sent'})")

    for row in rows:
        username, row_id = row["username"], row["id"]
        wrap = load_wrap(username, WRAPPED_YEAR)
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
                print(f"  would send no-wrap ({reason})  #{row_id} @{username}")
                continue
            ok = await mailer.send_nowrap_email(row["email"], username, row.get("locale") or "en", reason)
            await _record(row_id, username, ok, tally, "sent_nowrap", f"no-wrap ({reason})")
            await sleep(SECONDS_BETWEEN_SENDS)
            continue
        if blocked and str(row.get("email") or "").strip().lower() in blocked:
            # Hard bounce or complaint before: Resend would drop it but report success.
            tally["suppressed"] += 1
            print(f"  skip  #{row_id} @{username}: address is on Resend's suppression list")
            continue
        films = int((wrap.get("stats") or {}).get("entry_count") or 0)
        if not send:
            tally["would_send"] += 1
            print(f"  would send  #{row_id} @{username} ({row.get('locale')}, {films} films)")
            continue

        ok = await mailer.send_wrap_email(row["email"], username, row.get("locale") or "en", wrap)
        await _record(row_id, username, ok, tally, "sent", f"{films} films")
        await sleep(SECONDS_BETWEEN_SENDS)

    print("done: " + (", ".join(f"{k}={v}" for k, v in sorted(tally.items())) or "nothing to do"))
    return tally


def main(argv: Optional[list[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Send the 2026 wrap emails to the waitlist.")
    parser.add_argument("--send", action="store_true", help="actually send (default is a dry run)")
    parser.add_argument("--only", help="only this Letterboxd username (for a test send)")
    parser.add_argument("--limit", type=int, help="process at most this many rows")
    parser.add_argument(
        "--skip-no-wrap-emails", action="store_true",
        help="do not email signups whose diary is private or has no 2026 logs (default: email them why)",
    )
    parser.add_argument(
        "--files-only", action="store_true",
        help="read wraps only from data/year_wrapped/2026/, not from Supabase year_wrapped",
    )
    args = parser.parse_args(argv)

    if not settings.supabase_enabled:
        print("Supabase ops credentials are not set; cannot read the waitlist.", file=sys.stderr)
        return 2
    if args.send and not settings.mail_enabled:
        print("RESEND_API_KEY / MAIL_FROM are not set; cannot send.", file=sys.stderr)
        return 2
    only = args.only.strip().lstrip("@").lower() if args.only else None
    loader = load_stored_year if args.files_only else None
    tally = asyncio.run(run(
        send=args.send, only=only, limit=args.limit, load_wrap=loader,
        nowrap_emails=not args.skip_no_wrap_emails,
    ))
    return 1 if tally["failed"] or tally["wrap_read_failed"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
