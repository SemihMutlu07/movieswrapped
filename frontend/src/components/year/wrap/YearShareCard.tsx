'use client'

import { useEffect, useState, type ReactNode } from 'react'

import { filmImageSrc } from '@/lib/story-lab/buildYearStory'
import type { StoryFilm } from '@/lib/story-lab/types'
import type { WrappedStory } from '@/lib/story-year/fromYearPayload'
import { exportProxyUrl, posterExportSrc } from '@/lib/story-year/posterExport'
import { nameLang } from '@/lib/wrap-moments/moments'
import { uniqueFilms } from '@/lib/wrap/cards'
import { wrapInt } from '@/lib/wrap/copy'
import { usePersonPhoto, type PersonRole } from '@/lib/wrap/people'
import { fiveStarFilms } from '@/lib/wrap/plan'
import { averageRating, hoursWatched, topActors, topDirectors, type CreditRank } from '@/lib/wrap/yearStats'
import {
  SHARE_COLORS,
  type CardShareDesign,
  type ShareColor,
} from '@/lib/wrap/share'
import { useGrain } from './Orbs'
import { Mark } from './WrapShell'

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toLocaleUpperCase('en')
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toLocaleUpperCase('en')
}

function PicksPerson({
  heading,
  person,
  role,
  mode,
}: {
  heading: string
  person: CreditRank
  role: PersonRole
  mode: 'display' | 'export'
}) {
  const photo = usePersonPhoto(person.name, role)
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [person.name, photo])
  const rawSrc = photo && !failed ? photo : null
  const src = rawSrc ? (mode === 'export' ? exportProxyUrl(rawSrc) : rawSrc) : null
  const best = person.best ?? person.films[0] ?? null
  return (
    <div className="picks-pick">
      <div className="picks-pic">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt={person.name}
            loading="eager"
            decoding="async"
            draggable={false}
            crossOrigin={mode === 'export' ? 'anonymous' : undefined}
            onError={() => setFailed(true)}
          />
        ) : (
          <span className="blank" aria-hidden="true">{initials(person.name)}</span>
        )}
      </div>
      <div className="picks-body">
        <p className="picks-pick-head">{heading}</p>
        <p className="picks-pick-name" lang={nameLang(person.name)}>{person.name}</p>
        <p className="picks-pick-count">{person.count} {person.count === 1 ? 'film' : 'films'}</p>
        {best ? (
          <p className="picks-pick-film">
            <span lang={nameLang(best.displayTitle)}>{best.displayTitle}</span>
            {best.rating ? <b>{best.rating}★</b> : null}
          </p>
        ) : null}
      </div>
    </div>
  )
}

export function YearShareCard({
  story,
  mode = 'display',
  design = 'badge',
  color = 'night',
}: {
  story: WrappedStory
  mode?: 'display' | 'export'
  design?: CardShareDesign
  color?: ShareColor
}) {
  const grain = useGrain()
  const theme = SHARE_COLORS[color]
  const films = uniqueFilms(story)
  const count = story.stats.uniqueFilms || story.stats.logs
  const n = (value: number) => wrapInt('en', value)
  const plural = (value: number, word: string) => (value === 1 ? word : `${word}s`)

  const poster = (item: StoryFilm | null | undefined, key?: string, lazy = false) => {
    const src = item ? (mode === 'export' ? posterExportSrc(item) : filmImageSrc(item)) : null
    if (!item || !src) return null
    // eslint-disable-next-line @next/next/no-img-element
    return (
      <img
        key={key}
        src={src}
        alt={item.displayTitle}
        loading={mode === 'export' ? 'eager' : lazy ? 'lazy' : 'eager'}
        decoding="async"
        draggable={false}
        crossOrigin={mode === 'export' ? 'anonymous' : undefined}
      />
    )
  }
  const posterBox = (item: StoryFilm | null | undefined, key?: string) => poster(item, key) ?? (
    <span className="blank">{item?.displayTitle ?? ''}</span>
  )
  const designs: Record<CardShareDesign, () => ReactNode> = {
    badge: () => {
      const average = story.stats.ratedCount > 0 && Number.isFinite(story.stats.average) ? story.stats.average : null
      const picks = fiveStarFilms(story, 4)
      const wall = (picks.length > 0 ? picks : films.filter((item) => filmImageSrc(item))).slice(0, 4)
      return (
        <>
          <div className="in bdg">
            <div>
              <span className="bdg-pill">Badge · {story.year}</span>
              <p className="bdg-title">Absolute<br /><span>Cinema</span></p>
            </div>
            <div className="bdg-photo">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/scorsese-absolute-cinema.jpg" alt="Martin Scorsese" loading="eager" decoding="async" draggable={false} />
            </div>
            <div className="bdg-foot">
              <p className="bdg-line">
                {story.stats.hours > 0 ? <><b>{n(story.stats.hours)}h</b> watched</> : null}
                {story.stats.hours > 0 && average != null ? ' · ' : null}
                {average != null ? <>average <b>{average.toFixed(1)} ★</b></> : null}
              </p>
              <div className="bdg-posters">
                {wall.map((item) => <div className="bdg-poster" key={item.slug}>{posterBox(item)}</div>)}
              </div>
            </div>
          </div>
        </>
      )
    },
    picks: () => {
      const hours = hoursWatched(story)
      const average = averageRating(story)
      const director = topDirectors(story, 1)[0] ?? null
      const crush = topActors(story, 1)[0] ?? null
      return (
        <div className="in picks">
          <div className="picks-head">
            <p className="small picks-kicker">Picks · {story.year}</p>
          </div>
          {hours > 0 || average != null ? (
            <div className="picks-stats">
              {hours > 0 ? <p className="picks-stat"><b>{n(hours)}h</b><span>watched</span></p> : null}
              {average != null ? <p className="picks-stat"><b>{average.toFixed(1)}★</b><span>average</span></p> : null}
            </div>
          ) : null}
          {director || crush ? (
            <div className="picks-creds">
              {director ? <PicksPerson heading="Top director" person={director} role="director" mode={mode} /> : null}
              {crush ? <PicksPerson heading="Your on-screen crush" person={crush} role="actor" mode={mode} /> : null}
            </div>
          ) : null}
        </div>
      )
    },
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
          <div className="wall" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}>{wall.map((item) => poster(item, item.slug, true))}</div>
          <div className="foot">
            <p><b className="huge">{n(count)}</b>{plural(count, 'film')}{story.stats.hours > 0 ? ` · ${n(story.stats.hours)}h` : ''} in {story.year}</p>
          </div>
        </>
      )
    },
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
        ['--ca' as string]: theme.accent,
        ...grain,
      }}
    >
      {designs[design]()}
      <p className="url"><Mark ink={theme.ink} cut={theme.ground} /><span>movieswrapped.com</span></p>
    </article>
  )
}
