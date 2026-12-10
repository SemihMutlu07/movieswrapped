import type { CardId } from './variant'
import type { StoryFilm, YearStory } from './types'

export type CardSummary = {
  kicker: string
  headline: string
  detail: string
  posters: StoryFilm[]
}

export function cardSummary(story: YearStory, card: CardId): CardSummary {
  const { stats, reviews, actor, spotlight, echo, club, binge, peakMonth } = story
  switch (card) {
    case '01-intro':
      return {
        kicker: `MOVIESWRAPPED · ${story.year}`,
        headline: `${story.possessiveName} ${story.yearPossessive}`,
        detail: `${stats.logs} kayıt`,
        posters: story.fan,
      }
    case '02-toplam':
      return {
        kicker: 'BU YIL İZLEDİĞİN',
        headline: String(stats.uniqueFilms),
        detail: `${stats.hours} saat ekran`,
        posters: story.sharePosters,
      }
    case '03-ilk-son':
      return {
        kicker: 'İLK VE SON',
        headline: story.opening?.displayTitle ?? '',
        detail: story.closing?.displayTitle ?? '',
        posters: [story.opening, story.closing].filter((film): film is StoryFilm => Boolean(film)),
      }
    case '04-tam-puan':
      return {
        kicker: 'TAM PUAN',
        headline: String(stats.fiveStarCount),
        detail: `Ortalama ${stats.average.toFixed(2)}`,
        posters: story.fiveStars,
      }
    case '05-ritim':
      return {
        kicker: 'YILIN RİTMİ',
        headline: peakMonth.name,
        detail: binge ? `${binge.count} ${binge.noun}` : `${peakMonth.count} film`,
        posters: actor?.strip ?? story.sharePosters,
      }
    case '06-incelemeler':
      return {
        kicker: 'İNCELEMELERİN',
        headline: String(reviews.count),
        detail: reviews.topWord?.word ?? '',
        posters: story.sharePosters,
      }
    case '07-cumlen':
      return {
        kicker: 'SENİN CÜMLEN',
        headline: story.quotes.hero?.text ?? '',
        detail: story.quotes.hero?.film.displayTitle ?? '',
        posters: story.quotes.hero ? [story.quotes.hero.film] : [],
      }
    case '08-oyuncu':
      return {
        kicker: 'EN ÇOK İZLEDİĞİN OYUNCU',
        headline: actor?.name ?? '',
        detail: actor ? `${actor.count} film` : '',
        posters: actor?.strip ?? [],
      }
    case '09-zendaya':
      return {
        kicker: spotlight?.kicker ?? 'BİR İSİM',
        headline: String(spotlight?.films.length ?? 0),
        detail: spotlight?.quote ?? '',
        posters: spotlight?.films ?? [],
      }
    case '10-you-can-see-everything':
      return {
        kicker: echo?.kicker ?? '',
        headline: echo?.lines.join(' ') ?? '',
        detail: echo?.quote ?? '',
        posters: echo?.film ? [echo.film] : [],
      }
    case '11-kulup':
      return {
        kicker: 'KULÜBÜN',
        headline: club.label,
        detail: club.next ? `${club.next} kulübüne ${club.remaining} film` : `${club.count} film`,
        posters: story.sharePosters,
      }
    case '12-paylas':
      return {
        kicker: `${story.year} · @${story.username}`,
        headline: reviews.topWord?.word ?? String(stats.uniqueFilms),
        detail: `${stats.uniqueFilms} film · ${stats.hours} saat`,
        posters: story.sharePosters,
      }
    default:
      return { kicker: '', headline: '', detail: '', posters: [] }
  }
}
