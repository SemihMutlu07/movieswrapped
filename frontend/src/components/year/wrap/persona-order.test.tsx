import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { storyFixture } from '@/lib/story-year/fixtures'
import { yearStoryFromPayload } from '@/lib/story-year/fromYearPayload'
import { wrapCopy } from '@/lib/wrap/copy'

import { PersonaCard, TYPE_CLUES_MS, TYPE_LANDS_MS, TYPE_OPENS_MS } from './TouchCards'

describe('PersonaCard behavior-first reveal choreography', () => {
  const story = yearStoryFromPayload(storyFixture('heavy')!.payload)
  const copy = wrapCopy('en')

  it('shows behavioral clues first, then runs the spin animation, then opens the persona', () => {
    const first = render(<PersonaCard story={story} copy={copy} locale="en" elapsed={400} motion />)
    expect(first.container.querySelector('.wr-type')?.getAttribute('data-stage')).toBe('clues')
    expect(first.container.querySelector('.wr-type')?.getAttribute('data-color')).toBe('wait')
    expect(first.container.querySelector('.wr-after')?.getAttribute('data-open')).toBe('true')
    expect(first.container.querySelectorAll('.wr-facts > div').length).toBeGreaterThan(0)
    first.unmount()

    const spinning = render(<PersonaCard story={story} copy={copy} locale="en" elapsed={TYPE_CLUES_MS + 250} motion />)
    expect(spinning.container.querySelector('.wr-type')?.getAttribute('data-stage')).toBe('spinning')
    expect(spinning.container.querySelector('.wr-spin')).not.toBeNull()
    spinning.unmount()

    const landed = render(<PersonaCard story={story} copy={copy} locale="en" elapsed={TYPE_LANDS_MS + 100} motion />)
    expect(landed.container.querySelector('.wr-type')?.getAttribute('data-stage')).toBe('landed')
    expect(landed.container.querySelector('.wr-stop')).not.toBeNull()
    landed.unmount()

    const opened = render(<PersonaCard story={story} copy={copy} locale="en" elapsed={TYPE_OPENS_MS + 100} motion />)
    expect(opened.container.querySelector('.wr-type')?.getAttribute('data-stage')).toBe('open')
    expect(opened.container.querySelector('.wr-type')?.getAttribute('data-open')).toBe('true')
  })
})
