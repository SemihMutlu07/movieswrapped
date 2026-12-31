import { filmHasPoster } from '@/lib/story-lab/buildYearStory'
import type { StoryFilm } from '@/lib/story-lab/types'
import type { WrappedStory } from '@/lib/story-year/fromYearPayload'
import { uniqueFilms } from '@/lib/story-year/yearMoments'

import { topActors, topDirectors } from './yearStats'

export const SHARE_DESIGNS = ['badge', 'picks', 'mosaic', 'calendar', 'filmstrip', 'credits'] as const
export type ShareDesign = (typeof SHARE_DESIGNS)[number]
export type CanvasShareDesign = 'calendar' | 'mosaic'
export type CardShareDesign = Exclude<ShareDesign, 'calendar'>
export type ShareColor = 'night' | 'orange' | 'green' | 'blue' | 'paper'

export function isCanvasShareDesign(design: ShareDesign): design is CanvasShareDesign {
  return design === 'calendar' || design === 'mosaic'
}

/** The three circles, or a light version of the ground's own colour. */
type Tone = 'orange' | 'green' | 'blue' | 'orange-light' | 'green-light' | 'blue-light'
/** `hi` is the highlight for text drawn straight on the ground, so it always reads at 4.5:1. `accent` is the share card's accent ink, readable on every ground. */
type Theme = { ground: string, ink: string, tag: string, tagInk: string, hi: string, accent: string, orbs: [Tone, Tone, Tone] }

const INK = '#14181c'

export const SHARE_COLORS: Record<ShareColor, Theme> = {
  night: { ground: INK, ink: '#ffffff', tag: '#00e054', tagInk: INK, hi: '#00e054', accent: '#ff8000', orbs: ['blue', 'orange', 'green'] },
  orange: { ground: '#ff8000', ink: INK, tag: INK, tagInk: '#ffffff', hi: INK, accent: INK, orbs: ['orange-light', 'blue', 'orange-light'] },
  green: { ground: '#00e054', ink: INK, tag: INK, tagInk: '#ffffff', hi: INK, accent: INK, orbs: ['green-light', 'orange', 'green-light'] },
  blue: { ground: '#40bcf4', ink: INK, tag: INK, tagInk: '#ffffff', hi: INK, accent: INK, orbs: ['blue-light', 'green', 'blue-light'] },
  paper: { ground: '#f3efe6', ink: INK, tag: '#ff8000', tagInk: INK, hi: '#a84300', accent: '#a84300', orbs: ['blue', 'orange', 'green'] },
}

export type FilmstripFrame = {
  film: StoryFilm
  /** English export label: short month and day, e.g. "Mar 4". */
  dateLabel: string
  /** Position in the diary, 1-based, matching the exact count. */
  position: number
  role: 'first' | 'middle' | 'last'
}

/** Real diary milestones as dated filmstrip frames: first, spread middles, last. */
export function filmstripFrames(story: WrappedStory, limit = 4): FilmstripFrame[] {
  const logs = [...story.films].sort((a, b) => a.date.localeCompare(b.date))
  const total = logs.length
  if (total === 0) return []
  const slots = Math.min(Math.max(1, limit), total)
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const indices = slots === 1
    ? [0]
    : [...new Set(Array.from({ length: slots }, (_, index) => Math.round((index * (total - 1)) / (slots - 1))))]
  return indices.map((index, at) => {
    const film = logs[index]
    const dateParts = film.date.split('-')
    const month = Number(dateParts[1])
    const day = Number(dateParts[2])
    const dateLabel = dateParts.length >= 3
      && dateParts[1] !== ''
      && dateParts[2] !== ''
      && Number.isFinite(month)
      && Number.isFinite(day)
      && month >= 1
      && month <= 12
      && day >= 1
      && day <= 31
      ? `${months[month - 1]} ${day}`
      : film.date
    const role = at === 0 ? 'first' : at === indices.length - 1 ? 'last' : 'middle'
    return { film, dateLabel, position: index + 1, role }
  })
}

/** The designs this year has enough films for. The first one always works. */
export function shareDesigns(story: WrappedStory): ShareDesign[] {
  const films = uniqueFilms(story)
  const activeMonths = story.months.filter((month) => month.count > 0).length
  const has: Record<ShareDesign, boolean> = {
    badge: true,
    picks: true,
    mosaic: films.filter(filmHasPoster).length >= 9,
    calendar: story.films.length >= 10 && activeMonths >= 3,
    filmstrip: story.films.length > 0,
    credits: topActors(story, 1).length > 0 || topDirectors(story, 1).length > 0,
  }
  return SHARE_DESIGNS.filter((design) => has[design])
}

