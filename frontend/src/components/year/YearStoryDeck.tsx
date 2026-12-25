'use client'

import Link from 'next/link'

import { StoryLanguageSwitch } from '@/components/LanguageSwitcher'
import { StoryCard } from '@/components/story-lab/StoryCard'
import { FilmTwinCard } from '@/components/year/FilmTwinCard'
import { YearMomentCard } from '@/components/year/YearMomentCard'
import { YearStoryPlayer } from '@/components/year/YearStoryPlayer'
import { useOptionalI18n } from '@/i18n/I18nProvider'
import { statusCopy } from '@/lib/story-year/storyCopy'
import type { YearWrappedPayload } from '@/lib/api'
import { yearStoryFromPayload, type WrappedStory } from '@/lib/story-year/fromYearPayload'
import { visibleCards, type StoryCardId } from '@/lib/story-year/cardPlan'
import { isMoment } from '@/lib/story-year/yearMoments'
import { isStatusOnly, type StoryNotice } from '@/lib/story-year/wrapStatus'
import { approvedSide, THEMES } from '@/lib/story-lab/variant'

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
  const i18n = useOptionalI18n()
  const locale = i18n?.locale ?? 'tr'
  const text = statusCopy(locale, story.status, story.stats.logs) ?? notice
  const preparing = story.status === 'preparing'
  const title = preparing && i18n ? i18n.t('year.preparingTitle') : text.title
  const body = preparing && i18n ? i18n.t('year.preparingBody') : text.body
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
          aria-label={title}
          style={{
            ['--bg' as string]: theme.bg,
            ['--fg' as string]: theme.fg,
            ['--hi' as string]: theme.hi,
            ['--hi2' as string]: theme.hi2,
          }}
        >
          <div className="slab-body">
            <p className="slab-kicker hi">{preparing ? '2026' : text.kicker}</p>
            <h2 className={`slab-h1${preparing ? ' slab-prepare' : ''}`}>{title}</h2>
            <p className="slab-copy">@{story.username}</p>
            <p className="slab-copy">{body}</p>
            {preparing ? (
              <Link href={`/join?u=${encodeURIComponent(story.username)}&from=year`} className="slab-btn">
                {i18n ? i18n.t('year.preparingCta') : ctaLabel}
              </Link>
            ) : (
              <Link href="/upload" className="slab-btn">{ctaLabel}</Link>
            )}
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
  initialBeat = null,
  startPaused = false,
}: {
  payload: YearWrappedPayload
  onShare?: () => void
  ctaLabel: string
  /** One beat, for the fixture harness. Null plays the whole story. */
  only?: StoryCardId | null
  initialBeat?: StoryCardId | 'share' | null
  startPaused?: boolean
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
          <div className="year-chrome"><StoryLanguageSwitch /></div>
          {card}
        </div>
      </div>
    )
  }

  if (only && !plan.some((item) => item.id === only)) return <HiddenCard id={only} />

  if (only == null) {
    return (
      <YearStoryPlayer
        key={`${story.username}:${deck.map((item) => item.id).join(',')}:${initialBeat ?? ''}`}
        story={story}
        cards={deck.map((item) => item.id).filter((id): id is Exclude<StoryCardId, '00-durum'> => id !== '00-durum')}
        onShareLink={onShare}
        initialBeat={initialBeat === '00-durum' ? null : initialBeat}
        startPaused={startPaused}
      />
    )
  }

  const cards = deck.filter((item) => item.id === only)
  return (
    <div className="year-story" data-testid="year-story" data-status={story.status}>
      {cards.map((item) => {
        const card = item.id
        const step = deck.findIndex((entry) => entry.id === card)
        return (
          <div key={card} className="year-story-frame" data-presence={item.presence} data-card={card}>
            {card === '17-ikiz' && story.filmTwin ? (
              <FilmTwinCard story={story} twin={story.filmTwin} step={step} steps={deck.length} />
            ) : isMoment(card) ? (
              <YearMomentCard story={story} card={card} step={step} steps={deck.length} motion={false} />
            ) : card !== '17-ikiz' && card !== '00-durum' ? (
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
            ) : null}
          </div>
        )
      })}
    </div>
  )
}
