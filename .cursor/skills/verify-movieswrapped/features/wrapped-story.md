# Wrapped story

Wrapped story plays a prepared 2026 diary as a beat-by-beat story on `/u/<username>` and `/year?u=<username>`.

## Sub-features

- `story-open` loads the prepared diary for `semihmutsuz`.
- `story-player` shows `[data-player="true"]` with `data-status` of `ok`, `partial`, or `tiny`.
- `story-next` advances with `Next story`.
- `story-share` opens the share beat at `?beat=share&theme=ink`.
- `story-posters` renders stored posters with no broken images.

## How to get to it (user POV)

- Open `/u/semihmutsuz` after the wrap is published.
- Open `/year?u=semihmutsuz`.
- Local `next dev` serves these routes. Production Netlify currently redirects `/year` and `/u/*` to `/join` until the pre-drop block is removed.

## Driving it with verify-movieswrapped

Preconditions:

- Launch copied `frontend/public/year-wrapped/2026/semihmutsuz.json`.
- Doctor confirmed that JSON is served.

- **Open wrap.** Visit `/u/semihmutsuz`. Run `node .cursor/skills/verify-movieswrapped/scripts/verify.mjs drive wrapped-story`. `[data-player="true"]` is visible.
- **Advance.** Choose `Next story`. The player `data-beat` changes.
- **Share beat.** Open `/u/semihmutsuz?beat=share&theme=ink`. `.year-player-stage [data-share-card="true"]` is visible. A second export-only card sits in `.year-share-export`.
- **Proof.** Screenshots `01-intro.png`, `02-next-beat.png`, and `03-share-beat.png`, plus `semihmutsuz.json`. Layout check: zero broken posters, zero horizontal overflow.

## Gotchas

- Default story locale can be Turkish. Pause/Play labels then read `Duraklat` / `Oynat`. `Next story` and `Previous story` stay English.
- If the prepared JSON is missing, the page shows the preparing state instead of the player. That is a launch failure, not a pass.
- Local `next dev` returns 404 for `/api/poster-proxy` because that path is a Netlify function. The drive helper forwards those requests to the verification backend `/poster-proxy`. A remaining broken poster still fails the proof.
- `dynamicParams = false` on `/u/[username]`: only names in `index.json` are statically generated. Unknown names 404 on a static export.
