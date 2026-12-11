'use client'

import { useReducedMotion } from 'framer-motion'
import { useEffect, useState, type ReactNode } from 'react'

import { bingeSentence, filmHasPoster } from '@/lib/story-lab/buildYearStory'
import { cardSummary } from '@/lib/story-lab/summaries'
import { filmCaption, formatDayMonth, numberPossessive, stars } from '@/lib/story-lab/turkish'
import type { StoryFilm, StoryQuote, YearStory } from '@/lib/story-lab/types'
import { CARD_IDS, CARD_LABELS, THEMES, type CardId, type VariantSide } from '@/lib/story-lab/variant'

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
  children: ReactNode
}) {
  const theme = THEMES[side.theme]
  const index = step ?? CARD_IDS.indexOf(card)
  const total = steps ?? CARD_IDS.length
  return (
    <article
      className="slab-card"
      lang="tr"
      data-card={card}
      data-frame={frame}
      data-scale={side.scale}
      data-layout={side.layout}
      data-poster={side.poster}
      data-motion={side.motion}
      data-export-root={mode === 'export' ? 'true' : undefined}
      aria-label={CARD_LABELS[card]}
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
}: {
  story: YearStory
  card: CardId
  side: VariantSide
  mode: ImageMode
  exportUnit?: number
  step?: number
  steps?: number
}) {
  const summary = cardSummary(story, card)
  const huge = summary.headline.length <= 8
  return (
    <Shell story={story} card={card} side={side} frame="wide" mode={mode} exportUnit={exportUnit} step={step} steps={steps}>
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

function FilmMeta({ film, dateStyle }: { film: StoryFilm, dateStyle: 'upper' | 'full' | 'short' }) {
  return (
    <>
      <p className="slab-date">{formatDayMonth(film.date, dateStyle)}</p>
      <p className="slab-tt">{film.displayTitle}</p>
      {stars(film.rating) ? <p className="slab-stars">{stars(film.rating)}</p> : null}
      {film.rewatch ? <p className="slab-kicker">tekrar</p> : null}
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
        <WideCard story={story} card={card} side={side} mode={mode} exportUnit={exportUnit} step={step} steps={steps} />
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
        <p className="slab-kicker hi">Movieswrapped · {story.year}</p>
        <h2 className="slab-h1">{story.possessiveName}<br />{story.yearPossessive}</h2>
        {stats.logs > 0 ? (
          <p className="slab-copy">Yılın, <b className="hi"><CountUp value={stats.logs} play={motionOn} /> kayıtta</b> sayıldı ve sıralandı.</p>
        ) : (
          <p className="slab-copy">Bu yıl günlüğe film düşmemiş.</p>
        )}
        <p className="slab-kicker">@{story.username} · dokun →</p>
      </>
    )
  } else if (card === '02-toplam') {
    body = (
      <>
        <p className="slab-kicker">Bu yıl izlediğin</p>
        <p className="slab-huge"><CountUp value={stats.uniqueFilms} play={motionOn} /></p>
        <h2 className="slab-h1">farklı film</h2>
        {stats.minutes > 0 ? (
          <p className="slab-copy">En az <b>{stats.hours} saat</b> ekran.<br />Yani <b>{stats.days} gün {stats.leftoverHours} saat</b> hiç kalkmadın.</p>
        ) : (
          <p className="slab-copy">Süre bu veride yok. Kayıtlar duruyor.</p>
        )}
        <div className="slab-row3">
          <div><b><CountUp value={stats.logs} play={motionOn} /></b><span>kayıt</span></div>
          {stats.rewatchesKnown === false ? null : (
            <div><b><CountUp value={stats.rewatches} play={motionOn} /></b><span>tekrar</span></div>
          )}
          <div><b><CountUp value={stats.releasesThisYear} play={motionOn} /></b><span>{story.year} yapımı</span></div>
        </div>
      </>
    )
  } else if (card === '03-ilk-son') {
    const first = story.firstWatch
    const last = story.lastWatch
    const showLast = Boolean(last && filmHasPoster(last) && !(first && last.slug === first.slug && last.date === first.date))
    body = (
      <>
        <p className="slab-kicker">İlk ve son</p>
        <h2 className="slab-h1">
          {first?.rating === 5 ? <>Yıla 5 yıldızla<br /><span className="hi">girdin.</span></> : <>İlk ve son<br /><span className="hi">filmin.</span></>}
        </h2>
        <div className="slab-pair">
          {first && filmHasPoster(first) ? <div><Shot film={first} mode={mode} /><FilmMeta film={first} dateStyle="upper" /></div> : null}
          {showLast && last ? <div><Shot film={last} mode={mode} /><FilmMeta film={last} dateStyle="upper" /></div> : null}
        </div>
      </>
    )
  } else if (card === '16-tekrar') {
    const films = story.rewatchFilms.filter((film) => filmHasPoster(film)).slice(0, 4)
    body = (
      <>
        <p className="slab-kicker">Tekrar</p>
        <p className="slab-huge"><CountUp value={story.rewatchFilms.length} play={motionOn} /></p>
        <h2 className="slab-h1">yeniden izleme</h2>
        <div className="slab-strip">
          {films.map((film) => <Shot key={`${film.slug}-${film.date}`} film={film} mode={mode} />)}
        </div>
      </>
    )
  } else if (card === '13-seri') {
    const streak = story.streak
    body = (
      <>
        <p className="slab-kicker">Seri</p>
        <p className="slab-huge"><CountUp value={streak?.days ?? 0} play={motionOn} /></p>
        <h2 className="slab-h1">gün üst üste</h2>
        <p className="slab-copy">{streak && streak.days > 1 ? <b>{streak.label}</b> : 'Bu yıl üst üste gün yok.'}</p>
        <div className="slab-strip">
          {(streak?.films ?? []).filter((film) => filmHasPoster(film)).map((film) => (
            <Shot key={`${film.slug}-${film.date}`} film={film} mode={mode} />
          ))}
        </div>
      </>
    )
  } else if (card === '14-en-uzun') {
    const film = story.longest
    body = (
      <>
        <p className="slab-kicker">En uzun</p>
        <p className="slab-huge"><CountUp value={film?.runtime ?? 0} play={motionOn} /></p>
        <h2 className="slab-h1">dakika</h2>
        {film && filmHasPoster(film) ? (
          <div className="slab-qrow">
            <Shot film={film} mode={mode} />
            <div>
              <p className="slab-tt">{film.displayTitle}</p>
              <p className="slab-date">{formatDayMonth(film.date, 'full')}</p>
            </div>
          </div>
        ) : <p className="slab-copy">Süre bu veride yok.</p>}
      </>
    )
  } else if (card === '15-kalpler') {
    const films = story.hearted.filter((film) => filmHasPoster(film)).slice(0, 4)
    body = (
      <>
        <p className="slab-kicker hi">Kalpler</p>
        {story.hearts == null ? (
          <p className="slab-copy">Bu günlükte kalp bilgisi yok.</p>
        ) : (
          <p className="slab-huge"><CountUp value={story.hearts} play={motionOn} /></p>
        )}
        <h2 className="slab-h1">{story.hearts == null ? <>kalp<br />yok</> : 'kalp'}</h2>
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
        <p className="slab-kicker hi">Puan</p>
        <p className="slab-h1">{averageLabel}</p>
        <h2 className="slab-h1">{stats.ratedCount ? 'ortalama' : 'puan yok'}</h2>
        <div className="slab-grid">
          {highlights.map((film) => <Shot key={`${film.slug}-${film.date}`} film={film} mode={mode} />)}
        </div>
        <p className="slab-copy">{stats.ratedCount ? <>{stats.ratedCount} puanlı film. <b className="hi">5 yıldız yok.</b></> : 'Bu yıl puanlanmamış.'}</p>
      </>
    )
  } else if (card === '04-tam-puan') {
    const averageLabel = Number.isFinite(stats.average) ? stats.average.toFixed(2) : '—'
    body = (
      <>
        <p className="slab-kicker hi">Tam puan</p>
        <p className="slab-huge"><CountUp value={stats.fiveStarCount} play={motionOn} /></p>
        <h2 className="slab-h1">kez 5 yıldız</h2>
        <div className="slab-grid">
          {story.fiveStars.map((film) => <Shot key={`${film.slug}-${film.date}`} film={film} mode={mode} />)}
        </div>
        <p className="slab-copy">{stats.ratedCount} puanlı filmde ortalaman <b className="hi">{averageLabel}</b>.</p>
      </>
    )
  } else if (card === '05-ritim') {
    const peak = Math.max(...story.months.map((month) => month.count), 1)
    body = (
      <>
        <p className="slab-kicker">Yılın ritmi</p>
        <h2 className="slab-h1">{story.peakMonth.name}<br /><span className="hi">{story.peakMonth.count} film</span></h2>
        <div className="slab-chart" aria-hidden="true">
          {story.months.map((month) => (
            <div key={month.month} className={`slab-col${month.count === peak && month.name === story.peakMonth.name ? ' peak' : ''}`}>
              <em>{month.count}</em>
              <div className="slab-track"><b style={{ height: `${Math.max(4, Math.round((month.count / peak) * 100))}%` }} /></div>
              <span>{month.letter}</span>
            </div>
          ))}
        </div>
        <p className="slab-copy">
          {binge ? <><b>{bingeSentence(story)?.replace(/\.$/, '')}.</b><br /></> : null}
          En sakin ay {story.quietMonth.name}: {story.quietMonth.count}.
        </p>
      </>
    )
  } else if (card === '06-incelemeler') {
    const top = reviews.topWord
    body = (
      <>
        <p className="slab-kicker hi">İncelemelerin</p>
        <p className="slab-huge"><CountUp value={reviews.count} play={motionOn} /></p>
        <p className="slab-copy">{reviews.words.toLocaleString('tr-TR')} kelime · ortalama {reviews.avgChars} karakter · %{reviews.turkishPct} Türkçe</p>
        <p className="slab-kicker">En çok yazdığın kelime</p>
        <p className="slab-huge hi">{top?.word ?? '—'}</p>
        <p className="slab-copy"><b>{top ? `${top.count} kez.` : 'Henüz yok.'}</b></p>
        <div className="slab-chips">
          {reviews.chips.map((chip) => <span key={chip.word}>{chip.word} {chip.count}</span>)}
        </div>
      </>
    )
  } else if (card === '07-cumlen') {
    const hero = story.quotes.hero
    body = (
      <>
        <p className="slab-kicker">Senin cümlen</p>
        <blockquote className="slab-quote">“{hero?.text ?? 'Bu yıl kısa bir cümle yok.'}”</blockquote>
        {hero ? (
          <div className="slab-qrow">
            <Shot film={hero.film} mode={mode} />
            <div>
              <p className="slab-tt">{filmCaption(hero.film)}</p>
              <p className="slab-stars">{hero.dateLabel}{hero.stars ? ` · ${hero.stars}` : ''}</p>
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
        <p className="slab-kicker hi2">En çok izlediğin oyuncu</p>
        <h2 className="slab-h1">{actor?.name ?? '—'}</h2>
        {actor ? (
          <div className="slab-row">
            <p className="slab-huge hi2"><CountUp value={actor.count} play={motionOn} /></p>
            <p className="slab-copy">
              film.
              {actor.binge ? <><br /><b>{numberPossessive(actor.binge.count)} tek haftada:</b><br />{actor.binge.rangeLabel}.</> : null}
            </p>
          </div>
        ) : <p className="slab-copy">Bu dışa aktarımda oyuncu listesi yok.</p>}
        <div className="slab-strip">
          {(actor?.strip ?? []).map((film) => <Shot key={`${film.slug}-${film.date}`} film={film} mode={mode} />)}
        </div>
        <p className="slab-kicker hi2">Yönetmenler</p>
        <div className="slab-copy">
          {story.directors.map((director) => (
            <p key={director.name} className="slab-copy"><b>{director.shortName} {director.count}</b> — {director.spanLabel}</p>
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
              {formatDayMonth(film.date, 'short')} · {film.displayTitle}{film.rewatch ? ' (tekrar)' : ''}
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
          <div><b><CountUp value={story.busiestDay.count} play={motionOn} /></b><span>film tek günde · {story.busiestDay.label}</span></div>
          <div><b><CountUp value={stats.hours} play={motionOn} /></b><span>saat ekran</span></div>
          <div><b><CountUp value={reviews.youtubeMentions} play={motionOn} /></b><span>incelemede youtube linki</span></div>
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
        <p className="slab-kicker">Kulübün</p>
        <p className="slab-huge">{club.label}</p>
        <h2 className="slab-h1">kulübü</h2>
        <div className="slab-meter" aria-hidden="true">
          <b style={{ width: `${place(club.count)}%` }} />
          <u style={{ left: `${place(club.count)}%` }}>{club.count}</u>
          {club.markers.map((mark) => (
            <i key={mark} style={{ left: `${place(mark)}%` }}><span>{mark}</span></i>
          ))}
        </div>
        <p className="slab-copy">
          {club.next ? <><b>{club.next} kulübüne {club.remaining} film</b> kaldı.<br /></> : null}
          31 Aralık’a {club.daysLeft} gün var. Günde {club.perDay} film.
        </p>
      </>
    )
  } else {
    const word = reviews.topWord?.word ?? '—'
    body = (
      <>
        <p className="slab-kicker hi">{story.year} · @{story.username}</p>
        <div className="slab-sh">
          <div><b><CountUp value={stats.uniqueFilms} play={motionOn} /></b><span>film</span></div>
          <div><b><CountUp value={stats.hours} play={motionOn} /></b><span>saat</span></div>
          <div><b><CountUp value={reviews.count} play={motionOn} /></b><span>inceleme</span></div>
          <div><b className="word hi">{word}</b><span>en sevdiğin kelime</span></div>
        </div>
        <div className="slab-strip">
          {story.sharePosters.map((film) => <Shot key={film.slug} film={film} mode={mode} />)}
        </div>
        {onShare ? <button type="button" className="slab-btn" onClick={onShare}>Hikâyeyi paylaş</button> : null}
        {onSave ? <button type="button" className="slab-btn ghost" onClick={onSave}>Tüm kartları kaydet</button> : null}
      </>
    )
  }

  return (
    <div data-settled={settled ? 'true' : 'false'} style={{ width: '100%', height: '100%', opacity: motionOn && !settled ? undefined : 1 }}>
      <Shell story={story} card={card} side={side} frame="story" mode={mode} exportUnit={exportUnit} step={step} steps={steps}>
        <div className="slab-body">{body}</div>
      </Shell>
    </div>
  )
}
