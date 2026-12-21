# Join waitlist

Join waitlist lets a visitor enter a public Letterboxd username on `/join`, see a 2026 teaser, and continue to the email step. Language landings reuse the same form.

## Sub-features

- `join-open` renders the English waitlist at `/join`.
- `join-username` accepts a public username and advances after `Find my diary`.
- `join-invalid` shows `role="alert"` for a bad username.
- `join-email` shows the Email field, consent checkbox, and `Save my spot`.
- `join-locale` serves the same flow on `/tr`, `/es`, `/zh-tw`, `/id`, and `/pt-br`.

## How to get to it (user POV)

- Open `https://movieswrapped.com/` or `/join` (production `/` currently 302s to `/join`).
- Open a language landing such as `/tr`.
- Follow a wrap page with no diary yet, which can land on `/join?u=<username>`.

## Driving it with verify-movieswrapped

Preconditions:

- Launch and doctor have passed.
- Frontend is `http://127.0.0.1:3110` and backend is `http://127.0.0.1:8010`.

- **Open join.** Visit `/join`. Run `node .cursor/skills/verify-movieswrapped/scripts/verify.mjs drive join-waitlist`. The heading includes `Letterboxd Wrapped 2026` and the textbox `Letterboxd username` is visible.
- **Look up diary.** Fill `semihmutsuz` and choose `Find my diary`. The same drive command does this. The Email textbox appears (`main[data-step="email"]`).
- **Invalid username.** Fill `@@@` and submit. An alert `#join-error` appears and the step stays `username`.
- **Do not submit by default.** `Save my spot` posts `POST /api/waitlist`. Local backend returns 503 when Supabase is not configured.
- **Proof.** Screenshots `01-username-step.png` and `02-email-step.png` plus `year-teaser.json` land under the run evidence directory. Layout check reports zero overflow and controls at least 36px tall.

## Gotchas

- `/join` copy is English. `/tr` uses `Letterboxd kullanıcı adı` and `Günlüğümü bul`.
- Username lookup calls `GET /api/year-teaser`. A live Letterboxd miss can still advance with the unread teaser copy.
- Production waitlist writes go to Supabase. A verification run without `SUPABASE_URL` must stop at the email step.
- `Find my diary` stays disabled while the button label is `Looking you up…`. Wait for the Email field, not a fixed sleep.
