'use client'

import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'

import { nameWidthEm } from '@/components/year/FitUsername'
import { filmImageSrc } from '@/lib/story-lab/buildYearStory'
import type { StoryFilm } from '@/lib/story-lab/types'
import type { WrappedStory } from '@/lib/story-year/fromYearPayload'
import { posterExportSrc } from '@/lib/story-year/posterExport'
import { uniqueFilms, yearMomentStats } from '@/lib/wrap/cards'
import { wrapCopy, wrapInt } from '@/lib/wrap/copy'
import { usePersonPhoto, type PersonRole } from '@/lib/wrap/people'
import { fiveStarFilms, fiveStarUniqueCount, wrapPlan } from '@/lib/wrap/plan'
import {
  SHARE_COLORS,
  crownedFilm,
  favoritePerson,
  filmstripFrames,
  sharePeople,
  type CardShareDesign,
  type ShareColor,
  type SharePerson,
} from '@/lib/wrap/share'
import { nameLang, personaFor } from '@/lib/wrap-moments/moments'

import { MOVIE_TYPES, MovieTypeIcon } from './MovieTypes'
import { useGrain } from './Orbs'
import { Mark, UserTag } from './WrapShell'

/** The share card is always English, whoever opens it. */
const EN = wrapCopy('en')

const px = (value: number) => `calc(${value} * var(--s))`

/** Lengths are the 320 × 569 card the design was drawn on. */
function box(size: number, left: number, top: number): CSSProperties {
  return { width: px(size), height: px(size), left: px(left), top: px(top) }
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toLocaleUpperCase('en')
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toLocaleUpperCase('en')
}

function fitName(name: string, max = 26) {
  return { fontSize: px(Math.max(13, Math.min(max, 520 / Math.max(1, nameWidthEm(name))))) }
}

function PersonPick({ role, person }: { role: PersonRole; person: SharePerson | null }) {
  const photo = usePersonPhoto(person?.name, role)
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [person?.name])
  if (!person) {
    return (
      <div className="pick" data-empty="true">
        <span className="mono" aria-hidden="true">?</span>
        <div>
          <p className="small">{role}</p>
          <p className="pick-name none">No credits in this diary.</p>
        </div>
      </div>
    )
  }
  const src = photo && !failed ? photo : null
  return (
    <div className="pick">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="pick-photo" src={src} alt={person.name} onError={() => setFailed(true)} />
      ) : (
        <span className="mono" aria-hidden="true">{initials(person.name)}</span>
      )}
      <div className="pick-copy">
        <p className="small">{role === 'director' ? 'Director' : 'Actor / Actress'}</p>
        <p className="pick-name" lang={nameLang(person.name)} style={fitName(person.name)}>{person.name}</p>
        <p className="pick-count">{person.count} {person.count === 1 ? 'film' : 'films'}</p>
      </div>
    </div>
  )
}

