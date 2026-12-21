# Backend health

Backend health is the FastAPI liveness surface: `GET /health` and the root banner. Analyze, waitlist, and year-wrap APIs sit behind the same process.

## Sub-features

- `health-ok` returns `{"status":"ok"}` from `/health`.
- `health-root` returns the Letterboxd Wrapped banner from `/`.
- `health-cors` keeps CORS headers on error responses (browser calls from the Next origin).

## How to get to it (user POV)

- The site calls `NEXT_PUBLIC_API_BASE` (local `http://localhost:8000`, production `https://wrapped-backend.onrender.com`).
- Operators probe `https://wrapped-backend.onrender.com/health`.

## Driving it with verify-movieswrapped

Preconditions:

- Launch started uvicorn on `127.0.0.1:8010`.
- Doctor confirmed `/health`.

- **Probe health.** Run `node .cursor/skills/verify-movieswrapped/scripts/verify.mjs drive backend-health`. HTTP 200 and body contains `"status":"ok"`.
- **Probe root.** The same command saves `root.json`. Body contains `Letterboxd Wrapped`.
- **Smoke with the UI.** `node .cursor/skills/verify-movieswrapped/scripts/verify.mjs smoke` checks `/health` together with `/join` and the prepared diary JSON.
- **Proof.** `health.json`, `root.json`, and `result.json` in the run evidence directory.

## Gotchas

- The backend refuses to start without `TMDB_API_KEY`. Launch supplies a local placeholder when the env var is unset.
- Verification uses port 8010 so it does not collide with a developer backend on 8000.
- `/health` can pass while a later route fails. Drive the feature that changed, not only health.
- Do not point a verification frontend at production Render unless the task is an explicit live check.
