import { filmHasPoster } from './buildYearStory'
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
        kicker: 'WRAPPED’İNE HOŞ GELDİN',
        headline: `${story.username} ${story.year}`,
        detail: `${stats.logs} kayıt · ${stats.uniqueFilms} film`,
        posters: story.fan,
      }
    case '02-toplam':
      return {
        kicker: 'BU YIL İZLEDİĞİN',
        headline: String(stats.uniqueFilms),
        detail: `${stats.hours} saat ekran`,
        posters: story.sharePosters,
      }
    case '03-ilk-son': {
      const pair = [story.firstWatch, story.lastWatch].filter((film): film is StoryFilm => Boolean(film && filmHasPoster(film)))
      const seen = new Set<string>()
      return {
        kicker: 'İLK VE SON',
        headline: story.firstWatch?.displayTitle ?? '',
        detail: story.lastWatch?.displayTitle ?? '',
        posters: pair.filter((film) => {
          const key = `${film.slug}:${film.date}`
          if (seen.has(key)) return false
          seen.add(key)
          return true
        }),
      }
    }
    case '04-tam-puan':
      return {
        kicker: 'TAM PUAN',
        headline: String(stats.fiveStarCount),
        detail: `Ortalama ${stats.average.toFixed(2)}`,
        posters: story.fiveStars,
      }
    case '16-tekrar':
      return {
        kicker: 'TEKRAR',
        headline: String(story.rewatchFilms.length),
        detail: 'yeniden izleme',
        posters: story.rewatchFilms,
      }
    case '13-seri':
      return {
        kicker: 'SERİ',
        headline: String(story.streak?.days ?? 0),
        detail: story.streak?.label ?? '',
        posters: story.streak?.films ?? [],
      }
    case '05-ritim':
      return {
        kicker: 'YILIN RİTMİ',
        headline: peakMonth.name,
        detail: binge ? `${binge.count} ${binge.noun}` : `${peakMonth.count} film`,
        posters: actor?.strip ?? story.sharePosters,
      }
    case '14-en-uzun':
      return {
        kicker: 'EN UZUN',
        headline: String(story.longest?.runtime ?? ''),
        detail: story.longest?.displayTitle ?? '',
        posters: story.longest ? [story.longest] : [],
      }
    case '15-kalpler':
      return {
        kicker: 'KALPLER',
        headline: story.hearts == null ? '—' : String(story.hearts),
        detail: story.hearts == null ? 'Bu günlükte kalp yok' : 'kalp',
        posters: story.hearted,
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
