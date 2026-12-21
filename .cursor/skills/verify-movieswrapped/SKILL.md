---
name: verify-movieswrapped
description: Drive MoviesWrapped locally and prove behavior on the waitlist web UI (/join), year-wrap story (/u/[username]), share cards, SEO gate, and FastAPI /health. Use before claiming a UI, wrap, share, SEO, or backend change is done.
---

# Verify MoviesWrapped

Use this skill to launch the app, drive a real user path, and keep proof. Read [features/README.md](features/README.md) before driving.

Isolated verification ports: frontend `3110`, backend `8010`. Do not drive `3000`/`8000` unless this run started them. Two agents must not share one verification instance.

## Launch

From the repo root, after `cd frontend && npm ci` and a backend venv (`cd backend && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt`):

```bash
bash .cursor/skills/verify-movieswrapped/scripts/launch.sh
```

Launch copies prepared diaries into `frontend/public/year-wrapped/` (next dev does not run `prebuild`), starts uvicorn on `127.0.0.1:8010`, and starts `next dev --turbopack` on `127.0.0.1:3110` with `NEXT_PUBLIC_API_BASE=http://127.0.0.1:8010`. If `TMDB_API_KEY` is unset, launch uses a local placeholder so `/health` can boot.

Ready when all of these succeed:

- `GET http://127.0.0.1:8010/health` returns `{"status":"ok"}`
- `GET http://127.0.0.1:3110/join` returns 200 and contains `Letterboxd`
- `GET http://127.0.0.1:3110/year-wrapped/2026/semihmutsuz.json` returns 200

Documented everyday commands remain `cd frontend && npm run dev` (ports 3000/8000). Prefer the launch script so verification stays isolated.

Teardown: `bash .cursor/skills/verify-movieswrapped/scripts/cleanup.sh`

## Doctor

```bash
bash .cursor/skills/verify-movieswrapped/scripts/doctor.sh
```

Read-only. Confirms Node/Python, lockfile deps, prepared diary seed `semihmutsuz`, and — if this run launched servers — that those PIDs own the ports, `/health` is ok, `/join` renders, and the prepared diary JSON is served. If the verification ports are taken without this run's pid files, doctor fails instead of driving a shared instance.

## Drive

Harness: Playwright via `verify.mjs`, plus curl for API checks. Prefer labels and `data-*` handles below.

| Surface | URL | Stable handles |
| --- | --- | --- |
| Waitlist | `http://127.0.0.1:3110/join` | label `Letterboxd username`, button `Find my diary`, label `Email`, button `Save my spot`, checkbox consent, `main[data-step]` |
| Language landings | `/tr` `/es` `/zh-tw` `/id` `/pt-br` | same waitlist form, localized labels |
| Year wrap | `/u/semihmutsuz` or `/year?u=semihmutsuz` | `[data-player="true"]`, `[data-status="ok"]`, button `Next story`, button `Previous story` |
| Wrap share beat | `/u/semihmutsuz?beat=share&theme=ink` | `[data-share-card="true"]`, listbox `Card theme`, `Share image`, `Download PNG` |
| Analyzer share cards | `/dev/share-cards?variant=default&orientation=horizontal&fixture=baseline` | `#share-card-harness`, `[data-export-root="true"]`, `[data-testid="export"]` |
| SEO gate | built `frontend/out` | `cd frontend && npm run test:seo` |
| Backend | `http://127.0.0.1:8010/health` | JSON `{"status":"ok"}` |

Drive one mapped feature:

```bash
node .cursor/skills/verify-movieswrapped/scripts/verify.mjs drive wrapped-story
node .cursor/skills/verify-movieswrapped/scripts/verify.mjs drive join-waitlist
node .cursor/skills/verify-movieswrapped/scripts/verify.mjs drive share-card
node .cursor/skills/verify-movieswrapped/scripts/verify.mjs drive backend-health
node .cursor/skills/verify-movieswrapped/scripts/verify.mjs drive seo-gate
```

Join drive stops at the email step. `Save my spot` posts `POST /api/waitlist` and needs Supabase; do not submit against production from a verification run.

Local `next dev` serves `/u/semihmutsuz`. Production Netlify currently 302s `/year`, `/u/*`, and `/story` to `/join` until the pre-drop block is removed. Do not change `netlify.toml` redirects as part of verification.

`next dev` does not serve the Netlify function at `/api/poster-proxy`. `verify.mjs` forwards those image requests to `GET http://127.0.0.1:8010/poster-proxy` on the verification backend. Share-card harness images under `/tmdb-proxy/poster-*.png` are fulfilled from `frontend/tests/share-cards/assets/`.

## Evidence

Proof lands in `/tmp/verify-movieswrapped-evidence/<run-id>/`. Each drive writes screenshots, JSON results, and API bodies. That directory sits outside `frontend/test-results`, which Playwright clears.

Proof standards:

- Exercise the real user path (open `/join`, type a username, open `/u/semihmutsuz`). Do not call internal setters.
- Capture the action and the resulting state, not only the last screen.
- Zero broken posters (`img.complete && naturalWidth === 0`).
- Zero horizontal overflow (`scrollWidth - clientWidth > 1`).
- Spacing: join primary controls (`.mwj-button`, `.mwj-field`) stay at least 36px tall; headings are not clipped; wrap player stage stays readable. Story chrome chips can be 28px by design.
- Side effects: prepared diary JSON still served; `/health` still ok; SEO gate log saved. Waitlist submit is out of scope unless Supabase is configured for this run.
- SEO proof is `npm run test:seo` output after a production build, not a screenshot of `/join` alone.

## Cleanup

```bash
bash .cursor/skills/verify-movieswrapped/scripts/cleanup.sh
```

Kills only PIDs recorded in `/tmp/verify-movieswrapped-run`, including their child process trees. Never `pkill next` or `pkill uvicorn`. Removes the verification copy of `frontend/public/year-wrapped/` when launch created it. Leaves `/tmp/verify-movieswrapped-evidence/` intact. After cleanup, confirm those evidence files still exist.

## Helpers

All scripts are executable. Invoke from the repo root.

```bash
bash .cursor/skills/verify-movieswrapped/scripts/doctor.sh
bash .cursor/skills/verify-movieswrapped/scripts/launch.sh
bash .cursor/skills/verify-movieswrapped/scripts/cleanup.sh
node .cursor/skills/verify-movieswrapped/scripts/verify.mjs doctor
node .cursor/skills/verify-movieswrapped/scripts/verify.mjs smoke
node .cursor/skills/verify-movieswrapped/scripts/verify.mjs seo
node .cursor/skills/verify-movieswrapped/scripts/verify.mjs drive wrapped-story
```

`verify.mjs seo` builds the frontend if `frontend/out/join.html` is missing, then runs `npm run test:seo` and saves the log. `verify.mjs smoke` checks `/join`, `/health`, and the prepared diary JSON without a browser.
