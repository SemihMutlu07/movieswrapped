import { describe, expect, it } from 'vitest'

import { parseFilmTwin } from './filmTwin'
import { STORY_FIXTURES } from './fixtures'
import { yearStoryFromPayload } from './fromYearPayload'
import { visibleCards } from './cardPlan'

describe('parseFilmTwin', () => {
  it('reads a complete payload.stats.film_twin', () => {
    const payload = STORY_FIXTURES.find((fixture) => fixture.id === 'film-twin')!.payload
    const twin = parseFilmTwin(payload)
    expect(twin?.twinUsername).toBe('deniz')
    expect(twin?.coreFilm.poster).toContain('ltrbxd.com')
    expect(twin?.wildcardFilm.poster).toContain('ltrbxd.com')
    expect(twin?.giftFilm.poster).toContain('ltrbxd.com')
  })

  it('returns null when film_twin is missing', () => {
    const payload = STORY_FIXTURES.find((fixture) => fixture.id === 'tiny-three')!.payload
    expect(parseFilmTwin(payload)).toBeNull()
    expect(yearStoryFromPayload(payload).filmTwin).toBeNull()
    expect(visibleCards(yearStoryFromPayload(payload)).some((card) => card.id === '17-ikiz')).toBe(false)
  })
})
