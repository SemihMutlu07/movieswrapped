'use client'

import Link from 'next/link'
import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import { genreName } from '@/containers/results/resultsCopy'
import { filmHasPoster, filmImageSrc } from '@/lib/story-lab/buildYearStory'
import type { StoryFilm } from '@/lib/story-lab/types'
import { stars } from '@/lib/story-lab/turkish'
import { FILM_TWIN_CARD_ID, filmTwinOptOutHref } from '@/lib/story-year/filmTwin'
import type { WrappedStory } from '@/lib/story-year/fromYearPayload'
import { eraOf, genreCounts, guessLabelOf, uniqueFilms, yearGuess } from '@/lib/wrap/cards'
import { wrapDate, wrapInt, wrapNumber, wrapOneDecimal, type WrapCopy } from '@/lib/wrap/copy'
import type { WrapLocale } from '@/lib/wrap/locale'
import { wrapTitles } from '@/lib/wrap/titles'
import { usePersonPhoto } from '@/lib/wrap/people'
import './wrap-credits.css'
import {
  filmBySlug,
  filmsBySlugs,
  fiveStarFilms,
  fiveStarUniqueCount,
  hoursDotHot,
  hoursDots,
  uniqueSlugCount,
  type WrapCardId,
} from '@/lib/wrap/plan'
import { nameLang } from '@/lib/wrap-moments/moments'
import { topActors, topDirectors, type CreditRank } from '@/lib/wrap/yearStats'

import { countUp, posterOf, type CardProps } from './cardKit'
import { ClubCard, EndsCard, PersonaCard, StreakCard, WeekCard } from './TouchCards'
import ReviewInsights from './ReviewInsights'
import { VerdictCard } from './VerdictCard'
import { Fit, Line, Poster, Shell, Title, UserTag, delay } from './WrapShell'
import { YearShareCard } from './YearShareCard'

const STILL_ELAPSED = 1_000_000

function rnd(index: number, salt: number): number {
  const x = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453
  return x - Math.floor(x)
}

/** A name's capitals follow its own language: CELINE SCIAMMA on a Turkish card too. */
function capitals(name: string): string {
  return name.toLocaleUpperCase(nameLang(name))
}

function distinctDays(story: WrappedStory): number {
  return new Set(story.films.map((film) => film.date).filter(Boolean)).size
}

/** The live pixel box of an element, for grids whose dot or poster count depends on the space. */
function useBox<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const read = () => {
      const r = el.getBoundingClientRect()
      setBox((prev) => (Math.abs(prev.w - r.width) < 0.5 && Math.abs(prev.h - r.height) < 0.5 ? prev : { w: r.width, h: r.height }))
    }
    read()
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(read) : null
    observer?.observe(el)
    window.addEventListener('resize', read)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', read)
    }
  }, [])
  return [ref, box] as const
}

/** One dot per hour: pick the column count that makes the dot cell as large as the box allows. */
function dotColumns(count: number, width: number, height: number): number {
  if (count <= 8) return count
  let cols = 1
  let best = 0
  const limit = Math.min(count, 80)
  for (let candidate = 2; candidate <= limit; candidate += 1) {
    const rows = Math.ceil(count / candidate)
    const cell = Math.min(width / candidate, height / rows)
    if (cell > best) {
      best = cell
      cols = candidate
    }
  }
  return cols
}

/* ---------- cover ---------- */

function CoverCard({ story, copy, motion }: CardProps) {
  const films = uniqueFilms(story)
  const posters = films.map(posterOf).filter((src): src is string => Boolean(src))
  const wall = posters.length >= 6
  const columns = 6
  const rows = 4
  return (
    <Shell id="01-intro" motion={motion}>
      {wall ? (
        <>
          <div className="wr-wall" aria-hidden="true">
            {Array.from({ length: columns }, (_, column) => (
              <div key={column} className="wr-col" style={{ ['--dur' as string]: `${22 + (column % 3) * 4}s` }}>
                {Array.from({ length: rows }, (_, row) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={row}
                    src={posters[(column * rows + row) % posters.length]}
                    alt=""
                    loading="eager"
                    decoding="async"
                    fetchPriority={row < 2 ? 'high' : undefined}
                    draggable={false}
                  />
                ))}
              </div>
            ))}
          </div>
          <div className="wr-shade" aria-hidden="true" />
        </>
      ) : null}
      <div className="wr-p wr-cover">
        {wall ? null : (
          <div
            className="wr-grid"
            style={{ margin: 'auto 0 6cqw', width: '100%', gridTemplateColumns: `repeat(${Math.min(3, Math.max(1, posters.length))}, minmax(0, 1fr))` }}
          >
            {posters.slice(0, 6).map((src, index) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={`${src}-${index}`} src={src} alt="" loading="eager" decoding="async" draggable={false} />
            ))}
          </div>
        )}
        <div className="wr-slam" style={delay(0.35)}><UserTag username={story.username} max={12.6} room={78} /></div>
        <p className="wr-year wr-left" style={delay(0.75)}>{story.year}</p>
        <p className="wr-line wr-up" style={{ ...delay(0.85), marginTop: '2.4cqw' }}>{copy.cover}</p>
      </div>
    </Shell>
  )
}

/* ---------- watches + percentile ---------- */

function PercentileCard({ story, copy, locale, elapsed, motion }: CardProps) {
  const compare = story.compare
  if (!compare) return null
  const shown = countUp(compare.percentile, elapsed)
  const dots = Array.from({ length: 100 }, (_, index) => index)
  return (
    <Shell id="22-yuzde" motion={motion}>
      <div className="wr-p">
        <Title text={wrapTitles(locale).percentile(wrapInt(locale, shown))} big={30} />
        <div className="wr-dots" aria-hidden="true">
          {dots.map((dot) => (
            <i
              key={dot}
              className={dot < compare.percentile ? 'on' : undefined}
              style={{ ['--d' as string]: `${2 + dot * 0.012}s` }}
            />
          ))}
        </div>
        <Line parts={`${wrapInt(locale, story.stats.logs)} ${copy.watches} · ${copy.people(wrapInt(locale, compare.people))}`} className="wr-line wr-up" style={{ ...delay(1.9), marginTop: 'auto' }} />
      </div>
    </Shell>
  )
}

