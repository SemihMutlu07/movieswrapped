import type { WrappedStory } from './fromYearPayload'
import { WRAP_CARD_IDS, wrapPlan, type WrapCardId, type WrapCardState } from '@/lib/wrap/plan'

export type CardPresence = WrapCardState | 'hidden'
export type StoryCardId = WrapCardId

/** Every card's state on this story, including the hidden ones. */
export function cardPresence(story: WrappedStory): Record<StoryCardId, CardPresence> {
  const shown = new Map(wrapPlan(story).map((item) => [item.id, item.state]))
  const all = {} as Record<StoryCardId, CardPresence>
  for (const id of WRAP_CARD_IDS) all[id] = shown.get(id) ?? 'hidden'
  return all
}

export function visibleCards(story: WrappedStory): { id: StoryCardId, presence: Exclude<CardPresence, 'hidden'> }[] {
  return wrapPlan(story).map((item) => ({ id: item.id, presence: item.state }))
}
