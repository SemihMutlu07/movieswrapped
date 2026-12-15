import { describe, expect, it } from 'vitest'

import { formatDayMonth, formatRange } from '@/lib/story-lab/turkish'

import { storyCopy, storyDecimal, storyPlural } from './storyCopy'

describe('story locale', () => {
  it('writes dates and month names in the active language', () => {
    expect(formatDayMonth('2026-01-01', 'upper', 'en')).toBe('1 JANUARY')
    expect(formatDayMonth('2026-12-02', 'upper', 'tr')).toBe('2 ARALIK')
    expect(formatRange('2026-02-11', '2026-02-18', 'en')).toBe('11–18 February')
    expect(formatRange('2026-02-11', '2026-02-18')).toBe('11–18 Şubat')
  })

  it('formats decimals and plurals with Intl rules', () => {
    expect(storyDecimal('en', 1.7)).toBe('1.7')
    expect(storyDecimal('tr', 1.7)).toBe('1,7')
    expect(storyPlural('en', 1, 'log', 'logs')).toBe('log')
    expect(storyPlural('en', 2, 'log', 'logs')).toBe('logs')
    expect(new Intl.PluralRules('tr').select(1)).toBe('one')
    expect(storyCopy('en').filmsWord(1)).toBe('film')
    expect(storyCopy('en').filmsWord(4)).toBe('films')
    expect(storyCopy('en').logs(1)).toBe('log')
    expect(storyCopy('en').ratedLine(1)).toBe('1 rated film.')
    expect(storyCopy('en').clubPace(12, 1.7)).toBe('12 days until 31 December. 1.7 films a day.')
    expect(storyCopy('tr').filmsWord(1)).toBe('film')
    expect(storyCopy('tr').clubPace(12, 1.7)).toContain('1,7')
  })
})
