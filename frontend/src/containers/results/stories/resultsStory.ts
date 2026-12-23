import type { StatsData } from '@/containers/results/sections/types'
import { genreName, languageName, resultsCopy } from '@/containers/results/resultsCopy'
import type { Locale } from '@/i18n/locales'
import { designPosterSrc } from '@/lib/share-designs'
import type { DesignData } from '@/lib/share-designs/draw'
import { decadesOf, medianOf, momentCopy, orderOptions, personaFor, type MomentStats } from '@/lib/wrap-moments/moments'

export const RESULT_CARDS = ['intro', 'total', 'guess', 'directors', 'actors', 'genre', 'era', 'places', 'ratings', 'outliers', 'rewatch', 'reviews', 'scale', 'persona', 'share'] as const
export type ResultCard = (typeof RESULT_CARDS)[number]

type Film = NonNullable<StatsData['all_films']>[number]

function yearOf(film: { year?: number | string | null }): number | null {
  const year = Number(film.year)
  return Number.isFinite(year) && year > 1880 ? year : null
}

export function filmsOf(stats: StatsData): Film[] {
  return stats.all_films ?? []
}

export function averageOf(stats: StatsData): number | null {
  return stats.average_rating != null && stats.average_rating > 0 ? stats.average_rating : null
}

export function resultMomentStats(stats: StatsData): MomentStats {
  const films = Math.max(stats.total_films || 0, filmsOf(stats).length)
  const years = filmsOf(stats).flatMap((film) => yearOf(film) ?? [])
  const rewatches = (stats.rewatch_champions ?? []).reduce((sum, film) => sum + Math.max(0, film.watch_count - 1), 0)
  const day = stats.story_analytics?.most_active_day
  const director = stats.top_directors?.[0]
  const rated = stats.total_rated_films ?? filmsOf(stats).filter((film) => film.rating != null).length
  return {
    films,
    logs: films + rewatches,
    medianYear: years.length >= 8 ? medianOf(years) : null,
    newReleases: null,
    rewatches,
    busiestDay: typeof day === 'object' ? day?.films ?? 0 : 0,
    streakDays: 0,
    topDirector: director ? { name: director.name, count: director.count } : null,
    average: averageOf(stats),
    ratedCount: rated,
    reviews: stats.review_analysis?.reviews_with_text ?? stats.review_analysis?.total_reviews ?? 0,
  }
}

export function resultGuess(stats: StatsData, seed: string) {
  const top = (stats.top_directors ?? []).slice(0, 3)
  if (top.length < 3 || top[0].count < 3 || top[0].count === top[1].count) return null
  return { answer: top[0].name, options: orderOptions(top, seed) }
}

export function resultEra(stats: StatsData) {
  const dated = filmsOf(stats).flatMap((film) => { const year = yearOf(film); return year ? [{ title: film.title, year, poster_path: film.poster_path }] : [] })
  if (dated.length < 8) return null
  const sorted = [...dated].sort((a, b) => a.year - b.year || Number(Boolean(b.poster_path)) - Number(Boolean(a.poster_path)))
  const newestYear = sorted[sorted.length - 1].year
  if (newestYear === sorted[0].year) return null
  return {
    median: medianOf(dated.map((film) => film.year)) ?? newestYear,
    oldest: sorted[0],
    newest: sorted.find((film) => film.year === newestYear) ?? sorted[sorted.length - 1],
    decades: decadesOf(dated.map((film) => film.year)),
  }
}

/** The film you loved more than everyone, and the one you loved less. */
export function resultOutliers(stats: StatsData) {
  const gaps = (stats.rated_films ?? []).flatMap((film) => {
    const mine = film.your_rating ?? film.rating
    const theirs = film.community_rating
    // Under 0.5 means TMDB has no real votes, not that everyone hated it.
    return mine != null && theirs != null && theirs >= 0.5 ? [{ title: film.title, year: film.year, poster_path: film.poster_path, mine, theirs, gap: mine - theirs }] : []
  }).sort((a, b) => b.gap - a.gap)
  const higher = gaps[0]
  const lower = gaps[gaps.length - 1]
  const shown = [higher, lower]
  const more = [...gaps].filter((film) => !shown.includes(film) && Math.abs(film.gap) >= 0.7).sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap)).slice(0, 4)
  return { more, higher: higher && higher.gap >= 0.7 ? higher : null, lower: lower && lower !== higher && lower.gap <= -0.7 ? lower : null }
}

/** A liked review that reads as a sentence. Links, one-word jokes and keyboard mashing stay in the list. */
export function resultQuote(stats: StatsData) {
  for (const review of stats.review_analysis?.top_liked_reviews ?? []) {
    const text = (review.text_preview ?? '').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim()
    const words = text.split(' ')
    if (review.like_count < 1 || words.length < 4 || words.some((word) => word.length > 22)) continue
    return { title: review.title, likes: review.like_count, poster_path: review.poster_path, text: text.length > 150 ? `${text.slice(0, 150).replace(/\s+\S*$/, '')}…` : text }
  }
  return null
}

/** Only cards the export can fill. The first and the last are always there. */
export function resultCards(stats: StatsData, seed: string): ResultCard[] {
  const outliers = resultOutliers(stats)
  const has: Record<ResultCard, boolean> = {
    intro: true,
    total: stats.total_films > 0,
    guess: resultGuess(stats, seed) != null,
    directors: (stats.top_directors?.[0]?.count ?? 0) >= 2,
    actors: (stats.top_actors?.[0]?.count ?? 0) >= 2,
    genre: (stats.top_genres?.[0]?.count ?? 0) >= 3,
    era: resultEra(stats) != null,
    places: (stats.top_languages?.length ?? 0) >= 2,
    ratings: averageOf(stats) != null && Object.values(stats.rating_distribution ?? {}).some((count) => count > 0),
    outliers: Boolean(outliers.higher || outliers.lower),
    rewatch: (stats.rewatch_champions?.length ?? 0) > 0,
    reviews: (stats.review_analysis?.reviews_with_text ?? 0) > 0,
    scale: stats.sinefil_meter?.score != null,
    persona: stats.total_films >= 8,
    share: true,
  }
  return RESULT_CARDS.filter((card) => has[card])
}

export function resultDesignData(stats: StatsData, username: string, hours: number, period: string, locale: Locale): DesignData {
  const c = resultsCopy(locale)
  const films = filmsOf(stats).map((film, index) => ({
    key: `${film.title}-${film.year ?? ''}-${index}`,
    title: film.title,
    date: '',
    rating: film.rating ?? null,
    src: film.poster_path ? designPosterSrc({ posterPath: film.poster_path, posterUrl: null }) : null,
  }))
  const director = stats.top_directors?.[0]
  const actor = stats.top_actors?.[0]
  const genre = stats.top_genres?.[0]
  const language = stats.top_languages?.[0]
  return {
    username,
    year: new Date().getFullYear(),
    period,
    logs: films,
    films,
    hours,
    average: averageOf(stats),
    streak: null,
    summary: {
      persona: momentCopy(locale).personas[personaFor(resultMomentStats(stats))].name,
      facts: [
        ...(director ? [{ label: c.director, value: director.name }] : []),
        ...(actor ? [{ label: c.actor, value: actor.name }] : []),
        ...(genre ? [{ label: c.topGenre, value: genreName(locale, genre.name) }] : []),
        ...(language ? [{ label: c.language, value: languageName(locale, language.language) }] : []),
      ],
    },
  }
}
