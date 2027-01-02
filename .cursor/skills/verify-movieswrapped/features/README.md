# MoviesWrapped verification map

This directory is the maintained source for verifying MoviesWrapped. Read this index, then the matching feature file.

## Baseline preconditions

- Launch with `bash .cursor/skills/verify-movieswrapped/scripts/launch.sh`.
- Frontend: `http://127.0.0.1:3110`. Backend: `http://127.0.0.1:8010`.
- Prepared diary seed: `semihmutsuz` (`backend/data/year_wrapped/2026/semihmutsuz.json`).
- Run `bash .cursor/skills/verify-movieswrapped/scripts/doctor.sh` and require a passing doctor.
- Drive only an instance this verification run started.

## Driving conventions

- Start from `/join` or `/u/semihmutsuz` unless the feature file names another entry.
- Prefer labels, roles, and `data-*` attributes over coordinates.
- Drive UI with `node .cursor/skills/verify-movieswrapped/scripts/verify.mjs drive <feature>`.
- Keep evidence under `/tmp/verify-movieswrapped-evidence/`. Cleanup does not delete it.

## Proof and skip reporting

- Capture the user action and the resulting state.
- UI proof includes a screenshot and a layout check (overflow, broken posters, control height).
- API proof includes status, body, and the request URL.
- SEO proof is `npm run test:seo` output after `frontend/out` exists.
- If a path is blocked (Supabase missing, live Letterboxd teaser down), record the unmet precondition. Do not skip silently.

## Feature entry contract

Each feature file starts with an H1 and one paragraph, then exactly these H2s: `Sub-features`, `How to get to it (user POV)`, `Driving it with verify-movieswrapped`, `Gotchas`.

## Features

- [Join waitlist](./join-waitlist.md) covers `/join`, username lookup, email step, and language landings.
- [Wrapped story](./wrapped-story.md) covers `/u/semihmutsuz`, beat navigation, posters, and the share beat.
- [Share card](./share-card.md) covers the wrap share beat and the `/dev/share-cards` export harness.
- [SEO gate](./seo-gate.md) covers the built-HTML `npm run test:seo` check.
- [Backend health](./backend-health.md) covers FastAPI `/` and `/health`.
