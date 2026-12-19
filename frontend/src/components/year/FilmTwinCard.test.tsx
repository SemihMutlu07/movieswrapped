import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { I18nProvider } from '@/i18n/I18nProvider'
import { yearStoryFromPayload } from '@/lib/story-year/fromYearPayload'
import { parseFilmTwin } from '@/lib/story-year/filmTwin'
import { visibleCards } from '@/lib/story-year/cardPlan'

import { YearStoryDeck } from './YearStoryDeck'
import { FilmTwinCard } from './FilmTwinCard'
import { STORY_FIXTURES } from '@/lib/story-year/fixtures'

const twinFixture = STORY_FIXTURES.find((fixture) => fixture.id === 'film-twin')!
const tinyFixture = STORY_FIXTURES.find((fixture) => fixture.id === 'tiny-three')!

describe('FilmTwinCard', () => {
  it('renders the twin, posters, follow link, and opt-out', () => {
    const story = yearStoryFromPayload(twinFixture.payload)
    expect(story.filmTwin).not.toBeNull()
    render(
      <I18nProvider locale="en">
        <div style={{ width: 390, height: 844 }}>
          <FilmTwinCard story={story} twin={story.filmTwin!} step={3} steps={8} />
        </div>
      </I18nProvider>,
    )
    expect(screen.getByText('@deniz')).toBeInTheDocument()
    expect(screen.getByText('87%')).toBeInTheDocument()
    expect(screen.getByText('23 shared films')).toBeInTheDocument()
    const follow = screen.getByRole('link', { name: 'Follow on Letterboxd' })
    expect(follow).toHaveAttribute('href', 'https://letterboxd.com/deniz/')
    expect(follow).toHaveAttribute('target', '_blank')
    expect(follow).toHaveAttribute('rel', 'noopener noreferrer')
    const optOut = screen.getByRole('link', { name: 'Opt out of Film Twin' })
    expect(optOut.getAttribute('href') || '').toMatch(/^mailto:semihmutlu220@gmail.com\?subject=/)
    const images = screen.getAllByRole('img')
    expect(images).toHaveLength(3)
    for (const image of images) {
      expect(image.getAttribute('src') || '').toMatch(/ltrbxd\.com/)
    }
  })

  it('omits the card from the deck when film_twin is absent', () => {
    const story = yearStoryFromPayload(tinyFixture.payload)
    expect(story.filmTwin).toBeNull()
    expect(visibleCards(story).some((card) => card.id === '17-ikiz')).toBe(false)
    render(
      <YearStoryDeck payload={tinyFixture.payload} ctaLabel="Upload a ZIP instead" only="17-ikiz" />,
    )
    expect(screen.getByText('Bu kart bu hesapta yok.')).toBeInTheDocument()
    expect(screen.queryByText('Follow on Letterboxd')).not.toBeInTheDocument()
  })

  it('omits the card when a signature film has no poster', () => {
    const payload = structuredClone(twinFixture.payload)
    payload.stats!.film_twin!.gift_film!.poster = ''
    expect(parseFilmTwin(payload)).toBeNull()
    const story = yearStoryFromPayload(payload)
    expect(story.filmTwin).toBeNull()
    expect(visibleCards(story).some((card) => card.id === '17-ikiz')).toBe(false)
  })

  it('shows the card in the fixture deck when film_twin is complete', () => {
    render(
      <I18nProvider locale="en">
        <YearStoryDeck payload={twinFixture.payload} ctaLabel="Upload a ZIP instead" only="17-ikiz" />
      </I18nProvider>,
    )
    expect(screen.getByText('@deniz')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Follow on Letterboxd' })).toBeInTheDocument()
  })
})
