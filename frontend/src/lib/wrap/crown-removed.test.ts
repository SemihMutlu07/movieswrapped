import { describe, expect, it } from 'vitest'

import { storyFixture } from '@/lib/story-year/fixtures'
import { yearStoryFromPayload } from '@/lib/story-year/fromYearPayload'

import { WRAP_CARD_IDS, wrapPlan } from './plan'

const planIds = (id: string) => {
  const fixture = storyFixture(id)
  if (!fixture) throw new Error(`missing fixture ${id}`)
  return wrapPlan(yearStoryFromPayload(fixture.payload)).map((card) => card.id)
}

describe('crown card removed', () => {
  it('never plans the film-of-the-year card', () => {
    for (const id of ['compare', 'with-credits']) {
      expect(planIds(id), id).not.toContain('31-tac')
    }
  })

  it('has no film-of-the-year card in the card list', () => {
    expect(WRAP_CARD_IDS as readonly string[]).not.toContain('31-tac')
  })
})
