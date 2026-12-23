"""Delete the email addresses still in the waitlist after the Dec 31 drop.

The signup page promises: "deleted after the drop" (within 30 days, per /privacy).
send_year_wraps already replaces the address of everyone it mails. This removes
the rest: people it skipped or failed to reach.

DEFAULT IS DRY-RUN: it prints counts and changes nothing.

    cd backend
    python -m scripts.purge_waitlist_emails                       # what would go
    python -m scripts.purge_waitlist_emails --commit              # signups up to Dec 31
    python -m scripts.purge_waitlist_emails --until 2027-01-20 --commit

Only signups made before --until (Istanbul midnight, default Jan 1) are touched:
the list stays open, and newer people still have to get their wrap. The row stays,
so ticket numbers don't move; only the address is replaced. This can't be undone.
Refuses to run before the drop. No addresses are printed.
"""
from __future__ import annotations

import argparse
import asyncio
import sys
from collections import Counter
from datetime import date, datetime, time, timedelta, timezone
from typing import Any, Optional

from app import supabase_ops
from app.config import settings

TABLE = "year_requests"
PAGE = 1000
ISTANBUL = timezone(timedelta(hours=3))
DROP = date(2026, 12, 31)
PRIVACY_DEADLINE = date(2027, 1, 30)  # 30 days after the drop


def is_placeholder(email: str) -> bool:
    """deleted-12 / removed-12: the address is already gone."""
    return "@" not in email


async def load_rows(until: datetime) -> Optional[list[dict[str, Any]]]:
    rows: list[dict[str, Any]] = []
    while True:
        page = await supabase_ops.select_strict(TABLE, {
            "select": "id,email,status",
            "created_at": f"lt.{until.astimezone(timezone.utc).isoformat()}",
            "order": "id.asc", "limit": str(PAGE), "offset": str(len(rows)),
        })
        if page is None:
            return None
        rows.extend(page)
        if len(page) < PAGE:
            return rows


async def run(*, until: datetime, commit: bool) -> Counter:
    rows = await load_rows(until)
    if rows is None:
        print("Could not read the waitlist; nothing changed.")
        return Counter({"read_failed": 1})
    left = [row for row in rows if not is_placeholder(str(row.get("email") or ""))]
    tally: Counter = Counter({"already_deleted": len(rows) - len(left)})
    by_status = Counter(str(row.get("status")) for row in left)
    print(f"{len(rows)} signup(s) before {until:%Y-%m-%d}, {len(left)} still with an address")
    for status, count in by_status.most_common():
        print(f"  {status}: {count}")
    if by_status.get("waiting") or by_status.get("fetched"):
        print("NOTE: 'waiting' people have not had an email yet. After this they can't get one.")
    if not commit:
        print("dry run: nothing changed. Add --commit to delete these addresses.")
        tally["would_delete"] = len(left)
        return tally
    for row in left:
        ok = await supabase_ops.update(TABLE, {"id": f"eq.{row['id']}"}, {"email": f"deleted-{row['id']}"})
        tally["deleted" if ok else "failed"] += 1
    print(f"deleted {tally['deleted']}, failed {tally['failed']}")
    return tally


def main(argv: Optional[list[str]] = None, today: Optional[date] = None) -> int:
    parser = argparse.ArgumentParser(description="Delete waitlist addresses after the drop.")
    parser.add_argument("--until", type=date.fromisoformat, default=date(2027, 1, 1), help="signups before this day (default 2027-01-01)")
    parser.add_argument("--commit", action="store_true", help="actually delete (default is a dry run)")
    args = parser.parse_args(argv)
    if not settings.supabase_enabled:
        print("Supabase ops credentials are not set.", file=sys.stderr)
        return 2
    today = today or datetime.now(ISTANBUL).date()
    if args.commit and today <= DROP:
        print("The wraps have not gone out yet. Deleting addresses now would lose the list.", file=sys.stderr)
        return 3
    if today > PRIVACY_DEADLINE:
        print(f"The privacy page promised this by {PRIVACY_DEADLINE:%Y-%m-%d}.")
    until = datetime.combine(args.until, time(), ISTANBUL)
    tally = asyncio.run(run(until=until, commit=args.commit))
    return 1 if tally["read_failed"] or tally["failed"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