/* ---------- the poster parade (film count) ---------- */

export const PARADE_MS = 7250

/** Last decoded posters among films already counted. Later films wait until they decode. */
export function paradeReadyPile(
  films: StoryFilm[],
  shown: number,
  ready: ReadonlySet<string>,
): { film: StoryFilm, index: number }[] {
  return films
    .map((film, index) => ({ film, index }))
    .filter((item) => {
      if (item.index >= shown || !filmHasPoster(item.film)) return false
      const src = filmImageSrc(item.film)
      return Boolean(src && ready.has(src))
    })
    .slice(-16)
}

function ParadePoster({ film, index }: { film: StoryFilm, index: number }) {
  const src = filmImageSrc(film) ?? ''
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      draggable={false}
      decoding="async"
      style={{
        ['--x' as string]: `${((rnd(index, 1) - 0.5) * 38).toFixed(1)}cqw`,
        ['--y' as string]: `${((rnd(index, 2) - 0.5) * 30).toFixed(1)}cqw`,
        ['--r' as string]: `${((rnd(index, 3) - 0.5) * 17).toFixed(1)}deg`,
      }}
    />
  )
}

function ParadeCard({ story, locale, elapsed, motion }: CardProps) {
  const films = useMemo(() => uniqueFilms(story), [story])
  const total = films.length
  const schedule = useMemo(
    () => films.map((_, index) => (total > 1 ? 0.35 + 4.3 * Math.pow(index / (total - 1), 1 / 3) : 0.35)),
    [films, total],
  )
  const days = useMemo(() => distinctDays(story), [story])
  const seconds = elapsed / 1000
  let shown = 0
  for (const at of schedule) {
    if (at <= seconds) shown += 1
  }
  const [ready, setReady] = useState(() => new Set<string>())
  const loading = useRef(new Set<string>())
  const alive = useRef(true)
  const pile = paradeReadyPile(films, shown, ready)
  const done = shown >= total
  // Progress ticks 20 times a second. Load each poster once, in batches, instead of
  // recreating every Image on each tick.
  const bucket = Math.min(total, Math.ceil(shown / 8) * 8)
  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])
  useEffect(() => {
    const mark = (src: string) => {
      if (!alive.current) return
      setReady((current) => {
        if (current.has(src)) return current
        const next = new Set(current)
        next.add(src)
        return next
      })
    }
    const list = uniqueFilms(story)
    const watch = [
      ...list.slice(0, 16),
      ...list.slice(Math.max(0, bucket - 16), Math.min(list.length, bucket + 8)),
    ]
    for (const film of watch) {
      const src = filmImageSrc(film)
      if (!src || loading.current.has(src)) continue
      loading.current.add(src)
      const image = new Image()
      image.decoding = 'async'
      image.onload = () => {
        if (image.naturalWidth > 0) mark(src)
      }
      image.onerror = () => {
        loading.current.delete(src)
      }
      image.src = src
      if (image.complete && image.naturalWidth > 0) mark(src)
    }
  }, [story, bucket])
  return (
    <Shell id="02-toplam" motion={motion}>
      <div className="wr-p" style={{ paddingBottom: 0 }}>
        <Title text={wrapTitles(locale).count(wrapInt(locale, shown))} />
      </div>
      <div className="wr-pile" aria-hidden="true">
        {pile.map(({ film, index }) => (
          <ParadePoster key={film.slug} film={film} index={index} />
        ))}
      </div>
      <Line parts={wrapTitles(locale).countLine(wrapInt(locale, days))} className="wr-line wr-parade-line" style={{ opacity: done ? 1 : 0 }} />
    </Shell>
  )
}

/** Under eight films there is no parade to run: the same card, calm. */
function CountCard({ story, copy, locale, elapsed, motion }: CardProps) {
  const films = uniqueFilms(story)
  const posters = films.map(posterOf).filter((src): src is string => Boolean(src)).slice(0, 6)
  const shown = countUp(films.length, elapsed)
  const days = distinctDays(story)
  return (
    <Shell id="02-toplam" motion={motion}>
      <div className="wr-p">
        <Title text={wrapTitles(locale).count(wrapInt(locale, shown))} />
        {posters.length > 0 ? (
          <div
            className="wr-grid wr-up"
            style={{
              ...delay(0.3),
              marginTop: 'auto',
              marginBottom: '4cqw',
              width: `min(100%, ${Math.min(3, posters.length) * 26}cqw)`,
              gridTemplateColumns: `repeat(${Math.min(3, posters.length)}, minmax(0, 1fr))`,
            }}
          >
            {posters.map((src, index) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={`${src}-${index}`} src={src} alt="" loading="eager" decoding="async" draggable={false} />
            ))}
          </div>
        ) : null}
        <Line parts={days > 1 ? wrapTitles(locale).countLine(wrapInt(locale, days)) : copy.filmsWord} className="wr-line wr-up" style={delay(0.9)} />
      </div>
    </Shell>
  )
}

/* ---------- hours ---------- */

