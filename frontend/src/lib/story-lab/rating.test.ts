import { describe, expect, it } from 'vitest'

import { buildYearStory } from './buildYearStory'
import { scoreOf } from './rating'
import { stars } from './turkish'

describe('scoreOf', () => {
  it('treats 0 and empty ratings as unrated', () => {
    expect(scoreOf(0)).toBeNull()
    expect(scoreOf(null)).toBeNull()
    expect(scoreOf(undefined)).toBeNull()
    expect(scoreOf(Number.NaN)).toBeNull()
    expect(stars(0)).toBe('')
    expect(stars(null)).toBe('')
    expect(scoreOf(2.5)).toBe(2.5)
    expect(stars(4)).toBe('★★★★')
  })

  it('keeps a zero rating out of the average and the star row', () => {
    const story = buildYearStory({
      username: 'ada',
      year: 2026,
      asOf: '2026-12-10',
      films: [
        { title: 'Heat', watch_date: '2026-01-02', rating: 0, slug: 'heat' },
        { title: 'Past Lives', watch_date: '2026-02-02', rating: 4, slug: 'past-lives' },
      ],
      reviews: [],
    })
    expect(story.films[0]?.rating).toBeNull()
    expect(story.stats.ratedCount).toBe(1)
    expect(story.stats.average).toBe(4)
  })
})