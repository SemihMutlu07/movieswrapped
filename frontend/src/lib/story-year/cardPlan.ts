import { filmHasPoster } from '@/lib/story-lab/buildYearStory'
import { CARD_IDS, type CardId } from '@/lib/story-lab/variant'

import { FILM_TWIN_CARD_ID } from './filmTwin'
import type { WrappedStory } from './fromYearPayload'
import { eraOf, genreCounts, MOMENT_IDS, uniqueFilms, yearGuess, type MomentId } from './yearMoments'
import { isStatusOnly } from './wrapStatus'

export type CardPresence = 'shown' | 'hidden' | 'fallback'
export type StoryCardId = CardId | MomentId | '00-durum' | typeof FILM_TWIN_CARD_ID

const HIDDEN_DECK: Record<Exclude<StoryCardId, '00-durum'>, CardPresence> = {
  ...Object.fromEntries([...CARD_IDS, ...MOMENT_IDS].map((id) => [id, 'hidden'])) as Record<CardId | MomentId, CardPresence>,
  [FILM_TWIN_CARD_ID]: 'hidden',
}

export function cardPresence(story: WrappedStory): Record<StoryCardId, CardPresence> {
  if (isStatusOnly(story.status)) {
    return { '00-durum': 'shown', ...HIDDEN_DECK }
  }
  const logs = story.stats.logs
  const opening = story.firstWatch
  const closing = story.lastWatch
  const sameFilm = Boolean(opening && closing && opening.slug === closing.slug && opening.date === closing.date)
  const hasBookend = Boolean((opening && filmHasPoster(opening)) || (closing && filmHasPoster(closing) && !sameFilm))
  const echoQuote = story.echo?.quote ?? null
  return {
    '00-durum': story.notice ? 'shown' : 'hidden',
    '01-intro': logs > 0 ? 'shown' : 'hidden',
    '02-toplam': logs === 0
      ? 'hidden'
      : story.stats.minutes > 0 && story.stats.rewatchesKnown !== false
        ? 'shown'
        : 'fallback',
    '03-ilk-son': !opening || sameFilm || !hasBookend ? 'hidden' : 'shown',
    '04-tam-puan': story.stats.ratedCount === 0 ? 'hidden' : story.stats.fiveStarCount === 0 ? 'fallback' : 'shown',
    '16-tekrar': logs < 2 || story.stats.rewatchesKnown === false || story.rewatchFilms.length === 0 ? 'hidden' : 'shown',
    '13-seri': story.streak && story.streak.days >= 2 ? 'shown' : 'hidden',
    '14-en-uzun': story.longest && filmHasPoster(story.longest) ? 'shown' : 'hidden',
    '15-kalpler': story.hearts ? 'shown' : 'hidden',
    '05-ritim': story.months.filter((month) => month.count > 0).length >= 3 && story.peakMonth.count > 0 ? 'shown' : 'hidden',
    '06-incelemeler': story.reviews.count === 0 ? 'hidden' : story.reviews.topWord ? 'shown' : 'fallback',
    '07-cumlen': story.quotes.hero ? 'shown' : 'hidden',
    '08-oyuncu': story.actor || story.directors.length > 0 ? 'shown' : 'hidden',
    '09-zendaya': story.spotlight && story.spotlight.films.length >= 3 ? 'shown' : 'hidden',
    '10-you-can-see-everything': echoQuote && echoQuote !== story.quotes.hero?.text ? 'shown' : 'hidden',
    '11-kulup': story.stats.uniqueFilms >= 8 ? 'shown' : 'hidden',
    '18-tahmin': yearGuess(story) ? 'shown' : 'hidden',
    '19-tur': (genreCounts(uniqueFilms(story))[0]?.count ?? 0) >= 5 ? 'shown' : 'hidden',
    '20-donem': eraOf(story) ? 'shown' : 'hidden',
    '21-karakter': story.stats.uniqueFilms >= 8 ? 'shown' : 'hidden',
    '17-ikiz': story.filmTwin ? 'shown' : 'hidden',
    '12-paylas': logs > 0 ? (story.reviews.topWord ? 'shown' : 'fallback') : 'hidden',
  }
}

export function visibleCards(story: WrappedStory): { id: StoryCardId, presence: Exclude<CardPresence, 'hidden'> }[] {
  const presence = cardPresence(story)
  // The guess sits right before the card that gives its answer away.
  const reveal: CardId = yearGuess(story)?.kind === 'director' ? '08-oyuncu' : '05-ritim'
  const storyCards = CARD_IDS.filter((id) => id !== '12-paylas').flatMap((id): StoryCardId[] => {
    if (id === '06-incelemeler') return ['19-tur', '20-donem', id]
    return id === reveal ? ['18-tahmin', id] : [id]
  })
  const order: StoryCardId[] = ['00-durum', ...storyCards, FILM_TWIN_CARD_ID, '21-karakter', '12-paylas']
  return order.flatMap((id) => {
    const state = presence[id]
    return state === 'hidden' ? [] : [{ id, presence: state }]
  })
}
