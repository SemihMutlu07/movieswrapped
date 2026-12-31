import type { Locale } from '@/i18n/locales'
import { filmImageSrc } from '@/lib/story-lab/buildYearStory'
import type { StoryFilm } from '@/lib/story-lab/types'
import type { WrappedStory } from '@/lib/story-year/fromYearPayload'
import { uniqueFilms } from '@/lib/story-year/yearMoments'

import { mosaicFilms, type DesignData, type DesignFilm } from './draw'

export const SHARE_DESIGN_IDS = ['card', 'mosaic', 'lineup', 'calendar'] as const
export type ShareDesignId = (typeof SHARE_DESIGN_IDS)[number]

const LABELS: Record<Locale, Record<ShareDesignId, string>> = {
  en: { card: 'Card', mosaic: 'Mosaic', lineup: 'Line-up', calendar: 'Calendar' },
  tr: { card: 'Kart', mosaic: 'Mozaik', lineup: 'Festival', calendar: 'Takvim' },
}

/** What the canvas can draw: the three designs, plus a summary for wraps without a diary year. */
export type CanvasDesign = Exclude<ShareDesignId, 'card'> | 'summary'

export function designLabel(id: ShareDesignId, locale: Locale): string {
  return LABELS[locale][id]
}

/** Small poster through our own proxy: neither poster host lets a page read its pixels. */
export function designPosterSrc(film: Pick<StoryFilm, 'posterPath' | 'posterUrl'>): string | null {
  const src = filmImageSrc(film)?.replace('/t/p/w780/', '/t/p/w185/')
  if (!src) return null
  if (src.startsWith('/')) return src
  return `/api/poster-proxy?src=${encodeURIComponent(src)}`
}

function toFilm(film: StoryFilm): DesignFilm {
  return { key: `${film.slug}-${film.date}`, title: film.title, date: film.date, rating: film.rating, src: designPosterSrc(film) }
}

export function designDataFromStory(story: WrappedStory): DesignData {
  return {
    username: story.username,
    year: story.year,
    logs: story.films.map(toFilm),
    films: uniqueFilms(story).map(toFilm),
    hours: story.stats.minutes > 0 ? story.stats.hours : 0,
    average: story.stats.ratedCount > 0 && Number.isFinite(story.stats.average) ? story.stats.average : null,
    streak: story.streak,
  }
}

/** A design only shows up when the year can fill it. */
export function availableDesigns(data: DesignData): ShareDesignId[] {
  return SHARE_DESIGN_IDS.filter((id) => {
    if (id === 'mosaic') return mosaicFilms(data).length >= 9
    if (id === 'lineup') return data.films.length >= 10
    if (id === 'calendar') return data.logs.length >= 10 && new Set(data.logs.map((film) => film.date.slice(0, 7))).size >= 3
    return true
  })
}