export function YearShareCard({
  story,
  mode = 'display',
  design = 'crown',
  color = 'night',
  crown = null,
  actor = null,
  director = null,
}: {
  story: WrappedStory
  mode?: 'display' | 'export'
  design?: CardShareDesign
  color?: ShareColor
  /** Slug of the film of the year. Without one, the best rated film stands in. */
  crown?: string | null
  /** Chosen actor/actress from sharePeople(story).actors; null falls back to the top one. */
  actor?: string | null
  /** Chosen director from sharePeople(story).directors; null falls back to the top one. */
  director?: string | null
}) {
  const grain = useGrain()
  const theme = SHARE_COLORS[color]
  const films = uniqueFilms(story)
  const count = story.stats.uniqueFilms || story.stats.logs
  const five = fiveStarFilms(story, 5)
  const film = crownedFilm(story, crown)
  const picked = film?.slug === crown && crown != null
  const hasType = wrapPlan(story).some((item) => item.id === '21-karakter')
  const type = personaFor(yearMomentStats(story))
  const persona = EN.personas[type]
  const people = sharePeople(story)
  const favoriteActor = favoritePerson(people.actors, actor)
  const favoriteDirector = favoritePerson(people.directors, director)
  const strip = filmstripFrames(story, 3)
  const firstWatch = strip[0] ?? null
  const lastWatch = strip[strip.length - 1] ?? null
  const n = (value: number) => wrapInt('en', value)
  const plural = (value: number, word: string) => (value === 1 ? word : `${word}s`)

  const poster = (item: StoryFilm | null | undefined, key?: string) => {
    const src = item ? (mode === 'export' ? posterExportSrc(item) : filmImageSrc(item)) : null
    if (!item || !src) return null
    // eslint-disable-next-line @next/next/no-img-element
    return <img key={key} src={src} alt={item.displayTitle} crossOrigin={mode === 'export' ? 'anonymous' : undefined} />
  }
  const posterBox = (item: StoryFilm | null | undefined, key?: string) => poster(item, key) ?? (
    <span className="blank">{item?.displayTitle ?? ''}</span>
  )
  const orb = (at: 0 | 1 | 2, size: number, left: number, top: number) => <i className="orb" data-tone={theme.orbs[at]} style={box(size, left, top)} />
  const tag = (max: number, room = 262) => <UserTag username={story.username} max={max} room={room} unit="var(--s)" />
  /** The movie type the wrap ended on, as a badge in its own colour. */
  const badge = (fit: boolean) => hasType ? (
    <div className="badge" data-color={MOVIE_TYPES[type].color}>
      <MovieTypeIcon id={type} />
      <p><span>Movie type</span><b style={{ fontSize: px(fit ? Math.min(23, 200 / (nameWidthEm(persona.name) * 1.2)) : Math.min(15, 92 / (Math.max(...persona.name.split(' ').map(nameWidthEm)) * 1.25))) }}>{persona.name}</b></p>
    </div>
  ) : null
  const months = [...story.months].filter((month) => month.count > 0).sort((a, b) => b.count - a.count || a.month - b.month).slice(0, 5)

  const designs: Record<CardShareDesign, () => ReactNode> = {
    crown: () => {
      const num = (value: number) => ({ fontSize: px(Math.min(52, 96 / nameWidthEm(n(value)))) })
      return (
        <>
          {orb(0, 150, 240, 40)}{orb(1, 230, -125, 160)}{orb(2, 64, 120, 140)}
          <div className="in">
            {tag(30)}
            <p className="huge" style={{ fontSize: px(76), marginTop: px(12) }}>{story.year}</p>
            <div className="pair" data-tall={hasType ? undefined : 'true'}>
              <div className="pic">{poster(film)}</div>
              <div className="nums">
                <b className="huge" style={num(count)}>{n(count)}</b><span>{plural(count, 'film')}</span>
                {fiveStarUniqueCount(story) > 0 ? <><b className="huge" style={num(fiveStarUniqueCount(story))}>{n(fiveStarUniqueCount(story))}</b><span>five stars</span></> : null}
              </div>
            </div>
            {film ? (
              <div className="cap">
                <p className="small">{picked ? 'Film of the year' : film.rating ? 'Best rated film' : 'Watched this year'}</p>
                <p className="film" lang={nameLang(film.displayTitle)}>{film.displayTitle}</p>
              </div>
            ) : null}
            {badge(true)}
          </div>
        </>
      )
    },
    picks: () => (
      <>
        <div className="in picks">
          <div className="picks-head">
            {tag(25, 165)}
            <p className="small picks-kicker">Picks · {story.year}</p>
          </div>
          <div className="picks-film">
            <div className="picks-poster">
              {posterBox(film)}
            </div>
            <div className="picks-film-copy">
              <p className="small">{picked ? 'Film of the year' : film?.rating ? 'Best rated film' : 'Watched this year'}</p>
              <p className="picks-title" lang={film ? nameLang(film.displayTitle) : undefined} style={film ? fitName(film.displayTitle, 24) : undefined}>{film?.displayTitle ?? 'No film in this diary'}</p>
              {film?.year ? <p className="picks-meta">{film.year}</p> : null}
            </div>
          </div>
          <div className="picks-people">
            <PersonPick role="director" person={favoriteDirector} />
            <PersonPick role="actor" person={favoriteActor} />
          </div>
        </div>
      </>
    ),
    mosaic: () => {
      const all = films.filter((item) => filmImageSrc(item)).slice(0, 266)
      // Whole rows only, in one fixed box: the grid that shows the most posters with the least crop.
      const room = 452
      let cols = 3
      let best = Infinity
      for (let c = 3; c <= 19; c += 1) {
        const r = Math.min(Math.floor(all.length / c), Math.ceil((room * c) / 480))
        if (r < 1) break
        const crop = Math.abs(Math.log((room / r) / ((320 / c) * 1.5)))
        const cost = crop * 2 + (1 - (r * c) / all.length)
        if (cost < best) { best = cost; cols = c }
      }
      const rows = Math.max(1, Math.min(Math.floor(all.length / cols), Math.ceil((room * cols) / 480)))
      const wall = all.slice(0, rows * cols)
      return (
        <>
          <div className="wall" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}>{wall.map((item) => poster(item, item.slug))}</div>
          <div className="foot">
            {tag(25, 170)}
            <p><b className="huge">{n(count)}</b>{plural(count, 'film')} in {story.year}</p>
          </div>
        </>
      )
    },
    filmstrip: () => (
      <>
        <div className="in strip-head">
          {tag(26, 190)}
          <p className="huge strip-year" style={{ fontSize: px(Math.min(64, 100 / nameWidthEm(n(story.year)))) }}>{story.year}</p>
          <p className="strip-total">
            <b className="huge" style={{ fontSize: px(Math.min(58, 112 / nameWidthEm(n(count)))) }}>{n(count)}</b>
            <span>{plural(count, 'film')} in the diary</span>
          </p>
        </div>
        <div className="strip" aria-label="Diary filmstrip">
          <i className="sprockets top" aria-hidden="true" />
          <div className="strip-frames" style={{ gridTemplateColumns: `repeat(${Math.max(1, strip.length)}, minmax(0, 1fr))` }}>
            {strip.map((frame) => (
              <figure key={`${frame.film.slug}-${frame.film.date}`} className="strip-frame" data-role={frame.role}>
                <div className="strip-pic">{posterBox(frame.film)}</div>
                <figcaption>
                  <b>{frame.role === 'first' ? 'First' : frame.role === 'last' ? 'Last' : `#${frame.position}`}</b>
                  <span>{frame.dateLabel}</span>
                </figcaption>
              </figure>
            ))}
          </div>
          <i className="sprockets bottom" aria-hidden="true" />
        </div>
        {firstWatch && lastWatch ? (
          <p className="strip-span">
            {firstWatch.dateLabel === lastWatch.dateLabel
              ? `${firstWatch.dateLabel} · log #${firstWatch.position}`
              : `${firstWatch.dateLabel} to ${lastWatch.dateLabel} · log #${firstWatch.position} of #${lastWatch.position}`}
          </p>
        ) : null}
      </>
    ),
  }

  return (
    <article
      lang="en"
      className="wr-card wr-still wr-share"
      data-wrap-card="true"
      data-share-card="true"
      data-card="12-paylas"
      data-design={design}
      style={{
        ['--cb' as string]: theme.ground,
        ['--ci' as string]: theme.ink,
        ['--ct' as string]: theme.tag,
        ['--cx' as string]: theme.tagInk,
        ['--ch' as string]: theme.hi,
        ...grain,
      }}
    >
      {designs[design]()}
      <p className="url"><Mark ink={theme.ink} cut={theme.ground} /><span>movieswrapped.com</span></p>
    </article>
  )
}
