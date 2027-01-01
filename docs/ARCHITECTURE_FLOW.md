# Architecture and operational flow

Evidence snapshot for `main` at `90bcf90` (19 Dec 2026). Paths, flags, workflow names, env keys, and table names below were read from this repository. Open pull requests are labeled as open. This document does not change product behavior.

`CLAUDE.md` still describes a ZIP-only live path. Current `main` also runs the 2026 waitlist and prepared year wraps. The ZIP/CSV analyzer remains at `/upload`.

## 1. End-to-end architecture and flow

```mermaid
flowchart TB
  visitor["Visitor"] --> join["Netlify /join and language landings"]
  join --> waitlistApi["Render POST /api/waitlist"]
  waitlistApi --> teaser["diary_year.get_year_teaser<br/>stored JSON, else Letterboxd RSS, else profile count"]
  waitlistApi --> yearRequests["Supabase mw_new year_requests"]
  waitlistApi --> confirmMail["Resend waitlist confirmation"]

  laptop["Residential laptop batch<br/>python -m app.services.batch_year"] --> lbHtml["Letterboxd diary HTML<br/>curl_cffi chrome131"]
  laptop --> lbFilm["Letterboxd film pages<br/>PosterResolver"]
  laptop --> tmdb["TMDB metadata and poster fallback<br/>disk cache backend/tmdb_cache"]
  yearRequests --> laptop
  laptop --> jsonStore["backend/data/year_wrapped/2026/*.json"]
  laptop --> yearWrapped["Supabase year_wrapped"]
  laptop --> films["Supabase films"]

  jsonStore --> importCli["python -m app.services.import_year_wrapped"]
  importCli --> yearWrapped
  importCli --> films

  browser["Browser /year or /u/username"] --> yearApi["Render GET /api/year-wrapped"]
  yearApi --> yearWrapped
  yearApi --> films
  browser --> staticJson["Netlify /year-wrapped/2026/username.json"]
  jsonStore --> staticJson

  mailer["backend/scripts/send_year_wraps.py"] --> yearRequests
  mailer --> yearWrapped
  mailer --> jsonStore
  mailer --> resend["Resend wrap email"]
  resend --> browser

  zip[" /upload ZIP or CSV "] --> analyze["Render POST /api/analyze"]
  analyze --> results["/results and /story"]

  fe["Netlify static export"] -.-> posthog["PostHog, consent-gated"]
```

Until the pre-drop redirects in `netlify.toml` are removed, `/year`, `/u/*`, and `/story` 302 to `/join`. On 19 Dec 2026, `https://movieswrapped.com/year?u=semihmutsuz` and `https://movieswrapped.com/u/semihmutsuz` both landed on `/join`. Wrap emails link to `https://movieswrapped.com/year?u=<username>`.

### Components

