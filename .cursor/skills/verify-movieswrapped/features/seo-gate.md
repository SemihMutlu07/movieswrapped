# SEO gate

SEO gate checks built HTML for canonical tags, schema, language, Open Graph size, and drop-day copy. It is the CI command `npm run test:seo`.

## Sub-features

- `seo-build` produces `frontend/out` with `npm run build`.
- `seo-built` runs `node scripts/seo-gate.mjs --built --drop-day`.
- `seo-live` runs `npm run test:seo-live` against production (read-only drift check).

## How to get to it (user POV)

- Search visitors land on `/join`, `/tr`, and the guide pages such as `/letterboxd-wrapped`.
- Maintainers run the gate after a frontend production build.

## Driving it with verify-movieswrapped

Preconditions:

- `frontend/node_modules` exists.
- No need for the verification UI servers.

- **Build and gate.** Run `node .cursor/skills/verify-movieswrapped/scripts/verify.mjs seo`. If `frontend/out/join.html` is missing, the helper runs `npm run build` first, then `npm run test:seo`.
- **Direct command.** `cd frontend && npm run build && npm run test:seo`.
- **Proof.** `seo-gate.log` and `result.json` under the run evidence directory. Exit code 0. The log names the checked paths, including `/join`.

## Gotchas

- `test:seo` reads built HTML. Running it without `frontend/out` fails.
- CI builds with `NEXT_PUBLIC_API_BASE=https://wrapped-backend.onrender.com`. The helper uses that value when it builds.
- `test:seo-live` hits production. Use it only for drift checks, not as a substitute for the built gate.
- Do not edit `netlify.toml` redirects to make a local SEO check look like production routing.
