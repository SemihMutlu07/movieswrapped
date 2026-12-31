import { describe, expect, it } from 'vitest'

import { filmHasPoster } from '@/lib/story-lab/buildYearStory'
import type { StoryFilm } from '@/lib/story-lab/types'

import { verdictPair, type VerdictPair } from './verdict'

function film(over: Partial<StoryFilm> & { title: string }): StoryFilm {
  const { title, ...rest } = over
  return {
    title,
    localTitle: null,
    displayTitle: title,
    year: 2000,
    date: '2026-01-10',
    rating: 3,
    rewatch: false,
    slug: title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    runtime: 100,
    cast: [],
    directors: [],
    genres: [],
    liked: null,
    posterPath: '/poster.jpg',
    posterUrl: null,
    ...rest,
  }
}

const story = (films: StoryFilm[]) => ({ films })

/** Independent all-pairs reference straight from the product rule. */
function referencePair(films: StoryFilm[]): VerdictPair | null {
  const latest = new Map<string, { film: StoryFilm, at: number, index: number }>()
  for (let index = 0; index < films.length; index += 1) {
    const item = films[index]
    if (item.rating == null || item.rating <= 0 || !filmHasPoster(item)) continue
    const key = item.slug || `${item.title}|${item.year ?? ''}`
    const at = Date.parse(item.date) || 0
    const prev = latest.get(key)
    if (!prev || at > prev.at || (at === prev.at && index > prev.index)) latest.set(key, { film: item, at, index })
  }
  const eligible = [...latest.values()].map((entry) => entry.film)
  const pairs: VerdictPair[] = []
  for (const winner of eligible) {
    if ((winner.rating ?? 0) < 4.5) continue
    for (const loser of eligible) {
      if (winner.slug === loser.slug) continue
      const gap = (winner.rating ?? 0) - (loser.rating ?? 0)
      if (gap < 2) continue
      if (winner.runtime != null && loser.runtime != null && winner.runtime < 40 && loser.runtime >= 40) continue
      pairs.push({ winner, loser })
    }
  }
  const older = (year: number | null) => (year == null ? Number.POSITIVE_INFINITY : year)
  pairs.sort((a, b) => {
    const gapA = (a.winner.rating ?? 0) - (a.loser.rating ?? 0)
    const gapB = (b.winner.rating ?? 0) - (b.loser.rating ?? 0)
    if (gapA !== gapB) return gapB - gapA
    if (older(a.loser.year) !== older(b.loser.year)) return older(a.loser.year) - older(b.loser.year)
    if ((a.winner.rating ?? 0) !== (b.winner.rating ?? 0)) return (b.winner.rating ?? 0) - (a.winner.rating ?? 0)
    const keyA = `${a.winner.slug}\u0000${a.loser.slug}`
    const keyB = `${b.winner.slug}\u0000${b.loser.slug}`
    return keyA < keyB ? -1 : keyA > keyB ? 1 : 0
  })
  return pairs[0] ?? null
}

function seeded(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 0x100000000
  }
}

