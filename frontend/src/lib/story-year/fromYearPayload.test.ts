import { describe, expect, it } from 'vitest'

import { filmImageSrc } from '@/lib/story-lab/buildYearStory'
import { WRAP_CARD_IDS, wrapPlan } from '@/lib/wrap/plan'
import { verdictPair } from '@/lib/wrap/verdict'

import { cardPresence, visibleCards } from './cardPlan'
import { STORY_FIXTURES } from './fixtures'
import { yearStoryFromPayload } from './fromYearPayload'

const fixture = (id: string) => STORY_FIXTURES.find((item) => item.id === id)!

describe('letterboxd posters', () => {
  it('uses the Letterboxd poster when the film has one', () => {
    const src = filmImageSrc({
      posterPath: '/tmdb-alternate.jpg',
      posterUrl: 'https://a.ltrbxd.com/resized/film-poster/1/2/heat-0-230-0-345-crop.jpg',
    })
    expect(src).toBe('https://a.ltrbxd.com/resized/film-poster/1/2/heat-0-230-0-345-crop.jpg')
  })

  it('uses a TMDB url when the film has no Letterboxd poster', () => {
    expect(filmImageSrc({
      posterPath: null,
      posterUrl: 'https://image.tmdb.org/t/p/w342/night.jpg',
    })).toBe('https://image.tmdb.org/t/p/w342/night.jpg')
  })

  it('keeps the lab TMDB path when no Letterboxd url is present', () => {
    expect(filmImageSrc({ posterPath: '/abc.jpg', posterUrl: null })).toContain('image.tmdb.org')
  })
})

