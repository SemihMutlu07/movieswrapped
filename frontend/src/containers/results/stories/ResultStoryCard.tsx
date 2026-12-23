'use client'

import type { CSSProperties } from 'react'

import { BarList, EraCard, fitStyle, GenreCard, GuessCard, MomentPosters, MomentShell, PersonaCard, type MomentFrame, type MomentPoster } from '@/components/wrap-moments/moments'
import { genreName, languageName, useResultsCopy } from '@/containers/results/resultsCopy'
import type { PersonFilm, StatsData } from '@/containers/results/sections/types'
import { useOptionalI18n } from '@/i18n/I18nProvider'
import { getProfileUrl, getTmdbImageUrl } from '@/lib/analytics'
import { momentCopy, nameLang } from '@/lib/wrap-moments/moments'

import { averageOf, filmsOf, resultEra, resultGuess, resultMomentStats, resultOutliers, resultQuote, type ResultCard } from './resultsStory'

type FilmLike = { title: string, year?: number | string | null, poster_path?: string }

function toPosters(films: FilmLike[], limit: number): MomentPoster[] {
  const seen = new Set<string>()
  return films.flatMap((film) => {
    const src = getTmdbImageUrl(film.poster_path, 'w500')
    if (!src || seen.has(src)) return []
    seen.add(src)
    return [{ key: `${film.title}-${film.year ?? ''}`, src, title: film.title }]
  }).slice(0, limit)
}

type Person = { name: string, count: number, profile_path?: string, films?: PersonFilm[] }

