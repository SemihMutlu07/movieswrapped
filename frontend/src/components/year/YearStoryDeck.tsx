'use client'

import { useState } from 'react'

import type { YearWrappedPayload } from '@/lib/api'
import { yearStoryFromPayload, type WrappedStory } from '@/lib/story-year/fromYearPayload'
import { isStatusOnly } from '@/lib/story-year/wrapStatus'
import { wrapCopy, type WrapCopy } from '@/lib/wrap/copy'
import { deviceWrapLocale, type WrapLocale } from '@/lib/wrap/locale'
import { wrapPlan, type WrapCardId } from '@/lib/wrap/plan'

import { YearStoryPlayer } from './YearStoryPlayer'
import { WrapCardView } from './wrap/WrapCards'

import '@/components/story-lab/story-lab.css'
import './year-story.css'
import './wrap/wrap-story.css'

function HiddenCard({ id }: { id: string }) {
  return (
    <div className="year-story-hidden" data-presence="hidden" data-card={id}>
      <p>Bu kart bu hesapta yok.</p>
    </div>
  )
}

function ctaFor(story: WrappedStory, copy: WrapCopy): { label: string, href: string } {
  if (story.status === 'preparing') {
    return { label: copy.ui.prepareCta, href: `/join?u=${encodeURIComponent(story.username)}&from=year` }
  }
  return { label: copy.ui.zipCta, href: '/upload' }
}

export function YearStoryDeck({
  payload,
  onShare,
  only = null,
}: {
  payload: YearWrappedPayload
  onShare?: () => void
  /** Kept for callers that pass the page's own label; the wrap uses its own copy. */
  ctaLabel?: string
  /** One beat, for the fixture harness. Null plays the whole story. */
  only?: WrapCardId | null
}) {
  const story = yearStoryFromPayload(payload)
  const plan = wrapPlan(story)
  const [locale] = useState<WrapLocale>(() => deviceWrapLocale())
  const copy = wrapCopy(locale)
  const statusOnly = isStatusOnly(story.status)
  const cta = ctaFor(story, copy)

  if (only === '00-durum' || (only == null && statusOnly)) {
    if (!plan.some((item) => item.id === '00-durum')) return <HiddenCard id="00-durum" />
    const card = (
      <div className="wr-frame">
        <WrapCardView story={story} card="00-durum" copy={copy} locale={locale} motion={false} ctaLabel={cta.label} ctaHref={cta.href} />
      </div>
    )
    if (only === '00-durum') {
      return (
        <div className="year-story" data-testid="year-story" data-status={story.status} data-presence="shown">
          <div className="year-story-frame">
            <div className="wr-frame">
              <WrapCardView story={story} card="00-durum" copy={copy} locale={locale} motion={false} ctaLabel={cta.label} ctaHref={cta.href} />
            </div>
          </div>
        </div>
      )
    }
    return (
      <div className="year-player" data-testid="year-story" data-status={story.status} data-player="true" data-presence="shown">
        <div className="year-player-stage">{card}</div>
      </div>
    )
  }

  if (only && !plan.some((item) => item.id === only)) return <HiddenCard id={only} />

  if (only == null) {
    return <YearStoryPlayer story={story} onShareLink={onShare} />
  }

  const item = plan.find((entry) => entry.id === only)
  return (
    <div className="year-story" data-testid="year-story" data-status={story.status}>
      <div className="year-story-frame" data-presence={item?.state ?? 'shown'} data-card={only}>
        <div className="wr-frame">
          <WrapCardView story={story} card={only} copy={copy} locale={locale} motion={false} ctaLabel={cta.label} ctaHref={cta.href} />
        </div>
      </div>
    </div>
  )
}
