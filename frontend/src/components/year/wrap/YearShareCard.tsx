'use client'

import type { CSSProperties, ReactNode } from 'react'

import { nameWidthEm } from '@/components/year/FitUsername'
import { filmImageSrc } from '@/lib/story-lab/buildYearStory'
import type { StoryFilm } from '@/lib/story-lab/types'
import type { WrappedStory } from '@/lib/story-year/fromYearPayload'
import { posterExportSrc } from '@/lib/story-year/posterExport'
import { uniqueFilms, yearMomentStats } from '@/lib/wrap/cards'
import { wrapCopy, wrapInt } from '@/lib/wrap/copy'
import { clubOf, clubRoad, fiveStarFilms, wrapPlan } from '@/lib/wrap/plan'
import { SHARE_COLORS, crownedFilm, type ShareColor, type ShareDesign } from '@/lib/wrap/share'
import { personaFor } from '@/lib/wrap-moments/moments'

import { MovieTypeIcon } from './MovieTypes'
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
  design?: ShareDesign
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
  const months = [...story.months].filter((month) => month.count > 0).sort((a, b) => b.count - a.count || a.month - b.month).slice(0, 5)

  const designs: Record<ShareDesign, () => ReactNode> = {
    crown: () => (
      <>
        {orb(0, 230, 190, -70)}{orb(1, 240, -90, 400)}{orb(2, 130, 245, 330)}
        <div className="in">
          {tag(34)}
          <p className="huge" style={{ fontSize: px(88), marginTop: px(14) }}>{story.year}</p>
          <div className="pair">
            <div className="pic">{poster(film)}</div>
            <div className="nums">
              <b className="huge">{n(count)}</b><span>{plural(count, 'film')}</span>
              {story.stats.fiveStarCount > 0 ? <><b className="huge">{n(story.stats.fiveStarCount)}</b><span>five stars</span></> : null}
            </div>
          </div>
          {film ? (
            <>
              <p className="small" style={{ marginTop: px(12) }}>{picked ? 'Film of the year' : film.rating ? 'Best rated film' : 'Watched this year'}</p>
              <p className="film">{film.displayTitle}</p>
            </>
          ) : null}
        </div>
      </>
    ),
    lists: () => (
      <>
        {orb(0, 250, 150, -60)}{orb(1, 100, -30, 112)}{orb(2, 80, 262, 170)}
        <div className="round">{poster(film)}</div>
        <div className="in">
          <p className="huge" style={{ fontSize: px(56), marginTop: px(8) }}>{story.year}</p>
          <div className="at" style={{ top: px(196) }}>{tag(27)}</div>
          <div className="cols" style={{ top: px(272) }}>
            <div>
              <p className="small">Five-star films</p>
              {five.map((item, index) => <p key={item.slug} className="li"><i>{index + 1}</i><span>{item.displayTitle}</span></p>)}
            </div>
            <div>
              <p className="small">Top months</p>
              {months.map((month, index) => <p key={month.month} className="li"><i>{index + 1}</i><span>{EN.month(month.month)}</span><em>{month.count}</em></p>)}
            </div>
          </div>
          <div className="cols" style={{ top: px(432) }}>
            <div>
              <p className="small">Films watched</p>
              <p className="huge" style={{ fontSize: px(44), marginTop: px(6) }}>{n(count)}</p>
            </div>
            {hasType ? (
              <div>
                <p className="small">Movie type</p>
                <p className="film" style={{ fontSize: px(21), marginTop: px(8) }}>{persona.name}</p>
              </div>
            ) : null}
          </div>
        </div>
      </>
    ),
    mosaic: () => {
      const wall = films.filter((item) => filmImageSrc(item)).slice(0, 266)
      // The most columns of whole posters that still leave room for the name under them.
      let cols = 5
      while (cols < 19 && Math.ceil(wall.length / cols) * (320 / cols) * 1.5 > 474) cols += 1
      return (
        <>
          <div className="wall" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>{wall.map((item) => poster(item, item.slug))}</div>
          <div className="foot">
            {tag(25, 170)}
            <p><b className="huge">{n(count)}</b>{plural(count, 'film')} in {story.year}</p>
          </div>
        </>
      )
    },
    club: () => (
      <>
        {orb(0, 340, -120, 250)}{orb(1, 170, 215, -50)}
        <div className="in">
          {tag(34)}
          <p className="huge" style={{ fontSize: px(118), marginTop: px(62) }}>{club?.size}+</p>
          <p className="huge" style={{ fontSize: px(44), marginTop: px(16) }}>Movie club</p>
          <div className="end">
            <div className="fan">
              {clubRoad(films.length).map((at) => <div key={at}>{poster(films[at - 1])}<b>{at}</b></div>)}
            </div>
            <p className="ends"><span>{n(count)} {plural(count, 'film')}</span><span>{club?.next ?? ''}</span></p>
            <u><i style={{ width: `${club?.next ? (films.length / club.next) * 100 : 100}%` }} /></u>
          </div>
        </div>
      </>
    ),
    type: () => (
      <>
        {orb(0, 300, 110, 170)}{orb(1, 130, -50, -40)}{orb(2, 120, -40, 420)}
        <div className="in">
          <div style={{ marginTop: px(14) }}>{tag(30)}</div>
          <p className="film" style={{ fontSize: px(19), marginTop: px(28) }}>Movie type</p>
          <p className="huge lines" style={{ fontSize: px(Math.min(52, 264 / Math.max(...persona.name.split(' ').map((word) => nameWidthEm(word) * 1.15)))), marginTop: px(14) }}>{persona.name}</p>
          <div className="icon"><MovieTypeIcon id={type} /></div>
          <p className="film end">{persona.line}</p>
        </div>
      </>
    ),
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
        ...grain,
      }}
    >
      {designs[design]()}
      <p className="url"><Mark ink={theme.ink} cut={theme.ground} /><span>movieswrapped.com</span></p>
    </article>
  )
}
