import { describe, expect, it } from 'vitest'

import { STORY_FIXTURES } from '@/lib/story-year/fixtures'
import { yearStoryFromPayload } from '@/lib/story-year/fromYearPayload'

import { calendarPosters, compareTones, heatCells, lineupTiers, mosaicGrid, toneOf, upperTitle, wrapMosaicFilms, wrapMosaicLayout, type DesignFilm } from './draw'
import { availableDesigns, designDataFromStory, designPosterSrc } from './index'

const film = (title: string, rating: number | null): DesignFilm => ({ key: title, title, date: '2026-01-01', rating, src: null })
const pixels = (r: number, g: number, b: number) => new Uint8ClampedArray([r, g, b, 255, r, g, b, 255])

describe('mosaic', () => {
  it('fits every poster in the space with the biggest cells', () => {
    for (const count of [1, 9, 97, 166, 260]) {
      const grid = mosaicGrid(count, 1080, 1420, 4)
      expect(grid.cols * grid.rows).toBeGreaterThanOrEqual(count)
      expect(grid.rows * (grid.h + 4) - 4).toBeLessThanOrEqual(1420)
    }
  })

  it('sorts colours round the wheel, then greys from dark to light', () => {
    const colours = { white: pixels(245, 245, 245), blue: pixels(30, 60, 220), black: pixels(8, 8, 8), red: pixels(220, 20, 20), green: pixels(30, 190, 60) }
    const order = Object.entries(colours).map(([name, data]) => ({ name, tone: toneOf(data) })).sort((a, b) => compareTones(a.tone, b.tone)).map((item) => item.name)
    expect(order).toEqual(['red', 'green', 'blue', 'black', 'white'])
  })
})

describe('line-up', () => {
  it('bills films by the person’s own ratings', () => {
    const tiers = lineupTiers([film('B', 5), film('A', 5), film('C', 4.5), film('D', 3), film('E', null)])
    expect(tiers.map((tier) => [tier.id, tier.films.map((item) => item.title)])).toEqual([['headliners', ['A', 'B']], ['special', ['C']], ['official', ['D', 'E']]])
  })

  it('still has headliners when nobody got five stars, and none when nothing was rated', () => {
    expect(lineupTiers([film('A', 4), film('B', 2)])[0]).toMatchObject({ id: 'headliners', stars: '★★★★' })
    expect(lineupTiers([film('A', null)]).map((tier) => tier.id)).toEqual(['official'])
  })

  it('uppercases English and Turkish titles by their own rules', () => {
    expect(upperTitle('Inside Llewyn Davis')).toBe('INSIDE LLEWYN DAVIS')
    expect(upperTitle('Kış Uykusu gibi')).toBe('KIŞ UYKUSU GİBİ')
  })
})

describe('calendar', () => {
  it('has one cell per day, weeks starting on Monday', () => {
    const cells = heatCells(2026, [{ date: '2026-01-01' }, { date: '2026-01-01' }])
    expect(cells).toHaveLength(365)
    expect(cells[0]).toEqual({ date: '2026-01-01', count: 2, week: 0, day: 3 })
    expect(heatCells(2028, [])).toHaveLength(366)
  })
})

describe('which designs show up', () => {
  it('offers only what the year can fill', () => {
    const data = (id: string) => designDataFromStory(yearStoryFromPayload(STORY_FIXTURES.find((fixture) => fixture.id === id)!.payload))
    expect(availableDesigns(data('tiny-one'))).toEqual(['card'])
    expect(availableDesigns(data('heavy'))).toContain('calendar')
  })

  it('asks for small posters through our own proxy', () => {
    const src = designPosterSrc({ posterPath: '/abc.jpg', posterUrl: null })
    expect(decodeURIComponent(src ?? '')).toBe('/api/poster-proxy?src=https://image.tmdb.org/t/p/w185/abc.jpg')
  })
})

describe('wrap mosaic and calendar sources', () => {
  const data = (id: string) => designDataFromStory(yearStoryFromPayload(STORY_FIXTURES.find((fixture) => fixture.id === id)!.payload))

  it('keeps wrap mosaic to whole rows and at most 120 posters', () => {
    const heavy = data('heavy')
    const layout = wrapMosaicLayout(Math.min(120, heavy.films.filter((film) => film.src).length))
    expect(layout.tiles).toBe(layout.cols * layout.rows)
    expect(wrapMosaicFilms(heavy).length).toBeLessThanOrEqual(120)
    expect(wrapMosaicFilms(heavy).length).toBe(wrapMosaicLayout(Math.min(120, heavy.films.filter((film) => film.src).length)).tiles)
  })

  it('loads only the calendar posters the card paints', () => {
    const year = data('compare')
    const painted = calendarPosters(year)
    expect(painted.length).toBeGreaterThan(0)
    expect(painted.length).toBeLessThan(year.logs.length)
  })
})
