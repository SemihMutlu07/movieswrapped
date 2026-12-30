import type { YearWrappedEntry, YearWrappedPayload } from '@/lib/api'
import { buildYearStory, isLetterboxdPoster } from '@/lib/story-lab/buildYearStory'
import type { DiaryFilm, DiaryReview, YearStory } from '@/lib/story-lab/types'

import { parseCompare, type WrapCompare } from '@/lib/wrap/compare'

import { parseFilmTwin, type FilmTwin } from './filmTwin'
import { withReviewSlots } from './reviewSlots'
import { deriveWrapStatus, noticeFor, type StoryNotice, type WrapStatus } from './wrapStatus'

export type { StoryNotice, WrapStatus }

export type StoryReview = DiaryReview & { likes?: number, slug?: string, rating?: number | null }

export type WrappedStory = YearStory & {
  status: WrapStatus
  notice: StoryNotice | null
  filmTwin: FilmTwin | null
  /** The optional compare block. Null when the API did not send one. */
  compare: WrapCompare | null
  /** Written reviews as sent by the API (empty when none were scraped). */
  reviewList: StoryReview[]
}

function slugOf(entry: YearWrappedEntry): string {
  if (entry.slug?.trim()) return entry.slug.trim()
  const match = entry.film_url?.match(/\/film\/([^/?#]+)/)
  return match?.[1] || entry.title?.trim() || 'film'
}

function letterboxdPoster(entry: YearWrappedEntry, payload: YearWrappedPayload): string | null {
  if (isLetterboxdPoster(entry.poster_url)) return entry.poster_url ?? null
  const slug = slugOf(entry)
  const match = (payload.stats?.top_rated ?? []).find((row) => {
    const topSlug = row.film_url?.match(/\/film\/([^/?#]+)/)?.[1]
    return topSlug === slug || (row.title === entry.title && row.watch_date === entry.watch_date)
  })
  return isLetterboxdPoster(match?.poster_url) ? match?.poster_url ?? null : null
}

function tmdbPoster(entry: YearWrappedEntry): string | null {
  const path = entry.tmdb_poster || entry.poster_path || null
  if (path && !/^https?:\/\//i.test(path)) return path
  if (entry.poster_url && !isLetterboxdPoster(entry.poster_url)) return entry.poster_url
  return null
}

function toDiaryFilm(entry: YearWrappedEntry, payload: YearWrappedPayload): DiaryFilm | null {
  if (!entry.watch_date) return null
  return {
    title: entry.title?.trim() || slugOf(entry),
    release_year: entry.release_year ?? null,
    watch_date: entry.watch_date,
    rating: entry.rating ?? null,
    rewatch: Boolean(entry.rewatch),
    slug: slugOf(entry),
    runtime: entry.runtime ?? null,
    cast: entry.cast ?? null,
    directors: entry.directors ?? null,
    genres: entry.genres ?? null,
    liked: typeof entry.liked === 'boolean' ? entry.liked : null,
    poster_url: letterboxdPoster(entry, payload),
    tmdb_poster: tmdbPoster(entry),
  }
}

function topCast(films: DiaryFilm[]): string | null {
  const counts = new Map<string, number>()
  for (const film of films) {
    for (const name of new Set((film.cast ?? []).filter(Boolean))) {
      counts.set(name, (counts.get(name) ?? 0) + 1)
    }
  }
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'tr'))[0]
  if (!top || top[1] < 3) return null
  return top[0]
}

/** Today while the year is running, its last day after that. */
export function wrapDay(year: number, now = new Date()): string {
  const today = now.toISOString().slice(0, 10)
  const last = `${year}-12-31`
  return today < last ? today : last
}

/**
 * Year JSON → the lab's YearStory.
 * Does not scrape. A missing Letterboxd poster falls back to a TMDB poster
 * already on the row. A film with neither is left posterless and is not drawn.
 */
export function yearStoryFromPayload(payload: YearWrappedPayload, asOf?: string): WrappedStory {
  const year = payload.year || 2026
  const username = (payload.username || 'user').replace(/^@/, '')
  const status = deriveWrapStatus(payload)
  const films = (payload.entries ?? [])
    .map((entry) => toDiaryFilm(entry, payload))
    .filter((film): film is DiaryFilm => Boolean(film))
  const reviews: StoryReview[] = (payload.reviews ?? []).map((review) => {
    const extra = review as StoryReview
    return {
      title: review.title,
      date: review.date,
      lang: review.lang,
      text: review.text,
      rewatch: review.rewatch,
      url: review.url,
      ...(typeof extra.likes === 'number' ? { likes: extra.likes } : {}),
      ...(typeof extra.slug === 'string' && extra.slug ? { slug: extra.slug } : {}),
      ...(typeof extra.rating === 'number' ? { rating: extra.rating } : {}),
    }
  })
  const person = topCast(films)
  const built = buildYearStory({
    username,
    displayName: username,
    year,
    asOf: asOf || wrapDay(year),
    films,
    reviews,
    spotlight: person
      ? { person, kicker: `BU YIL KAÇ DEFA ${person.toLocaleUpperCase('tr-TR')} İZLEDİN?` }
      : undefined,
  })
  const story = withReviewSlots(built, reviews)
  story.stats.rewatchesKnown = payload.stats?.rewatch_known !== false
  const logs = story.stats.logs
  return {
    ...story,
    status,
    notice: noticeFor(status, logs),
    filmTwin: parseFilmTwin(payload),
    compare: parseCompare(payload),
    reviewList: reviews,
  }
}
