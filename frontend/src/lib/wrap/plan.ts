import { filmHasPoster } from '@/lib/story-lab/buildYearStory'
import type { StoryFilm } from '@/lib/story-lab/types'
import { FILM_TWIN_CARD_ID } from '@/lib/story-year/filmTwin'
import type { WrappedStory } from '@/lib/story-year/fromYearPayload'
import { isStatusOnly, type StoryNotice } from '@/lib/story-year/wrapStatus'
import { eraOf, genreCounts, uniqueFilms, yearGuess } from '@/lib/story-year/yearMoments'

import type { Lead } from './orbs'
import { verdictPair } from './verdict'

export type WrapCardId =
  | '00-durum'
  | '01-intro'
  | '22-yuzde'
  | '02-toplam'
  | '29-kulup'
  | '23-saat'
  | '24-tek'
  | '04-tam-puan'
  | '32-karar'
  | '08-oyuncu'
  | '26-yonetmen'
  | '27-sevdigin'
  | '28-sevmedigin'
  | '20-donem'
  | '25-ortak'
  | '03-ilk-son'
  | '18-tahmin'
  | '13-seri'
  | '30-gunler'
  | '05-ritim'
  | '14-en-uzun'
  | '15-kalpler'
  | '19-tur'
  | '06-incelemeler'
  | '07-cumlen'
  | '09-zendaya'
  | typeof FILM_TWIN_CARD_ID
  | '21-karakter'
  | '31-tac'
  | '12-paylas'

export const WRAP_CARD_IDS: WrapCardId[] = [
  '00-durum',
  '01-intro',
  '22-yuzde',
  '02-toplam',
  '29-kulup',
  '23-saat',
  '24-tek',
  '04-tam-puan',
  '32-karar',
  '08-oyuncu',
  '26-yonetmen',
  '27-sevdigin',
  '28-sevmedigin',
  '20-donem',
  '25-ortak',
  '03-ilk-son',
  '18-tahmin',
  '13-seri',
  '30-gunler',
  '05-ritim',
  '14-en-uzun',
  '15-kalpler',
  '19-tur',
  '06-incelemeler',
  '07-cumlen',
  '09-zendaya',
  FILM_TWIN_CARD_ID,
  '21-karakter',
  '31-tac',
  '12-paylas',
]

export type WrapCardState = 'shown' | 'fallback'
export type WrapPlanItem = { id: WrapCardId, state: WrapCardState }

/** The story arc: our cards first, then the rest of the live wrap, the guess before its answer.
 * Cards cut in #304 stay out: percentile, only you saw, and likes. */