| Piece | What it does on `main` | Evidence |
| --- | --- | --- |
| Letterboxd | Full-year diaries are HTML pages under `letterboxd.com/<user>/films/diary/`. `batch_year` fetches with `curl_cffi` Chrome 131 (`follower_refresh.chrome131_fetch`) and calls `scrape_diary_year(..., allow_rss=False)`. Profile RSS is a short preview used by the waitlist teaser (`RSS_FEED_CAP = 10` since 16 Dec 2026). RSS is not the film library. | `backend/app/services/diary_year.py`, `backend/app/services/batch_year.py`, `backend/app/services/follower_refresh.py` |
| TMDB | Backend-only key `TMDB_API_KEY`. Disk cache in `backend/tmdb_cache/` (gitignored), max age 175 days. Batch film meta: `backend/tmdb_cache/film_meta.json`. Letterboxd poster cache: `backend/tmdb_cache/letterboxd_posters.json`. | `backend/app/config.py`, `backend/app/services/tmdb_client.py`, `.gitignore` |
| Supabase `mw_new` | Project ref in `CLAUDE.md`: `ghumergebwwrwlykwjsu`. Anon key plus ops login (`SUPABASE_OPS_EMAIL` / `SUPABASE_OPS_PASSWORD`). | `CLAUDE.md`, `backend/app/config.py` |
| Render | FastAPI from `backend/Dockerfile`, bind `0.0.0.0:$PORT`. Production base URL `https://wrapped-backend.onrender.com`. Health `GET /health` returned `{"status":"ok"}` on 19 Dec 2026. This repo has no `render.yaml`, so auto-deploy-from-`main` is not encoded here. | `backend/Dockerfile`, `netlify.toml`, live probe |
| Netlify | Static Next.js export (`output: 'export'`). Build `frontend`, publish `out`. Custom domain `movieswrapped.com`. `/` currently 302s to `/join`. | `frontend/next.config.ts`, `netlify.toml` |
| Resend | Waitlist confirmation and Jan 1 wrap mail. Needs `RESEND_API_KEY` and `MAIL_FROM`. | `backend/app/services/mailer.py`, `backend/app/config.py` |
| PostHog | Browser SDK, off when `NEXT_PUBLIC_POSTHOG_KEY` is missing. Consent-gated. No username or email in event properties. | `frontend/src/lib/posthog.ts` |
| ZIP analyzer | Still live: `POST /api/analyze`, poll `GET /api/progress/{task_id}`, UI `/upload`, `/results`, `/story`. | `backend/app/main.py`, `frontend/src/app/(site)/upload/page.tsx` |

### Supabase tables used by the 2026 wrap

Created or altered under `backend/migrations/` (plus `ops_runs` in `backend/supabase_schema.sql`):

