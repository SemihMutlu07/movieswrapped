'use client'

import { useOptionalI18n } from '@/i18n/I18nProvider'
import { filmTwinOptOutHref, type FilmTwin, type FilmTwinFilm } from '@/lib/story-year/filmTwin'
import type { WrappedStory } from '@/lib/story-year/fromYearPayload'
import { stars } from '@/lib/story-lab/turkish'
import { THEMES } from '@/lib/story-lab/variant'

function TwinPoster({ film }: { film: FilmTwinFilm }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className="slab-poster" src={film.poster} alt={film.title} />
  )
}

function filmCaption(film: FilmTwinFilm): string {
  return film.year ? `${film.title} (${film.year})` : film.title
}

function SharedFilm({
  film,
  label,
  youLabel,
  twinLabel,
}: {
  film: FilmTwinFilm
  label: string
  youLabel: string
  twinLabel: string
}) {
  return (
    <div className="film-twin-shared">
      <p className="slab-kicker hi">{label}</p>
      <TwinPoster film={film} />
      <p className="slab-tt">{film.title}</p>
      <p className="film-twin-ratings">
        <span>{youLabel} {stars(film.userRating)}</span>
        <span>{twinLabel} {stars(film.twinRating)}</span>
      </p>
    </div>
  )
}

export function FilmTwinCard({
  story,
  twin,
  step,
  steps,
}: {
  story: WrappedStory
  twin: FilmTwin
  step: number
  steps: number
}) {
  const locale = useOptionalI18n()?.locale ?? 'tr'
  const theme = THEMES.cobalt
  const copy = locale === 'en'
    ? {
        kicker: 'Film Twin',
        shared: twin.sharedCount === 1 ? '1 shared film' : `${twin.sharedCount} shared films`,
        follow: 'Follow on Letterboxd',
        core: 'Core',
        wildcard: 'Wildcard',
        gift: 'Gift film',
        giftLine: `They gave it ${twin.giftFilm.twinRating}★ — you haven't logged it yet`,
        unseen: 'More they loved',
        unseenLine: (rating: number | null) => `${rating}★`,
        you: 'You',
        them: 'Them',
        optOut: 'Opt out of Film Twin',
        label: 'Film Twin',
        openFilm: (title: string) => `Open ${title} on Letterboxd`,
      }
    : {
        kicker: 'Film Twin',
        shared: `${twin.sharedCount} ortak film`,
        follow: "Letterboxd'da takip et",
        core: 'Çekirdek',
        wildcard: 'Joker',
        gift: 'Hediye film',
        giftLine: `O ${twin.giftFilm.twinRating}★ verdi — sen henüz kaydetmedin`,
        unseen: 'Onun sevdikleri',
        unseenLine: (rating: number | null) => `${rating}★`,
        you: 'Sen',
        them: 'O',
        optOut: "Film Twin'den çık",
        label: 'Film Twin',
        openFilm: (title: string) => `${title} — Letterboxd`,
      }

  return (
    <article
      className="slab-card"
      lang={locale}
      data-card="17-ikiz"
      data-frame="story"
      data-scale="md"
      data-layout="standard"
      data-poster="flat"
      data-motion="off"
      aria-label={copy.label}
      style={{
        ['--bg' as string]: theme.bg,
        ['--fg' as string]: theme.fg,
        ['--hi' as string]: theme.hi,
        ['--hi2' as string]: theme.hi2,
      }}
    >
      <div className="slab-bars" aria-hidden="true">
        {Array.from({ length: steps }, (_, bar) => <i key={bar} className={bar <= step ? 'on' : ''} />)}
      </div>
      <div className="slab-body film-twin-body">
        <div className="film-twin-head">
          <p className="slab-kicker">{copy.kicker}</p>
          <div className="film-twin-who">
            <h2 className="slab-h1 film-twin-name">@{twin.twinUsername}</h2>
            <p className="film-twin-badge">{twin.matchPct}%</p>
          </div>
          <p className="slab-copy">{copy.shared}</p>
          <a
            className="slab-btn film-twin-follow"
            href={twin.profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            onPointerDown={(event) => event.stopPropagation()}
            onPointerUp={(event) => event.stopPropagation()}
          >
            {copy.follow}
          </a>
        </div>
        <div className="slab-pair film-twin-pair">
          <SharedFilm film={twin.coreFilm} label={copy.core} youLabel={copy.you} twinLabel={copy.them} />
          <SharedFilm film={twin.wildcardFilm} label={copy.wildcard} youLabel={copy.you} twinLabel={copy.them} />
        </div>
        <a
          className="film-twin-gift"
          href={twin.giftFilm.filmUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={copy.openFilm(twin.giftFilm.title)}
          onPointerDown={(event) => event.stopPropagation()}
          onPointerUp={(event) => event.stopPropagation()}
        >
          <TwinPoster film={twin.giftFilm} />
          <div>
            <p className="slab-kicker hi2">{copy.gift}</p>
            <p className="slab-tt">{filmCaption(twin.giftFilm)}</p>
            <p className="slab-copy">{copy.giftLine}</p>
          </div>
        </a>
        {twin.unseenFavorites.length > 0 ? (
          <div className="film-twin-unseen">
            <p className="slab-kicker hi">{copy.unseen}</p>
            <ul className="film-twin-unseen-list">
              {twin.unseenFavorites.map((film) => (
                <li key={film.slug}>
                  <a
                    className="film-twin-unseen-film"
                    href={film.filmUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={copy.openFilm(film.title)}
                    onPointerDown={(event) => event.stopPropagation()}
                    onPointerUp={(event) => event.stopPropagation()}
                  >
                    <TwinPoster film={film} />
                    <p className="slab-tt">{film.title}</p>
                    <p className="film-twin-unseen-meta">
                      {film.year ? <span>{film.year}</span> : null}
                      <span>{copy.unseenLine(film.twinRating)}</span>
                    </p>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <a
          className="film-twin-optout"
          href={filmTwinOptOutHref(story.username)}
          onPointerDown={(event) => event.stopPropagation()}
          onPointerUp={(event) => event.stopPropagation()}
        >
          {copy.optOut}
        </a>
      </div>
      <footer className="slab-foot">
        <span>{story.profileLabel}</span>
        <span>{String(step + 1).padStart(2, '0')} / {String(steps).padStart(2, '0')}</span>
      </footer>
    </article>
  )
}
