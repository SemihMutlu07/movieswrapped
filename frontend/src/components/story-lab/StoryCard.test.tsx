import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { I18nProvider } from '@/i18n/I18nProvider'
import { buildYearStory } from '@/lib/story-lab/buildYearStory'
import { getSemihStory } from '@/lib/story-lab/fixture'
import { approvedSide, type CardId } from '@/lib/story-lab/variant'

import { StoryCard } from './StoryCard'

describe('StoryCard', () => {
  const story = getSemihStory()

  it('renders the total card from the diary, not a hardcoded poster set', () => {
    render(
      <div style={{ width: 390, height: 844 }}>
        <StoryCard story={story} card="02-toplam" side={approvedSide('02-toplam')} frame="story" play={false} />
      </div>,
    )
    expect(screen.getByText('farklı film')).toBeInTheDocument()
    const quiet = { ...story, stats: { ...story.stats, releasesThisYear: 0, rewatches: 0 } }
    const hidden = render(
      <div style={{ width: 390, height: 844 }}>
        <StoryCard story={quiet} card="02-toplam" side={approvedSide('02-toplam')} frame="story" play={false} />
      </div>,
    )
    expect(hidden.container.textContent || '').not.toMatch(/yapımı/)
    hidden.unmount()
    expect(screen.getByText('165')).toBeInTheDocument()
    expect(screen.getByText('262 saat', { exact: false })).toBeInTheDocument()
  })

  it('writes the streak range in the active language', () => {
    render(
      <I18nProvider locale="en">
        <div style={{ width: 390, height: 844 }}>
          <StoryCard story={story} card="13-seri" side={approvedSide('13-seri')} frame="story" play={false} />
        </div>
      </I18nProvider>,
    )
    expect(screen.getByText('11–18 February')).toBeInTheDocument()
    expect(screen.queryByText(/Şubat/)).not.toBeInTheDocument()
  })

  it('keeps the owner’s joke copy on the Zendaya card', () => {
    render(
      <div style={{ width: 390, height: 844 }}>
        <StoryCard story={story} card="09-zendaya" side={approvedSide('09-zendaya')} frame="story" play={false} />
      </div>,
    )
    expect(screen.getByText('BU YIL KAÇ DEFA ZENDAYA İZLEDİN?', { exact: false })).toBeInTheDocument()
    expect(screen.getByText(/Rüyamda zendaya/)).toBeInTheDocument()
  })

  it('renders the new semih cards with real posters and no title placeholder', () => {
    const cards: { id: CardId, text: string, posters: boolean }[] = [
      { id: '03-ilk-son', text: 'CMXXIV', posters: true },
      { id: '04-tam-puan', text: '14', posters: true },
      { id: '16-tekrar', text: '16', posters: true },
      { id: '13-seri', text: '11–18 Şubat', posters: true },
      { id: '14-en-uzun', text: 'La Commune (Paris, 1871)', posters: true },
      { id: '15-kalpler', text: 'Bu günlükte kalp bilgisi yok.', posters: false },
    ]
    for (const card of cards) {
      const { container, unmount } = render(
        <div style={{ width: 390, height: 844 }}>
          <StoryCard story={story} card={card.id} side={approvedSide(card.id)} frame="story" play={false} />
        </div>,
      )
      expect(container.textContent || '').toContain(card.text)
      expect(container.querySelector('.slab-titlecard')).toBeNull()
      const images = container.querySelectorAll('img')
      if (card.posters) {
        expect(images.length).toBeGreaterThan(0)
        for (const image of images) {
          expect(image.getAttribute('src') || '').toMatch(/image\.tmdb\.org|ltrbxd\.com/)
        }
      } else {
        expect(images.length).toBe(0)
      }
      unmount()
    }
  })

  it('prefers a Letterboxd poster and falls back to TMDB instead of a title card', () => {
    const letterboxd = buildYearStory({
      username: 'ada',
      year: 2026,
      asOf: '2026-06-01',
      films: [{
        title: 'Heat',
        watch_date: '2026-01-02',
        rating_fixed: 5,
        slug: 'heat',
        poster_url: 'https://a.ltrbxd.com/resized/film-poster/heat.jpg',
        tmdb_poster: '/heat.jpg',
      }],
      reviews: [],
    })
    const { container, unmount } = render(
      <StoryCard story={letterboxd} card="03-ilk-son" side={approvedSide('03-ilk-son')} frame="story" play={false} />,
    )
    expect(container.querySelector('img')?.getAttribute('src')).toBe('https://a.ltrbxd.com/resized/film-poster/heat.jpg')
    expect(container.querySelector('.slab-titlecard')).toBeNull()
    unmount()

    const tmdbOnly = buildYearStory({
      username: 'ada',
      year: 2026,
      asOf: '2026-06-01',
      films: [{ title: 'Heat', watch_date: '2026-01-02', rating_fixed: 5, slug: 'heat', tmdb_poster: '/heat.jpg' }],
      reviews: [],
    })
    const fallback = render(
      <StoryCard story={tmdbOnly} card="03-ilk-son" side={approvedSide('03-ilk-son')} frame="story" play={false} />,
    )
    expect(fallback.container.querySelector('img')?.getAttribute('src')).toContain('image.tmdb.org/t/p/w780/heat.jpg')
    expect(fallback.container.querySelector('.slab-titlecard')).toBeNull()
    fallback.unmount()

    const neither = buildYearStory({
      username: 'ada',
      year: 2026,
      asOf: '2026-06-01',
      films: [{ title: 'No Poster', watch_date: '2026-01-02', rating_fixed: 5, slug: 'no-poster' }],
      reviews: [],
    })
    const blank = render(
      <StoryCard story={neither} card="03-ilk-son" side={approvedSide('03-ilk-son')} frame="story" play={false} />,
    )
    expect(blank.container.querySelector('img')).toBeNull()
    expect(blank.container.querySelector('.slab-titlecard')).toBeNull()
    blank.unmount()
  })

  it('does not paint stars for a zero or missing rating', () => {
    const story = buildYearStory({
      username: 'ada',
      year: 2026,
      asOf: '2026-06-01',
      films: [
        { title: 'Blank', watch_date: '2026-01-01', rating: 0, slug: 'blank' },
        { title: 'Missing', watch_date: '2026-01-02', rating: null, slug: 'missing' },
      ],
      reviews: [],
    })
    const { container } = render(
      <div style={{ width: 390, height: 844 }}>
        <StoryCard story={story} card="03-ilk-son" side={approvedSide('03-ilk-son')} frame="story" play={false} />
      </div>,
    )
    expect(container.querySelector('.slab-stars')).toBeNull()
    expect(container.querySelector('.slab-titlecard')).toBeNull()
    expect(container.querySelector('img')).toBeNull()
    expect(container.textContent).not.toMatch(/★/)
  })

  it('labels the intro card in the active language', () => {
    const tr = render(
      <StoryCard story={story} card="01-intro" side={approvedSide('01-intro')} frame="story" play={false} />,
    )
    expect(tr.container.querySelector('[data-card="01-intro"]')).toHaveAttribute('aria-label', 'Giriş')
    tr.unmount()

    const en = render(
      <I18nProvider locale="en">
        <StoryCard story={story} card="01-intro" side={approvedSide('01-intro')} frame="story" play={false} />
      </I18nProvider>,
    )
    expect(en.container.querySelector('[data-card="01-intro"]')).toHaveAttribute('aria-label', 'Intro')
    en.unmount()
  })

  it('writes the rewatch count without a second times mark', () => {
    const { container } = render(
      <div style={{ width: 390, height: 844 }}>
        <StoryCard story={story} card="16-tekrar" side={approvedSide('16-tekrar')} frame="story" play={false} />
      </div>,
    )
    const heading = container.querySelector('[data-card="16-tekrar"] .slab-h1')
    expect(heading?.textContent).toBe('kez')
    expect(container.textContent).not.toMatch(/×\s*kez/i)
  })
})
