import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { YearShareCard } from '@/components/year/wrap/YearShareCard'
import { STORY_FIXTURES } from '@/lib/story-year/fixtures'
import { yearStoryFromPayload } from '@/lib/story-year/fromYearPayload'

import { SHARE_COLORS, type CardShareDesign } from './share'
import { averageRating, hoursWatched, topActors, topDirectors } from './yearStats'

const PERSON_PHOTO = 'https://image.tmdb.org/t/p/h632/test-person.jpg'

vi.mock('@/lib/wrap/people', () => ({
  usePersonPhoto: () => PERSON_PHOTO,
}))

const fixture = (id: string) => STORY_FIXTURES.find((item) => item.id === id)!
const story = yearStoryFromPayload(fixture('compare').payload)

describe('share card designs', () => {
  it('badge shows hours and average with no "Your picks" line', () => {
    const { container } = render(<YearShareCard story={story} design="badge" />)
    const text = container.textContent ?? ''
    expect(text).toContain('Absolute')
    expect(text).toContain('Cinema')
    expect(text).toContain(`${story.stats.hours}h`)
    expect(text).toContain(`${story.stats.average.toFixed(1)} ★`)
    expect(text).not.toContain('Your picks')
    expect(text).not.toContain('@')
  })

  it('picks renders hours, average, one director and one crush with portraits and best films', () => {
    const { container } = render(<YearShareCard story={story} design="picks" />)
    const text = container.textContent ?? ''
    const hours = Math.round(hoursWatched(story))
    const average = averageRating(story)!
    const [director] = topDirectors(story, 1)
    const [crush] = topActors(story, 1)
    expect(text).toContain(`${hours}h`)
    expect(text).toContain(`${average.toFixed(1)}★`)
    expect(text).toContain('Top director')
    expect(text).toContain('Your on-screen crush')
    expect(text).toContain(director.name)
    expect(text).toContain(director.best!.displayTitle)
    expect(text).toContain(`${director.best!.rating}★`)
    expect(text).toContain(crush.name)
    expect(text).toContain(crush.best!.displayTitle)
    expect(text).toContain(`${crush.best!.rating}★`)
    expect(container.querySelectorAll('.picks-pick')).toHaveLength(2)
    expect(text).not.toContain('Top 5')
    expect(text).not.toContain(topDirectors(story, 2)[1].name)
    expect(text).not.toContain(topActors(story, 2)[1].name)
    expect(text).not.toContain('Film of the year')
    expect(text).not.toContain('Best rated film')
    expect(text).not.toContain('@')
    const images = [...container.querySelectorAll('.picks-pic img')]
    expect(images).toHaveLength(2)
    for (const img of images) {
      expect(img.getAttribute('src')).toBe(PERSON_PHOTO)
      expect(img.getAttribute('crossorigin')).toBeNull()
    }
    const exported = render(<YearShareCard story={story} design="picks" mode="export" />)
    for (const img of exported.container.querySelectorAll('.picks-pic img')) {
      expect(img.getAttribute('crossorigin')).toBe('anonymous')
    }
  })

  it('picks hides the credits grid when the diary has no credits', () => {
    const bare = yearStoryFromPayload(fixture('no-credits').payload)
    const { container } = render(<YearShareCard story={bare} design="picks" />)
    expect(container.querySelector('.picks-creds')).toBeNull()
    expect(container.querySelector('img')).toBeNull()
  })

  it('credits renders people photos, not film posters, and uses crossOrigin on export', () => {
    const { container } = render(<YearShareCard story={story} design="credits" />)
    const text = container.textContent ?? ''
    expect(text).toContain('Top actors')
    expect(text).toContain('Top directors')
    const images = [...container.querySelectorAll('img')]
    expect(images.length).toBe(topActors(story, 5).length + topDirectors(story, 5).length)
    for (const image of images) {
      expect(image.getAttribute('src')).toBe(PERSON_PHOTO)
      expect(image.getAttribute('crossorigin')).toBeNull()
    }
    expect(text).not.toContain('@')

    const exported = render(<YearShareCard story={story} design="credits" mode="export" />)
    for (const image of exported.container.querySelectorAll('img')) {
      expect(image.getAttribute('crossorigin')).toBe('anonymous')
    }
  })

  it('none of the share designs prints a username', () => {
    const designs: CardShareDesign[] = ['badge', 'picks', 'mosaic', 'filmstrip', 'credits']
    for (const design of designs) {
      const { container, unmount } = render(<YearShareCard story={story} design={design} />)
      expect(container.textContent ?? '', design).not.toContain('@')
      unmount()
    }
  })

  it('badge title and pill colors come from the --ca CSS var, never a hardcoded hex', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/components/year/wrap/wrap-story.css'), 'utf8')
    const titleRule = /\.wr-share \.bdg-title span \{([^}]*)\}/.exec(css)?.[1] ?? ''
    const pillRule = /\.wr-share \.bdg-pill \{([^}]*)\}/.exec(css)?.[1] ?? ''
    expect(titleRule).toContain('var(--ca)')
    expect(titleRule).not.toMatch(/#[0-9a-f]{3,8}/i)
    expect(pillRule).toContain('var(--ca)')
    expect(pillRule).not.toMatch(/#[0-9a-f]{3,8}/i)

    const { container } = render(<YearShareCard story={story} design="badge" color="orange" />)
    const root = container.querySelector<HTMLElement>('.wr-share')!
    expect(root.style.getPropertyValue('--ca')).toBe(SHARE_COLORS.orange.accent)
  })

  it('keeps the accent at 4.5:1 on every share color', () => {
    const light = (hex: string) => {
      const channels = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
        .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
    }
    const ratio = (a: string, b: string) => {
      const x = light(a)
      const y = light(b)
      return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
    }
    for (const [id, theme] of Object.entries(SHARE_COLORS)) {
      expect(ratio(theme.accent, theme.ground), id).toBeGreaterThanOrEqual(4.5)
      expect(ratio(theme.ground, theme.accent), id).toBeGreaterThanOrEqual(4.5)
    }
  })
})