function HoursCard({ story, copy, locale, elapsed, motion }: CardProps) {
  const hours = story.stats.hours
  const days = hours / 24
  const short = days < 1
  const missingRuntime = useMemo(() => story.films.some((film) => film.runtime == null), [story])
  const { raw, step, count, markHours, unit } = useMemo(() => hoursDots(hours), [hours])
  const [boxRef, box] = useBox<HTMLDivElement>()
  const cols = useMemo(
    () => (box.w > 0 && box.h > 0 ? dotColumns(count, box.w, box.h) : count <= 8 ? count : Math.ceil(Math.sqrt(count))),
    [count, box.w, box.h],
  )
  const rows = Math.ceil(count / cols)
  const size = box.w > 0 && box.h > 0 ? Math.max(3, Math.min(box.w / cols, box.h / rows) * 0.88) : 0
  const radius = size / 2
  const t = Math.min(1, Math.max(0, (elapsed - 500) / 2100))
  const shown = motion === false ? count : Math.min(count, Math.ceil(t * count))
  const shownHours = countUp(hours, elapsed)
  const title = missingRuntime ? wrapTitles(locale).hoursAtLeast(wrapInt(locale, shownHours)) : wrapTitles(locale).hours(wrapInt(locale, shownHours))
  return (
    <Shell id="23-saat" motion={motion}>
      <div className="wr-p">
        <Title text={title} />
        <div className="wr-hours" ref={boxRef}>
          {box.w > 0 && box.h > 0 ? (
            <svg className="wr-hours-svg" width={box.w} height={box.h} viewBox={`0 0 ${box.w} ${box.h}`} aria-hidden="true">
              <defs>
                <radialGradient id="wr-dot-green" cx="36%" cy="22%" r="85%">
                  <stop offset="0" stopColor="#9dffc6" /><stop offset="0.18" stopColor="#33ea7c" />
                  <stop offset="0.4" stopColor="#00d050" /><stop offset="0.72" stopColor="#007a3a" /><stop offset="1" stopColor="#0b2818" />
                </radialGradient>
                <radialGradient id="wr-dot-orange" cx="36%" cy="20%" r="85%">
                  <stop offset="0" stopColor="#ffd08a" /><stop offset="0.18" stopColor="#ff9a2e" />
                  <stop offset="0.42" stopColor="#ff8000" /><stop offset="0.72" stopColor="#c94a00" /><stop offset="1" stopColor="#3a1606" />
                </radialGradient>
              </defs>
              {Array.from({ length: count }, (_, index) => {
                const row = Math.floor(index / cols)
                const col = index % cols
                const cx = ((col + 0.5) * box.w) / cols
                const cy = ((row + 0.5) * box.h) / rows
                const hot = hoursDotHot(index, step, raw, markHours)
                return (
                  <circle key={index} cx={cx} cy={cy} r={radius} fill={hot ? 'url(#wr-dot-orange)' : 'url(#wr-dot-green)'} stroke="rgba(255,255,255,0.24)" strokeWidth={Math.max(0.4, radius * 0.04)} opacity={index < shown ? 1 : 0} />
                )
              })}
            </svg>
          ) : null}
        </div>
        <p className="wr-line wr-up" style={{ ...delay(1.05), marginTop: '2.2cqw', fontSize: '3.6cqw' }}>{copy.hoursLegend(wrapInt(locale, step), step, unit)}</p>
        {short
          ? <Line parts={copy.hoursShort} className="wr-line wr-up" style={{ ...delay(1.2), marginTop: '2.2cqw' }} />
          : <Line parts={copy.hoursLine(wrapNumber(locale, Math.round(days * 10) / 10))} className="wr-line wr-up" style={{ ...delay(1.2), marginTop: '2.2cqw' }} />}
        {story.stats.ratedCount > 0 && Number.isFinite(story.stats.average) ? (
          <p className="wr-line wr-up" style={{ ...delay(1.6), marginTop: '2.2cqw', fontSize: '3.6cqw' }}>
            {wrapNumber(locale, story.stats.average)}★ {copy.facts.average}
          </p>
        ) : null}
      </div>
    </Shell>
  )
}

/* ---------- only you ---------- */

function OnlyCard({ story, locale, motion }: CardProps) {
  const compare = story.compare
  const count = compare?.only.length ?? 0
  const films = compare ? filmsBySlugs(story, compare.only, 20) : []
  if (!compare) return null
  return (
    <Shell id="24-tek" motion={motion}>
      <div className="wr-p">
        <Title text={wrapTitles(locale).only(wrapInt(locale, compare.people), count)} />
        <div className="wr-grid wr-g5 wr-up wr-only-grid" style={{ ...delay(0.45) }}>
          {films.map((film) => (
            <Poster key={film.slug} src={filmImageSrc(film)} title={film.displayTitle} />
          ))}
        </div>
      </div>
    </Shell>
  )
}

/* ---------- five stars ---------- */

function FiveCard({ story, copy, locale, elapsed, motion }: CardProps) {
  const films = fiveStarFilms(story, 12)
  const count = fiveStarUniqueCount(story)
  const tiny = count <= 2
  const quad = films.length === 4
  const every = Math.round(story.stats.uniqueFilms / Math.max(1, count))
  const line = count <= 3 || every < 2 ? copy.fiveFew : wrapTitles(locale).oneIn(every)
  const shown = countUp(count, elapsed, 300, 900)
  return (
    <Shell id="04-tam-puan" motion={motion}>
      <div className="wr-p">
        <Title text={wrapTitles(locale).five(wrapInt(locale, shown), count)} />
        <p className="wr-five" aria-hidden="true">{[0, 1, 2, 3, 4].map((star) => <b key={star} className="wr-pop" style={delay(0.35 + star * 0.09)}>★</b>)}</p>
        {tiny ? (
          <div className="wr-grid wr-up" style={{ ...delay(0.45), gridTemplateColumns: `repeat(${Math.max(1, films.length)}, minmax(0, 1fr))`, width: '68%', margin: 'auto auto 3.4cqw' }}>
            {films.map((film) => <Poster key={film.slug} src={filmImageSrc(film)} title={film.displayTitle} />)}
          </div>
        ) : quad ? (
          <div className="wr-grid wr-g2 wr-up" style={delay(0.45)}>
            {films.map((film) => <Poster key={film.slug} src={filmImageSrc(film)} title={film.displayTitle} />)}
          </div>
        ) : (
          // Three rows shrink with the stage height, so the closing line stays above the brand.
          <div className="wr-grid wr-g4 wr-up" style={{ ...delay(0.45), width: films.length > 8 ? 'min(100%, 44cqh)' : undefined, margin: 'auto auto 0' }}>
            {films.map((film) => <Poster key={film.slug} src={filmImageSrc(film)} title={film.displayTitle} />)}
          </div>
        )}
        {count > films.length ? <p className="wr-line wr-up" style={{ ...delay(1), marginTop: '2.2cqw' }}>{copy.fiveMore(wrapInt(locale, count - films.length))}</p> : null}
        <Line parts={line} className="wr-line wr-up" style={{ ...delay(1.1), marginTop: tiny || quad ? 0 : 'auto', paddingTop: tiny ? 0 : '2.6cqw', fontSize: '6.6cqw' }} />
      </div>
    </Shell>
  )
}

