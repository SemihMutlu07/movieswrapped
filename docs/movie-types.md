# Movie types: handoff

The "You are…" card of the 2026 wrap (`21-karakter`). Ten types, each with a name, one line, a colour and an icon that does its own move. This file is for whoever continues the work, person or agent. Read `CONTRIBUTING.md` and `.cursor/rules/engineering.mdc` first; they still apply.

**Branch:** `feat/movie-types`, started from `feat/wrap-orbs` (#292). It goes back into `feat/wrap-orbs`, not straight into `main`.

## See it

- Preview: open `/movie-types.html` on the Netlify preview of the pull request.
- Locally: `cd frontend && npm ci && npm run dev:frontend`, then `http://localhost:3000/movie-types`.

| Control | What it does |
| --- | --- |
| ‹ › | Step through the ten types, without the spin |
| Spin | Plays the roulette from the start |
| All 10 | Every icon moving at once. Tap one to open its card |
| Rules | Type a username to see which type they get, and the score behind it |
| TR / EN | Changes the card's language |

Links can open on one case: `?type=firstWeek`, `?lang=tr`, `?u=semihmutsuz`. They combine.

The page draws the real `PersonaCard`. When you preview a type that is not the person's own, the numbers under the card are still theirs, so they may not match the type. The page says so under the counter.

## The ten types

The ids are old names and stay as they are: code and tests use them. A type wins when its score is the highest and at least 1. The rules are in `personaSignals`.

| id | English | Turkish | Scores 1 at |
| --- | --- | --- | --- |
| `timeTraveller` | Old Soul | Eski Toprak | middle release year 1995 or earlier (8+ dated films) |
| `firstWeek` | Opening Night | Vizyoncu | half the films came out this year |
| `comfort` | Again? | Yine mi? | 1 in 5 logs is a rewatch (5+ rewatches) |
| `marathoner` | All-Day Pass | Tam Gün Bilet | 5 films in one day |
| `completionist` | Director’s Cut | Baştan Sona | 6 films by one director, more for people with 120+ films |
| `toughCrowd` | Cinephile | Sinefil | average rating 2.9 or lower (10+ rated) |
| `easyCrush` | Film Flirt | Flörtöz | average rating 4 or higher (10+ rated) |
| `writer` | No One Asked | Kimse Sormadı | 6 in 10 logs reviewed (10+ reviews) |
| `regular` | Regular | Müdavim | 8 days in a row |
| `explorer` | Wildcard | Joker | nothing else reaches 1 |

## Where things are

All paths start at `frontend/src/`.

| What | File |
| --- | --- |
| Icons and colours | `components/year/wrap/MovieTypes.tsx` |
| Icon moves | `components/year/wrap/wrap-story.css`, the `.wr-icon` rules |
| The card and the spin | `PersonaCard` in `components/year/wrap/TouchCards.tsx` |
| Names and lines, seven languages | `personas` in `lib/wrap/copy.ts` |
| Rules | `personaSignals` and `personaFor` in `lib/wrap-moments/moments.ts` |
| Where the numbers come from | `yearMomentStats` in `lib/story-year/yearMoments.ts` |
| Test page | `app/movie-types/`, `components/year/MovieTypeTest.tsx`, `movie-type-test.css` |

## Change an icon

1. Draw on a 120 × 120 box, in `currentColor`. Cut-outs use `var(--cut)`.
2. Give each moving part a class, and put its move under `.wr-icon.live .yourclass`. Keyframe names start with `wr-`.
3. Without `.live` the icon must still read as a picture: the spin, the share card and reduced motion use it standing still.
4. Animate only `transform`, `opacity` and `stroke-dashoffset`.
5. Check it on `/movie-types` with All 10, in the card, and on the share card's Type design.

## What to improve, in this order

Counted with `personaFor` on the 158 saved diaries with films in `backend/data/year_wrapped/2026`, on 26 December 2026. Those files hold no directors and no review marks, so the live numbers will differ for Director’s Cut and No One Asked.

| Wildcard | Film Flirt | All-Day Pass | Again? | Regular | Opening Night | Old Soul | Cinephile, Director’s Cut, No One Asked |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 65 | 28 | 27 | 14 | 13 | 10 | 1 | 0 |

1. **No One Asked is missing a number.** Newer diaries mark each reviewed film (`entries[].reviewed`, written by `backend/app/services/diary_year.py`), but `yearMomentStats` counts `story.reviews.count`, which only knows review texts. Count the marks when there are no texts. The line also says the review was long: without texts nobody knows that, so change the line or require the length.
2. **Wildcard is too common:** 41% of people. Decide whether to lower some of the points above. Berdan decides; do not tune them silently.
3. **Cinephile can say something untrue.** The line claims little-known films, but the rule only looks at the average rating. Berdan's plan: Cinephile needs a low average and little-seen films, and other low raters become a new type, **Hard to Please**. The wrap has no number for how widely seen a film is, so this needs data first. Until then, use a line that only talks about ratings.
4. **Five languages still have the old names:** `es`, `pt`, `id`, `fr`, `zh`. Translate after the English and Turkish names are final, and have a native speaker check them.
5. **The ZIP results page has its own copy** of the old names: `en` and `tr` in `lib/wrap-moments/moments.ts`. Update it or leave it on purpose.
6. **Not tested on a real phone or in Safari.**

## Rules for this work

- Names and lines are Berdan's. Suggest changes in the pull request, do not replace them.
- Ten slots are assumed in the spin (`PersonaCard`) and on the test page. Adding Hard to Please means changing both, `PERSONA_IDS`, and all seven languages.
- Keep `/` and `netlify.toml` out of this branch. `/` is the live signup page until the drop.
- No Letterboxd logo and no known film character in an icon.

## Before you say it is done

```bash
cd frontend
npx tsc --noEmit
npx vitest run src/lib/wrap src/lib/wrap-moments src/components/year
npm run build
```

Then look at all ten on `/movie-types` at 390 × 693, in both languages.

## Before it goes into the flow

Delete the test page so it never reaches the real site:

```bash
git rm -r frontend/src/app/movie-types frontend/src/components/year/MovieTypeTest.tsx frontend/src/components/year/MovieTypeTest.test.tsx frontend/src/components/year/movie-type-test.css
```

Then remove the `type` prop from `PersonaCard`, which only that page uses. Keep `personaSignals`: `personaFor` needs it.
