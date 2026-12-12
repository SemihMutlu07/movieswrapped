'use client'

import { useEffect, useState } from 'react'

import { storyFixture } from '@/lib/story-year/fixtures'
import type { StoryCardId } from '@/lib/story-year/cardPlan'

import { YearStoryDeck } from './YearStoryDeck'

import './year-story.css'

export function StoryFixtureHarness() {
  const [query, setQuery] = useState<{ fixture: string, card: StoryCardId | null } | null>(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const card = params.get('card')
    setQuery({
      fixture: params.get('fixture') || 'tiny-one',
      card: card ? card as StoryCardId : null,
    })
  }, [])

  if (!query) return <div className="year-story-boot">Kart hazırlanıyor</div>

  const fixture = storyFixture(query.fixture)
  if (!fixture) {
    return <div className="year-story-hidden" data-ready="true" data-missing="true">Bilinmeyen hesap</div>
  }

  return (
    <div
      className="year-story-harness"
      data-ready="true"
      data-fixture={fixture.id}
      data-card={query.card ?? 'deck'}
    >
      <YearStoryDeck payload={fixture.payload} ctaLabel="Upload a ZIP instead" only={query.card} />
    </div>
  )
}
