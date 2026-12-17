# Story lab motion budget

Measured on the solo card route (`/lab?solo=1&card=04-tam-puan`) in headless Chromium, viewport 393×852, CPU throttled **4×** with `Emulation.setCPUThrottlingRate`. Each preset was sampled for 1.4s of `requestAnimationFrame` deltas after the card mounted. Long tasks come from `PerformanceObserver` (`longtask`).

The first frame in every row includes the page’s hydration and layout, including the `off` preset. That spike is not the entrance animation.

| Preset | Frames | p50 | p95 | Max | Frames > 32ms | Long tasks (ms) |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| off | 25 | 17 | 17 | 1117 | 1 | 171, 1130 |
| css | 34 | 17 | 167 | 800 | 3 | 815, 180 |
| stagger | 29 | 17 | 33 | 933 | 2 | 933 |
| kinetic | 33 | 17 | 83 | 817 | 3 | 815, 102 |
| shuffle | 41 | 17 | 33 | 683 | 3 | 694, 78 |
| depth | 40 | 17 | 83 | 700 | 2 | 54, 696, 85 |
| transit | 40 | 17 | 83 | 700 | 2 | 712, 91 |

Steady frames sit on **17ms** (about 60Hz) once the card is up. The presets do not add a continuous rAF loop.

## What each preset actually does

- **css** — one opacity + translate on the body, compositor only.
- **stagger** — the same, plus poster delays. Best p95 after `off` (33ms).
- **kinetic** — body move plus a scale/translate on the giant type. Count-up writes text for under a second (one small paint, not layout).
- **shuffle** — one WAAPI pass. Positions are measured once, then only `translate3d` runs. p95 33ms.
- **depth** — staggered translate/scale on posters, still compositor properties, longer (up to ~1.2s).
- **transit** — `document.startViewTransition` when the browser has it, on card change. This sample did not change cards, so the trace matches a CSS entrance, not a navigation. Use it for the change between cards, not as a looping effect.

GSAP is not included. The same compositor properties are available from CSS and WAAPI, and a second animation library would not change the frame times above.

## Budget

- Entrance stays under **900ms**. Depth is the exception and should stay opt-in.
- Default for a shared link: **stagger** or **css**.
- Animate `transform` and `opacity` only. Do not animate width, top, or grid tracks.
- One measurement before a FLIP-style move (shuffle). No rAF loop without an end.
- Count-up is the only text paint, and it stops.
- `prefers-reduced-motion` turns every preset off.
