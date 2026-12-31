'use client'

import { filmHasPoster, filmImageSrc } from '@/lib/story-lab/buildYearStory'
import type { WrappedStory } from '@/lib/story-year/fromYearPayload'
import { genreCounts, uniqueFilms } from '@/lib/wrap/cards'
import { personPhoto } from '@/lib/wrap/people'
import { filmBySlug, filmsBySlugs, fiveStarFilms, streakNights, weekOf, type WrapCardId } from '@/lib/wrap/plan'
import { filmstripFrames } from '@/lib/wrap/share'
import { topActors, topDirectors } from '@/lib/wrap/yearStats'

type Beat = WrapCardId | 'share'

/** Cards whose render depends on the live elapsed timer. Every other card is pure CSS motion. */
export const ELAPSED_BEATS: ReadonlySet<Beat> = new Set<Beat>([
  '22-yuzde',
  '02-toplam',
  '29-kulup',
  '23-saat',
  '04-tam-puan',
  '20-donem',
  '03-ilk-son',
  '13-seri',
  '14-en-uzun',
  '15-kalpler',
  '06-incelemeler',
  '21-karakter',
])

const MAX_PER_BEAT = 18
const warmedImages = new Set<string>()
const inflightImages = new Set<string>()

function pushSrc(out: string[], src: string | null | undefined, limit = MAX_PER_BEAT) {
  if (!src || out.length >= limit || out.includes(src)) return
  out.push(src)
}

/** Exact poster URLs a beat will render, ordered by visual priority and capped for mobile bandwidth. */
export function beatImageUrls(story: WrappedStory, beat: Beat): string[] {
  const out: string[] = []
  switch (beat) {
    case '01-intro': {
      for (const film of uniqueFilms(story)) {
        pushSrc(out, filmImageSrc(film), 18)
      }
      break
    }
    case '02-toplam': {
      for (const film of uniqueFilms(story)) {
        pushSrc(out, filmImageSrc(film), 16)
      }
      break
    }
    case '04-tam-puan': {
      for (const film of fiveStarFilms(story, 12)) {
        pushSrc(out, filmImageSrc(film), 12)
      }
      break
    }
    case '27-sevdigin':
    case '28-sevmedigin': {
      const entry = story.compare ? story.compare[beat === '27-sevdigin' ? 'loved' : 'missed'] : null
      const film = entry ? filmBySlug(story, entry.slug) : null
      pushSrc(out, film ? filmImageSrc(film) : null, 1)
      break
    }
    case '25-ortak': {
      const slugs = story.compare?.shared?.slugs ?? []
      for (const film of filmsBySlugs(story, slugs, 12)) {
        pushSrc(out, filmImageSrc(film), 12)
      }
      break
    }
    case '03-ilk-son': {
      pushSrc(out, story.firstWatch ? filmImageSrc(story.firstWatch) : null, 12)
      pushSrc(out, story.lastWatch ? filmImageSrc(story.lastWatch) : null, 12)
      for (const film of story.films.slice(0, 8)) {
        pushSrc(out, filmImageSrc(film), 12)
      }
      for (const film of story.films.slice(-4)) {
        pushSrc(out, filmImageSrc(film), 14)
      }
      break
    }
    case '13-seri': {
      if (!story.streak) break
      const inRange = story.films.filter((film) => film.date >= story.streak!.start && film.date <= story.streak!.end)
      for (const night of streakNights(story.streak.start, story.streak.days)) {
        const match = inRange.filter((film) => film.date === night.date)
        const best = match.find(filmHasPoster) ?? match[0]
        pushSrc(out, best ? filmImageSrc(best) : null, 12)
      }
      break
    }
    case '30-gunler': {
      const week = weekOf(story)
      if (!week) break
      for (const film of week.days[week.top].films.filter(filmHasPoster).slice(0, 10)) {
        pushSrc(out, filmImageSrc(film), 10)
      }
      break
    }
    case '14-en-uzun': {
      pushSrc(out, story.longest ? filmImageSrc(story.longest) : null, 1)
      break
    }
    case '19-tur': {
      const films = uniqueFilms(story)
      const top = genreCounts(films)[0]
      if (!top) break
      const picks = films
        .filter((film) => film.genres.includes(top.name) && filmHasPoster(film))
        .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
      for (const film of picks.slice(0, 6)) {
        pushSrc(out, filmImageSrc(film), 6)
      }
      break
    }
    case '06-incelemeler': {
      for (const item of story.reviews.repeated?.cards ?? []) {
        pushSrc(out, filmImageSrc(item.film), 6)
      }
      break
    }
    case '07-cumlen': {
      pushSrc(out, story.quotes.hero ? filmImageSrc(story.quotes.hero.film) : null, 1)
      break
    }
    case '09-zendaya': {
      for (const film of story.spotlight?.films.filter(filmHasPoster) ?? []) {
        pushSrc(out, filmImageSrc(film), 6)
      }
      break
    }
    case '17-ikiz': {
      if (!story.filmTwin) break
      pushSrc(out, story.filmTwin.coreFilm.poster, 3)
      pushSrc(out, story.filmTwin.wildcardFilm.poster, 3)
      pushSrc(out, story.filmTwin.giftFilm.poster, 3)
      break
    }
    case '21-karakter': {
      for (const film of [...story.fiveStars, ...uniqueFilms(story)]) {
        pushSrc(out, filmImageSrc(film), 4)
      }
      break
    }
    case 'share': {
      pushSrc(out, '/images/scorsese-absolute-cinema.jpg', 12)
      for (const film of fiveStarFilms(story, 4)) {
        pushSrc(out, filmImageSrc(film), 12)
      }
      for (const frame of filmstripFrames(story, 3)) {
        pushSrc(out, filmImageSrc(frame.film), 12)
      }
      break
    }
    default:
      break
  }
  return out
}

function preloadImageUrl(src: string): void {
  if (typeof Image === 'undefined') return
  if (warmedImages.has(src) || inflightImages.has(src)) return
  inflightImages.add(src)
  const img = new Image()
  img.decoding = 'async'
  img.onload = () => {
    inflightImages.delete(src)
    warmedImages.add(src)
    if (typeof img.decode === 'function') {
      void img.decode().catch(() => undefined)
    }
  }
  img.onerror = () => {
    inflightImages.delete(src)
  }
  img.src = src
  if (img.complete && img.naturalWidth > 0) {
    inflightImages.delete(src)
    warmedImages.add(src)
  }
}

/** Preloads posters and TMDB portraits for the active beat and the next two beats. */
export function warmBeatAssets(story: WrappedStory, beats: readonly Beat[], index: number): void {
  const windowBeats = beats.slice(index, Math.min(beats.length, index + 3))
  for (const beat of windowBeats) {
    for (const url of beatImageUrls(story, beat)) {
      preloadImageUrl(url)
    }
    if (beat === '08-oyuncu' || beat === 'share') {
      for (const actor of topActors(story, 5)) {
        void personPhoto(actor.name, 'actor').then((url) => { if (url) preloadImageUrl(url) })
      }
    }
    if (beat === '26-yonetmen' || beat === 'share') {
      for (const director of topDirectors(story, 5)) {
        void personPhoto(director.name, 'director').then((url) => { if (url) preloadImageUrl(url) })
      }
    }
  }
}

/** Test-only helper to clear the module preload cache between specs. */
export function resetPreloadCache(): void {
  warmedImages.clear()
  inflightImages.clear()
}
