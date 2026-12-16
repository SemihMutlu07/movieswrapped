# Wrapped 2026

Everything with the 2026 look, in one place. Open `/lab/2026/index.html` on a running site (`npm run dev:frontend`) to see all parts side by side. `/lab` is blocked in robots.txt and the static pages are `noindex`.

| Part | Files | State |
| --- | --- | --- |
| Wrapped story | `frontend/public/lab/2026/wrapped/` | Demo on the saved @semihmutsuz year |
| Join page and language landings | `frontend/src/components/year/`, `frontend/src/components/seo/` | Real code |
| Emails, unsubscribe pages | `backend/app/services/mailer.py` | Real code |
| Email previews | `frontend/public/lab/2026/emails/` | Generated, do not edit by hand |

## Map

Green has the 2026 look, blue is the demo, orange still has the old look.

```mermaid
flowchart LR
  home["/ home"] --> join["/join and /tr"]
  langs["/es /zh-tw /id /pt-br"] --> join
  join --> name["Username step<br/>countdown + ticket"]
  name --> mail["Email step<br/>film count"]
  mail --> done["Ticket<br/>place in line"]
  done -->|invite a friend| join
  done --> confirm["Waitlist email"]
  confirm --> wait["Dec 31 send"]
  wait --> wrap["Dec 31 wrap email"]
  wrap --> year["/year live wrap"]
  year -.->|to replace with| story["Wrapped story<br/>14 screens"]
  story --> card["Share card"]
  story --> dash["Dashboard"]
  card -->|friends| join
  confirm --> leave["Unsubscribe pages"]
  wrap --> leave
  mail --> privacy["/privacy"]

  classDef ready fill:#d3f9d8,stroke:#2b8a3e,color:#000
  classDef demo fill:#d0ebff,stroke:#1971c2,color:#000
  classDef old fill:#ffe8cc,stroke:#e8590c,color:#000
  class join,langs,name,mail,done,confirm,wrap,leave ready
  class story,card,dash demo
  class year,privacy old
```

## Wrapped demo

Plain HTML, CSS and JS, no build step. Edit `story.js` and `story.css`, then refresh.

- `T` and `X` hold the English and Turkish copy. `X` also holds most facts as text.
- `ID` lists the screens in order and `S` holds their markup in the same order. To add a screen, add to both, plus a line in `PLACE`.
- `PLACE` says where the four spheres sit on each screen (`[size, left, top]` in em). They glide between these.
- `A` is what the viewer has answered; `fresh()` resets it. `step()` decides when a screen lets you move on.
- `card()` draws the share image. `THEME` holds its three colour themes.

Check every screen after a change:

```
python tools/wrapped-2026/playthrough.py en 844
python tools/wrapped-2026/playthrough.py tr 667
```

## Emails

After changing `mailer.py`, rebuild the preview with `python tools/wrapped-2026/render_emails.py`. The layout uses no images. Gmail drops style blocks, flexbox and web fonts, so keep tables and inline styles.

## Still to do on the wrapped

- [ ] Replace the hard-coded facts with each user's saved year. Today every number, film and date in `story.js` is typed in.
- [ ] Cast and running time are not in the saved years. "Who did you watch most?" and "262 hours" need them.
- [ ] Review likes are not in the saved years or the export, so "Most liked" is missing. "Most discussed" uses comment counts read from the public profile by hand.
- [ ] The personality is fixed to "The Deep-Cut Hunter". It needs rules for picking one, and more types.
- [ ] A short version for people with few films. 83 of the 158 members with films have fewer than 50.
- [ ] Finalist posters are three local files. Use TMDB posters, with a fallback.
- [ ] Try it on real phones, and in real Gmail and Outlook for the emails.
- [ ] Move the story into React on `/year` and `/u/[username]`, then restyle `/privacy` to match.

`tools/wrapped-2026/art.py` draws the background art.