const ARC: WrapCardId[] = [
  '01-intro',
  '02-toplam',
  '23-saat',
  '04-tam-puan',
  '32-karar',
  '08-oyuncu',
  '26-yonetmen',
  '27-sevdigin',
  '28-sevmedigin',
  '20-donem',
  '25-ortak',
  '03-ilk-son',
  '13-seri',
  '30-gunler',
  '05-ritim',
  '14-en-uzun',
  '19-tur',
  '06-incelemeler',
  '07-cumlen',
  '09-zendaya',
  FILM_TWIN_CARD_ID,
  '21-karakter',
  '31-tac',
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

export function uniqueSlugCount(films: StoryFilm[]): number {
  return new Set(films.map((film) => film.slug)).size
}

/** Unique films that got five stars, whether or not they have a poster. */
export function fiveStarUniqueCount(story: WrappedStory): number {
  return uniqueSlugCount(story.films.filter((film) => film.rating === 5))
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

/** The clubs, biggest first. Under fifty films there is no club, and no club card. */
const CLUBS = [200, 100, 50] as const
export type Club = { size: (typeof CLUBS)[number], color: Lead, next: number | null }

export function clubOf(count: number): Club | null {
  const at = CLUBS.findIndex((size) => count >= size)
  if (at < 0) return null
  return { size: CLUBS[at], color: (['orange', 'blue', 'green'] as const)[at], next: CLUBS[at - 1] ?? null }
}

/** The films that mark the way: the first, the round numbers, and where you are now. */
export function clubRoad(count: number): number[] {
  const last = count > 200 ? 200 : 150
  return [...new Set([1, 50, 100, last, count])].filter((at) => at <= count).sort((a, b) => a - b)
}

export type WeekDay = { day: number, films: StoryFilm[] }

/** Every watch by weekday, Monday first, best rated first inside a day. Null without a clear winner. */
export function weekOf(story: WrappedStory): { days: WeekDay[], top: number } | null {
  const days: WeekDay[] = Array.from({ length: 7 }, (_, day) => ({ day, films: [] }))
  for (const film of story.films) {
    const at = new Date(`${film.date}T12:00:00Z`).getUTCDay()
    if (Number.isNaN(at)) continue
    days[(at + 6) % 7].films.push(film)
  }
  const ranked = [...days].sort((a, b) => b.films.length - a.films.length)
  if (story.stats.logs < 20 || ranked[0].films.length === ranked[1].films.length) return null
  for (const item of days) item.films.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
  return { days, top: ranked[0].day }
}

/** Up to six films good enough to be the film of the year, best first. */
export function crownFilms(story: WrappedStory): StoryFilm[] {
  const top = fiveStarFilms(story, 6)
  const taken = new Set(top.map((film) => film.slug))
  const rest = personFilms(story.films, story.films.length).filter((film) => (film.rating ?? 0) >= 4 && !taken.has(film.slug))
  return [...top, ...rest].slice(0, 6)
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

/** How many streak nights the chain can show. A longer run keeps the last nights, in order. */
export const STREAK_SLOTS = 8

/** Dot grid for the hours card. At most 200 dots. Orange is a full day, or a full week once each dot is several hours. */
export function hoursDots(hours: number): { raw: number, step: number, count: number, markHours: number, unit: 'day' | 'week' } {
  const raw = Math.max(1, Math.round(hours))
  if (raw <= 200) return { raw, step: 1, count: raw, markHours: 24, unit: 'day' }
  let step = Math.ceil(raw / 200)
  while (168 % step !== 0) step += 1
  while (Math.ceil(raw / step) > 200) {
    step += 1
    while (168 % step !== 0) step += 1
  }
  return { raw, step, count: Math.ceil(raw / step), markHours: 168, unit: 'week' }
}

/** True when this dot is the one that finishes a full day or a full week. */
export function hoursDotHot(index: number, step: number, raw: number, markHours: number): boolean {
  const before = index * step
  const after = Math.min(raw, (index + 1) * step)
  return Math.floor(after / markHours) > Math.floor(before / markHours)
}

/** Consecutive nights of a streak. Longer runs show the closing nights so the dates stay next to each other. */
export function streakNights(start: string, days: number, slots = STREAK_SLOTS): { date: string, number: number }[] {
  const count = Math.min(slots, Math.max(0, days))
  const first = Math.max(0, days - count)
  const origin = Date.parse(`${start}T12:00:00Z`)
  return Array.from({ length: count }, (_, index) => {
    const offset = first + index
    return {
      date: new Date(origin + offset * 86_400_000).toISOString().slice(0, 10),
      number: offset + 1,
    }
  })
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
    '22-yuzde': 'hidden',
    '02-toplam': logs > 0 ? 'shown' : 'hidden',
    '29-kulup': 'hidden',
    '23-saat': story.stats.minutes > 0 && story.stats.hours > 0 ? 'shown' : 'hidden',
    '24-tek': 'hidden',
    '04-tam-puan': fiveStars.length > 0 ? 'shown' : 'hidden',
    '32-karar': verdictPair(story) ? 'shown' : 'hidden',
    '08-oyuncu': actor ? 'shown' : 'hidden',
    '26-yonetmen': director ? 'shown' : 'hidden',
    '27-sevdigin': compare?.loved && !short ? 'shown' : 'hidden',
    '28-sevmedigin': compare?.missed && !short ? 'shown' : 'hidden',
    '20-donem': ears && films.length >= 5 ? 'shown' : 'hidden',
    '25-ortak': compare?.shared && !short ? 'shown' : 'hidden',
    '03-ilk-son': ends && logs >= 2 ? 'shown' : 'hidden',
    '18-tahmin': guess && revealed ? 'shown' : 'hidden',
    '13-seri': story.streak && story.streak.days >= 2 ? 'shown' : 'hidden',
    '30-gunler': weekOf(story) ? 'shown' : 'hidden',
    '05-ritim': story.months.filter((month) => month.count > 0).length >= 3 && story.peakMonth.count > 0 ? 'shown' : 'hidden',
    '14-en-uzun': story.longest && filmHasPoster(story.longest) ? 'shown' : 'hidden',
    '15-kalpler': 'hidden',
    '19-tur': (genres[0]?.count ?? 0) >= 5 ? 'shown' : 'hidden',
    '06-incelemeler': story.reviews.count > 0 ? (story.reviews.topWord ? 'shown' : 'fallback') : 'hidden',
    '07-cumlen': story.quotes.hero ? 'shown' : 'hidden',
    '09-zendaya':
      story.spotlight && story.spotlight.films.length >= 3 && story.spotlight.person !== story.actor?.name
        ? 'shown'
        : 'hidden',
    [FILM_TWIN_CARD_ID]: story.filmTwin ? 'shown' : 'hidden',
    '21-karakter': films.length >= 8 ? 'shown' : 'hidden',
    '31-tac': crownFilms(story).length >= 3 ? 'shown' : 'hidden',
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
export const CROWN_CARD_ID: WrapCardId = '31-tac'
export const SHARE_CARD_ID: WrapCardId = '12-paylas'
export const STATUS_CARD_ID: WrapCardId = '00-durum'