/* ---------- actor + director ---------- */

function initialsOf(name: string): string {
  return name.trim().split(/\s+/).map((part) => part[0] ?? '').join('').slice(0, 2).toLocaleUpperCase()
}

function CreditRow({ entry, index, role, copy, locale }: { entry: CreditRank, index: number, role: 'actor' | 'director', copy: WrapCopy, locale: WrapLocale }) {
  const photo = usePersonPhoto(entry.name, role)
  const best = entry.best ?? entry.films[0] ?? null
  return (
    <div className="wcred-row wr-up" style={delay(0.4 + index * 0.08)}>
      <span className="wcred-rank">{index + 1}</span>
      <div className="wcred-pic">
        {photo
          ? <img src={photo} alt={entry.name} loading="eager" decoding="async" draggable={false} />
          : <span className="wcred-initials" aria-label={entry.name}>{initialsOf(entry.name)}</span>}
      </div>
      <div className="wcred-copy">
        <p className="wcred-name">{entry.name}</p>
        <p className="wcred-best">{best ? `${best.displayTitle}${best.rating ? ` · ${stars(best.rating)}` : ''}` : copy.noRating}</p>
      </div>
      <span className="wcred-count">×{wrapInt(locale, entry.count)}</span>
    </div>
  )
}

function PersonCard({ id, role, story, copy, locale, motion }: CardProps & { id: '08-oyuncu' | '26-yonetmen', role: 'actor' | 'director' }) {
  const people = role === 'actor' ? topActors(story, 5) : topDirectors(story, 5)
  const person = people[0]
  if (!person) return null
  const count = uniqueSlugCount(person.films)
  const line = count === 1
    ? copy.personOne
    : count === 2
      ? copy.personTwo
      : copy.personCount(wrapInt(locale, count))
  return (
    <Shell id={id} motion={motion}>
      <div className="wr-p">
        <Title text={role === 'actor' ? wrapTitles(locale).actor(capitals(person.name), count) : wrapTitles(locale).director(capitals(person.name), count)} />
        <p className="wr-line wr-up" style={{ ...delay(0.2), marginTop: '3cqw', fontSize: '4.2cqw', fontWeight: 500 }}>{line}</p>
        <div className="wcred-list wr-up" style={{ ...delay(0.35), marginTop: 'auto', marginBottom: 'auto' }}>
          {people.map((entry, index) => (
            <CreditRow key={entry.name} entry={entry} index={index} role={role} copy={copy} locale={locale} />
          ))}
        </div>
      </div>
    </Shell>
  )
}

/* ---------- loved / missed: one film, both scores ---------- */

function CrowdCard({ id, kind, story, copy, locale, motion }: CardProps & { id: '27-sevdigin' | '28-sevmedigin', kind: 'loved' | 'missed' }) {
  const entry = story.compare ? story.compare[kind] : null
  const film = entry ? filmBySlug(story, entry.slug) : null
  const poster = posterOf(film)
  if (!entry) return null
  return (
    <Shell id={id} motion={motion}>
      <div className="wr-p wr-p-center">
        <Title text={kind === 'loved' ? wrapTitles(locale).loved : wrapTitles(locale).missed} base={9.8} />
        {poster ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="wr-hero wr-up" style={delay(0.18)} src={poster} alt={film?.displayTitle ?? ''} decoding="async" />
        ) : null}
        <div className="wr-duo wr-up" style={delay(0.6)}>
          <div className="score">
            <Fit base={22} className="wr-huge" watch={entry.you}>{wrapOneDecimal(locale, entry.you)}</Fit>
            <p className="wr-k">{copy.you}</p>
          </div>
          <div className="them score">
            <Fit base={22} className="wr-huge" watch={entry.them}>{wrapOneDecimal(locale, entry.them)}</Fit>
            <p className="wr-k">{copy.people(wrapInt(locale, entry.raters))}</p>
          </div>
        </div>
        <p className="wr-line wr-up wr-film" style={{ ...delay(1.2), marginTop: 'auto' }}>{film?.displayTitle ?? entry.slug}</p>
      </div>
    </Shell>
  )
}

/* ---------- the middle year ---------- */

function MiddleCard({ story, copy, locale, elapsed, motion }: CardProps) {
  const era = eraOf(story)
  if (!era) return null
  const max = Math.max(1, ...era.decades.map((item) => item.count))
  const peak = Math.floor(era.median / 10) * 10
  const year = countUp(era.median, elapsed, 350, 1700)
  return (
    <Shell id="20-donem" motion={motion}>
      <div className="wr-p">
        <Title text={wrapTitles(locale).middle(String(year))} />
        <div className="wr-bars wr-up" style={delay(0.5)} aria-hidden="true">
          {era.decades.map((item, index) => (
            <div key={item.decade} className={`b${item.decade === peak ? ' me' : ''}`}>
              <b>{item.count}</b>
              <i style={{ ['--h' as string]: (item.count / max).toFixed(3), ...delay(0.5 + index * 0.07) }} />
              <span>{copy.decade(item.decade)}</span>
            </div>
          ))}
        </div>
        <Line parts={copy.middleLine} className="wr-line wr-up" style={{ ...delay(2.2), marginTop: '3cqw' }} />
      </div>
    </Shell>
  )
}

/* ---------- films in common ---------- */

