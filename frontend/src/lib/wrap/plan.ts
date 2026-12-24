import { filmHasPoster } from '@/lib/story-lab/buildYearStory'
import type { StoryFilm } from '@/lib/story-lab/types'
import { FILM_TWIN_CARD_ID } from '@/lib/story-year/filmTwin'
import type { WrappedStory } from '@/lib/story-year/fromYearPayload'
import { isStatusOnly, type StoryNotice } from '@/lib/story-year/wrapStatus'
import { eraOf, genreCounts, uniqueFilms, yearGuess } from '@/lib/story-year/yearMoments'

export type WrapCardId =
  | '00-durum'
  | '01-intro'
  | '22-yuzde'
  | '02-toplam'
  | '23-saat'
  | '24-tek'
  | '04-tam-puan'
  | '08-oyuncu'
  | '26-yonetmen'
  | '27-sevdigin'
  | '28-sevmedigin'
  | '20-donem'
  | '25-ortak'
  | '03-ilk-son'
  | '18-tahmin'
  | '13-seri'
  | '05-ritim'
  | '14-en-uzun'
  | '15-kalpler'
  | '19-tur'
  | '06-incelemeler'
  | '07-cumlen'
  | '09-zendaya'
  | typeof FILM_TWIN_CARD_ID
  | '21-karakter'
  | '12-paylas'

export const WRAP_CARD_IDS: WrapCardId[] = [
  '00-durum',
  '01-intro',
  '22-yuzde',
  '02-toplam',
  '23-saat',
  '24-tek',
  '04-tam-puan',
  '08-oyuncu',
  '26-yonetmen',
  '27-sevdigin',
  '28-sevmedigin',
  '20-donem',
  '25-ortak',
  '03-ilk-son',
  '18-tahmin',
  '13-seri',
  '05-ritim',
  '14-en-uzun',
  '15-kalpler',
  '19-tur',
  '06-incelemeler',
  '07-cumlen',
  '09-zendaya',
  FILM_TWIN_CARD_ID,
  '21-karakter',
  '12-paylas',
]

export type WrapCardState = 'shown' | 'fallback'
export type WrapPlanItem = { id: WrapCardId, state: WrapCardState }

/** The story arc: our cards first, then the rest of the live wrap, the guess before its answer. */
const ARC: WrapCardId[] = [
  '01-intro',
  '22-yuzde',
  '02-toplam',
  '23-saat',
  '24-tek',
  '04-tam-puan',
  '08-oyuncu',
  '26-yonetmen',
  '27-sevdigin',
  '28-sevmedigin',
  '20-donem',
  '25-ortak',
  '03-ilk-son',
  '13-seri',
  '05-ritim',
  '14-en-uzun',
  '15-kalpler',
  '19-tur',
  '06-incelemeler',
  '07-cumlen',
  '09-zendaya',
  FILM_TWIN_CARD_ID,
  '21-karakter',
  '12-paylas',
]

/** Under this many logs the story is short: no crowd cards that need volume. */
export const SHORT_STORY_LOGS = 10

export function isShortStory(story: WrappedStory): boolean {
  return story.stats.logs < SHORT_STORY_LOGS
}

function bookends(story: WrappedStory): [StoryFilm, StoryFilm] | null {
  const first = story.firstWatch
  const last = story.lastWatch
  if (!first || !last || !filmHasPoster(first) || !filmHasPoster(last)) return null
  if (first.slug === last.slug && first.date === last.date) return null
  return [first, last]
}

/** The film a `loved`, `missed` or `only` slug points at. */
export function filmBySlug(story: WrappedStory, slug: string): StoryFilm | null {
  return story.films.find((film) => film.slug === slug) ?? null
}

export function filmsBySlugs(story: WrappedStory, slugs: string[], limit: number, postersOnly = true): StoryFilm[] {
  const seen = new Set<string>()
  const out: StoryFilm[] = []
  for (const slug of slugs) {
    const film = filmBySlug(story, slug)
    if (!film || seen.has(film.slug)) continue
    if (postersOnly && !filmHasPoster(film)) continue
    seen.add(film.slug)
    out.push(film)
    if (out.length >= limit) break
  }
  return out
}

/** Five-star films with posters, best first: the ones the share card and the five-star card show. */
export function fiveStarFilms(story: WrappedStory, limit = 12): StoryFilm[] {
  const seen = new Set<string>()
  const out: StoryFilm[] = []
  const pool = [...story.fiveStars, ...story.films]
  for (const film of pool) {
    if (film.rating !== 5 || !filmHasPoster(film) || seen.has(film.slug)) continue
    seen.add(film.slug)
    out.push(film)
    if (out.length >= limit) break
  }
  return out
}

