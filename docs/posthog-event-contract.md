# PostHog event contract

Movies Wrapped uses PostHog only after explicit analytics consent.

## Canonical funnel

`app_opened` → `analyze_started` → `analyze_succeeded` or `analyze_failed` → `results_viewed_unified` → `share_export_started` → `share_export_succeeded`, `share_export_failed`, or `share_export_cancelled`.

`results_viewed` is legacy and should not be used for new reporting.

## Entry tracking

`$pageview` still comes from `PageViewTracker`. Prepared profiles, the year page, and the waitlist are marked with `entry`:

- `prepared_profile` — `/u/<user>`, sent as path `/u/:user`
- `year` — `/year` or `/<locale>/year`
- `waitlist` — `/join` or `/tr`
- `landing` — `/es`, `/zh-tw`, `/id`, `/pt-br`

When the document referrer is an answer engine, `$pageview` also includes `ai_referrer`: `chatgpt`, `perplexity`, `gemini`, `copilot`, `claude`, or `you`. Only that name is stored, not the referrer URL. Consent gating is unchanged.

Query keys `u`, `user`, `username`, `letterboxd_username`, and `email` are dropped before capture.

`year_viewed` fires when a diary is opened (`surface`: `prepared_profile` or `year`, plus `locale`). It does not include the username.

Waitlist funnel, in order: `waitlist_viewed` → `waitlist_username_checked` (`outcome`: `found`, `unread`, `not_found`, `invalid`, `rate_limited`) → `waitlist_joined` or `waitlist_join_failed`. `source` is the first of: the `from` campaign token, `utm_source`, a known referrer host (`google`, `chatgpt`, `instagram`, …), or `direct`. Those events also carry `referrer` (host only), `utm_source`, `utm_medium`, `utm_campaign`, `landing_path`, `browser_language`, and `country` when the value exists. `waitlist_joined` and `waitlist_join_failed` add `heard_from` (`google`, `chatgpt`, `x`, `instagram`, `tiktok`, `letterboxd`, `friend`, `other`). The free-text answer for "other" stays on the signup row and is not sent here. No username, email, film count, referrer query, or IP. On `waitlist_joined`, `source` is the value the API stored when the response includes it. `waitlist_email_fixed` (`locale` only) fires when someone accepts the "did you mean …?" suggestion under the email field; the address itself is never sent. `follow_clicked` (`account`: `instagram_berdan`, `instagram_semih`, `letterboxd_semih`; `surface`: `waitlist`) fires on the follow links shown after joining. `guide_signup_clicked` (`guide`: the page slug, `place`: `top` or `end`, `locale`) fires when a reader uses the signup box on a guide; the username is not sent. Their signup then has `source` = `guide`.

ZIP upload is the existing `analyze_started` event with `method: upload` and `upload_kind`: `zip`, `folder`, or `files`.

Link shares on the year diary and the waitlist use `share_link_succeeded` (`method`: `system_share` or `clipboard`) and `share_link_failed`. Image export on results stays on `share_export_*`. Share events carry `surface` (`year` or `waitlist`) and no URL, username, or title.

## Privacy

Do not send raw Letterboxd usernames, email addresses, uploaded file names, film titles, or other direct user content to PostHog. The adapter defensively strips `username`, `letterboxd_username`, and `email` before capture or queueing.

Session recording is configured to mask all form inputs in the browser. Recording also requires the PostHog project-level Session Replay toggle.

## Analysis lifecycle

Only one `analyze_started` event is emitted while an attempt is in flight. `analyze_succeeded` or `analyze_failed` reopens the lifecycle for the next attempt.

Useful properties include `method`, normalized `reason`, `duration_ms`, safe upload context, and requested analysis period.

`stats_storage_degraded` fires when sessionStorage quota sheds optional fields (`dropped_count`, `dropped_fields` as a comma-separated allowlist: `all_films`, `actors_with_ratings`, `review_analysis`, `rated_films`).

`desktop_required_shown`, `desktop_required_link_copied`, and `desktop_required_shared` fire on real phone user agents (`surface`: `landing`, `story`, or `results`) when the desktop-required notice is shown, the handoff link is copied, or the native share sheet is used.

## Error tracking

Unhandled browser errors, unhandled promise rejections, and React ErrorBoundary failures are captured after consent. Readable production stack traces still require source maps in the deployment pipeline.
