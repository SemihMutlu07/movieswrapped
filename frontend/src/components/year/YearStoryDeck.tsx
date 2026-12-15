'use client'

import Link from 'next/link'

import { StoryLanguageSwitch } from '@/components/LanguageSwitcher'
import { StoryCard } from '@/components/story-lab/StoryCard'
import { YearStoryPlayer } from '@/components/year/YearStoryPlayer'
import { useOptionalI18n } from '@/i18n/I18nProvider'
import { statusCopy } from '@/lib/story-year/storyCopy'
import type { YearWrappedPayload } from '@/lib/api'
import { yearStoryFromPayload, type WrappedStory } from '@/lib/story-year/fromYearPayload'
import { visibleCards, type StoryCardId } from '@/lib/story-year/cardPlan'
import { isStatusOnly, type StoryNotice } from '@/lib/story-year/wrapStatus'
import { approvedSide, THEMES, type CardId } from '@/lib/story-lab/variant'

import '@/components/story-lab/story-lab.css'
import './year-story.css'

function StatusCard({
  story,
  notice,
  ctaLabel,
}: {
  story: WrappedStory
  notice: StoryNotice
  ctaLabel: string
}) {
  const theme = THEMES.ink
  const locale = useOptionalI18n()?.locale ?? 'tr'
  const text = statusCopy(locale, story.status, story.stats.logs) ?? notice
  return (
    <div className="year-story-frame">
      <div>
        <article
          className="slab-card"
          lang={locale}
          data-card="00-durum"
          data-frame="story"
          data-scale="md"
          data-layout="standard"
          data-poster="flat"
          data-motion="off"
          role="note"
          aria-label={text.title}
          style={{
            ['--bg' as string]: theme.bg,
            ['--fg' as string]: theme.fg,
            ['--hi' as string]: theme.hi,
            ['--hi2' as string]: theme.hi2,
          }}
        >
          <div className="slab-body">
            <p className="slab-kicker hi">{text.kicker}</p>
            <h2 className="slab-h1">{text.title}</h2>
            <p className="slab-copy">@{story.username}</p>
            <p className="slab-copy">{text.body}</p>
            <Link href="/upload" className="slab-btn">{ctaLabel}</Link>
          </div>
        </article>
      </div>
    </div>
  )
}

function HiddenCard({ id }: { id: string }) {
  return (
    <div className="year-story-hidden" data-presence="hidden" data-card={id}>
      <p>Bu kart bu hesapta yok.</p>
    </div>
  )
}

export function YearStoryDeck({
  payload,
  onShare,
  ctaLabel,
  only = null,
}: {
  payload: YearWrappedPayload
  onShare?: () => void
  ctaLabel: string
  /** One beat, for the fixture harness. Null plays the whole story. */
  only?: StoryCardId | null
}) {
  const story = yearStoryFromPayload(payload)
  const plan = visibleCards(story)
  const deck = plan.filter((item) => item.id !== '00-durum')

  if (only === '00-durum' || (only == null && isStatusOnly(story.status))) {
    if (!story.notice) return <HiddenCard id="00-durum" />
    const card = <StatusCard story={story} notice={story.notice} ctaLabel={ctaLabel} />
    if (only === '00-durum') {
      return (
        <div className="year-story" data-testid="year-story" data-status={story.status} data-presence="shown">
          {card}
        </div>
      )
    }
    return (
      <div className="year-player" data-testid="year-story" data-status={story.status} data-player="true" data-presence="shown">
        <div className="year-player-stage">
          <div className="year-lang"><StoryLanguageSwitch /></div>
          {card}
        </div>
      </div>
    )
  }

  if (only && !plan.some((item) => item.id === only)) return <HiddenCard id={only} />

  if (only == null) {
    return (
      <YearStoryPlayer
        story={story}
        cards={deck.map((item) => item.id as CardId)}
        onShareLink={onShare}
      />
    )
  }

  const cards = deck.filter((item) => item.id === only)
  return (
    <div className="year-story" data-testid="year-story" data-status={story.status}>
      {cards.map((item) => {
        const card = item.id as CardId
        const step = deck.findIndex((entry) => entry.id === card)
        return (
          <div key={card} className="year-story-frame" data-presence={item.presence} data-card={card}>
            <StoryCard
              story={story}
              card={card}
              side={{ ...approvedSide(card), motion: 'off' }}
              frame="story"
              play={false}
              step={step}
              steps={deck.length}
              onShare={card === '12-paylas' ? onShare : undefined}
            />
          </div>
        )
      })}
    </div>
  )
}