/** The person's films, best rated first: the grid under an actor or director portrait. */
export function personFilms(films: StoryFilm[], limit = 8): StoryFilm[] {
  const seen = new Set<string>()
  return [...films]
    .filter((film) => {
      if (!filmHasPoster(film) || seen.has(film.slug)) return false
      seen.add(film.slug)
      return true
    })
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || a.date.localeCompare(b.date))
    .slice(0, limit)
}

export function bestRating(films: StoryFilm[]): number {
  return films.reduce((best, film) => Math.max(best, film.rating ?? 0), 0)
}

function states(story: WrappedStory): Record<WrapCardId, WrapCardState | 'hidden'> {
  const compare = story.compare
  const logs = story.stats.logs
  const films = uniqueFilms(story)
  const short = isShortStory(story)
  const fiveStars = fiveStarFilms(story, 12)
  const ears = eraOf(story)
  const ends = bookends(story)
  const genres = genreCounts(films)
  const guess = yearGuess(story)
  const actor = story.actor
  const director = story.directors[0] ?? null
  const revealed = guess?.kind === 'director' ? Boolean(director) : (story.months.filter((month) => month.count > 0).length >= 3)
  return {
    '00-durum': story.notice ? 'shown' : 'hidden',
    '01-intro': logs > 0 ? 'shown' : 'hidden',
    '22-yuzde': compare && logs > 0 ? 'shown' : 'hidden',
    '02-toplam': logs > 0 ? 'shown' : 'hidden',
    '23-saat': story.stats.minutes > 0 && story.stats.hours > 0 ? 'shown' : 'hidden',
    '24-tek': compare && compare.only.length > 0 && !short ? 'shown' : 'hidden',
    '04-tam-puan': fiveStars.length > 0 ? 'shown' : 'hidden',
    '08-oyuncu': actor ? 'shown' : 'hidden',
    '26-yonetmen': director ? 'shown' : 'hidden',
    '27-sevdigin': compare?.loved && !short ? 'shown' : 'hidden',
    '28-sevmedigin': compare?.missed && !short ? 'shown' : 'hidden',
    '20-donem': ears && films.length >= 5 ? 'shown' : 'hidden',
    '25-ortak': compare?.shared && !short ? 'shown' : 'hidden',
    '03-ilk-son': ends && logs >= 2 ? 'shown' : 'hidden',
    '18-tahmin': guess && revealed ? 'shown' : 'hidden',
    '13-seri': story.streak && story.streak.days >= 2 ? 'shown' : 'hidden',
    '05-ritim': story.months.filter((month) => month.count > 0).length >= 3 && story.peakMonth.count > 0 ? 'shown' : 'hidden',
    '14-en-uzun': story.longest && filmHasPoster(story.longest) ? 'shown' : 'hidden',
    '15-kalpler': story.hearts != null ? 'shown' : 'hidden',
    '19-tur': (genres[0]?.count ?? 0) >= 5 ? 'shown' : 'hidden',
    '06-incelemeler': story.reviews.count > 0 ? (story.reviews.topWord ? 'shown' : 'fallback') : 'hidden',
    '07-cumlen': story.quotes.hero ? 'shown' : 'hidden',
    '09-zendaya': story.spotlight && story.spotlight.films.length >= 3 ? 'shown' : 'hidden',
    [FILM_TWIN_CARD_ID]: story.filmTwin ? 'shown' : 'hidden',
    '21-karakter': films.length >= 8 ? 'shown' : 'hidden',
    '12-paylas': logs > 0 ? 'shown' : 'hidden',
  }
}

/** Every card the deck shows, in order. The status card stands alone when there is no story. */
export function wrapPlan(story: WrappedStory): WrapPlanItem[] {
  const presence = states(story)
  if (isStatusOnly(story.status)) {
    return presence['00-durum'] === 'hidden' ? [] : [{ id: '00-durum', state: 'shown' }]
  }
  const guess = yearGuess(story)
  const reveal: WrapCardId = guess?.kind === 'director' ? '26-yonetmen' : '05-ritim'
  const list: WrapCardId[] = ['00-durum', ...ARC]
  if (presence['18-tahmin'] !== 'hidden') {
    const at = list.indexOf(reveal)
    list.splice(at < 0 ? list.length - 1 : at, 0, '18-tahmin')
  }
  return list.flatMap((id) => {
    const state = presence[id]
    return state === 'hidden' ? [] : [{ id, state }]
  })
}

export function notice(story: WrappedStory): StoryNotice | null {
  return story.notice
}

export const GUESS_CARD_ID: WrapCardId = '18-tahmin'
export const SHARE_CARD_ID: WrapCardId = '12-paylas'
export const STATUS_CARD_ID: WrapCardId = '00-durum'
