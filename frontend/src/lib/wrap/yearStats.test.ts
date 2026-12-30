import { describe, expect, it } from 'vitest'

import type { StoryFilm } from '@/lib/story-lab/types'
import { storyFixture } from '@/lib/story-year/fixtures'
import { yearStoryFromPayload, type WrappedStory } from '@/lib/story-year/fromYearPayload'

import { averageRating, hoursWatched, topActors, topDirectors } from './yearStats'

function film(over: Partial<StoryFilm> & { title: string }): StoryFilm {
  const { title, ...rest } = over
  return {
    title,
    localTitle: null,
    displayTitle: title,
    year: 2000,
    date: '2026-01-10',
    rating: null,
    rewatch: false,
    slug: title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    runtime: null,
    cast: [],
    directors: [],
    genres: [],
    liked: null,
    posterPath: null,
    posterUrl: null,
    ...rest,
  }
}

function storyOf(films: StoryFilm[]): WrappedStory {
  return { films } as WrappedStory
}

describe('yearStats', () => {
  it('sums unique-film runtimes into hours and skips missing runtimes', () => {
    const story = storyOf([
      film({ title: 'A', runtime: 120 }),
      film({ title: 'B', runtime: 90 }),
      film({ title: 'C', runtime: null }),
      film({ title: 'D', runtime: 0 }),
    ])
    expect(hoursWatched(story)).toBe(3.5)

    const rewatched = storyOf([
      film({ title: 'A', slug: 'a', runtime: 100 }),
      film({ title: 'A', slug: 'a', runtime: 100, rewatch: true }),
      film({ title: 'B', runtime: 20 }),
    ])
    expect(hoursWatched(rewatched)).toBe(2)
  })

  it('returns zero hours for an empty diary', () => {
    expect(hoursWatched(storyOf([]))).toBe(0)
  })

  it('averages rated unique films and returns null with no ratings', () => {
    const story = storyOf([
      film({ title: 'A', rating: 4 }),
      film({ title: 'B', rating: 5 }),
      film({ title: 'C', rating: 6 }),
      film({ title: 'D', rating: null }),
      film({ title: 'A', slug: 'a', rating: 4, rewatch: true }),
    ])
    expect(averageRating(story)).toBe(5)
    expect(averageRating(storyOf([film({ title: 'X' }), film({ title: 'Y', rating: null })]))).toBeNull()
    expect(averageRating(storyOf([]))).toBeNull()
  })

  it('ranks directors by unique films then name and limits to five', () => {
    const films = [
      film({ title: 'A', directors: ['Zed', 'Bob'] }),
      film({ title: 'B', directors: ['Zed'] }),
      film({ title: 'C', directors: ['Al'] }),
      film({ title: 'D', directors: ['Cat'] }),
      film({ title: 'E', directors: ['Dan'] }),
      film({ title: 'F', directors: ['Eve'] }),
      film({ title: 'A', directors: ['Zed'], rewatch: true }),
    ]
    const ranked = topDirectors(storyOf(films))
    expect(ranked).toHaveLength(5)
    expect(ranked.map((entry) => [entry.name, entry.count])).toEqual([
      ['Zed', 2],
      ['Al', 1],
      ['Bob', 1],
      ['Cat', 1],
      ['Dan', 1],
    ])
    expect(topDirectors(storyOf(films), 2).map((entry) => entry.name)).toEqual(['Zed', 'Al'])
  })

  it('picks the best-rated film per actor, breaking ties by most recent watch', () => {
    const early = film({ title: 'Early', date: '2026-01-01', rating: 5, cast: ['Foo'] })
    const late = film({ title: 'Late', date: '2026-06-01', rating: 5, cast: ['Foo'] })
    const low = film({ title: 'Low', date: '2026-03-01', rating: 3, cast: ['Foo'] })
    const ranked = topActors(storyOf([early, late, low]))
    expect(ranked).toHaveLength(1)
    expect(ranked[0].count).toBe(3)
    expect(ranked[0].best?.title).toBe('Late')

    const unrated = topActors(storyOf([film({ title: 'X', cast: ['Bar'] })]))
    expect(unrated[0].best).toBeNull()
  })

  it('works on the compare fixture', () => {
    const fixture = storyFixture('compare')
    expect(fixture).not.toBeNull()
    const story = yearStoryFromPayload(fixture!.payload)
    expect(hoursWatched(story)).toBeGreaterThan(0)
    const avg = averageRating(story)
    expect(avg).not.toBeNull()
    expect(avg).toBeGreaterThan(0)
    expect(topDirectors(story, 5).length).toBeLessThanOrEqual(5)
    expect(topActors(story, 5).length).toBeLessThanOrEqual(5)
  })
})
