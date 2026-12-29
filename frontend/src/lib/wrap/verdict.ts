import { filmHasPoster } from '@/lib/story-lab/buildYearStory'
import type { StoryFilm } from '@/lib/story-lab/types'
import type { WrappedStory } from '@/lib/story-year/fromYearPayload'

export type VerdictPair = { winner: StoryFilm, loser: StoryFilm }

const SHORT_RUNTIME = 40

/** One row per film: the latest rated watch with a poster wins. */
function latestRated(story: Pick<WrappedStory, 'films'>): StoryFilm[] {
  const byFilm = new Map<string, { film: StoryFilm, at: number, index: number }>()
  story.films.forEach((film, index) => {
    if (film.rating == null || film.rating <= 0) return
    if (!filmHasPoster(film)) return
    const key = film.slug || `${film.title}|${film.year ?? ''}`
    const at = Date.parse(film.date) || 0
    const prev = byFilm.get(key)
    if (!prev || at > prev.at || (at === prev.at && index > prev.index)) {
      byFilm.set(key, { film, at, index })
    }
  })
  return [...byFilm.values()].map((entry) => entry.film)
}

function olderFirst(year: number | null): number {
  return year == null ? Number.POSITIVE_INFINITY : year
}

function slugCompare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

/** Lower rating is a better loser; then the older known year; then the slug. */
function compareLoser(a: StoryFilm, b: StoryFilm): number {
  const rating = (a.rating ?? 0) - (b.rating ?? 0)
  if (rating !== 0) return rating
  const year = olderFirst(a.year) - olderFirst(b.year)
  if (year !== 0) return year
  return slugCompare(a.slug, b.slug)
}

function comparePair(a: VerdictPair, b: VerdictPair): number {
  const gapA = (a.winner.rating ?? 0) - (a.loser.rating ?? 0)
  const gapB = (b.winner.rating ?? 0) - (b.loser.rating ?? 0)
  if (gapA !== gapB) return gapB - gapA
  const yearA = olderFirst(a.loser.year)
  const yearB = olderFirst(b.loser.year)
  if (yearA !== yearB) return yearA - yearB
  const winA = a.winner.rating ?? 0
  const winB = b.winner.rating ?? 0
  if (winA !== winB) return winB - winA
  const winSlug = slugCompare(a.winner.slug, b.winner.slug)
  if (winSlug !== 0) return winSlug
  return slugCompare(a.loser.slug, b.loser.slug)
}

/** Keep the two best losers with distinct slugs so a slug collision always falls through. */
function offerBest(best: StoryFilm[], film: StoryFilm): void {
  const same = best.findIndex((item) => item.slug === film.slug)
  if (same >= 0) {
    if (compareLoser(film, best[same]) < 0) best[same] = film
  } else {
    best.push(film)
  }
  best.sort(compareLoser)
  if (best.length > 2) best.pop()
}

/**
 * The film this person rated 4.5+ that clearly beat a film they rated two
 * stars lower. Latest rating per film; both need a poster; a short never
 * beats a feature when runtime says so. The same story always gives the
 * same pair: widest gap first, then the older known loser, then higher
 * winner rating, then stable slugs. Linear in the number of films.
 */
export function verdictPair(story: Pick<WrappedStory, 'films'>): VerdictPair | null {
  const films = latestRated(story)
  const winners: StoryFilm[] = []
  const bestOverall: StoryFilm[] = []
  const bestForShort: StoryFilm[] = []
  for (const film of films) {
    if ((film.rating ?? 0) >= 4.5) winners.push(film)
    offerBest(bestOverall, film)
    if (film.runtime == null || film.runtime < SHORT_RUNTIME) offerBest(bestForShort, film)
  }
  let best: VerdictPair | null = null
  for (const winner of winners) {
    const wr = winner.rating ?? 0
    const isShort = winner.runtime != null && winner.runtime < SHORT_RUNTIME
    const losers = isShort ? bestForShort : bestOverall
    for (const loser of losers) {
      if (winner.slug === loser.slug) continue
      const lr = loser.rating ?? 0
      if (wr - lr < 2) continue
      if (isShort && loser.runtime != null && loser.runtime >= SHORT_RUNTIME) continue
      const candidate: VerdictPair = { winner, loser }
      if (!best || comparePair(candidate, best) < 0) best = candidate
    }
  }
  return best
}