function SharedCard({ story, locale, motion }: CardProps) {
  const shared = story.compare?.shared ?? null
  const count = shared?.count ?? 0
  const films = shared ? filmsBySlugs(story, shared.slugs, 24) : []
  if (!shared) return null
  const few = films.length <= 2
  const rotate = (offset: number) => (films.length === 0 ? [] : [...films.slice(offset), ...films.slice(0, offset)])
  const row = (list: StoryFilm[], reverse: boolean, seconds: number) => {
    const one = [...list, ...list]
    return (
      <div className={`wr-mq${reverse ? ' rev' : ''}`} style={{ ['--dur' as string]: `${seconds}s` }}>
        {one.map((film, index) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={`${film.slug}-${index}`} src={filmImageSrc(film) ?? ''} alt="" loading="lazy" decoding="async" draggable={false} />
        ))}
      </div>
    )
  }
  const second = Math.min(11, Math.max(0, films.length - 1))
  return (
    <Shell id="25-ortak" motion={motion}>
      <div className="wr-p">
        <Title text={wrapTitles(locale).shared(wrapInt(locale, count), count)} />
        {few ? (
          <div className="wr-grid wr-up" style={{ ...delay(0.9), marginTop: 'auto', marginBottom: '3.4cqw', gridTemplateColumns: `repeat(${Math.max(1, films.length)}, minmax(0, 1fr))`, width: '68%', alignSelf: 'center' }}>
            {films.map((film) => <Poster key={film.slug} src={filmImageSrc(film)} title={film.displayTitle} />)}
          </div>
        ) : (
          <div className="wr-mqs wr-up" style={delay(0.9)} aria-hidden="true">
            {row(rotate(0), false, 74)}
            {row(rotate(second), true, 82)}
          </div>
        )}
      </div>
    </Shell>
  )
}

/* ---------- months ---------- */

function MonthsCard({ story, copy, locale, motion }: CardProps) {
  const months = story.months
  const peak = months.reduce((best, month) => (month.count > best.count ? month : best), months[0])
  const quiet = months.reduce((best, month) => (month.count < best.count ? month : best), months[0])
  const max = Math.max(1, ...months.map((month) => month.count))
  return (
    <Shell id="05-ritim" motion={motion}>
      <div className="wr-p">
        <Title text={wrapTitles(locale).months(copy.month(peak.month))} big={22} />
        <div className="wr-months wr-up" style={delay(0.5)} aria-hidden="true">
          {months.map((month, index) => (
            <div key={month.month} className={`m${month.month === peak.month ? ' peak' : ''}`}>
              <b>{month.count || ''}</b>
              <i style={{ ['--h' as string]: (month.count / max).toFixed(3), ...delay(0.5 + index * 0.05) }} />
              <span>{copy.shortMonth(month.month)}</span>
            </div>
          ))}
        </div>
        <Line parts={copy.quietMonth(copy.month(quiet.month), quiet.count)} className="wr-line wr-up" style={{ ...delay(1.1), marginTop: '3cqw' }} />
      </div>
    </Shell>
  )
}

/* ---------- longest film ---------- */

function LongestCard({ story, locale, elapsed, motion }: CardProps) {
  const film = story.longest
  if (!film || !filmHasPoster(film)) return null
  const shown = countUp(film.runtime ?? 0, elapsed, 300, 900)
  return (
    <Shell id="14-en-uzun" motion={motion}>
      <div className="wr-p">
        <Title text={wrapTitles(locale).longest(wrapInt(locale, shown))} />
        <div className="wr-long wr-swing" style={delay(0.5)}>
          <Poster src={filmImageSrc(film)} title={film.displayTitle} />
          <p className="tt">{film.displayTitle}</p>
          <p className="meta">{wrapDate(locale, film.date)}{film.rating ? ` · ${stars(film.rating)}` : ''}</p>
        </div>
      </div>
    </Shell>
  )
}

/* ---------- hearts ---------- */

const LIKES_POP_MS = 280
const LIKES_START_MS = 400
const LIKES_END_MS = 3600

function HeartsCard({ story, locale, elapsed, motion }: CardProps) {
  const hearts = story.hearts
  const [boxRef, box] = useBox<HTMLDivElement>()
  if (hearts == null) return null
  const films = story.hearted.filter(filmHasPoster).slice(0, 30)
  const gap = Math.max(3, box.w * 0.01)
  const n = films.length
  let cols = n <= 4 ? n : n <= 6 ? 3 : n <= 12 ? 4 : n <= 20 ? 5 : 6
  if (box.w > 0 && box.h > 0 && n > 0) {
    let bestH = -1
    for (let candidate = 1; candidate <= Math.min(8, n); candidate += 1) {
      const rowCount = Math.ceil(n / candidate)
      const posterW = (box.w - gap * (candidate - 1)) / candidate
      const totalH = rowCount * posterW * 1.5 + gap * (rowCount - 1)
      if (totalH <= box.h + 0.5 && totalH > bestH) {
        bestH = totalH
        cols = candidate
      }
    }
  }
  const seconds = elapsed / 1000
  const start = LIKES_START_MS / 1000
  const end = (LIKES_END_MS - LIKES_POP_MS) / 1000
  const step = n > 1 ? (end - start) / (n - 1) : 0
  const shown = motion === false ? n : Math.max(0, Math.min(n, Math.floor((seconds - start) / Math.max(0.001, step)) + 1))
  const count = motion === false ? hearts : shown === 0 ? 0 : n === hearts ? shown : Math.round((shown / Math.max(1, n)) * hearts)
  return (
    <Shell id="15-kalpler" motion={motion}>
      <div className="wr-p">
        <Title text={wrapTitles(locale).hearts(wrapInt(locale, count), hearts)} />
        <div className="wr-likes-wrap" ref={boxRef} style={{ marginTop: '3cqw' }}>
          <div className="wr-grid wr-likes" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: `${gap}px` }}>
            {films.map((film, index) => {
              const at = start + index * step
              const progress = motion === false ? 1 : Math.min(1, Math.max(0, (seconds - at) / (LIKES_POP_MS / 1000)))
              return (
                <span
                  key={`${film.slug}-${film.date}`}
                  data-on={progress > 0 ? 'true' : 'false'}
                  style={{ opacity: progress, transform: `translateY(${(1 - progress) * 14}%) scale(${0.72 + 0.28 * progress})` }}
                >
                  <Poster src={filmImageSrc(film)} title={film.displayTitle} />
                </span>
              )
            })}
          </div>
        </div>
      </div>
    </Shell>
  )
}

