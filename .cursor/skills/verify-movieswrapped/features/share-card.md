# Share card

Share card covers the year-wrap share beat and the analyzer share-card export harness at `/dev/share-cards`.

## Sub-features

- `share-wrap` shows `[data-share-card="true"]` on the wrap share beat.
- `share-theme` switches themes `ink`, `flame`, `paper`, `cobalt`, `pink` (labels `Gece`, `Alev`, `Kâğıt`, `Kobalt`, `Pembe`).
- `share-export` downloads a PNG from `Download PNG` or `Share image`.
- `share-harness` renders `/dev/share-cards` variants inside `[data-export-root="true"]`.

## How to get to it (user POV)

- Finish a wrap story and land on the share beat, or open `/u/semihmutsuz?beat=share`.
- Open `/dev/share-cards` on a local `next dev` server. Production builds hide the harness.

## Driving it with verify-movieswrapped

Preconditions:

- Launch and doctor have passed.
- For the wrap beat, the prepared `semihmutsuz` diary is served.

- **Wrap share beat.** Run `node .cursor/skills/verify-movieswrapped/scripts/verify.mjs drive wrapped-story` and inspect `03-share-beat.png`. The share card is visible.
- **Harness.** Run `node .cursor/skills/verify-movieswrapped/scripts/verify.mjs drive share-card`. `#share-card-harness` has `data-variant="default"` and `[data-export-root="true"]` is visible.
- **Full export suite.** `cd frontend && npm run test:share-cards` starts its own server on port 3107 and checks every variant for overflow plus PNG export.
- **Proof.** Screenshot `01-default-horizontal.png` and layout JSON. No overflow inside the export root.

## Gotchas

- `/dev/share-cards` returns “Share card validation is unavailable in production.” Drive it only on `next dev`.
- Theme labels are Turkish even when the story locale is English.
- The harness requests `/tmdb-proxy/poster-1.png` and similar fixture names. Those are not real TMDB paths. The drive helper fulfills them from `frontend/tests/share-cards/assets/`, matching `npm run test:share-cards`. A missing fixture fails the proof.
- `npm run test:share-cards` uses port 3107 and `reuseExistingServer: false`. Do not start a second copy on that port.