export function ResultStoryCard({ card, stats, username, hours, days, range, frame, pick, onPick, onSkip }: {
  card: Exclude<ResultCard, 'share'>
  stats: StatsData
  username: string
  hours: number
  days: number
  range: string
  frame: MomentFrame
  pick: string | null
  onPick: (id: string) => void
  onSkip: () => void
}) {
  const locale = useOptionalI18n()?.locale ?? 'en'
  const c = useResultsCopy()
  const L = momentCopy(locale)
  const nf = (value: number) => value.toLocaleString(locale === 'tr' ? 'tr-TR' : 'en-US')
  const films = filmsOf(stats)
  const best = [...films].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
  const average = averageOf(stats)

  if (card === 'intro') {
    return (
      <MomentShell frame={frame} theme="ink" title={`@${username}`}>
        <p className="slab-kicker hi" lang="en">Movies Wrapped</p>
        <h2 className="slab-h1 wm-big" lang={nameLang(username)} style={fitStyle(username, 17)}>{username}</h2>
        <p className="slab-copy"><b className="hi">{c.films(stats.total_films)}</b><br />{range}</p>
        <MomentPosters posters={toPosters(best, 9)} />
        <p className="slab-kicker">{c.tapToStart}</p>
      </MomentShell>
    )
  }
  if (card === 'total') {
    return (
      <MomentShell frame={frame} theme="flame" title={c.films(stats.total_films)}>
        <p className="slab-huge" style={{ fontSize: `calc(${stats.total_films > 999 ? 32 : 42} * var(--u))` }}>{nf(stats.total_films)}</p>
        <h2 className="slab-h1">{c.filmsWord(stats.total_films)}</h2>
        {hours > 0 ? <p className="slab-copy wm-line">{c.hoursLine(hours, days)}</p> : null}
        <MomentPosters posters={toPosters(films, 12).slice(3, 12)} />
        <div className="slab-row3 wm-facts">
          {average != null ? <div><b>{average.toFixed(1)}★</b><span>{c.avgRating}</span></div> : null}
          {stats.total_countries ? <div><b>{nf(stats.total_countries)}</b><span>{c.countriesWord(stats.total_countries)}</span></div> : null}
          {stats.top_languages?.length > 1 ? <div><b>{stats.top_languages.length}{stats.top_languages.length >= 10 ? '+' : ''}</b><span>{c.languagesCount(stats.top_languages.length)}</span></div> : null}
        </div>
      </MomentShell>
    )
  }
  if (card === 'guess') {
    const guess = resultGuess(stats, username)
    if (!guess) return null
    return (
      <GuessCard
        frame={frame}
        question={L.askDirector}
        options={guess.options.map((person) => ({ id: person.name, label: person.name, name: true, image: getProfileUrl(person.profile_path) }))}
        answer={guess.answer}
        pick={pick}
        onPick={onPick}
        onSkip={onSkip}
      />
    )
  }
  if (card === 'directors' || card === 'actors') {
    const people: Person[] = (card === 'directors' ? stats.top_directors : stats.top_actors) ?? []
    const top = people[0]
    const photo = getProfileUrl(top.profile_path)
    const theirs = top.films ?? films.filter((film) => (card === 'directors' ? film.director === top.name : film.cast?.includes(top.name)))
    return (
      <MomentShell frame={frame} theme={card === 'directors' ? 'paper' : 'forest'} title={top.name}>
        <p className="slab-kicker">{card === 'directors' ? c.topDirector : c.topActor}</p>
        <div className="wm-person">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {photo ? <img src={photo} alt="" /> : null}
          <div>
            <h2 className="slab-h1" lang={nameLang(top.name)} style={fitStyle(top.name, 12.4, photo ? 74 : 128)}>{top.name}</h2>
            <p className="slab-huge hi wm-count">{nf(top.count)}</p>
            <p className="slab-copy">{c.filmsWord(top.count)}</p>
          </div>
        </div>
        <MomentPosters posters={toPosters(theirs, 6)} />
        <BarList bars={people.slice(0, 5)} />
      </MomentShell>
    )
  }
  if (card === 'genre') {
    const top = stats.top_genres[0]
    return (
      <GenreCard
        frame={frame}
        bars={stats.top_genres.map((genre) => ({ name: genreName(locale, genre.name), count: genre.count }))}
        total={stats.total_films}
        posters={toPosters(best.filter((film) => film.genres?.includes(top.name)), 6)}
      />
    )
  }
  if (card === 'era') {
    const era = resultEra(stats)
    if (!era) return null
    const end = (film: { title: string, year: number, poster_path?: string }) => ({ title: film.title, year: film.year, poster: getTmdbImageUrl(film.poster_path, 'w500') })
    return <EraCard frame={frame} median={era.median} wrappedYear={null} oldest={end(era.oldest)} newest={end(era.newest)} decades={era.decades} />
  }
  if (card === 'places') {
    const languages = stats.top_languages.map((item) => ({ name: languageName(locale, item.language), count: item.count }))
    const other = stats.top_languages.slice(1).map((item) => item.language)
    return (
      <MomentShell frame={frame} theme="cobalt" title={c.languagesTitle}>
        <p className="slab-kicker">{c.languagesSubtitle}</p>
        <p className="slab-huge hi">{languages.length}{languages.length >= 10 ? '+' : ''}</p>
        <h2 className="slab-h1">{c.languagesCount(languages.length)}</h2>
        {stats.total_countries ? <p className="slab-copy">{c.fromCountries(stats.total_countries)}</p> : null}
        <MomentPosters posters={toPosters(best.filter((film) => film.language && other.includes(film.language)), 3)} />
        <BarList bars={languages.slice(0, 7)} />
      </MomentShell>
    )
  }
  if (card === 'ratings') {
    const steps = ['0.5', '1.0', '1.5', '2.0', '2.5', '3.0', '3.5', '4.0', '4.5', '5.0'].map((key) => ({ label: key.replace('.0', ''), count: stats.rating_distribution[key] ?? stats.rating_distribution[key.replace('.0', '')] ?? 0 }))
    const max = Math.max(1, ...steps.map((step) => step.count))
    const common = steps.find((step) => step.count === max)
    return (
      <MomentShell frame={frame} theme="ink" title={c.ratingTitle}>
        <p className="slab-kicker hi">{c.ratingSubtitle}</p>
        <p className="slab-huge">{average?.toFixed(1)}</p>
        <h2 className="slab-h1">{c.averageWord}</h2>
        <p className="slab-copy">{c.mostGiven(common?.label ?? '')}</p>
        <div className="slab-chart wm-decades" aria-hidden="true">
          {steps.map((step) => (
            <div key={step.label} className={`slab-col${step === common ? ' peak' : ''}`}>
              <em>{step.count}</em>
              <div className="slab-track"><b style={{ height: `${Math.max(2, Math.round((step.count / max) * 100))}%` }} /></div>
              <span>{step.label}</span>
            </div>
          ))}
        </div>
      </MomentShell>
    )
  }
  if (card === 'outliers') {
    const { higher, lower, more } = resultOutliers(stats)
    return (
      <MomentShell frame={frame} theme="paper" title={c.outliersHeading}>
        <h2 className="slab-h1 wm-question">{c.outliersHeading}</h2>
        <div className="slab-pair wm-ends wm-versus">
          {([[c.youLoved, higher], [c.youDidnt, lower]] as const).map(([label, film]) => film ? (
            <div key={label}>
              <p className="slab-date wm-label">{label}</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {film.poster_path ? <img className="slab-poster" src={getTmdbImageUrl(film.poster_path, 'w500') ?? ''} alt={film.title} /> : null}
              <p className="slab-tt">{film.title}</p>
              <p className="slab-copy"><b className="hi">★ {film.mine}</b></p>
              <p className="slab-copy">{c.everyoneElse(film.theirs.toFixed(1))}</p>
            </div>
          ) : null)}
        </div>
        <p className="slab-copy wm-line">{c.outliersLine}</p>
        {more.length > 0 ? (
          <ol className="wm-more">
            {more.map((film) => <li key={film.title}><span>{film.title}</span><b className="hi">★ {film.mine}</b><em>★ {film.theirs.toFixed(1)}</em></li>)}
          </ol>
        ) : null}
      </MomentShell>
    )
  }
  if (card === 'rewatch') {
    const again = stats.rewatch_champions ?? []
    return (
      <MomentShell frame={frame} theme="flame" title={again[0].title}>
        <p className="slab-kicker">{c.rewatchKicker}</p>
        <p className="slab-huge hi">{again[0].watch_count}×</p>
        <h2 className="slab-h1 wm-question" lang={nameLang(again[0].title)}>{again[0].title}</h2>
        <MomentPosters posters={toPosters(again.map((film) => ({ ...film, year: film.year ?? undefined })), 4)} columns={2} />
        {again.length > 1 ? <BarList bars={again.slice(0, 4).map((film) => ({ name: film.title, count: film.watch_count }))} format={(count) => `${count}×`} /> : null}
      </MomentShell>
    )
  }
  if (card === 'reviews') {
    const reviews = stats.review_analysis
    if (!reviews) return null
    const word = reviews.word_frequency?.[0]
    const quote = resultQuote(stats)
    const cover = getTmdbImageUrl(quote?.poster_path, 'w500')
    return (
      <MomentShell frame={frame} theme="forest" title={c.reviewsTitle}>
        <p className="slab-kicker">{c.reviewsTitle}</p>
        <p className="slab-huge hi">{nf(reviews.reviews_with_text)}</p>
        <p className="slab-copy wm-line">{c.reviewWords(reviews.total_words_written)}</p>
        {word ? (
          <>
            <p className="slab-kicker">{c.favouriteWord}</p>
            <h2 className="slab-h1 wm-big" style={fitStyle(word.word, 22)}>{word.word}</h2>
            <div className="slab-chips wm-chips">{reviews.word_frequency.slice(1, 7).map((item) => <span key={item.word}>{item.word} {item.count}</span>)}</div>
          </>
        ) : null}
        {quote ? (
          <div className="wm-quote">
            <p className="slab-kicker">{c.mostLiked}</p>
            <div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {cover ? <img src={cover} alt="" /> : null}
              <blockquote>“{quote.text}”<em>{quote.title} · ♥ {quote.likes}</em></blockquote>
            </div>
          </div>
        ) : null}
      </MomentShell>
    )
  }
  if (card === 'scale') {
    const meter = stats.sinefil_meter
    if (!meter) return null
    const max = { geography: 25, temporal: 20, languages: 15, volume: 15, genres: 15, directors: 10 }
    return (
      <MomentShell frame={frame} theme="cobalt" title={c.scaleTitle}>
        <p className="slab-kicker">{c.scaleTitle}</p>
        <p className="slab-huge hi">{Math.round(meter.score)}<small className="wm-of">/100</small></p>
        {meter.description ? <p className="slab-copy wm-line">{c.scaleDescription(meter.description)}</p> : null}
        <div className="wm-meter" style={{ ['--at']: `${Math.max(2, Math.min(98, meter.score))}%` } as CSSProperties}>
          <i /><span>{c.mainstreamEnd}</span><span>{c.arthouse}</span>
        </div>
        {meter.breakdown ? (
          <ol className="wm-bars wm-axes">
            {(Object.keys(max) as (keyof typeof max)[]).map((axis) => (
              <li key={axis}>
                <span>{c.axes[axis]}</span>
                <i><b style={{ width: `${Math.max(3, (meter.breakdown![axis] / max[axis]) * 100)}%` }} /></i>
                <em>{Math.round(meter.breakdown![axis])}/{max[axis]}</em>
              </li>
            ))}
          </ol>
        ) : null}
      </MomentShell>
    )
  }
  return <PersonaCard frame={frame} username={username} stats={resultMomentStats(stats)} posters={toPosters(best, 4)} />
}
