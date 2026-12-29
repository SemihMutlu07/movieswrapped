'use client'

import { useReducedMotion } from 'framer-motion'
import { useEffect, useState, type ReactNode } from 'react'

import { useOptionalI18n } from '@/i18n/I18nProvider'
import { bingeSentence, filmHasPoster } from '@/lib/story-lab/buildYearStory'
import { storyCopy } from '@/lib/story-year/storyCopy'
import { cardSummary } from '@/lib/story-lab/summaries'
import { filmCaption, formatDayMonth, formatRange, stars } from '@/lib/story-lab/turkish'
import type { StoryFilm, StoryQuote, YearStory } from '@/lib/story-lab/types'
import { CARD_IDS, THEMES, cardLabel, type CardId, type VariantSide } from '@/lib/story-lab/variant'

import { Shot } from './Poster'

export type CardFrame = 'story' | 'wide'
export type ImageMode = 'display' | 'export'

function CountUp({ value, play }: { value: number, play: boolean }) {
  const reduce = useReducedMotion()
  const [shown, setShown] = useState(play && !reduce ? 0 : value)
  useEffect(() => {
    if (!play || reduce) {
      setShown(value)
      return
    }
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 780)
      const eased = 1 - (1 - t) ** 3
      setShown(Math.round(value * eased))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [play, reduce, value])
  return <>{shown.toLocaleString('tr-TR')}</>
}

function Shell({
  story,
  card,
  side,
  frame,
  mode,
  exportUnit,
  step,
  steps,
  lang = 'tr',
  children,
}: {
  story: YearStory
  card: CardId
  side: VariantSide
  frame: CardFrame
  mode: ImageMode
  exportUnit?: number
  /** Position in the visible deck. The lab omits these and keeps the 12-card index. */
  step?: number
  steps?: number
  lang?: 'en' | 'tr'
  children: ReactNode
}) {
  const theme = THEMES[side.theme]
  const index = step ?? CARD_IDS.indexOf(card)
  const total = steps ?? CARD_IDS.length
  return (
    <article
      className="slab-card"
      lang={lang}
      data-card={card}
      data-frame={frame}
      data-scale={side.scale}
      data-layout={side.layout}
      data-poster={side.poster}
      data-motion={side.motion}
      data-export-root={mode === 'export' ? 'true' : undefined}
      aria-label={cardLabel(card, lang)}
      style={{
        ['--bg' as string]: theme.bg,
        ['--fg' as string]: theme.fg,
        ['--hi' as string]: theme.hi,
        ['--hi2' as string]: theme.hi2,
        ['--export-u' as string]: exportUnit ? `${exportUnit}px` : undefined,
      }}
    >
      <div className="slab-bars" aria-hidden="true">
        {steps == null
          ? CARD_IDS.map((id, bar) => <i key={id} className={bar <= index ? 'on' : ''} />)
          : Array.from({ length: steps }, (_, bar) => <i key={bar} className={bar <= index ? 'on' : ''} />)}
      </div>
      {children}
      <footer className="slab-foot">
        <span>{story.profileLabel}</span>
        <span>{String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}</span>
      </footer>
    </article>
  )
}

function WideCard({
  story,
  card,
  side,
  mode,
  exportUnit,
  step,
  steps,
  lang = 'tr',
}: {
  story: YearStory
  card: CardId
  side: VariantSide
  mode: ImageMode
  exportUnit?: number
  step?: number
  steps?: number
  lang?: 'en' | 'tr'
}) {
  const summary = cardSummary(story, card)
  const huge = summary.headline.length <= 8
  return (
    <Shell story={story} card={card} side={side} frame="wide" mode={mode} exportUnit={exportUnit} step={step} steps={steps} lang={lang}>
      <div className="slab-wide-posters">
        {summary.posters.slice(0, 3).map((film, index) => (
          <Shot key={`${film.slug}-${film.date}`} film={film} index={index + 1} mode={mode} />
        ))}
      </div>
      <div className="slab-wide-copy">
        <p className="slab-kicker hi">{summary.kicker}</p>
        {huge ? <p className="slab-huge">{summary.headline}</p> : <h2 className="slab-h1">{summary.headline}</h2>}
        <p className="slab-copy">{summary.detail}</p>
      </div>
    </Shell>
  )
}

