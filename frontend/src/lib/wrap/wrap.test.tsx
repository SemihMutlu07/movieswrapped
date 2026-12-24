import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { WrapCardView } from '@/components/year/wrap/WrapCards'
import { YearShareCard } from '@/components/year/wrap/YearShareCard'
import { STORY_FIXTURES } from '@/lib/story-year/fixtures'
import { yearStoryFromPayload } from '@/lib/story-year/fromYearPayload'
import { yearGuess } from '@/lib/story-year/yearMoments'

import { parseCompare, type WrapCompare } from './compare'
import { wrapCopy, wrapDate, wrapInt, wrapOneDecimal } from './copy'
import { parseFilmTwin } from '@/lib/story-year/filmTwin'
import { WRAP_LOCALES, resolveWrapLocale, wrapLocaleFromQuery } from './locale'
import { INK_PALETTE, paletteFromHue } from './palette'
import { WRAP_CARD_IDS, wrapPlan } from './plan'

const fixture = (id: string) => STORY_FIXTURES.find((item) => item.id === id)!

const compare: WrapCompare = {
  people: 592,
  percentile: 87,
  only: ['heat', 'aftersun'],
  shared: { count: 2, slugs: ['heat', 'aftersun'] },
  loved: { slug: 'heat', you: 5, them: 3.1, raters: 16 },
  missed: { slug: 'blue-velvet', you: 1.5, them: 4, raters: 34 },
}

describe('wrap locale', () => {
  it('takes the first device language it speaks, else English', () => {
    expect(resolveWrapLocale(['tr-TR', 'en-US'])).toBe('tr')
    expect(resolveWrapLocale(['de-DE', 'fr-CA'])).toBe('fr')
    expect(resolveWrapLocale(['zh-CN'])).toBe('zh')
    expect(resolveWrapLocale(['pt-PT'])).toBe('pt')
    expect(resolveWrapLocale(['in-ID'])).toBe('id')
    expect(resolveWrapLocale(['es-419'])).toBe('es')
    expect(resolveWrapLocale(['ja-JP'])).toBe('en')
    expect(resolveWrapLocale([])).toBe('en')
  })

  it('lets ?lang= win, including the two-part tags', () => {
    expect(resolveWrapLocale(['tr-TR'], 'en')).toBe('en')
    expect(wrapLocaleFromQuery('zh-tw')).toBe('zh')
    expect(wrapLocaleFromQuery('pt-br')).toBe('pt')
    expect(wrapLocaleFromQuery('nope')).toBeNull()
  })

  it('formats numbers and days the way each language writes them', () => {
    expect(wrapOneDecimal('tr', 10.5)).toBe('10,5')
    expect(wrapOneDecimal('en', 10.5)).toBe('10.5')
    expect(wrapOneDecimal('fr', 1.25)).toBe('1,3')
    expect(wrapInt('en', 592)).toBe('592')
    expect(wrapDate('tr', '2026-12-22', 'upper')).toBe('22 ARALIK')
    expect(wrapDate('en', '2026-12-22')).toBe('December 22')
  })
})

describe('wrap copy', () => {
  it('has every line in every language', () => {
    const keys = Object.keys(wrapCopy('en'))
    for (const locale of WRAP_LOCALES) {
      const copy = wrapCopy(locale)
      for (const key of keys) {
        expect(copy[key as keyof typeof copy], `${locale}.${key}`).toBeTruthy()
      }
      for (const persona of Object.keys(wrapCopy('en').personas)) {
        expect(copy.personas[persona as keyof typeof copy.personas].name, `${locale} persona ${persona}`).toBeTruthy()
      }
    }
  })

  it('keeps the Turkish lines calm and suffix-free around numbers', () => {
    const tr = wrapCopy('tr')
    expect(tr.percentile('87', '592')).toEqual(['592 kişiyle kıyasla senden az izleyen: ', '%87', ''])
    expect(tr.onlyLine('27', '592')).toEqual(['Bu ', '27', ' filmi 592 kişiden kimse izlememiş.'])
    expect(tr.fiveOne).toBe('Zaten tek filme 5 yıldız vermişsin.')
    expect(tr.fiveTwo).toBe('İki filme 5 yıldız vermişsin zaten.')
    expect(tr.lovedLine).toBe('Kanaat önderi.')
  })
})