/* ---------- genre ---------- */

function GenreCard({ story, copy, locale, motion }: CardProps) {
  const films = uniqueFilms(story)
  const counts = genreCounts(films)
  const top = counts[0]
  const posters = top
    ? films
      .filter((film) => film.genres.includes(top.name) && filmHasPoster(film))
      .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
      .slice(0, 6)
    : []
  if (!top) return null
  const name = (genre: string) => (locale === 'tr' ? genreName('tr', genre) : genre)
  const max = Math.max(1, counts[0].count)
  const pct = Math.round((top.count / Math.max(1, films.length)) * 100)
  return (
    <Shell id="19-tur" motion={motion}>
      <div className="wr-p">
        <Title text={wrapTitles(locale).genre(name(top.name))} big={20} />
        <Line parts={copy.genreShare(top.count, pct)} className="wr-line wr-up" style={{ ...delay(0.4), marginTop: '2cqw', fontSize: '5.4cqw' }} />
        {posters.length > 0 ? (
          <div className="wr-grid wr-tur wr-up" style={{ ...delay(0.6), marginTop: '2.6cqw' }}>
            {posters.map((film) => <Poster key={film.slug} src={filmImageSrc(film)} title={film.displayTitle} />)}
          </div>
        ) : null}
        <div className="wr-list wr-up" style={{ ...delay(0.9), marginTop: '2.6cqw' }}>
          {counts.slice(0, 4).map((item) => (
            <div key={item.name} className="row">
              <b>{name(item.name)}</b>
              <i><u style={{ width: `${Math.max(4, (item.count / max) * 100)}%` }} /></i>
              <em>{item.count}</em>
            </div>
          ))}
        </div>
      </div>
    </Shell>
  )
}

/* ---------- reviews ---------- */

