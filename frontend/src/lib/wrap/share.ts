import { filmHasPoster } from '@/lib/story-lab/buildYearStory'
import type { StoryFilm } from '@/lib/story-lab/types'
import type { WrappedStory } from '@/lib/story-year/fromYearPayload'
import { uniqueFilms } from '@/lib/story-year/yearMoments'

import { crownFilms, personFilms } from './plan'

export const SHARE_DESIGNS = ['crown', 'picks', 'mosaic', 'calendar', 'filmstrip'] as const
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

export type SharePerson = {
  name: string
  /** Unique diary films this person is credited on. */
  count: number
  films: StoryFilm[]
}

export type SharePeople = {
  actors: SharePerson[]
  directors: SharePerson[]
}

function rankPeople(films: StoryFilm[], field: 'cast' | 'directors'): SharePerson[] {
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
    .map((group) => ({ name: group.name, count: group.films.length, films: group.films }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'tr'))
}

/** Every credited actor and director in the diary, ranked by unique films. No minimum cutoff. */
export function sharePeople(story: WrappedStory): SharePeople {
  const films = uniqueFilms(story)
  return {
    actors: rankPeople(films, 'cast'),
    directors: rankPeople(films, 'directors'),
  }
}

/** The chosen person by name, else the top-ranked one; null when there are no credits. */
export function favoritePerson(people: SharePerson[], selected: string | null | undefined): SharePerson | null {
  if (people.length === 0) return null
  if (selected) {
    const needle = selected.trim().toLocaleLowerCase('tr-TR')
    const match = people.find((person) => person.name.toLocaleLowerCase('tr-TR') === needle)
    if (match) return match
  }
  return people[0]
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
    crown: true,
    picks: true,
    mosaic: films.filter(filmHasPoster).length >= 9,
    calendar: story.films.length >= 10 && activeMonths >= 3,
    filmstrip: story.films.length > 0,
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
