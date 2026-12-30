import type { Locale } from '@/i18n/locales'
import { filmHasPoster, filmImageSrc } from '@/lib/story-lab/buildYearStory'
import type { StoryFilm } from '@/lib/story-lab/types'
import { decadesOf, medianOf, orderOptions, type MomentStats } from '@/lib/wrap-moments/moments'

import type { WrappedStory } from './fromYearPayload'
import { storyCopy } from './storyCopy'

export const MOMENT_IDS = ['18-tahmin', '19-tur', '20-donem', '21-karakter'] as const
export type MomentId = (typeof MOMENT_IDS)[number]

export function isMoment(id: string): id is MomentId {
  return (MOMENT_IDS as readonly string[]).includes(id)
}

/** One row per film, so a rewatch doesn't count twice. */
export function uniqueFilms(story: WrappedStory): StoryFilm[] {
  const seen = new Set<string>()
  return story.films.filter((film) => (seen.has(film.slug) ? false : Boolean(seen.add(film.slug))))
}

export function genreCounts(films: StoryFilm[]): { name: string, count: number }[] {
  const counts = new Map<string, number>()
  for (const film of films) for (const genre of new Set(film.genres)) counts.set(genre, (counts.get(genre) ?? 0) + 1)
  return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
}

export function yearMomentStats(story: WrappedStory): MomentStats {
  const films = uniqueFilms(story)
  const years = films.flatMap((film) => (film.year ? [film.year] : []))
  const director = story.directors[0]
  return {
    films: story.stats.uniqueFilms,
    logs: story.stats.logs,
    medianYear: years.length >= 8 ? medianOf(years) : null,
    newReleases: story.stats.releasesThisYear,
    rewatches: story.stats.rewatchesKnown === false ? 0 : story.stats.rewatches,
    busiestDay: story.busiestDay.count,
    streakDays: story.streak?.days ?? 0,
    topDirector: director ? { name: director.name, count: new Set(director.films.map((film) => film.slug)).size } : null,
    average: Number.isFinite(story.stats.average) ? story.stats.average : null,
    ratedCount: story.stats.ratedCount,
    reviews: story.reviews.count,
  }
}

export type YearGuess = { kind: 'month' | 'director', answer: string, options: string[] }

/** A question only this person can answer. None when the year has no clear winner. */
export function yearGuess(story: WrappedStory): YearGuess | null {
  const [first, second, third] = story.directors
  if (first && second && third && first.count >= 3 && first.count > second.count) {
    return { kind: 'director', answer: first.name, options: orderOptions([first.name, second.name, third.name], story.username) }
  }
  const months = story.months.filter((month) => month.count > 0).sort((a, b) => b.count - a.count)
  if (months.length >= 3 && months[0].count > months[1].count) {
    const top = months.slice(0, 3).map((month) => String(month.month))
    return { kind: 'month', answer: top[0], options: orderOptions(top, story.username) }
  }
  return null
}

export function guessLabel(guess: YearGuess, option: string, locale: Locale): string {
  return guess.kind === 'month' ? storyCopy(locale).month(Number(option)) : option
}

export function eraOf(story: WrappedStory) {
  const dated = uniqueFilms(story).filter((film): film is StoryFilm & { year: number } => Boolean(film.year))
  const median = dated.length >= 8 ? medianOf(dated.map((film) => film.year)) : null
  if (median == null) return null
  const sorted = [...dated].sort((a, b) => a.year - b.year || Number(filmHasPoster(b)) - Number(filmHasPoster(a)))
  const newestYear = sorted[sorted.length - 1].year
  const newest = sorted.find((film) => film.year === newestYear && film.slug !== sorted[0].slug)
  if (!newest || newest.year === sorted[0].year) return null
  const pick = (film: StoryFilm & { year: number }) => ({ title: film.displayTitle, year: film.year, poster: filmImageSrc(film) })
  return { median, oldest: pick(sorted[0]), newest: pick(newest), decades: decadesOf(dated.map((film) => film.year)) }
}
