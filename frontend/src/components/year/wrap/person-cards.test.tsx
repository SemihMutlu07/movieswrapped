import { render } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const photo = vi.hoisted(() => ({ value: null as string | null }))

vi.mock('@/lib/wrap/people', () => ({
  usePersonPhoto: () => photo.value,
}))

import { WrapCardView } from '@/components/year/wrap/WrapCards'
import { STORY_FIXTURES } from '@/lib/story-year/fixtures'
import { yearStoryFromPayload } from '@/lib/story-year/fromYearPayload'
import { wrapCopy } from '@/lib/wrap/copy'
import { topActors, topDirectors } from '@/lib/wrap/yearStats'

const fixture = (id: string) => STORY_FIXTURES.find((item) => item.id === id)!
const story = yearStoryFromPayload(fixture('with-credits').payload)
const PHOTO = 'https://image.tmdb.org/t/p/h632/portrait.jpg'

describe('person cards', () => {
  beforeEach(() => { photo.value = PHOTO })

  it('shows five actors with real portraits, not film posters', () => {
    const actors = topActors(story, 5)
    expect(actors).toHaveLength(5)
    const { container } = render(<WrapCardView story={story} card="08-oyuncu" copy={wrapCopy('en')} locale="en" motion={false} />)
    const rows = container.querySelectorAll('.wcred-row')
    expect(rows).toHaveLength(5)
    for (const row of rows) {
      const imgs = row.querySelectorAll('img')
      expect(imgs).toHaveLength(1)
      expect(imgs[0].getAttribute('src')).toBe(PHOTO)
    }
    expect(container.querySelector('.wr-credit')).toBeNull()
    const best = actors[0].best ?? actors[0].films[0]
    if (best) expect(rows[0].textContent).toContain(best.displayTitle)
  })

  it('shows directors with best film title and rating', () => {
    const directors = topDirectors(story, 5)
    expect(directors.length).toBeGreaterThan(0)
    const { container } = render(<WrapCardView story={story} card="26-yonetmen" copy={wrapCopy('en')} locale="en" motion={false} />)
    const rows = container.querySelectorAll('.wcred-row')
    expect(rows).toHaveLength(directors.length)
    for (const row of rows) expect(row.querySelector('img')?.getAttribute('src')).toBe(PHOTO)
    for (const [index, entry] of directors.entries()) {
      const best = entry.best ?? entry.films[0]
      if (best) expect(rows[index].querySelector('.wcred-best')?.textContent).toContain(best.displayTitle)
    }
    const rated = directors.find((entry) => (entry.best ?? entry.films[0])?.rating)
    if (rated) {
      const best = (rated.best ?? rated.films[0])!
      const index = directors.indexOf(rated)
      const text = rows[index].querySelector('.wcred-best')?.textContent ?? ''
      expect(text).toContain(best.displayTitle)
      expect(text).toContain('★')
    }
  })

  it('falls back to initials when no photo exists', () => {
    photo.value = null
    const { container } = render(<WrapCardView story={story} card="08-oyuncu" copy={wrapCopy('en')} locale="en" motion={false} />)
    const rows = container.querySelectorAll('.wcred-row')
    expect(rows).toHaveLength(5)
    for (const row of rows) {
      expect(row.querySelector('img')).toBeNull()
      expect(row.querySelector('.wcred-initials')?.textContent?.length).toBeGreaterThan(0)
    }
  })
})