function uniquePosters(films: StoryFilm[], limit: number) {
  const seen = new Set<string>()
  const unique: StoryFilm[] = []
  for (const film of films) {
    if (!filmHasPoster(film) || seen.has(film.slug)) continue
    seen.add(film.slug)
    unique.push(film)
    if (unique.length >= limit) break
  }
  return unique
}

function mosaicStyle(count: number, maxColumns: number) {
  const cols = count <= 1 ? 1 : count === 2 ? 1 : Math.min(maxColumns, Math.ceil(count / 2))
  const rows = Math.max(1, Math.ceil(count / cols))
  return {
    ['--cols' as string]: String(cols),
    ['--rows' as string]: String(rows),
  }
}

function FilmMeta({ film, dateStyle, repeat, locale }: { film: StoryFilm, dateStyle: 'upper' | 'full' | 'short', repeat: string, locale: 'en' | 'tr' }) {
  return (
    <>
      <p className="slab-date">{formatDayMonth(film.date, dateStyle, locale)}</p>
      <p className="slab-tt">{film.displayTitle}</p>
      {stars(film.rating) ? <p className="slab-stars">{stars(film.rating)}</p> : null}
      {film.rewatch ? <p className="slab-kicker">{repeat}</p> : null}
    </>
  )
}

function QuoteBlock({ quote }: { quote: StoryQuote }) {
  return (
    <blockquote className="slab-q2">
      “{quote.text}”
      <em>— {quote.film.displayTitle}</em>
    </blockquote>
  )
}

