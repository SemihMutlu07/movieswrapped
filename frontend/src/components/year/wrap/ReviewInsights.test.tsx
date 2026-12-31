import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import ReviewInsights, { type InsightReview } from './ReviewInsights'

const reviews: InsightReview[] = [
  {
    title: 'Heat',
    slug: 'heat',
    date: '2026-02-14',
    text: 'midnight neon corridor echoes through the quiet city',
    likes: 17,
    rating: 4.5,
  },
  {
    title: 'Fargo',
    slug: 'fargo',
    date: '2026-03-02',
    text: 'midnight snow and a quiet corridor',
    likes: 3,
    rating: 4,
  },
  {
    title: 'Empty',
    date: '2026-04-01',
    text: '   ',
    likes: 99,
  },
]

describe('ReviewInsights', () => {
  it('renders the written review count and stats', () => {
    const { container } = render(<ReviewInsights reviews={reviews} locale="tr" />)
    expect(screen.getByLabelText('İnceleme özeti')).toBeInTheDocument()
    expect(container.querySelector('.ri-count')?.textContent).toBe('2')
    expect(container.querySelectorAll('.ri-metric-value')[0]?.textContent).toBe('7.0')
    expect(container.querySelectorAll('.ri-metric-value')[1]?.textContent).toBe('119')
    expect(screen.getByText(/kelime \/ inceleme/)).toBeInTheDocument()
    expect(container.querySelector('.ri-longest .ri-film')?.textContent).toBe('Heat')
    expect(screen.getAllByText('17 beğeni').length).toBeGreaterThan(0)
  })

  it('renders most-used-word chips', () => {
    const { container } = render(<ReviewInsights reviews={reviews} locale="tr" />)
    expect(screen.getByText(/en çok kullanılan kelimeler/i)).toBeInTheDocument()
    const chips = [...container.querySelectorAll('.ri-chip')].map((chip) => chip.textContent)
    expect(chips).toContain('midnight 2')
    expect(chips).toContain('corridor 2')
    expect(chips).toContain('quiet 2')
    expect(chips.length).toBeLessThanOrEqual(10)
  })

  it('returns null when there are no written reviews', () => {
    const { container } = render(
      <ReviewInsights reviews={[{ title: 'A', text: '   ', likes: 5 }, { title: 'B', text: '' }]} />,
    )
    expect(container).toBeEmptyDOMElement()
    const empty = render(<ReviewInsights reviews={[]} />)
    expect(empty.container).toBeEmptyDOMElement()
  })

  it('hides duplicate count when embedded, replaces 0 likes with total words, and highlights signature word', () => {
    const zeroLikeReviews: InsightReview[] = [
      { title: 'Borat', text: 'Every frame stays quiet and patient until the quiet final cut.', likes: 0 },
      { title: 'Heat', text: 'Quiet neon streets feel quiet again.', likes: 0 },
    ]
    const { container } = render(<ReviewInsights reviews={zeroLikeReviews} locale="en" hideCount />)
    expect(container.querySelector('.ri-count')).toBeNull()
    expect(screen.queryByText(/total likes/i)).toBeNull()
    expect(screen.getByText(/total words/i)).toBeInTheDocument()
    expect(container.querySelector('.ri-signature')?.textContent).toBe('“quiet”')
    expect(container.querySelector('.ri-signature-count')?.textContent).toBe('×4')
    const chips = [...container.querySelectorAll('.ri-chip')].map((c) => c.textContent ?? '')
    expect(chips.some((c) => c.startsWith('every '))).toBe(false)
  })
})
