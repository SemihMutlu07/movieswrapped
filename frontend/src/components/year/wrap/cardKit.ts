import { filmImageSrc } from '@/lib/story-lab/buildYearStory'
import type { StoryFilm } from '@/lib/story-lab/types'
import type { WrappedStory } from '@/lib/story-year/fromYearPayload'
import type { WrapCopy } from '@/lib/wrap/copy'
import type { WrapLocale } from '@/lib/wrap/locale'

export type CardProps = {
  story: WrappedStory
  copy: WrapCopy
  locale: WrapLocale
  /** Milliseconds into this card. Stops while paused, so nothing moves under a held finger. */
  elapsed: number
  motion: boolean
}

export function countUp(target: number, elapsed: number, delayMs = 350, durMs = 1500): number {
  const t = Math.min(1, Math.max(0, (elapsed - delayMs) / durMs))
  return Math.round(target * (1 - Math.pow(1 - t, 4)))
}

export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}

export function posterOf(film: StoryFilm | null | undefined): string | null {
  return film ? filmImageSrc(film) : null
}
