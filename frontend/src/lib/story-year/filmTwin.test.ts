import { describe, expect, it } from 'vitest'

import { isFilmTwinPreview, parseFilmTwin } from './filmTwin'
import { withFilmTwinPreview } from './filmTwinPreview'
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
    expect(twin?.giftFilm.filmUrl).toBe('https://letterboxd.com/film/100-meters-2025/')
    expect(twin?.unseenFavorites.map((film) => film.slug)).toEqual([
      'another-round',
      'die-my-love',
      'another-woman',
      'a-bugs-life',
    ])
    expect(twin?.unseenFavorites[0]?.year).toBe(2020)
    expect(twin?.unseenFavorites[0]?.twinRating).toBe(5)
  })

  it('keeps a v1 twin when unseen_favorites is missing', () => {
    const payload = structuredClone(STORY_FIXTURES.find((fixture) => fixture.id === 'film-twin')!.payload)
    delete payload.stats!.film_twin!.unseen_favorites
    const twin = parseFilmTwin(payload)
    expect(twin?.giftFilm.slug).toBe('100-meters-2025')
    expect(twin?.unseenFavorites).toEqual([])
  })

  it('returns null when film_twin is missing', () => {
    const payload = STORY_FIXTURES.find((fixture) => fixture.id === 'tiny-three')!.payload
    expect(parseFilmTwin(payload)).toBeNull()
    expect(yearStoryFromPayload(payload).filmTwin).toBeNull()
    expect(visibleCards(yearStoryFromPayload(payload)).some((card) => card.id === '17-ikiz')).toBe(false)
  })
})

describe('film twin preview', () => {
  it('turns on only for demo=twin', () => {
    expect(isFilmTwinPreview('?u=semihmutsuz&demo=twin')).toBe(true)
    expect(isFilmTwinPreview('u=semihmutsuz')).toBe(false)
    expect(isFilmTwinPreview('?u=semihmutsuz&demo=1')).toBe(false)
  })

  it('overlays the fixture twin onto a ready wrap and keeps the diary username', () => {
    const diary = STORY_FIXTURES.find((fixture) => fixture.id === 'tiny-three')!.payload
    const preview = withFilmTwinPreview(diary)
    expect(preview.username).toBe(diary.username)
    expect(parseFilmTwin(preview)?.unseenFavorites).toHaveLength(4)
    expect(parseFilmTwin(diary)).toBeNull()
  })
})