| Table | Role |
| --- | --- |
| `year_requests` | Waitlist. Migration `013_year_requests.sql`. Attribution columns in `015_year_requests_attribution.sql`. Statuses: `waiting`, `fetched`, `sent`, `failed`, `removed`. |
| `year_wrapped` | One stored wrap per `(username, year)`. Migration `014_films_and_year_wrapped.sql`. Attempt columns in `016_year_wrapped_attempt.sql`. Ops login read only since `019_year_wrapped_ops_read_only.sql` (#240); readers go through the backend. |
| `films` | Shared poster and TMDB catalog keyed by Letterboxd slug. Migration `014`. Public read. |
| `ops_runs`, `ops_worker_events`, `ops_dashboard_settings`, `ops_tasks`, `ops_workers` | Ops / legacy worker tables. `ops_tasks` and `ops_workers` are unused by the current year-wrap path (`backend/app/supabase_ops.py`). |
| `scrape_result_cache` | Created in `012_scrape_queue_cache_handshake.sql`. Startup check calls it a legacy username cache unused in production. |
| `schema_migrations` | Created by `scripts/apply_migrations.sh` when the DB migrations workflow runs. |

There is no `011_*.sql` on `main`. Latest numbered file on `main` is `017_db_hygiene_advisor.sql`. Migration `018_rls_initplan_select_auth_jwt.sql` is only on open PR [#225](https://github.com/SemihMutlu07/movieswrapped/pull/225).

### Signup to Jan 1 mail

1. Visitor opens `/join` (or `/tr`, `/es`, `/zh-tw`, `/id`, `/pt-br`). The form posts to Render `POST /api/waitlist`.
2. The API stores the row in `year_requests`, tries a teaser count, and sends a Resend confirmation. Unsubscribe is `GET/POST /api/waitlist/leave`, proxied by Netlify to Render.
3. A residential run of `python -m app.services.batch_year` reads waitlist usernames, scrapes public diaries, enriches films, and writes JSON and/or Supabase according to `--store`.
4. `GET /api/year-wrapped?username=&year=2026` serves `year_wrapped`, then static JSON, then a being-prepared shell. The browser (`frontend/src/lib/api.ts` `fetchYearWrapped`) tries that API, then `/year-wrapped/2026/<user>.json`. The Next build copies `backend/data/year_wrapped/2026` via `frontend/scripts/copy-year-store.mjs`.
5. `/u/[username]` is statically generated for names in `index.json`. `netlify.toml` rewrites `/u/:username` to `/year?u=:username` for everyone else.
6. After wraps exist, `python -m scripts.send_year_wraps` (from `backend/`) mails waiting rows. Default is dry-run.

## 2. API and scrape obstacles, and current solutions

### Letterboxd Cloudflare and datacenter IPs

Letterboxd challenges datacenter HTML. `docs/SCRAPE-HISTORY.md` records Render and cloud VMs getting Cloudflare 403 on diary HTML, while RSS can still return 200. `batch_year.py` says to run from the home network, one user at a time. `letterboxd_posters.py` says the same for film pages. `rescrape_year_wrapped.py --scrape` also requires a residential network.

The live year-wrap path does not scrape Letterboxd on Render. `GET /api/year-wrapped` reads stored rows. `POST /api/scrape-profile` is not on current `main` (`backend/tests/test_scrape_surfaces_gone.py`).

This repository does not contain the path `~/dev/mw-run`. `CONTRIBUTING.md` names the owner worktree `/home/parkermutsuz/dev/letterboxd_wrapped`. `docs/SCRAPE-HISTORY.md` mentions Tailscale for the older X370 worker, not as a year-batch requirement.

### Poster gaps and fallback order

Batch enrichment (`batch_year.enrich_films`):

1. Letterboxd film-page poster (`PosterResolver`), cached by slug.
2. If Letterboxd gives nothing, TMDB poster from the cached movie lookup.
3. TMDB also fills runtime, directors, top cast, and genres.

`year_store.merge_film` keeps a stored Letterboxd poster when a later row only has TMDB. `read_published_year` fills missing posters from the `films` catalog only. Since #245 it does no TMDB title search: that search took the first result, which was often another film or an alternate poster (#241). A film with no stored poster stays blank.

`import_year_wrapped.collect_films` only builds a `films` row when a slug already has a Letterboxd or TMDB poster. A re-scrape that stores diary entries without posters can leave slugs out of `films` until a later enrich/import. Separate repair commands on stored JSON:

```bash
cd backend
python -m app.services.follower_refresh --letterboxd-posters --year 2026
python -m app.services.follower_refresh --enrich-posters --year 2026
```

`--letterboxd-posters` needs a home IP. `--enrich-posters` is TMDB-only and fills `stats.top_rated` with a TMDB title search (first result), the source of the wrong posters in #241. Don't use it for the 2026 wraps; re-run `--letterboxd-posters` from a home IP instead. After JSON repair, import again so `films` and `year_wrapped` pick up the posters.

### Supabase PostgREST `PGRST102`

Merged PR [#220](https://github.com/SemihMutlu07/movieswrapped/pull/220). `default_upsert` in `backend/app/services/batch_year.py` groups rows with `group_rows_by_keys` so each PostgREST body has one key set. Missing keys are not padded with null, so merge-duplicates cannot blank stored non-null fields. Test: `backend/tests/test_upsert_uniform_keys.py`.

### Waitlist `--include-waitlist` resume pitfall

`is_fresh` requires `ok`, `source == "diary_html"`, a non-partial diary, and a parseable `generated_at` within `--fresh-days` (default 7). `_stamp_fresh` returns false when the stamp is missing.

`_save_diary` stamps `generated_at` on both public JSON and the `--store supabase` work files in `data/year_wrapped/_batch/payloads/<year>/`. The stamp is the scrape time and survives later poster repaints. Work files written before this fix have no stamp and are scraped once more. Finished users are enriched and saved every 20 users. Three blocked or failed users in a row stop the run; rerun the same command to resume. `--missing-only` leaves `ok`, `empty`, and `private` rows untouched. A wrap whose poster lookups did not finish is held back from Supabase until a rerun.

On this checkout, all 176 committed files in `backend/data/year_wrapped/2026/` (excluding index/report files) have `generated_at`. The pitfall is the supabase-only work files and any laptop copy that lacks the stamp. Targeted runs should pass an explicit list:

```bash
cd backend
python -m app.services.batch_year --users-file users.txt --year 2026 --store supabase
```

`--users-file` reads one username per line, or the first CSV column. The "~460+ users" re-scrape count is an operational report; it is not recorded in this repository, and this snapshot did not query `mw_new`.

### Mailer reliability

Sender file on `main`: `backend/scripts/send_year_wraps.py`. Invoke from `backend/` as `python -m scripts.send_year_wraps`. There is no `scripts/send_year_wraps.py` at the repo root.

Merged PR [#229](https://github.com/SemihMutlu07/movieswrapped/pull/229):

- Loads `year_wrapped` first (`payload_is_good`), then falls back to `data/year_wrapped/2026/<user>.json`.
- If the Supabase read fails, sends nothing and exits 1 (`wrap_read_failed`).
- `--files-only` keeps folder-only reads.
- `mailer._send` retries HTTP 429/500/502/503/504 up to 3 times, reusing `Idempotency-Key`.

PR #229's description also claimed suppression-list skipping. PR [#236](https://github.com/SemihMutlu07/movieswrapped/pull/236) (merged 20 Dec) added suppression skipping and emails for signups with a final no-wrap status.

Flags: `--send`, `--only`, `--limit`, `--files-only`, `--skip-no-wrap-emails`, `--preview`, `--allow-closed-site`. Default is dry-run. Sends are sequential with `SECONDS_BETWEEN_SENDS = 0.6`.

### Supabase Free-plan limits

Open issue [#226](https://github.com/SemihMutlu07/movieswrapped/issues/226) (19 Dec 2026): Free plan, 5 GB/month egress and 500 MB database size. The issue's live read that day: 84 MB / 500 MB, 552 `year_requests` rows, 640 `year_wrapped` rows. Mitigation already in the product: static Netlify export, precomputed JSONB payloads served by the backend rather than live Letterboxd HTML. Since #245 the `/api/year-wrapped` route reads only the columns it uses and keeps ready wraps in memory for 10 minutes (#242). This snapshot did not re-query the database.

### Google Fonts CI flakiness

Merged PR [#206](https://github.com/SemihMutlu07/movieswrapped/pull/206) self-hosted Fraunces. Merged PR [#214](https://github.com/SemihMutlu07/movieswrapped/pull/214) self-hosted the remaining families. Current `frontend/src` loads fonts with `next/font/local`. `frontend/src/app/localFonts.test.ts` guards that.

## 3. Execution order and timing (runbook)

Do not merge open PRs from this document. Production writes need Semih's OK.

### 1. DB migrations

Workflow file: `.github/workflows/db-migrations.yml`. Display name: **DB migrations**. Trigger: `workflow_dispatch` only, `main` only.

Inputs:

- `mode`: `plan` (default) or `apply`
- `baseline_through`: first-run baseline, documented as `015`

Secret: `SUPABASE_DB_URL`. Runner: `scripts/apply_migrations.sh`.

```sh
gh workflow run db-migrations.yml -R SemihMutlu07/movieswrapped -f mode=plan
gh workflow run db-migrations.yml -R SemihMutlu07/movieswrapped -f mode=apply
```

Merged in PR [#215](https://github.com/SemihMutlu07/movieswrapped/pull/215). GitHub Actions reported **0 runs** of this workflow on 19 Dec 2026.

### 2. Waitlist / user scraping and import

From a residential network, with ops env set:

```bash
cd backend
python -m app.services.batch_year --include-waitlist --year 2026 --dry-run
python -m app.services.batch_year --users-file users.txt --year 2026 --store both
python -m app.services.batch_year --include-waitlist --year 2026 --store supabase --activity-fallback
```

Useful flags on `main`: `--seeds`, `--users`, `--users-file`, `--include-waitlist`, `--year`, `--force`, `--dry-run`, `--activity-fallback`, `--store {json,supabase,both}`, `--fresh-days`, `--user-delay`, `--page-delay`, `--film-delay`.

`--activity-fallback` is for diaries with 0–4 dated entries. `--store` defaults to `both`. Apply `016_year_wrapped_attempt.sql` before `--store supabase` or `both`.

Issue [#200](https://github.com/SemihMutlu07/movieswrapped/issues/200) comment on 19 Dec 2026: waitlist batch planned for Dec 20–28 from the home network, then `--store both`.

Local JSON to Supabase, dry-run unless `--commit`:

```bash
cd backend
python -m app.services.import_year_wrapped --year 2026
python -m app.services.import_year_wrapped --year 2026 --commit
```

`--commit` refuses to write if `year_wrapped` or `films` cannot be read.

Issue [#200](https://github.com/SemihMutlu07/movieswrapped/issues/200) also still lists seed-follower precompute. A 19 Dec comment says those wraps are already in Supabase (640 `year_wrapped` rows).

### 3. Poster / TMDB backfill

After scrape, fill missing posters, then import if JSON changed:

```bash
cd backend
python -m app.services.follower_refresh --letterboxd-posters --year 2026
python -m app.services.import_year_wrapped --year 2026 --commit
```

Skip `--enrich-posters` here: its TMDB title search is what put wrong posters on wraps (#241).

`batch_year` already enriches slugs during a full run, and its summary prints `posters: letterboxd=… tmdb=… none=…` with a warning when Letterboxd blocked the run. Use the follower_refresh commands when stored rows still lack posters.

### 4. Film Twin offline precompute

`backend/scripts/compute_film_twins.py`. Only outside an active batch/rescrape window:

```bash
cd backend
python -m scripts.compute_film_twins --year 2026
python -m scripts.compute_film_twins --year 2026 --opt-in-file data/film_twin_opt_in.txt --commit
```

Default is dry-run. `--commit` refuses to run without `--opt-in-file`: nobody is shown to a stranger without agreeing (#243). It writes `film_twin` onto `year_wrapped`. `--from-dir` is a local dry-run source and refuses writes.

### 5. Pre-drop redirect removal

`netlify.toml` block `BEGIN pre-drop redirects` … `END pre-drop redirects` currently sends `/year`, `/year.txt`, `/u/*`, `/story`, `/story.txt`, `/lab`, `/lab.txt`, `/lab/*`, and `/dev/*` to `/join`.

Open **draft** PR [#235](https://github.com/SemihMutlu07/movieswrapped/pull/235) removes the wrap-page redirects and leaves `/lab` and `/dev` closed. Merge only on Jan 1, wait for the Netlify deploy, then confirm in a private window that `/year?u=semihmutsuz` and `/u/semihmutsuz` show the wrap. `docs/wrapped-2026.md` also says to delete that block before wrap emails go out, including a Dec 30 test.

### 6. Mailer

Issue [#228](https://github.com/SemihMutlu07/movieswrapped/issues/228) comment on 19 Dec 2026: dry run, one test address, `--limit 50`, then the rest. Code order on `main`:

```bash
cd backend
python -m scripts.send_year_wraps --preview /tmp/mail         # dry run + sample emails
python -m scripts.send_year_wraps --only <username> --send    # one test address
python -m scripts.send_year_wraps --send --limit 50           # first 50 emails
python -m scripts.send_year_wraps --send                      # the rest
```

Batch plan for Jan 1: dry run, one test address, 50, check bounces in Resend, 200, check again, then the rest. `--limit` counts emails, so the same command moves on to the next people each time.

`--send` stops before the first email while `/year` still redirects, and stops mid-run on a Resend quota error or after 5 failures in a row. Rerun to continue. For the Dec 30 test before the redirects are gone: `--only <username> --send --allow-closed-site`. `--skip-no-wrap-emails` leaves out the "we couldn't make your wrap" emails.

Needs `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_OPS_EMAIL`, `SUPABASE_OPS_PASSWORD`, and for `--send` also `RESEND_API_KEY` and `MAIL_FROM`.

## 4. Machine and IP dependency matrix

| Work | Must run on a residential IP | Can run on Render | Can run on Netlify | Can run on GitHub Actions | Can run on a cloud / Grok Bot VM |
| --- | --- | --- | --- | --- | --- |
| Diary HTML scrape (`batch_year`, `rescrape_year_wrapped --scrape`, `follower_refresh` scrape) | Yes. Home network. | No. Datacenter HTML is challenged. | No | No | No |
| Letterboxd film-page posters (`--letterboxd-posters`, batch `PosterResolver`) | Yes | No | No | No | No |
| TMDB enrich (`--enrich-posters`, TMDB client) | Optional | Yes, if `TMDB_API_KEY` is set | No | Possible in CI only with secrets; not a workflow today | Yes, with the key; do not scrape Letterboxd |
| Waitlist signup API, teaser, confirmation mail | No | Yes. Live path. | Frontend only | No | No, unless pointing at production on purpose |
| `GET /api/year-wrapped` | No | Yes | Static JSON fallback | No | Read-only checks |
| Static site build and `/join` | No | No | Yes, from `main` | PR checks build the frontend | Yes, for verification |
| DB migrations workflow | No | No | No | Yes, after `SUPABASE_DB_URL` exists | Can dispatch only after the secret exists; this snapshot did not dispatch it |
| Wrap mailer dry-run / send | No residential requirement. Needs ops + Resend env. | Possible if env is present; current docs say run by hand | No | No | Dry-run only with ops env; do not `--send` without Semih |
| Film Twin `--commit` (PR #238) | No Letterboxd. Writes Supabase. | No | No | No | Dry-run only after merge, and not during scrape windows |
| Health checks | No | Target | Target | `.github/workflows/healthcheck.yml` every 15 minutes | Read-only curl |

The laptop must be online for scrape and Letterboxd poster backfill. This repo does not document Tailscale as a requirement for `batch_year`.

## 5. Open dependencies, missing secrets, and pre-drop blockers

Snapshot as of 19 Dec 2026. Database counts below are from GitHub issues/comments, not from a new `mw_new` query.

| Item | Status | Evidence |
| --- | --- | --- |
| `SUPABASE_DB_URL` Actions secret | Still required. Workflow has 0 runs. | `.github/workflows/db-migrations.yml`; GitHub Actions runs API `total_count: 0` |
| First migrations dispatch | Documented as `mode=apply`, `baseline_through=015` | `backend/migrations/README.md`, PR #215 |
| Resend plan and DNS | Issue #228 comment: Free plan, 100/day, 3,000/month, 562 used this cycle, reset Jan 2. `rsend.mail` CNAME on `mail.movieswrapped.com` failed in Resend; DKIM/SPF reported fine. Needs Namecheap DNS fix and a Pro upgrade before the Dec 30 test send. | [#228 comment](https://github.com/SemihMutlu07/movieswrapped/issues/228#issuecomment-7868161905). This snapshot did not open the Resend or Namecheap dashboards. |
| Pre-drop redirects | Still live. `/year?u=semihmutsuz` and `/u/semihmutsuz` redirect to `/join`. | `netlify.toml`; live probe 19 Dec 2026; draft PR #235 |
| Waitlist vs wraps | Issue #226: 552 waitlist rows, 640 `year_wrapped` rows. Issue #200: waitlist batch still pending for Dec 20–28. | GitHub issues. The "~78 newer signups without 2026 wraps" and "~2,240 film slugs missing posters" figures were not found in the repo or in those issues, and were not re-counted against `mw_new`. |
| Suppression skip | Not on `main`. | Open PR #236 |
| Open PRs awaiting review | [#225](https://github.com/SemihMutlu07/movieswrapped/pull/225) migration 018; [#236](https://github.com/SemihMutlu07/movieswrapped/pull/236) then [#237](https://github.com/SemihMutlu07/movieswrapped/pull/237); [#238](https://github.com/SemihMutlu07/movieswrapped/pull/238) Film Twin v1; [#235](https://github.com/SemihMutlu07/movieswrapped/pull/235) Jan 1 only (draft). | GitHub open PR list, 19 Dec 2026 |

Other open PRs exist (lab work, scrape-era drafts, dependency bumps). They are outside this drop runbook.

## Related docs

- `docs/wrapped-2026.md` — join, wrap, and pre-drop redirects
- `docs/SCRAPE-HISTORY.md` — Letterboxd transport history
- `backend/migrations/README.md` — migration workflow
- `CLAUDE.md` — env keys and API map (ZIP-only wording is stale relative to the waitlist)
