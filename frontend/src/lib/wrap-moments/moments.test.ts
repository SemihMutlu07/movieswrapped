import { describe, expect, it } from 'vitest'

import { cardPresence, visibleCards } from '@/lib/story-year/cardPlan'
import { STORY_FIXTURES } from '@/lib/story-year/fixtures'
import { wrapDay, yearStoryFromPayload } from '@/lib/story-year/fromYearPayload'
import { yearGuess } from '@/lib/story-year/yearMoments'

import { decadesOf, medianOf, momentCopy, orderOptions, PERSONA_IDS, personaFacts, personaFor, type MomentStats } from './moments'

const base: MomentStats = {
  films: 80, logs: 85, medianYear: 2014, newReleases: 10, rewatches: 3, busiestDay: 2, streakDays: 3,
  topDirector: { name: 'Agnès Varda', count: 3 }, average: 3.4, ratedCount: 70, reviews: 12,
}

describe('persona', () => {
  it('comes from the number that stands out most', () => {
    expect(personaFor(base)).toBe('explorer')
    expect(personaFor({ ...base, medianYear: 1968 })).toBe('timeTraveller')
    expect(personaFor({ ...base, newReleases: 60 })).toBe('firstWeek')
    expect(personaFor({ ...base, rewatches: 30 })).toBe('comfort')
    expect(personaFor({ ...base, busiestDay: 7 })).toBe('marathoner')
    expect(personaFor({ ...base, topDirector: { name: 'Agnès Varda', count: 14 } })).toBe('completionist')
    expect(personaFor({ ...base, average: 2.4 })).toBe('toughCrowd')
    expect(personaFor({ ...base, average: 4.4 })).toBe('easyCrush')
    expect(personaFor({ ...base, reviews: 80 })).toBe('writer')
    expect(personaFor({ ...base, streakDays: 21 })).toBe('regular')
  })

  it('needs enough ratings before it judges someone’s ratings', () => {
    expect(personaFor({ ...base, average: 1, ratedCount: 2 })).toBe('explorer')
  })

  it('opens the reasons with the number behind the name, in both languages', () => {
    const stats = { ...base, busiestDay: 7 }
    expect(personaFacts('marathoner', stats, 'en')[0]).toEqual({ value: '7', label: 'films in one day' })
    expect(personaFacts('marathoner', stats, 'tr')).toHaveLength(3)
    for (const id of PERSONA_IDS) {
      expect(momentCopy('en').personas[id].name).toBeTruthy()
      expect(momentCopy('tr').personas[id].line).toBeTruthy()
      expect(personaFacts(id, base, 'en').length).toBeGreaterThan(0)
    }
  })
})

describe('guess and era', () => {
  it('keeps the same order for the same person and never loses an option', () => {
    expect(orderOptions(['a', 'b', 'c'], 'ada')).toEqual(orderOptions(['a', 'b', 'c'], 'ada'))
    expect([...orderOptions(['a', 'b', 'c'], 'berdan')].sort()).toEqual(['a', 'b', 'c'])
  })

  it('finds the middle year and keeps empty decades', () => {
    expect(medianOf([2020, 1990, 2010])).toBe(2010)
    expect(decadesOf([1971, 1999, 1994])).toEqual([{ decade: 1970, count: 1 }, { decade: 1980, count: 0 }, { decade: 1990, count: 2 }])
  })

  it('asks before the card that gives the answer away', () => {
    for (const fixture of STORY_FIXTURES) {
      const story = yearStoryFromPayload(fixture.payload)
      const ids = visibleCards(story).map((card) => card.id)
      const guess = yearGuess(story)
      if (!ids.includes('18-tahmin')) continue
      const reveal = guess?.kind === 'director' ? '08-oyuncu' : '05-ritim'
      expect(ids.indexOf('18-tahmin'), fixture.id).toBe(ids.indexOf(reveal) - 1)
      expect(guess?.options).toContain(guess?.answer)
    }
  })

  it('ends on who you are, your film of the year, then the share card', () => {
    const story = yearStoryFromPayload(STORY_FIXTURES.find((fixture) => fixture.id === 'heavy')!.payload)
    expect(cardPresence(story)['21-karakter']).toBe('shown')
    expect(visibleCards(story).map((card) => card.id).slice(-3)).toEqual(['21-karakter', '31-tac', '12-paylas'])
  })
})

describe('wrapDay', () => {
  it('is today during the year and December 31 afterwards', () => {
    expect(wrapDay(2026, new Date('2026-12-24T10:00:00Z'))).toBe('2026-12-24')
    expect(wrapDay(2026, new Date('2027-01-08T10:00:00Z'))).toBe('2026-12-31')
  })
})