describe('verdict pair', () => {
  it('picks the 4.5+ winner and a loser at least two stars lower', () => {
    const pair = verdictPair(story([
      film({ title: 'Heat', rating: 5 }),
      film({ title: 'Rear Window', rating: 1, year: 1954 }),
      film({ title: 'Middle', rating: 3 }),
    ]))
    expect(pair?.winner.title).toBe('Heat')
    expect(pair?.loser.title).toBe('Rear Window')
  })

  it('returns null when no pair has a 2-star gap', () => {
    const pair = verdictPair(story([
      film({ title: 'Heat', rating: 4.5 }),
      film({ title: 'Rear Window', rating: 3 }),
    ]))
    expect(pair).toBeNull()
  })

  it('uses the latest rating for a rewatch', () => {
    const pair = verdictPair(story([
      film({ title: 'Heat', rating: 5, date: '2026-02-01' }),
      film({ title: 'Heat', rating: 2, date: '2026-08-01', rewatch: true }),
      film({ title: 'Rear Window', rating: 1, date: '2026-03-01' }),
      film({ title: 'Rebecca', rating: 5, date: '2026-04-01' }),
    ]))
    expect(pair?.winner.title).toBe('Rebecca')
    expect(pair?.loser.title).toBe('Rear Window')
  })

  it('gives the same pair on every input order', () => {
    const films = [
      film({ title: 'Heat', rating: 5, year: 1995 }),
      film({ title: 'Rebecca', rating: 5, year: 1940 }),
      film({ title: 'Rear Window', rating: 1, year: 1954 }),
      film({ title: 'Rosetta', rating: 1, year: 1999 }),
    ]
    const a = verdictPair(story(films))
    const b = verdictPair(story([...films].reverse()))
    expect(a).toEqual(b)
    expect(a?.winner.slug).toBe('heat')
    expect(a?.loser.slug).toBe('rear-window')
  })

  it('skips films without a poster or with a missing rating', () => {
    const pair = verdictPair(story([
      film({ title: 'No Poster', rating: 5, posterPath: null }),
      film({ title: 'Rebecca', rating: 5 }),
      film({ title: 'Unrated', rating: null }),
      film({ title: 'Zero', rating: 0 }),
      film({ title: 'Rear Window', rating: 1, year: 1954 }),
    ]))
    expect(pair?.winner.title).toBe('Rebecca')
    expect(pair?.loser.title).toBe('Rear Window')
  })

  it('does not let a short film beat a feature', () => {
    const pair = verdictPair(story([
      film({ title: 'Short', rating: 5, runtime: 25 }),
      film({ title: 'Feature', rating: 1, runtime: 120 }),
    ]))
    expect(pair).toBeNull()
  })

  it('allows two shorts or a feature beating a short', () => {
    const shortOne = verdictPair(story([
      film({ title: 'Short A', rating: 5, runtime: 20 }),
      film({ title: 'Short B', rating: 1, runtime: 15 }),
    ]))
    expect(shortOne?.winner.title).toBe('Short A')
    const feature = verdictPair(story([
      film({ title: 'Feature', rating: 5, runtime: 120 }),
      film({ title: 'Short B', rating: 1, runtime: 15 }),
    ]))
    expect(feature?.winner.title).toBe('Feature')
  })

  it('lets a short winner fall through a feature loser to a compatible one', () => {
    const pair = verdictPair(story([
      film({ title: 'Short', rating: 5, runtime: 20, year: 2020 }),
      film({ title: 'Feature', rating: 1, runtime: 120, year: 1950 }),
      film({ title: 'Other Short', rating: 2, runtime: 15, year: 1990 }),
    ]))
    expect(pair?.winner.title).toBe('Short')
    expect(pair?.loser.title).toBe('Other Short')
  })

  it('matches an independent all-pairs reference on deterministic random stories', () => {
    const rand = seeded(20261228)
    const ratings = [null, 0, 0.5, 1, 2, 3, 4, 4.5, 5]
    const runtimes = [null, 15, 30, 39, 40, 100, 120]
    const years = [null, 1940, 1954, 1999, 2010, 2020]
    for (let round = 0; round < 120; round += 1) {
      const count = 3 + Math.floor(rand() * 9)
      const films: StoryFilm[] = []
      for (let i = 0; i < count; i += 1) {
        const base = film({
          title: `Film ${i}${rand() < 0.25 ? ' ' + Math.floor(rand() * 3) : ''}`,
          rating: ratings[Math.floor(rand() * ratings.length)],
          runtime: runtimes[Math.floor(rand() * runtimes.length)],
          year: years[Math.floor(rand() * years.length)],
          date: `2026-0${1 + Math.floor(rand() * 9)}-${String(1 + Math.floor(rand() * 27)).padStart(2, '0')}`,
          posterPath: rand() < 0.1 ? null : '/poster.jpg',
          slug: rand() < 0.12 ? '' : `film-${i % 5}`,
        })
        films.push(base)
        if (rand() < 0.25) {
          films.push({
            ...base,
            rating: ratings[Math.floor(rand() * ratings.length)],
            date: `2026-1${Math.floor(rand() * 3)}-${String(1 + Math.floor(rand() * 27)).padStart(2, '0')}`,
            rewatch: true,
          })
        }
      }
      const expected = referencePair(films)
      const actual = verdictPair(story(films))
      expect(actual?.winner.slug).toBe(expected?.winner.slug)
      expect(actual?.loser.slug).toBe(expected?.loser.slug)
      expect(actual?.winner.date).toBe(expected?.winner.date)
      expect(actual?.loser.date).toBe(expected?.loser.date)
    }
  })
})
