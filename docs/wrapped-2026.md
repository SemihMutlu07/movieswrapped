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
  langs["/es /zh-tw /id /pt-br"] --> name
  join --> name["Username step<br/>countdown + ticket"]
  name --> mail["Email step<br/>film count"]
  mail --> done["Ticket<br/>place in line"]
  done -->|invite a friend| join
  done --> confirm["Waitlist email"]
  confirm --> wait["Jan 1 send"]
  wait --> wrap["Jan 1 wrap email"]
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

### Join (2026 look)

<table>
<tr><td align="center"><img src="wrapped-2026/join-1-username.jpg" width="180" alt="Username"><br>Username</td><td align="center"><img src="wrapped-2026/join-2-email.jpg" width="180" alt="Email"><br>Email</td><td align="center"><img src="wrapped-2026/join-3-ticket.jpg" width="180" alt="Ticket"><br>Ticket</td><td align="center"><img src="wrapped-2026/join-4-invite.jpg" width="180" alt="Invite a friend"><br>Invite a friend</td><td align="center"><img src="wrapped-2026/landing-es.jpg" width="180" alt="Language landing (Spanish)"><br>Language landing (Spanish)</td></tr>
</table>

### Emails (2026 look)

<table>
<tr><td align="center"><img src="wrapped-2026/email-1-waitlist.jpg" width="180" alt="Waitlist email"><br>Waitlist email</td><td align="center"><img src="wrapped-2026/email-2-wrap.jpg" width="180" alt="Jan 1 wrap email"><br>Jan 1 wrap email</td><td align="center"><img src="wrapped-2026/email-3-unsubscribe.jpg" width="180" alt="Unsubscribe page"><br>Unsubscribe page</td></tr>
</table>

### Wrapped (demo)

<table>
<tr><td align="center"><img src="wrapped-2026/wrapped-00-start.jpg" width="180" alt="Start"><br>Start</td><td align="center"><img src="wrapped-2026/wrapped-01-cover.jpg" width="180" alt="1. Cover"><br>1. Cover</td><td align="center"><img src="wrapped-2026/wrapped-02-count.jpg" width="180" alt="2. Film count"><br>2. Film count</td><td align="center"><img src="wrapped-2026/wrapped-03-club.jpg" width="180" alt="3. 100+ movie club"><br>3. 100+ movie club</td><td align="center"><img src="wrapped-2026/wrapped-04-month.jpg" width="180" alt="4. Months"><br>4. Months</td></tr>
<tr><td align="center"><img src="wrapped-2026/wrapped-05-week.jpg" width="180" alt="5. Weekdays"><br>5. Weekdays</td><td align="center"><img src="wrapped-2026/wrapped-06-time.jpg" width="180" alt="6. Hours in the dark"><br>6. Hours in the dark</td><td align="center"><img src="wrapped-2026/wrapped-07-dec.jpg" width="180" alt="7. Decades"><br>7. Decades</td><td align="center"><img src="wrapped-2026/wrapped-08-quiz.jpg" width="180" alt="8. You against everyone"><br>8. You against everyone</td><td align="center"><img src="wrapped-2026/wrapped-09-only.jpg" width="180" alt="9. Only you"><br>9. Only you</td></tr>
<tr><td align="center"><img src="wrapped-2026/wrapped-10-who.jpg" width="180" alt="10. Most watched"><br>10. Most watched</td><td align="center"><img src="wrapped-2026/wrapped-11-rev.jpg" width="180" alt="11. Reviews"><br>11. Reviews</td><td align="center"><img src="wrapped-2026/wrapped-12-crown.jpg" width="180" alt="12. Film of the year"><br>12. Film of the year</td><td align="center"><img src="wrapped-2026/wrapped-13-paper.jpg" width="180" alt="13. Personality"><br>13. Personality</td><td align="center"><img src="wrapped-2026/wrapped-14-end.jpg" width="180" alt="14. The end"><br>14. The end</td></tr>
<tr><td align="center"><img src="wrapped-2026/wrapped-15-share.jpg" width="180" alt="Share card"><br>Share card</td><td align="center"><img src="wrapped-2026/wrapped-16-dashboard.jpg" width="180" alt="Dashboard"><br>Dashboard</td></tr>
</table>

### Still in the old look

<table>
<tr><td align="center"><img src="wrapped-2026/old-year.jpg" width="180" alt="Live year wrap"><br>Live year wrap</td><td align="center"><img src="wrapped-2026/old-upload.jpg" width="180" alt="Full-history upload"><br>Full-history upload</td><td align="center"><img src="wrapped-2026/old-privacy.jpg" width="180" alt="Privacy"><br>Privacy</td></tr>
</table>

To retake every picture, build the site and run `python tools/wrapped-2026/screenshots.py`.

## Closed until the drop

`netlify.toml` sends `/year`, `/u/...`, `/story`, `/lab` and `/dev` to `/join` until January 1, so nobody finds the wraps early. That also closes the overview page on the live site; open it with `npm run dev:frontend`. The wrap emails link to `/year`, so **delete the block between `BEGIN pre-drop redirects` and `END pre-drop redirects` and deploy before any wrap email goes out**, the December 30 test included.

## Logo

The lime tile with the black M. `frontend/public/brand/` has the mark, the wordmark for dark and light backgrounds, one-colour versions and a square profile picture. Browser and phone icons and the link-preview images come from the same shape. To change any of them, edit `tools/wrapped-2026/logo.py` and run it; do not edit the files by hand. Colours: lime `#dcfb4d`, black `#0a080d`.

## Languages

| | English, Turkish | Spanish, Portuguese, Indonesian, Chinese |
| --- | --- | --- |
| Join form, ticket, countdown, invite | `frontend/src/i18n/catalogs.ts` | `frontend/src/i18n/joinCatalogs.ts` |
| Text under the form | `frontend/src/lib/landings.ts` | same file |
| Emails and unsubscribe pages | `backend/app/services/mailer.py` | `backend/app/services/mailer_copy.py` |
| Privacy page, year wrap, results | yes | not yet, opens in English |

Tests fail if a language is missing a line. The four newer translations still need a read by a native speaker.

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

After changing `mailer.py`, rebuild the preview with `python tools/wrapped-2026/render_emails.py`. Circles are the hosted files in `frontend/public/email/`. Wrap emails show Letterboxd posters on the top rated films; the film name stays readable when images are off. Gmail drops style blocks, flexbox and web fonts, so keep tables and inline styles.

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
