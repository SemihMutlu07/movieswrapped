import type { StoryFilm } from '@/lib/story-lab/types'
import type { WrappedStory } from '@/lib/story-year/fromYearPayload'
import { uniqueFilms } from '@/lib/story-year/yearMoments'

export type CreditRank = {
  name: string
  films: StoryFilm[]
  count: number
  best: StoryFilm | null
}

/**
 * Total hours from movie runtimes, rounded to one decimal.
 * Counts unique diary films so a rewatch does not double the runtime.
 * Missing or non-positive runtimes add zero.
 */
export function hoursWatched(story: WrappedStory): number {
  const minutes = uniqueFilms(story).reduce((sum, film) => {
    const runtime = film.runtime ?? 0
    return runtime > 0 ? sum + runtime : sum
  }, 0)
  return Math.round((minutes / 60) * 10) / 10
}

/** Mean rating over rated unique films, to two decimals. Null when nothing is rated. */
export function averageRating(story: WrappedStory): number | null {
  const ratings = uniqueFilms(story)
    .map((film) => film.rating)
    .filter((rating): rating is number => rating != null && rating > 0)
  if (ratings.length === 0) return null
  const mean = ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length
  return Number(mean.toFixed(2))
}

/** Highest rated film; tie goes to the most recent watch date, then the first found. */
function bestOf(films: StoryFilm[]): StoryFilm | null {
  let best: StoryFilm | null = null
  let bestRating = 0
  for (const film of films) {
    const rating = film.rating ?? 0
    if (rating <= 0) continue
    if (rating > bestRating || (rating === bestRating && best && film.date > best.date)) {
      best = film
      bestRating = rating
    }
  }
  return best
}

function creditRanks(films: StoryFilm[], field: 'cast' | 'directors'): CreditRank[] {
  const groups = new Map<string, { name: string, films: StoryFilm[], seen: Set<string> }>()
  for (const film of films) {
    const names = new Set((film[field] ?? []).map((name) => name.trim()).filter(Boolean))
    for (const name of names) {
      const key = name.toLocaleLowerCase('tr-TR')
      const group = groups.get(key) ?? { name, films: [], seen: new Set<string>() }
      if (!group.seen.has(film.slug)) {
        group.seen.add(film.slug)
        group.films.push(film)
      }
      groups.set(key, group)
    }
  }
  return [...groups.values()]
    .map((group) => ({
      name: group.name,
      films: group.films,
      count: group.films.length,
      best: bestOf(group.films),
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'tr'))
}

/** Directors ranked by unique diary films desc, then name. */
export function topDirectors(story: WrappedStory, limit = 5): CreditRank[] {
  return creditRanks(uniqueFilms(story), 'directors').slice(0, Math.max(0, limit))
}

/** Actors ranked by unique diary films desc, then name. */
export function topActors(story: WrappedStory, limit = 5): CreditRank[] {
  return creditRanks(uniqueFilms(story), 'cast').slice(0, Math.max(0, limit))
}