function ReviewsCard({ story, copy, locale, elapsed, motion }: CardProps) {
  const reviews = story.reviews
  const top = reviews.topWord
  const repeated = reviews.repeated
  const shown = countUp(reviews.count, elapsed, 300, 900)
  if (story.reviewList.length > 0) {
    return (
      <Shell id="06-incelemeler" motion={motion}>
        <div className="wr-p">
          <Title text={wrapTitles(locale).reviews(wrapInt(locale, shown), reviews.count)} />
          <div className="wr-up" style={{ ...delay(0.4), marginTop: '3cqw' }}>
            <ReviewInsights reviews={story.reviewList} locale={locale} hideCount />
          </div>
        </div>
      </Shell>
    )
  }
  if (repeated && repeated.cards.length > 0) {
    return (
      <Shell id="06-incelemeler" motion={motion}>
        <div className="wr-p">
          <Title text={wrapTitles(locale).repeated(repeated.word, wrapInt(locale, repeated.count))} />
          <div className="wr-rep wr-up" style={delay(0.4)}>
            {repeated.cards.map(({ film, before, word, after }, index) => (
              <div key={`${film.slug}-${index}`} className="wr-rep-row wr-up" style={delay(0.45 + index * 0.08)}>
                <Poster src={filmImageSrc(film)} title={film.displayTitle} />
                <div className="wr-rep-text">
                  <p className="tt">{film.displayTitle}</p>
                  <p className="ex">{before}<em>{word}</em>{after}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Shell>
    )
  }
  return (
    <Shell id="06-incelemeler" motion={motion}>
      <div className="wr-p">
        <Title text={wrapTitles(locale).reviews(wrapInt(locale, shown), reviews.count)} />
        <p className="wr-line wr-up" style={{ ...delay(0.4), fontSize: '4.6cqw', fontWeight: 500, color: '#e3eaf0', marginTop: '4cqw' }}>
          {copy.reviewMeta(wrapInt(locale, reviews.words), wrapInt(locale, reviews.avgChars), reviews.turkishPct)}
        </p>
        <p className="wr-k wr-up" style={{ ...delay(0.8), marginTop: 'auto' }}>{copy.topWord}</p>
        <Fit base={22} className="wr-huge wr-up" style={{ ...delay(0.9), ['--fs' as string]: '22cqw', color: 'var(--acc)', marginTop: '1.6cqw' }} watch={top?.word}>{top?.word ?? '–'}</Fit>
        <Line parts={top ? copy.times(top.count) : copy.noneYet} className="wr-line wr-up" style={{ ...delay(1.1), marginTop: '1.6cqw', fontSize: '5.4cqw' }} />
        {reviews.chips.length > 0 ? (
          <div className="wr-chips wr-up" style={delay(1.3)}>
            {reviews.chips.map((chip) => <span key={chip.word}>{chip.word} {chip.count}</span>)}
          </div>
        ) : null}
      </div>
    </Shell>
  )
}

/* ---------- your line ---------- */

function QuoteCard({ story, copy, locale, motion }: CardProps) {
  const hero = story.quotes.hero
  return (
    <Shell id="07-cumlen" motion={motion}>
      <div className="wr-p">
        <Title text={wrapTitles(locale).quote} />
        <blockquote className="wr-quote wr-up" style={{ ...delay(0.5), marginTop: '8cqw' }}>“{hero?.text ?? copy.noLine}”</blockquote>
        {hero ? (
          <div className="wr-qrow wr-up" style={{ ...delay(0.8), marginTop: 'auto', marginBottom: '3cqw' }}>
            <Poster src={posterOf(hero.film)} title={hero.film.displayTitle} />
            <div>
              <p className="tt">{hero.film.displayTitle}</p>
              <p className="meta">{wrapDate(locale, hero.film.date)}{hero.stars ? ` · ${hero.stars}` : ''}</p>
            </div>
          </div>
        ) : null}
      </div>
    </Shell>
  )
}

/* ---------- spotlight ---------- */

function SpotlightCard({ story, locale, motion }: CardProps) {
  const spot = story.spotlight
  const films = spot ? spot.films.filter(filmHasPoster) : []
  if (!spot) return null
  return (
    <Shell id="09-zendaya" motion={motion}>
      <div className="wr-p">
        <Title text={wrapTitles(locale).spotlight(capitals(spot.person), wrapInt(locale, spot.films.length))} />
        {spot.quote ? (
          <div className="wr-strip wr-up" style={{ ...delay(0.5), marginTop: '9cqw', marginBottom: '3cqw' }}>
            {films.slice(0, 4).map((film) => <Poster key={`${film.slug}-${film.date}`} src={filmImageSrc(film)} title={film.displayTitle} />)}
          </div>
        ) : (
          <div className="wr-grid wr-up" style={{ ...delay(0.5), margin: 'auto 0', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
            {films.slice(0, 6).map((film) => <Poster key={`${film.slug}-${film.date}`} src={filmImageSrc(film)} title={film.displayTitle} />)}
          </div>
        )}
        {spot.quote ? (
          <blockquote className="wr-quote wr-up" style={{ ...delay(0.9), fontSize: '5.4cqw', marginTop: 'auto' }}>“{spot.quote}”</blockquote>
        ) : null}
      </div>
    </Shell>
  )
}

/* ---------- film twin ---------- */

function TwinCard({ story, copy, locale, motion }: CardProps) {
  const twin = story.filmTwin
  if (!twin) return null
  const shared = (film: { poster: string, title: string, userRating: number | null, twinRating: number | null }, label: string) => (
    <div className="fi">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={film.poster} alt={film.title} loading="eager" decoding="async" draggable={false} />
      <p className="tt">{label}</p>
      <p className="tt" style={{ fontWeight: 500, color: 'rgba(255,255,255,0.7)' }}>{film.title}</p>
      <p className="rt">
        <span>{copy.twinYou} {stars(film.userRating)}</span>
        <span>{copy.twinThem} {stars(film.twinRating)}</span>
      </p>
    </div>
  )
  return (
    <Shell id={FILM_TWIN_CARD_ID} motion={motion}>
      <div className="wr-p">
        <div className="wr-twin-head wr-up">
          <Title text={wrapTitles(locale).twin(twin.twinUsername)} base={10} />
          <div className="wr-twin-who">
            <p className="wr-line" style={{ fontSize: '5.4cqw' }}>{copy.twinShared(twin.sharedCount)}</p>
            <p className="wr-badge">{twin.matchPct}%</p>
          </div>
          <a
            className="wr-twin-follow"
            href={twin.profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            onPointerDown={(event) => event.stopPropagation()}
            onPointerUp={(event) => event.stopPropagation()}
          >
            {copy.twinFollow}
          </a>
        </div>
        <div className="wr-twin-pair wr-up" style={delay(0.3)}>
          {shared(twin.coreFilm, copy.twinCore)}
          {shared(twin.wildcardFilm, copy.twinWildcard)}
        </div>
        <div className="wr-twin-gift wr-up" style={delay(0.6)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={twin.giftFilm.poster} alt={twin.giftFilm.title} loading="eager" decoding="async" draggable={false} />
          <div>
            <p className="wr-k" style={{ color: 'var(--acc)' }}>{copy.twinGift}</p>
            <p className="wr-name" style={{ ['--fs' as string]: '5.2cqw', marginTop: '1cqw' }}>{twin.giftFilm.title}</p>
            <p className="wr-line" style={{ fontSize: '3.9cqw', fontWeight: 500, color: 'rgba(255,255,255,0.72)', marginTop: '1cqw' }}>
              {copy.twinGiftLine(twin.giftFilm.twinRating ?? 0)}
            </p>
          </div>
        </div>
        <a
          className="wr-twin-optout"
          href={filmTwinOptOutHref(story.username)}
          onPointerDown={(event) => event.stopPropagation()}
          onPointerUp={(event) => event.stopPropagation()}
        >
          {copy.twinOptOut}
        </a>
      </div>
    </Shell>
  )
}

/* ---------- guess ---------- */

function GuessCard({ story, copy, locale, motion, pick, onPick, onSkip }: CardProps & { pick: string | null, onPick: (id: string) => void, onSkip: () => void }) {
  const guess = yearGuess(story)
  if (!guess) return null
  const question = guess.kind === 'month' ? copy.askMonth : copy.askDirector
  const answerLabel = guess.kind === 'month' ? copy.month(Number(guess.answer)) : guess.answer
  const label = (option: string) => guessLabelOf(guess, option, locale, copy)
  const right = pick === guess.answer
  return (
    <Shell id="18-tahmin" motion={motion}>
      <div className="wr-p">
        <Title text={question} base={10.6} wrap />
        <div className="wr-options wr-up" style={delay(0.3)} data-picked={pick ? 'true' : 'false'}>
          {guess.options.map((option) => (
            <button
              key={option}
              type="button"
              className="wr-option"
              disabled={Boolean(pick)}
              data-state={!pick ? 'open' : option === guess.answer ? 'right' : option === pick ? 'wrong' : 'off'}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={() => {
                navigator.vibrate?.(option === guess.answer ? [12, 40, 18] : 12)
                onPick(option)
              }}
            >
              {label(option)}
            </button>
          ))}
        </div>
        <p className="wr-line wr-verdict" role="status">
          {pick ? (
            <>
              <b>{right ? copy.right : copy.wrong}</b>
              {right ? null : <> {copy.answer(answerLabel)}</>}
            </>
          ) : null}
        </p>
        <button
          type="button"
          className="wr-skip"
          style={pick ? { visibility: 'hidden' } : undefined}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={onSkip}
        >
          {copy.skip}
        </button>
      </div>
    </Shell>
  )
}

/* ---------- status ---------- */

function StatusArt({ status }: { status: WrappedStory['status'] }) {
  if (status === 'empty_year') {
    return (
      <div className="wr-status-art wr-empty-art" aria-hidden="true">
        <span className="wr-ghost wr-ghost-left" />
        <span className="wr-ghost wr-ghost-mid">0</span>
        <span className="wr-ghost wr-ghost-right" />
      </div>
    )
  }
  if (status === 'private_or_missing') {
    return (
      <div className="wr-status-art wr-private-art" aria-hidden="true">
        <span className="wr-ghost wr-ghost-left" />
        <span className="wr-ghost wr-ghost-mid" />
        <span className="wr-lock">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="4" y="10" width="16" height="11" rx="2.5" />
            <path d="M8 10V7a4 4 0 0 1 8 0v3" />
          </svg>
        </span>
      </div>
    )
  }
  return null
}

function StatusCard({ story, copy, motion, ctaLabel, ctaHref }: CardProps & { ctaLabel: string, ctaHref: string }) {
  const status = story.status
  const text = status === 'preparing'
    ? copy.status.preparing
    : status === 'empty_year'
      ? copy.status.empty
      : status === 'private_or_missing'
        ? copy.status.private
        : status === 'diary_not_used'
          ? copy.status.undated
          : status === 'tiny'
            ? copy.status.tiny(story.stats.logs)
            : status === 'partial'
              ? copy.status.partial
              : status === 'no_ratings'
                ? copy.status.noRatings
                : status === 'no_reviews'
                  ? copy.status.noReviews
                  : null
  if (!text) return null
  return (
    <Shell id="00-durum" motion={motion} role="note" label={text.title}>
      <div className={`wr-p wr-status${status === 'empty_year' ? ' wr-status-empty' : status === 'private_or_missing' ? ' wr-status-private' : ''}`}>
        <StatusArt status={status} />
        <p className="wr-k wr-up">{text.kicker}</p>
        <h2 className="wr-title wr-up" style={{ ...delay(0.1), ['--fs' as string]: '9cqw' }}>{text.title}</h2>
        <p className="wr-line wr-up" style={{ fontSize: '5.2cqw', fontWeight: 500, color: 'rgba(255,255,255,0.78)', marginTop: '3cqw' }}>{text.body}</p>
        <div className="wr-status-actions wr-up" style={delay(0.5)}>
          <Link href={ctaHref} className="wr-btn">{ctaLabel}</Link>
          {status === 'preparing' ? <Link href="/upload" className="wr-btn ghost">{copy.ui.zipCta}</Link> : null}
        </div>
      </div>
    </Shell>
  )
}

/* ---------- the switch ---------- */

export const WrapCardView = memo(function WrapCardView({
  story,
  card,
  copy,
  locale,
  elapsed = STILL_ELAPSED,
  motion = true,
  pick = null,
  onPick,
  onSkip,
  onHold,
  ctaLabel = '',
  ctaHref = '/upload',
}: {
  story: WrappedStory
  card: WrapCardId
  copy: WrapCopy
  locale: WrapLocale
  elapsed?: number
  motion?: boolean
  pick?: string | null
  onPick?: (id: string) => void
  onSkip?: () => void
  /** The person started playing with this card: stop the clock until they move on. */
  onHold?: () => void
  ctaLabel?: string
  ctaHref?: string
}): ReactNode {
  const props: CardProps = { story, copy, locale, elapsed, motion }
  switch (card) {
    case '00-durum':
      return <StatusCard {...props} ctaLabel={ctaLabel} ctaHref={ctaHref} />
    case '01-intro':
      return <CoverCard {...props} />
    case '22-yuzde':
      return <PercentileCard {...props} />
    case '02-toplam':
      return story.stats.uniqueFilms >= 8 ? <ParadeCard {...props} /> : <CountCard {...props} />
    case '29-kulup':
      return <ClubCard {...props} onHold={onHold} />
    case '23-saat':
      return <HoursCard {...props} />
    case '24-tek':
      return <OnlyCard {...props} />
    case '04-tam-puan':
      return <FiveCard {...props} />
    case '32-karar':
      return <VerdictCard {...props} />
    case '08-oyuncu':
      return <PersonCard {...props} id="08-oyuncu" role="actor" />
    case '26-yonetmen':
      return <PersonCard {...props} id="26-yonetmen" role="director" />
    case '27-sevdigin':
      return <CrowdCard {...props} id="27-sevdigin" kind="loved" />
    case '28-sevmedigin':
      return <CrowdCard {...props} id="28-sevmedigin" kind="missed" />
    case '20-donem':
      return <MiddleCard {...props} />
    case '25-ortak':
      return <SharedCard {...props} />
    case '03-ilk-son':
      return <EndsCard {...props} onHold={onHold} />
    case '13-seri':
      return <StreakCard {...props} />
    case '30-gunler':
      return <WeekCard {...props} onHold={onHold} />
    case '05-ritim':
      return <MonthsCard {...props} />
    case '14-en-uzun':
      return <LongestCard {...props} />
    case '15-kalpler':
      return <HeartsCard {...props} />
    case '19-tur':
      return <GenreCard {...props} />
    case '06-incelemeler':
      return <ReviewsCard {...props} />
    case '07-cumlen':
      return <QuoteCard {...props} />
    case '09-zendaya':
      return <SpotlightCard {...props} />
    case FILM_TWIN_CARD_ID:
      return <TwinCard {...props} />
    case '21-karakter':
      return <PersonaCard {...props} />
    case '18-tahmin':
      return <GuessCard {...props} pick={pick} onPick={onPick ?? (() => undefined)} onSkip={onSkip ?? (() => undefined)} />
    case '12-paylas':
      return <YearShareCard story={story} />
  }
})

