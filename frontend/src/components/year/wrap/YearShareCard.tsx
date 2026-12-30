'use client'

import type { CSSProperties, ReactNode } from 'react'

import { nameWidthEm } from '@/components/year/FitUsername'
import { filmImageSrc } from '@/lib/story-lab/buildYearStory'
import type { StoryFilm } from '@/lib/story-lab/types'
import type { WrappedStory } from '@/lib/story-year/fromYearPayload'
import { posterExportSrc } from '@/lib/story-year/posterExport'
import { uniqueFilms, yearMomentStats } from '@/lib/wrap/cards'
import { wrapCopy, wrapInt } from '@/lib/wrap/copy'
import { clubOf, clubRoad, fiveStarFilms, fiveStarUniqueCount, wrapPlan } from '@/lib/wrap/plan'
import { SHARE_COLORS, crownedFilm, type CardShareDesign, type ShareColor } from '@/lib/wrap/share'
import { personaFor } from '@/lib/wrap-moments/moments'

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

export function YearShareCard({
  story,
  mode = 'display',
  design = 'crown',
  color = 'night',
  crown = null,
}: {
  story: WrappedStory
  mode?: 'display' | 'export'
  design?: CardShareDesign
  color?: ShareColor
  /** Slug of the film of the year. Without one, the best rated film stands in. */
  crown?: string | null
}) {
  const grain = useGrain()
  const theme = SHARE_COLORS[color]
  const films = uniqueFilms(story)
  const count = story.stats.uniqueFilms || story.stats.logs
  const five = fiveStarFilms(story, 5)
  const film = crownedFilm(story, crown)
  const picked = film?.slug === crown && crown != null
  const club = clubOf(films.length)
  const hasType = wrapPlan(story).some((item) => item.id === '21-karakter')
  const type = personaFor(yearMomentStats(story))
  const persona = EN.personas[type]
  const n = (value: number) => wrapInt('en', value)
  const plural = (value: number, word: string) => (value === 1 ? word : `${word}s`)

  const poster = (item: StoryFilm | null | undefined, key?: string) => {
    const src = item ? (mode === 'export' ? posterExportSrc(item) : filmImageSrc(item)) : null
    if (!item || !src) return null
    // eslint-disable-next-line @next/next/no-img-element
    return <img key={key} src={src} alt={item.displayTitle} crossOrigin={mode === 'export' ? 'anonymous' : undefined} />
  }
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
                <p className="film">{film.displayTitle}</p>
              </div>
            ) : null}
            {badge(true)}
          </div>
        </>
      )
    },
    lists: () => (
      <>
        {orb(0, 250, 168, -70)}{orb(1, 110, -40, 108)}{orb(2, 70, 272, 150)}
        <div className="round">{poster(film)}</div>
        <div className="in">
          <p className="huge" style={{ fontSize: px(54), marginTop: px(10) }}>{story.year}</p>
          <div className="at" style={{ top: px(190) }}>{tag(27)}</div>
          <div className="cols" style={{ top: px(262) }}>
            <div>
              <p className="small">Five-star films</p>
              {five.map((item, index) => <p key={item.slug} className="li"><i>{index + 1}</i><span>{item.displayTitle}</span></p>)}
            </div>
            <div>
              <p className="small">Top months</p>
              {months.map((month, index) => <p key={month.month} className="li"><i>{index + 1}</i><span>{EN.month(month.month)}</span><em>{month.count}</em></p>)}
            </div>
          </div>
          <div className="cols low" style={{ top: px(hasType ? 448 : 460) }}>
            <div>
              <p className="small">Films watched</p>
              <p className="huge" style={{ fontSize: px(Math.min(50, 120 / nameWidthEm(n(count)))), marginTop: px(8) }}>{n(count)}</p>
            </div>
            {badge(false)}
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
    club: () => {
      const road = clubRoad(films.length)
      return (
        <>
          {orb(0, 280, -140, 272)}{orb(1, 170, 225, -60)}
          <div className="in">
            {tag(32)}
            <p className="huge" style={{ fontSize: px(112), marginTop: px(30) }}>{club?.size}+</p>
            <p className="huge" style={{ fontSize: px(44), marginTop: px(14) }}>Movie club</p>
            <div className="end">
              <div className="fan" style={{ gridTemplateColumns: `repeat(${road.length}, minmax(0, ${px(92)}))` }}>
                {road.map((at) => <div key={at}>{poster(films[at - 1])}<b>{at}</b></div>)}
              </div>
              <p className="ends"><span>{n(count)} {plural(count, 'film')}</span><span>{club?.next ?? ''}</span></p>
              <u><i style={{ width: `${club?.next ? (films.length / club.next) * 100 : 100}%` }} /></u>
            </div>
          </div>
        </>
      )
    },
  }

  return (
    <article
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