describe('compare', () => {
  it('reads a healthy block', () => {
    expect(parseCompare({ compare })).toEqual(compare)
  })

  it('is null when it is missing, null, or from too few people', () => {
    expect(parseCompare({})).toBeNull()
    expect(parseCompare({ compare: null })).toBeNull()
    expect(parseCompare({ compare: { ...compare, people: 99 } })).toBeNull()
    expect(parseCompare({ compare: { ...compare, percentile: 'high' } })).toBeNull()
    expect(parseCompare(null)).toBeNull()
  })

  it('drops a loved or missed film that does not meet the backend rules', () => {
    const fewRaters = parseCompare({ compare: { ...compare, loved: { ...compare.loved!, raters: 9 } } })
    expect(fewRaters?.loved).toBeNull()
    const close = parseCompare({ compare: { ...compare, missed: { ...compare.missed!, you: 3.6, them: 4 } } })
    expect(close?.missed).toBeNull()
    const noSlugs = parseCompare({ compare: { ...compare, shared: { count: 3, slugs: [] } } })
    expect(noSlugs?.shared).toBeNull()
  })
})

describe('wrap plan', () => {
  it('never carries the rewatch or the club card, and ends on the share page', () => {
    for (const item of STORY_FIXTURES) {
      const plan = wrapPlan(yearStoryFromPayload(item.payload)).map((card) => card.id)
      expect(plan).not.toContain('16-tekrar')
      expect(plan).not.toContain('11-kulup')
      expect(plan).not.toContain('10-you-can-see-everything')
      if (plan.length > 1) expect(plan.at(-1)).toBe('12-paylas')
      for (const id of plan) expect(WRAP_CARD_IDS).toContain(id)
    }
  })

  it('hides the four crowd cards when compare is absent', () => {
    const plan = wrapPlan(yearStoryFromPayload(fixture('with-credits').payload)).map((card) => card.id)
    for (const card of ['22-yuzde', '24-tek', '27-sevdigin', '28-sevmedigin', '25-ortak']) {
      expect(plan, card).not.toContain(card)
    }
    expect(plan).toContain('08-oyuncu')
    expect(plan).toContain('26-yonetmen')
    expect(plan).toContain('23-saat')
  })

  it('shows the crowd cards when compare is present and the year has volume', () => {
    const plan = wrapPlan(yearStoryFromPayload(fixture('compare').payload)).map((card) => card.id)
    for (const card of ['22-yuzde', '24-tek', '27-sevdigin', '28-sevmedigin', '25-ortak']) {
      expect(plan, card).toContain(card)
    }
    expect(plan.indexOf('27-sevdigin')).toBeLessThan(plan.indexOf('28-sevmedigin'))
  })

  it('is a short story under ten logs: no crowd cards even with compare', () => {
    const payload = structuredClone(fixture('tiny-three').payload)
    payload.compare = compare
    const plan = wrapPlan(yearStoryFromPayload(payload)).map((card) => card.id)
    expect(plan).toContain('22-yuzde')
    for (const card of ['24-tek', '27-sevdigin', '28-sevmedigin', '25-ortak']) {
      expect(plan, card).not.toContain(card)
    }
  })

  it('asks the guess right before the card that answers it', () => {
    const payload = structuredClone(fixture('compare').payload)
    const plan = wrapPlan(yearStoryFromPayload(payload)).map((card) => card.id)
    const story = yearStoryFromPayload(payload)
    const guess = yearGuess(story)
    expect(guess).not.toBeNull()
    const reveal = guess?.kind === 'director' ? '26-yonetmen' : '05-ritim'
    expect(plan.indexOf('18-tahmin')).toBe(plan.indexOf(reveal) - 1)
  })
})

