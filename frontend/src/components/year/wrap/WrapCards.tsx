'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'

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
import {
  bestRating,
  filmBySlug,
  filmsBySlugs,
  fiveStarFilms,
  personFilms,
  type WrapCardId,
} from '@/lib/wrap/plan'
import { nameLang } from '@/lib/wrap-moments/moments'

import { countUp, posterOf, type CardProps } from './cardKit'
import { ClubCard, CrownCard, EndsCard, PersonaCard, StreakCard, WeekCard } from './TouchCards'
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

/* ---------- cover ---------- */

function CoverCard({ story, copy, motion }: CardProps) {
  const films = uniqueFilms(story)
  const posters = films.map(posterOf).filter((src): src is string => Boolean(src))
  const wall = posters.length >= 6
  const columns = 6
  const rows = 10
  return (
    <Shell id="01-intro" motion={motion}>
      {wall ? (
        <>
          <div className="wr-wall" aria-hidden="true">
            {Array.from({ length: columns }, (_, column) => (
              <div key={column} className="wr-col" style={{ ['--dur' as string]: `${22 + (column % 3) * 4}s` }}>
                {Array.from({ length: rows }, (_, row) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={row} src={posters[(column * rows + row) % posters.length]} alt="" />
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
              <img key={`${src}-${index}`} src={src} alt="" />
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

function ParadeCard({ story, locale, elapsed, motion }: CardProps) {
  const films = uniqueFilms(story)
  const total = films.length
  const seconds = elapsed / 1000
  const schedule = films.map((_, index) => (total > 1 ? 0.35 + 4.3 * Math.pow(index / (total - 1), 1 / 3) : 0.35))
  let shown = 0
  for (const at of schedule) {
    if (at <= seconds) shown += 1
  }
  const pile = films
    .map((film, index) => ({ film, index }))
    .filter((item) => item.index < shown && filmHasPoster(item.film) && item.index >= shown - 16)
  const done = shown >= total
  const days = distinctDays(story)
  return (
    <Shell id="02-toplam" motion={motion}>
      <div className="wr-p" style={{ paddingBottom: 0 }}>
        <Title text={wrapTitles(locale).count(wrapInt(locale, shown))} />
      </div>
      <div className="wr-pile" aria-hidden="true">
        {pile.map(({ film, index }) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={index}
            src={filmImageSrc(film) ?? ''}
            alt=""
            style={{
              ['--x' as string]: `${((rnd(index, 1) - 0.5) * 38).toFixed(1)}cqw`,
              ['--y' as string]: `${((rnd(index, 2) - 0.5) * 30).toFixed(1)}cqw`,
              ['--r' as string]: `${((rnd(index, 3) - 0.5) * 17).toFixed(1)}deg`,
            }}
          />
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
              <img key={`${src}-${index}`} src={src} alt="" />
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
  const full = Math.floor(days)
  const cells: ReactNode[] = []
  if (short) {
    const fill = Math.max(3, Math.min(100, Math.round(days * 100)))
    cells.push(<i key="short" style={{ background: `linear-gradient(90deg, var(--acc) ${fill}%, rgba(255,255,255,0.13) ${fill}%)` }} />)
  } else {
    const count = Math.min(full + 1, 60)
    for (let index = 0; index < count; index += 1) {
      cells.push(<i key={index} className={index === full ? 'half' : undefined} style={delay(0.7 + index * 0.02)} />)
    }
  }
  const shown = countUp(hours, elapsed)
  return (
    <Shell id="23-saat" motion={motion}>
      <div className="wr-p">
        <Title text={wrapTitles(locale).hours(wrapInt(locale, shown))} />
        <div className="wr-days wr-up" style={delay(0.7)}>{cells}</div>
        {short
          ? <Line parts={copy.hoursShort} className="wr-line wr-up" style={{ ...delay(1.2), marginTop: '3.4cqw' }} />
          : <Line parts={copy.hoursLine(wrapNumber(locale, Math.round(days * 10) / 10))} className="wr-line wr-up" style={{ ...delay(1.2), marginTop: '3.4cqw' }} />}
      </div>
    </Shell>
  )
}

/* ---------- only you ---------- */

function OnlyCard({ story, copy, locale, motion }: CardProps) {
  const compare = story.compare
  const count = compare?.only.length ?? 0
  const films = compare ? filmsBySlugs(story, compare.only, 21) : []
  if (!compare) return null
  const few = count <= 3
  const cols = few ? Math.max(1, films.length) : 7
  return (
    <Shell id="24-tek" motion={motion}>
      <div className="wr-p">
        <Title text={wrapTitles(locale).only(wrapInt(locale, count), count)} />
        <div
          className={`wr-grid wr-up${few ? '' : ' wr-g7'}`}
          style={{ ...delay(0.45), marginTop: 'auto', gridTemplateColumns: few ? `repeat(${cols}, minmax(0, 1fr))` : undefined }}
        >
          {films.map((film) => (
            <Poster key={film.slug} src={filmImageSrc(film)} title={film.displayTitle} />
          ))}
        </div>
        <Line parts={copy.onlyLine(wrapInt(locale, count), wrapInt(locale, compare.people))} className="wr-line wr-up" style={{ ...delay(1), marginTop: 'auto', paddingTop: '3cqw' }} />
      </div>
    </Shell>
  )
}

/* ---------- five stars ---------- */

function FiveCard({ story, copy, locale, elapsed, motion }: CardProps) {
  const films = fiveStarFilms(story, 12)
  const count = story.stats.fiveStarCount
  const tiny = count <= 2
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
        ) : (
          <div className="wr-grid wr-g4 wr-up" style={{ ...delay(0.45), marginTop: 'auto' }}>
            {films.map((film) => <Poster key={film.slug} src={filmImageSrc(film)} title={film.displayTitle} />)}
          </div>
        )}
        <Line parts={line} className="wr-line wr-up" style={{ ...delay(1.1), marginTop: tiny ? 0 : 'auto', paddingTop: tiny ? 0 : '2.6cqw', fontSize: '6.6cqw' }} />
      </div>
    </Shell>
  )
}

/* ---------- actor + director ---------- */

function PersonCard({ id, role, story, copy, locale, motion }: CardProps & { id: '08-oyuncu' | '26-yonetmen', role: 'actor' | 'director' }) {
  const person = role === 'actor' ? story.actor : story.directors[0] ?? null
  const films = person ? personFilms(person.films, 8) : []
  const photo = usePersonPhoto(person?.name, role)
  if (!person) return null
  const count = person.films.length
  const tiny = count <= 2
  const sparse = count <= 5
  const cols = tiny || sparse ? Math.max(1, films.length) : 4
  const best = bestRating(films)
  const line = count === 1
    ? copy.personOne
    : count === 2
      ? copy.personTwo
      : best <= 0
        ? copy.personNone(wrapInt(locale, count))
        : copy.personBest(wrapInt(locale, count), wrapNumber(locale, best))
  const portraitWidth = sparse ? 38 : 24
  return (
    <Shell id={id} motion={motion}>
      <div className="wr-p">
        <Title text={role === 'actor' ? wrapTitles(locale).actor(capitals(person.name), count) : wrapTitles(locale).director(capitals(person.name), count)} />
        <div className="wr-who wr-up" style={delay(0.2)}>
          {photo ? (
            <div className="portrait" style={{ ['--pw' as string]: `calc(${portraitWidth} * var(--u))` }}>
              {/* the TMDB 2:3 photo whole: no crop, no text on it */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo} alt={person.name} />
            </div>
          ) : null}
          <p className="wr-line who-text">{line}</p>
        </div>
        <div
          className="wr-pg wr-up"
          data-cols={cols}
          style={{ ...delay(0.42), marginTop: 'auto', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        >
          {films.map((film, index) => (
            <div key={film.slug} className="fi wr-up" style={delay(0.42 + index * 0.07)}>
              <Poster src={filmImageSrc(film)} title={film.displayTitle} />
              <span className={`rt${film.rating ? '' : ' none'}`}>{film.rating ? stars(film.rating) : copy.noRating}</span>
            </div>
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
          <img className="wr-hero wr-up" style={delay(0.18)} src={poster} alt={film?.displayTitle ?? ''} />
        ) : null}
        <div className="wr-duo wr-up" style={delay(0.6)}>
          <div>
            <Fit base={22} className="wr-huge" watch={entry.you}>{wrapOneDecimal(locale, entry.you)}</Fit>
            <p className="wr-k">{copy.you}</p>
          </div>
          <div className="them">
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
          <img key={`${film.slug}-${index}`} src={filmImageSrc(film) ?? ''} alt="" />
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
  const quiet = months.find((month) => month.count === story.quietMonth.count) ?? months[0]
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

function HeartsCard({ story, locale, elapsed, motion }: CardProps) {
  const hearts = story.hearts
  if (hearts == null) return null
  const films = story.hearted.filter(filmHasPoster).slice(0, 4)
  const shown = countUp(hearts, elapsed, 300, 900)
  return (
    <Shell id="15-kalpler" motion={motion}>
      <div className="wr-p">
        <Title text={wrapTitles(locale).hearts(wrapInt(locale, shown), hearts)} />
        <div className={`wr-strip wr-up${films.length === 1 ? ' solo' : ''}`} style={delay(0.9)}>
          {films.map((film) => <Poster key={`${film.slug}-${film.date}`} src={filmImageSrc(film)} title={film.displayTitle} />)}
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
        <Title text={wrapTitles(locale).genre(name(top.name))} big={24} />
        <Line parts={copy.genreShare(top.count, pct)} className="wr-line wr-up" style={{ ...delay(0.4), marginTop: '5cqw' }} />
        {posters.length > 0 ? (
          <div className="wr-grid wr-g6 wr-up" style={{ ...delay(0.6), marginTop: 'auto', marginBottom: '3cqw' }}>
            {posters.map((film) => <Poster key={film.slug} src={filmImageSrc(film)} title={film.displayTitle} />)}
          </div>
        ) : null}
        <div className="wr-list wr-up" style={delay(0.9)}>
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
  const shown = countUp(reviews.count, elapsed, 300, 900)
  return (
    <Shell id="06-incelemeler" motion={motion}>
      <div className="wr-p">
        <Title text={wrapTitles(locale).reviews(wrapInt(locale, shown), reviews.count)} />
        <p className="wr-line wr-up" style={{ ...delay(0.4), fontSize: '4.6cqw', fontWeight: 500, color: '#e3eaf0', marginTop: '4cqw' }}>
          {copy.reviewMeta(wrapInt(locale, reviews.words), wrapInt(locale, reviews.avgChars), reviews.turkishPct)}
        </p>
        <p className="wr-k wr-up" style={{ ...delay(0.8), marginTop: 'auto' }}>{copy.topWord}</p>
        <Fit base={22} className="wr-huge wr-up" style={{ ...delay(0.9), ['--fs' as string]: '22cqw', color: 'var(--acc)', marginTop: '1.6cqw' }} watch={top?.word}>{top?.word ?? '—'}</Fit>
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
      <img src={film.poster} alt={film.title} />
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
          <img src={twin.giftFilm.poster} alt={twin.giftFilm.title} />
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
      <div className="wr-p wr-status">
        <p className="wr-k wr-up">{text.kicker}</p>
        <h2 className="wr-title wr-up" style={{ ...delay(0.1), ['--fs' as string]: '9cqw' }}>{text.title}</h2>
        <p className="wr-line wr-up" style={{ fontSize: '5.2cqw', fontWeight: 500, color: 'rgba(255,255,255,0.78)', marginTop: '3cqw' }}>{text.body}</p>
        <p className="wr-k wr-up" style={{ marginTop: '4cqw' }}>@{story.username}</p>
        <div className="wr-up" style={delay(0.5)}>
          <Link href={ctaHref} className="wr-btn">{ctaLabel}</Link>
        </div>
      </div>
    </Shell>
  )
}

/* ---------- the switch ---------- */

export function WrapCardView({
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
  crown = null,
  onCrown,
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
  /** Slug of the film of the year. */
  crown?: string | null
  onCrown?: (slug: string) => void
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
    case '31-tac':
      return <CrownCard {...props} crown={crown} onCrown={onCrown} onSkip={onSkip} />
    case '18-tahmin':
      return <GuessCard {...props} pick={pick} onPick={onPick ?? (() => undefined)} onSkip={onSkip ?? (() => undefined)} />
    case '12-paylas':
      return <YearShareCard story={story} />
    default:
      return null
  }
}