export function StoryCard({
  story,
  card,
  side,
  frame,
  mode = 'display',
  play = true,
  exportUnit,
  step,
  steps,
  onShare,
  onSave,
}: {
  story: YearStory
  card: CardId
  side: VariantSide
  frame: CardFrame
  mode?: ImageMode
  play?: boolean
  /** Pixel size of 1% of the export artboard. Container units collapse off-screen. */
  exportUnit?: number
  step?: number
  steps?: number
  onShare?: () => void
  onSave?: () => void
}) {
  const reduce = useReducedMotion()
  const locale = useOptionalI18n()?.locale ?? 'tr'
  const L = storyCopy(locale)
  const motionOn = play && side.motion !== 'off' && !reduce
  const [settled, setSettled] = useState(!motionOn)
  useEffect(() => {
    if (!motionOn) {
      setSettled(true)
      return
    }
    setSettled(false)
    const ms = side.motion === 'snap' ? 520 : 1100
    const timer = window.setTimeout(() => setSettled(true), ms)
    return () => window.clearTimeout(timer)
  }, [motionOn, side.motion, card, frame])

  if (frame === 'wide') {
    return (
      <div data-settled={settled ? 'true' : 'false'} style={{ width: '100%', height: '100%' }}>
        <WideCard story={story} card={card} side={side} mode={mode} exportUnit={exportUnit} step={step} steps={steps} lang={locale} />
      </div>
    )
  }

  const { stats, reviews } = story
  const binge = story.binge
  let body: ReactNode = null
  if (card === '01-intro') {
    body = (
      <>
        <div className="slab-fan">
          {story.fan.map((film, index) => <Shot key={film.slug} film={film} index={index + 1} mode={mode} />)}
        </div>
        <p className="slab-kicker hi">Movies Wrapped · {story.year}</p>
        <h2 className="slab-h1">
          <span
            className="slab-username"
            style={{ fontSize: `clamp(16px, ${(82 / Math.max(story.username.length, 8)).toFixed(2)}cqw, 64px)` }}
          >{story.username}</span>
          <span className="slab-suffix">{story.year}</span>
        </h2>
        {stats.logs > 0 ? (
          <p className="slab-copy"><b className="hi"><CountUp value={stats.logs} play={motionOn} /></b> {L.introCounted(stats.logs)}</p>
        ) : (
          <p className="slab-copy">{L.introEmpty}</p>
        )}
        <p className="slab-kicker">@{story.username} · {L.tap}</p>
        {(() => {
          const fanSlugs = new Set(story.fan.map((film) => film.slug))
          const films = uniquePosters(story.films.filter((film) => !fanSlugs.has(film.slug)), 8)
          return films.length > 0 ? (
            <div className="slab-collage slab-mosaic" style={mosaicStyle(films.length, 4)} aria-hidden="true">
              {films.map((film) => <Shot key={film.slug} film={film} mode={mode} />)}
            </div>
          ) : null
        })()}
      </>
    )
  } else if (card === '02-toplam') {
    body = (
      <>
        <div className="slab-lead">
          <p className="slab-huge"><CountUp value={stats.uniqueFilms} play={motionOn} /></p>
          <h2 className="slab-h1">{L.films(stats.uniqueFilms)}</h2>
          {stats.minutes > 0 ? (
            <p className="slab-copy">{L.hours(stats.hours, stats.days, stats.leftoverHours)}</p>
          ) : null}
        </div>
        {(() => {
          const films = uniquePosters(story.films, 9)
          return films.length > 0 ? (
            <div className="slab-wall slab-mosaic" style={mosaicStyle(films.length, 3)} aria-hidden="true">
              {films.map((film) => <Shot key={film.slug} film={film} mode={mode} />)}
            </div>
          ) : null
        })()}
        <div className="slab-row3">
          <div><b><CountUp value={stats.logs} play={motionOn} /></b><span>{L.logs(stats.logs)}</span></div>
          {stats.rewatchesKnown === false || stats.logs < 2 || stats.rewatches === 0 ? null : (
            <div><b><CountUp value={stats.rewatches} play={motionOn} /></b><span>{L.rewatches(stats.rewatches)}</span></div>
          )}
          {stats.releasesThisYear > 0 ? (
            <div><b><CountUp value={stats.releasesThisYear} play={motionOn} /></b><span>{L.madeIn(story.year)}</span></div>
          ) : null}
        </div>
      </>
    )
  } else if (card === '03-ilk-son') {
    const first = story.firstWatch
    const last = story.lastWatch
    const showLast = Boolean(last && filmHasPoster(last) && !(first && last.slug === first.slug && last.date === first.date))
    body = (
      <>
        <div className="slab-lead">
          <p className="slab-kicker">{L.firstLast}</p>
          <h2 className="slab-h1">
            {first?.rating === 5 ? <>{L.firstLastFive}<br /><span className="hi">★</span></> : <>{L.firstLastPlain}<br /><span className="hi">{L.filmsWord(2)}</span></>}
          </h2>
        </div>
        <div className="slab-pair">
          {first && filmHasPoster(first) ? <div><Shot film={first} mode={mode} /><FilmMeta film={first} dateStyle="upper" repeat={L.repeat} locale={locale} /></div> : null}
          {showLast && last ? <div><Shot film={last} mode={mode} /><FilmMeta film={last} dateStyle="upper" repeat={L.repeat} locale={locale} /></div> : null}
        </div>
      </>
    )
  } else if (card === '16-tekrar') {
    const films = story.rewatchFilms.filter((film) => filmHasPoster(film)).slice(0, 4)
    body = (
      <>
        <div className="slab-hero">
          {films[0] ? <Shot film={films[0]} mode={mode} /> : null}
        </div>
        {films.length > 1 ? (
          <div className="slab-strip slab-mini">
            {films.slice(1, 5).map((film) => <Shot key={`${film.slug}-${film.date}`} film={film} mode={mode} />)}
          </div>
        ) : null}
        <div className="slab-lead">
          <p className="slab-huge"><CountUp value={story.rewatchFilms.length} play={motionOn} /></p>
          <h2 className="slab-h1">{L.timesWord}</h2>
        </div>
      </>
    )
  } else if (card === '13-seri') {
    const streak = story.streak
    const used = new Set(story.rewatchFilms.slice(0, 1).map((film) => film.slug))
    const withPosters = (streak?.films ?? []).filter((film) => filmHasPoster(film))
    const unused = withPosters.filter((film) => !used.has(film.slug))
    const streakShown = (unused.length > 0 ? unused : withPosters).slice(0, 4)
    body = (
      <>
        <div className="slab-lead">
          <p className="slab-kicker">{L.streak}</p>
          <p className="slab-huge"><CountUp value={streak?.days ?? 0} play={motionOn} /></p>
          <h2 className="slab-h1">{L.streakDays}</h2>
          {streak && streak.days > 1 ? <p className="slab-copy"><b>{formatRange(streak.start, streak.end, locale)}</b></p> : null}
        </div>
        <div className="slab-strip slab-mosaic" style={mosaicStyle(streakShown.length, 2)}>
          {streakShown.map((film) => (
            <Shot key={film.slug} film={film} mode={mode} />
          ))}
        </div>
      </>
    )
  } else if (card === '14-en-uzun') {
    const film = story.longest
    body = (
      <>
        <p className="slab-kicker">{L.longest}</p>
        <p className="slab-huge"><CountUp value={film?.runtime ?? 0} play={motionOn} /></p>
        <h2 className="slab-h1">{L.minutes}</h2>
        {film && filmHasPoster(film) ? (
          <div className="slab-qrow">
            <Shot film={film} mode={mode} />
            <div>
              <p className="slab-tt">{film.displayTitle}</p>
              <p className="slab-date">{formatDayMonth(film.date, 'full', locale)}</p>
            </div>
          </div>
        ) : null}
      </>
    )
  } else if (card === '15-kalpler') {
    const films = story.hearted.filter((film) => filmHasPoster(film)).slice(0, 4)
    body = (
      <>
        <p className="slab-kicker hi">{L.hearts}</p>
        {story.hearts == null ? (
          <p className="slab-copy">{L.noHearts}</p>
        ) : (
          <p className="slab-huge"><CountUp value={story.hearts} play={motionOn} /></p>
        )}
        <h2 className="slab-h1">{story.hearts == null ? L.noHeartsTitle : L.heartsTitle}</h2>
        <div className="slab-strip">
          {films.map((film) => <Shot key={`${film.slug}-${film.date}`} film={film} mode={mode} />)}
        </div>
      </>
    )
  } else if (card === '04-tam-puan' && stats.fiveStarCount === 0) {
    const highlights = [...story.films]
      .filter((film) => (film.rating ?? 0) > 0)
      .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || a.title.localeCompare(b.title))
      .slice(0, 6)
    const averageLabel = stats.ratedCount > 0 && Number.isFinite(stats.average) ? stats.average.toFixed(2) : '—'
    body = (
      <>
        <div className="slab-lead">
          <p className="slab-kicker hi">{L.rating}</p>
          <p className="slab-h1">{averageLabel}</p>
          <h2 className="slab-h1">{stats.ratedCount ? L.average : L.noRating}</h2>
        </div>
        {(() => {
          const films = uniquePosters(highlights, 6)
          return (
            <div className="slab-grid slab-mosaic" style={mosaicStyle(films.length, 2)}>
              {films.map((film) => <Shot key={film.slug} film={film} mode={mode} />)}
            </div>
          )
        })()}
        <p className="slab-copy">{stats.ratedCount ? <>{L.ratedLine(stats.ratedCount)} <b className="hi">{L.noFives}</b></> : L.unratedYear}</p>
      </>
    )
  } else if (card === '04-tam-puan') {
    const averageLabel = Number.isFinite(stats.average) ? stats.average.toFixed(2) : '—'
    body = (
      <>
        <div className="slab-lead">
          <p className="slab-kicker hi">{L.perfect}</p>
          <p className="slab-huge"><CountUp value={stats.fiveStarCount} play={motionOn} /></p>
          <h2 className="slab-h1">{L.timesFive}</h2>
        </div>
        {(() => {
          const films = uniquePosters(story.fiveStars, 6)
          return (
            <div className="slab-grid slab-mosaic" style={mosaicStyle(films.length, 2)}>
              {films.map((film) => <Shot key={film.slug} film={film} mode={mode} />)}
            </div>
          )
        })()}
        <p className="slab-copy">{L.averageLine(stats.ratedCount, averageLabel)}</p>
      </>
    )
  } else if (card === '05-ritim') {
    const peak = Math.max(...story.months.map((month) => month.count), 1)
    const peakMonth = story.months.find((month) => month.count === story.peakMonth.count) ?? story.months[0]
    const quietMonth = story.months.find((month) => month.count === story.quietMonth.count) ?? story.months[0]
    body = (
      <>
        <p className="slab-kicker">{L.rhythm}</p>
        <h2 className="slab-h1">{L.month(peakMonth?.month ?? 1)}<br /><span className="hi">{story.peakMonth.count} {L.filmsWord(story.peakMonth.count)}</span></h2>
        <div className="slab-chart" aria-hidden="true">
          {story.months.map((month) => (
            <div key={month.month} className={`slab-col${month.count === peak && month.month === peakMonth?.month ? ' peak' : ''}`}>
              <em>{month.count}</em>
              <div className="slab-track"><b style={{ height: `${Math.max(8, Math.round((month.count / peak) * 100))}%` }} /></div>
              <span>{L.shortMonth(month.month)}</span>
            </div>
          ))}
        </div>
        <p className="slab-copy">
          {binge ? <><b>{bingeSentence(story, locale)?.replace(/\.$/, '')}.</b><br /></> : null}
          {L.quiet(L.month(quietMonth?.month ?? 1), story.quietMonth.count)}
        </p>
      </>
    )
  } else if (card === '06-incelemeler') {
    const top = reviews.topWord
    body = (
      <>
        <p className="slab-kicker hi">{L.reviews}</p>
        <p className="slab-huge"><CountUp value={reviews.count} play={motionOn} /></p>
        <p className="slab-copy">{L.reviewMeta(reviews.words.toLocaleString(locale), reviews.avgChars, reviews.turkishPct)}</p>
        <p className="slab-kicker">{L.topWord}</p>
        <p className="slab-huge hi">{top?.word ?? '—'}</p>
        <p className="slab-copy"><b>{top ? L.times(top.count) : L.noneYet}</b></p>
        <div className="slab-chips">
          {reviews.chips.map((chip) => <span key={chip.word}>{chip.word} {chip.count}</span>)}
        </div>
      </>
    )
  } else if (card === '07-cumlen') {
    const hero = story.quotes.hero
    body = (
      <>
        <p className="slab-kicker">{L.yourLine}</p>
        <blockquote className="slab-quote">“{hero?.text ?? L.noLine}”</blockquote>
        {hero ? (
          <div className="slab-qrow">
            <Shot film={hero.film} mode={mode} />
            <div>
              <p className="slab-tt">{filmCaption(hero.film)}</p>
              <p className="slab-stars">{formatDayMonth(hero.film.date, 'full', locale)}{hero.stars ? ` · ${hero.stars}` : ''}</p>
            </div>
          </div>
        ) : null}
        {story.quotes.more.map((quote) => <QuoteBlock key={quote.text} quote={quote} />)}
      </>
    )
  } else if (card === '08-oyuncu') {
    const actor = story.actor
    body = (
      <>
        <p className="slab-kicker hi2">{L.actor}</p>
        <h2 className="slab-h1">{actor?.name ?? '—'}</h2>
        {actor ? (
          <div className="slab-row">
            <p className="slab-huge hi2"><CountUp value={actor.count} play={motionOn} /></p>
            <p className="slab-copy">
              {L.filmWord}
              {actor.binge ? <><br /><b>{L.inAWeek(formatRange(actor.binge.start, actor.binge.end, locale))}</b></> : null}
            </p>
          </div>
        ) : <p className="slab-copy">{L.noCast}</p>}
        <div className="slab-strip">
          {(actor?.strip ?? []).map((film) => <Shot key={`${film.slug}-${film.date}`} film={film} mode={mode} />)}
        </div>
        <p className="slab-kicker hi2">{L.directors}</p>
        <div className="slab-copy">
          {story.directors.map((director) => (
            <p key={director.name} className="slab-copy"><b>{director.shortName} {director.count}</b> — {locale === 'en' && director.films.length > 0 ? formatRange(director.films[0].date, director.films[director.films.length - 1].date, 'en') : director.spanLabel}</p>
          ))}
        </div>
      </>
    )
  } else if (card === '09-zendaya') {
    const spot = story.spotlight
    body = (
      <>
        <p className="slab-kicker hi">{spot?.kicker ?? 'Bir isim'}</p>
        <p className="slab-huge"><CountUp value={spot?.films.length ?? 0} play={motionOn} /></p>
        <div className="slab-strip">
          {(spot?.films ?? []).map((film) => <Shot key={`${film.slug}-${film.date}`} film={film} mode={mode} />)}
        </div>
        <div className="slab-caps">
          {(spot?.films ?? []).map((film) => (
            <span key={`${film.slug}-cap`}>
              {formatDayMonth(film.date, 'short', locale)} · {film.displayTitle}{film.rewatch ? ` (${L.repeat})` : ''}
            </span>
          ))}
        </div>
        {spot?.quote ? <blockquote className="slab-quote">“{spot.quote}”</blockquote> : null}
        {spot?.credit ? <p className="slab-kicker">— {spot.credit}</p> : null}
      </>
    )
  } else if (card === '10-you-can-see-everything') {
    const echo = story.echo
    body = (
      <>
        <p className="slab-kicker hi">{echo?.kicker}</p>
        <div className="slab-row slab-echo">
          {echo?.film ? <Shot film={echo.film} mode={mode} /> : null}
          <h2 className="slab-h1">
            {echo?.lines.map((line, index) => (
              <span key={line} className={index === echo.lines.length - 1 ? 'hi' : undefined}>{line}<br /></span>
            ))}
          </h2>
        </div>
        <div className="slab-facts">
          <div><b><CountUp value={story.busiestDay.count} play={motionOn} /></b><span>{L.dayFilms} · {story.busiestDay.date ? formatDayMonth(story.busiestDay.date, 'full', locale) : story.busiestDay.label}</span></div>
          <div><b><CountUp value={stats.hours} play={motionOn} /></b><span>{L.hoursScreen}</span></div>
          <div><b><CountUp value={reviews.youtubeMentions} play={motionOn} /></b><span>{L.youtube}</span></div>
        </div>
        {echo?.quote ? <blockquote className="slab-quote">“{echo.quote}”</blockquote> : null}
        {echo?.credit ? <p className="slab-kicker">— {echo.credit}</p> : null}
      </>
    )
  } else if (card === '11-kulup') {
    const { club } = story
    const span = Math.max(club.scaleMax, club.count, 1)
    const place = (value: number) => Math.min(92, Math.max(4, 8 + (value / span) * 84))
    body = (
      <>
        {(() => {
          const films = uniquePosters(story.films, 9)
          return films.length > 0 ? (
            <div className="slab-wall slab-mosaic" style={mosaicStyle(films.length, 3)} aria-hidden="true">
              {films.map((film) => <Shot key={film.slug} film={film} mode={mode} />)}
            </div>
          ) : null
        })()}
        <p className="slab-kicker">{L.club}</p>
        <div className="slab-club-title">
          <p className="slab-huge">{club.label}</p>
          <h2 className="slab-h1">{L.clubTitle}</h2>
        </div>
        <div className="slab-meter" aria-hidden="true">
          <b style={{ width: `${place(club.count)}%` }} />
          <u style={{ left: `${place(club.count)}%` }}>{club.count}</u>
          {club.markers.map((mark) => (
            <i key={mark} style={{ left: `${place(mark)}%` }}><span>{mark}</span></i>
          ))}
        </div>
        <p className="slab-copy">
          {club.daysLeft > 0 ? (
            <>
              {club.next ? <><b>{L.clubNext(club.next, club.remaining)}</b><br /></> : null}
              {L.clubPace(club.daysLeft, club.remaining / club.daysLeft)}
            </>
          ) : <b>{L.clubDone(club.count, story.year)}</b>}
        </p>
      </>
    )
  } else {
    const word = reviews.topWord?.word ?? '—'
    body = (
      <>
        <p className="slab-kicker hi">{story.year} · @{story.username}</p>
        <div className="slab-sh">
          <div><b><CountUp value={stats.uniqueFilms} play={motionOn} /></b><span>{L.filmsWord(stats.uniqueFilms)}</span></div>
          <div><b><CountUp value={stats.hours} play={motionOn} /></b><span>{L.shareHours(stats.hours)}</span></div>
          <div><b><CountUp value={reviews.count} play={motionOn} /></b><span>{L.shareReviews(reviews.count)}</span></div>
          <div><b className="word hi">{word}</b><span>{L.shareWord}</span></div>
        </div>
        <div className="slab-strip">
          {story.sharePosters.map((film) => <Shot key={film.slug} film={film} mode={mode} />)}
        </div>
        {onShare ? <button type="button" className="slab-btn" onClick={onShare}>{L.shareLink}</button> : null}
        {onSave ? <button type="button" className="slab-btn ghost" onClick={onSave}>{L.saveCards}</button> : null}
      </>
    )
  }

  return (
    <div data-settled={settled ? 'true' : 'false'} style={{ width: '100%', height: '100%', opacity: motionOn && !settled ? undefined : 1 }}>
      <Shell story={story} card={card} side={side} frame="story" mode={mode} exportUnit={exportUnit} step={step} steps={steps} lang={locale}>
        <div className="slab-body">{body}</div>
      </Shell>
    </div>
  )
}