describe('palette', () => {
  it('turns a hue into a dark ground and a light accent', () => {
    const palette = paletteFromHue(0.05)
    const channel = (hex: string, index: number) => parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16)
    expect(channel(palette.bg, 0)).toBeGreaterThan(channel(palette.bg, 2))
    expect(channel(palette.bg, 0)).toBeLessThan(90)
    expect(channel(palette.acc, 0)).toBeGreaterThan(200)
    expect(palette.num).toBe(palette.acc)
  })
})

describe('share card', () => {
  it('stays English whatever the wrap language', () => {
    const story = yearStoryFromPayload(fixture('compare').payload)
    render(<YearShareCard story={story} />)
    expect(screen.getByText('@yeliz')).toBeInTheDocument()
    expect(screen.getByText('2026')).toBeInTheDocument()
    expect(screen.getByText('films')).toBeInTheDocument()
    expect(screen.getByText('hours')).toBeInTheDocument()
    expect(screen.getByText('only you')).toBeInTheDocument()
    expect(screen.getByText('five stars')).toBeInTheDocument()
    expect(screen.getByText(/favourite actor/)).toBeInTheDocument()
    expect(screen.getByText(/favourite director/)).toBeInTheDocument()
    expect(screen.getByText('movieswrapped.com')).toBeInTheDocument()
  })

  it('drops the compare columns when the block is missing', () => {
    const story = yearStoryFromPayload(fixture('with-credits').payload)
    render(<YearShareCard story={story} />)
    expect(screen.queryByText('only you')).not.toBeInTheDocument()
    expect(screen.getByText('films')).toBeInTheDocument()
  })
})

describe('film twin card', () => {
  const twinStory = yearStoryFromPayload(fixture('film-twin').payload)

  it('shows the twin, the three posters, the follow link and the opt-out', () => {
    render(
      <WrapCardView story={twinStory} card="17-ikiz" copy={wrapCopy('en')} locale="en" motion={false} />,
    )
    expect(screen.getByText('@deniz')).toBeInTheDocument()
    expect(screen.getByText('87%')).toBeInTheDocument()
    expect(screen.getByText('23 shared films')).toBeInTheDocument()
    const follow = screen.getByRole('link', { name: 'Follow on Letterboxd' })
    expect(follow).toHaveAttribute('href', 'https://letterboxd.com/deniz/')
    expect(follow).toHaveAttribute('target', '_blank')
    expect(follow).toHaveAttribute('rel', 'noopener noreferrer')
    const optOut = screen.getByRole('link', { name: 'Opt out of Film Twin' })
    expect(optOut.getAttribute('href') || '').toMatch(/^mailto:semihmutlu220@gmail\.com\?subject=/)
    const images = screen.getAllByRole('img')
    expect(images).toHaveLength(3)
    for (const image of images) {
      expect(image.getAttribute('src') || '').toMatch(/ltrbxd\.com/)
    }
  })

  it('is not planned when a signature film has no poster', () => {
    const payload = structuredClone(fixture('film-twin').payload)
    payload.stats!.film_twin!.gift_film!.poster = ''
    expect(parseFilmTwin(payload)).toBeNull()
    const plan = wrapPlan(yearStoryFromPayload(payload)).map((card) => card.id)
    expect(plan).not.toContain('17-ikiz')
  })
})

describe('wrap palette', () => {
  it('never builds a yellow or lime card', () => {
    for (const degrees of [32, 45, 60, 90, 105]) expect(paletteFromHue(degrees / 360)).toEqual(INK_PALETTE)
    for (const degrees of [10, 140, 220, 330]) expect(paletteFromHue(degrees / 360)).not.toEqual(INK_PALETTE)
  })
})
