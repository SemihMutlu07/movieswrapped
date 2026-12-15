# AI search visibility

How to see whether movieswrapped.com is the page people get for “Letterboxd Wrapped”, on Google and in answer engines. This is a checklist, not a dashboard. SEO moves over weeks. Do not post these pages on social as part of this work.

## Query → URL

One primary URL per query. The guides support the same answers; they are not a second primary.

| Query | Primary URL |
| --- | --- |
| letterboxd wrapped | https://movieswrapped.com/join |
| letterboxd wrapped 2026 | https://movieswrapped.com/join |
| where is letterboxd wrapped | https://movieswrapped.com/join |
| when does letterboxd wrapped come out | https://movieswrapped.com/join |
| letterboxd year in review | https://movieswrapped.com/join |
| letterboxd wrapped alternative | https://movieswrapped.com/join |
| letterboxd wrapped early | https://movieswrapped.com/join |
| letterboxd wrapped nedir / ne zaman / nerede | https://movieswrapped.com/tr |
| letterboxd resumen del año | https://movieswrapped.com/es |
| letterboxd 年度回顧 | https://movieswrapped.com/zh-tw |
| letterboxd wrapped (Bahasa Indonesia) | https://movieswrapped.com/id |
| letterboxd retrospectiva / wrapped (Brasil) | https://movieswrapped.com/pt-br |
| export your Letterboxd data | https://movieswrapped.com/export-letterboxd-data |
| cinema scale | https://movieswrapped.com/cinema-scale |

Long English and Turkish explainers: `/letterboxd-wrapped` and `/letterboxd-wrapped-nedir`.

## What was true on 11 Dec 2026

These notes are from GitHub issues #202–#204, written before this change shipped. They are not a new measurement.

- Google Search Console was not verified, so there were no impression or ranking numbers.
- “where is letterboxd wrapped” showed movieswrapped.com in position 2, on the old `/en/letterboxd-wrapped` URL (now 301 to `/letterboxd-wrapped`).
- “letterboxd wrapped ne zaman” showed it in position 4, on the old `/tr/letterboxd-wrapped` URL (now 301 to `/letterboxd-wrapped-nedir`).
- “letterboxd wrapped”, “letterboxd wrapped 2026”, and “letterboxd year in review” were not in the top 5. The help center, letterboxd.com/wrapped, and magazine posts were.
- “letterboxd wrapped alternative” showed other products, not Movies Wrapped.
- Re-measure after this ships. Write the date, the engine, the query, whether movieswrapped.com was named, which URL, and who else was cited.

## Weekly check

Ask each query in the table, once, in a fresh chat or a private window:

1. Google, and read the AI Overview if one appears.
2. ChatGPT with search turned on.
3. Perplexity.
4. Bing Copilot.

Record one row per query per engine:

| Date | Engine | Query | Cited? | URL shown | Others cited |
| --- | --- | --- | --- | --- | --- |
| | | | yes/no | | |

A citation counts only when the answer names movieswrapped.com or quotes it as a source. A generic “check Letterboxd” does not count.

In PostHog, after analytics consent, filter `$pageview` where `ai_referrer` is set. Values: `chatgpt`, `perplexity`, `gemini`, `copilot`, `claude`, `you`. The full referrer URL is not stored.

## Google Search Console

The HTML already has the verification meta tag. Finishing this needs the Google account that owns the site:

1. Add a Domain property, `sc-domain:movieswrapped.com` (DNS TXT), or a URL-prefix property for `https://movieswrapped.com` (the meta tag is already in the page).
2. Submit `https://movieswrapped.com/sitemap.xml`.
3. Inspect `/join`, `/tr`, `/es`, `/zh-tw`, `/id`, `/pt-br`, `/letterboxd-wrapped`, and `/letterboxd-wrapped-nedir`.
4. Paste the first impression and position numbers for the queries above into issue #202 when they exist. Empty data the day after deploy is normal.

## 31 December 2026

`/` 302s to `/join` until the drop. `/join` is the English canonical while that redirect exists (`ENGLISH_LANDING_PATH` in `frontend/src/lib/landings.ts`).

When the waitlist ends:

1. Delete the `/` → `/join` 302 in `netlify.toml`.
2. Put the same explainer on `/` (the analyzer can sit above it).
3. Set `ENGLISH_LANDING_PATH` to `/` and 301 `/join` to `/`.
4. Rewrite the “31 December” sentences in `frontend/src/lib/landings.ts` and the guides so they describe the live product.
5. Rebuild. The sitemap, hreflang, and `llms.txt` follow that constant and the page copy (`frontend/src/lib/llms.ts`). The public `llms.txt` files must match the renderer; the frontend test checks that.

Personal diaries (`/u/…`, `/year`), `/results`, and `/story` stay `noindex`. Their Open Graph tags stay, so a shared card still previews.
