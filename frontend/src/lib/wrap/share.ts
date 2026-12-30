import { filmHasPoster } from '@/lib/story-lab/buildYearStory'
import type { StoryFilm } from '@/lib/story-lab/types'
import type { WrappedStory } from '@/lib/story-year/fromYearPayload'
import { uniqueFilms } from '@/lib/story-year/yearMoments'

import { clubOf, crownFilms, fiveStarFilms, personFilms } from './plan'

export const SHARE_DESIGNS = ['crown', 'lists', 'mosaic', 'calendar', 'club'] as const
export type ShareDesign = (typeof SHARE_DESIGNS)[number]
export type CanvasShareDesign = 'calendar' | 'mosaic'
export type CardShareDesign = Exclude<ShareDesign, 'calendar'>
export type ShareColor = 'night' | 'orange' | 'green' | 'blue' | 'paper'

export function isCanvasShareDesign(design: ShareDesign): design is CanvasShareDesign {
  return design === 'calendar' || design === 'mosaic'
}

/** The three circles, or a light version of the ground's own colour. */
type Tone = 'orange' | 'green' | 'blue' | 'orange-light' | 'green-light' | 'blue-light'
/** `hi` is the highlight for text drawn straight on the ground, so it always reads at 4.5:1. */
type Theme = { ground: string, ink: string, tag: string, tagInk: string, hi: string, orbs: [Tone, Tone, Tone] }

const INK = '#14181c'

export const SHARE_COLORS: Record<ShareColor, Theme> = {
  night: { ground: INK, ink: '#ffffff', tag: '#00e054', tagInk: INK, hi: '#00e054', orbs: ['blue', 'orange', 'green'] },
  orange: { ground: '#ff8000', ink: INK, tag: INK, tagInk: '#ffffff', hi: INK, orbs: ['orange-light', 'blue', 'orange-light'] },
  green: { ground: '#00e054', ink: INK, tag: INK, tagInk: '#ffffff', hi: INK, orbs: ['green-light', 'orange', 'green-light'] },
  blue: { ground: '#40bcf4', ink: INK, tag: INK, tagInk: '#ffffff', hi: INK, orbs: ['blue-light', 'green', 'blue-light'] },
  paper: { ground: '#f3efe6', ink: INK, tag: '#ff8000', tagInk: INK, hi: '#a84300', orbs: ['blue', 'orange', 'green'] },
}

/** The designs this year has enough films for. The first one always works. */
export function shareDesigns(story: WrappedStory): ShareDesign[] {
  const films = uniqueFilms(story)
  const activeMonths = story.months.filter((month) => month.count > 0).length
  const has: Record<ShareDesign, boolean> = {
    crown: true,
    lists: fiveStarFilms(story, 3).length >= 3 && activeMonths >= 3,
    mosaic: films.filter(filmHasPoster).length >= 9,
    calendar: story.films.length >= 10 && activeMonths >= 3,
    club: clubOf(films.length) != null,
  }
  return SHARE_DESIGNS.filter((design) => has[design])
}

/** The films "Change film" goes through. */
export function shareFilms(story: WrappedStory): StoryFilm[] {
  const crowned = crownFilms(story)
  return crowned.length > 0 ? crowned : personFilms(story.films, 6)
}

export function crownedFilm(story: WrappedStory, crown: string | null): StoryFilm | null {
  const films = shareFilms(story)
  return films.find((film) => film.slug === crown) ?? films[0] ?? null
}