describe('year story fixtures', () => {
  it('classifies each account and keeps a TMDB poster when Letterboxd has none', () => {
    const credits = yearStoryFromPayload(STORY_FIXTURES.find((fixture) => fixture.id === 'with-credits')!.payload)
    expect(credits.status).toBe('ok')
    expect(credits.spotlight?.person).toBe('Greta Lee')
    expect(credits.spotlight?.films.length).toBeGreaterThanOrEqual(3)
    expect(credits.quotes.hero?.text).toBeTruthy()
    expect(credits.echo?.quote).toBeTruthy()
    expect(credits.echo?.quote).not.toBe(credits.quotes.hero?.text)
    expect(credits.echo?.quote).not.toBe(credits.spotlight?.quote)
    expect(credits.films.find((film) => film.slug === 'night-moves')?.posterUrl).toContain('image.tmdb.org')
    expect(credits.films.find((film) => film.slug === 'heat')?.posterUrl).toContain('ltrbxd.com')

    const english = yearStoryFromPayload(STORY_FIXTURES.find((fixture) => fixture.id === 'english-reviews')!.payload)
    expect(english.reviews.turkishPct).toBe(0)
    expect(english.quotes.hero?.text).toBeTruthy()
    expect(english.actor).toBeNull()

    expect(yearStoryFromPayload(STORY_FIXTURES.find((fixture) => fixture.id === 'tiny-one')!.payload).status).toBe('tiny')
    expect(yearStoryFromPayload(STORY_FIXTURES.find((fixture) => fixture.id === 'empty')!.payload).status).toBe('empty_year')
    expect(yearStoryFromPayload(STORY_FIXTURES.find((fixture) => fixture.id === 'private')!.payload).status).toBe('private_or_missing')
    expect(yearStoryFromPayload(STORY_FIXTURES.find((fixture) => fixture.id === 'diary-not-used')!.payload).status).toBe('diary_not_used')
    expect(yearStoryFromPayload(STORY_FIXTURES.find((fixture) => fixture.id === 'partial')!.payload).status).toBe('partial')
    expect(yearStoryFromPayload(STORY_FIXTURES.find((fixture) => fixture.id === 'no-ratings')!.payload).status).toBe('no_ratings')
    expect(yearStoryFromPayload(STORY_FIXTURES.find((fixture) => fixture.id === 'no-reviews')!.payload).status).toBe('no_reviews')
    expect(yearStoryFromPayload(STORY_FIXTURES.find((fixture) => fixture.id === 'heavy')!.payload).stats.logs).toBeGreaterThanOrEqual(500)
    expect(yearStoryFromPayload(STORY_FIXTURES.find((fixture) => fixture.id === 'tiny-one')!.payload).films[0]?.posterUrl).toContain('ltrbxd.com')
  })


  it('keeps every plan valid, ordered and free of the retired club card', () => {
    for (const fixture of STORY_FIXTURES) {
      const story = yearStoryFromPayload(fixture.payload)
      const plan = wrapPlan(story)
      const ids = plan.map((item) => item.id)
      expect(new Set(ids).size, `${fixture.id} unique ids`).toBe(ids.length)
      for (const item of plan) {
        expect(WRAP_CARD_IDS, `${fixture.id} ${item.id}`).toContain(item.id)
        expect(['shown', 'fallback']).toContain(item.state)
      }
      expect(ids, `${fixture.id} club`).not.toContain('29-kulup')
      if (ids.length > 1) expect(ids.at(-1), `${fixture.id} ends on share`).toBe('12-paylas')
    }
  })

  it('shows the verdict card exactly when a verdict pair exists, right after five stars', () => {
    for (const fixture of STORY_FIXTURES) {
      const story = yearStoryFromPayload(fixture.payload)
      const ids = wrapPlan(story).map((item) => item.id)
      const eligible = verdictPair(story) !== null
      expect(ids.includes('32-karar'), `${fixture.id} verdict visibility`).toBe(eligible)
      if (eligible && ids.includes('04-tam-puan')) {
        expect(ids.indexOf('32-karar'), `${fixture.id} verdict position`).toBe(ids.indexOf('04-tam-puan') + 1)
      }
    }
    const compare = yearStoryFromPayload(fixture('compare').payload)
    const plan = wrapPlan(compare).map((item) => item.id)
    expect(verdictPair(compare)).not.toBeNull()
    expect(plan).toContain('32-karar')
    const tinyStory = yearStoryFromPayload(fixture('tiny-three').payload)
    expect(verdictPair(tinyStory)).toBeNull()
    expect(wrapPlan(tinyStory).map((item) => item.id)).not.toContain('32-karar')
  })

  it('retains status-only, short-year and missing-poster edge cases', () => {
    for (const id of ['diary-not-used', 'empty', 'private']) {
      const plan = wrapPlan(yearStoryFromPayload(fixture(id).payload))
      expect(plan.map((item) => item.id), id).toEqual(['00-durum'])
    }
    const tinyOne = wrapPlan(yearStoryFromPayload(fixture('tiny-one').payload)).map((item) => item.id)
    expect(tinyOne).not.toContain('04-tam-puan')
    expect(tinyOne).not.toContain('31-tac')
    expect(tinyOne).toContain('12-paylas')

    const tinyThree = wrapPlan(yearStoryFromPayload(fixture('tiny-three').payload)).map((item) => item.id)
    expect(tinyThree).toContain('04-tam-puan')
    expect(tinyThree).not.toContain('31-tac')
    for (const crowd of ['24-tek', '27-sevdigin', '28-sevmedigin', '25-ortak']) {
      expect(tinyThree, crowd).not.toContain(crowd)
    }

    const missing = wrapPlan(yearStoryFromPayload(fixture('missing-posters').payload)).map((item) => item.id)
    expect(missing).not.toContain('31-tac')
    expect(missing).not.toContain('04-tam-puan')

    const noRatings = wrapPlan(yearStoryFromPayload(fixture('no-ratings').payload)).map((item) => item.id)
    expect(noRatings).not.toContain('31-tac')
    expect(noRatings).not.toContain('32-karar')
  })

  it('marks a reviewed story without a top word as the reviews fallback', () => {
    const base = yearStoryFromPayload(fixture('compare').payload)
    const story = { ...base, reviews: { ...base.reviews, topWord: null } }
    expect(cardPresence(story)['06-incelemeler']).toBe('fallback')
    expect(visibleCards(story).find((card) => card.id === '06-incelemeler')).toEqual({ id: '06-incelemeler', presence: 'fallback' })
    expect(wrapPlan(story).find((item) => item.id === '06-incelemeler')?.state).toBe('fallback')
  })
})
