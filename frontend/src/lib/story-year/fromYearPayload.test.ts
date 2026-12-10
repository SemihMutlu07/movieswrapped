import { describe, expect, it } from 'vitest'

import { filmImageSrc } from '@/lib/story-lab/buildYearStory'
import { CARD_IDS } from '@/lib/story-lab/variant'

import { cardPresence, type StoryCardId } from './cardPlan'
import { STORY_FIXTURES } from './fixtures'
import { yearStoryFromPayload } from './fromYearPayload'

const ORDER: StoryCardId[] = ['00-durum', ...CARD_IDS]

describe('letterboxd posters', () => {
  it('uses the Letterboxd poster when the film has one', () => {
    const src = filmImageSrc({
      posterPath: '/tmdb-alternate.jpg',
      posterUrl: 'https://a.ltrbxd.com/resized/film-poster/1/2/heat-0-230-0-345-crop.jpg',
    })
    expect(src).toBe('https://a.ltrbxd.com/resized/film-poster/1/2/heat-0-230-0-345-crop.jpg')
  })

  it('does not treat a TMDB url as the poster', () => {
    expect(filmImageSrc({
      posterPath: null,
      posterUrl: 'https://image.tmdb.org/t/p/w342/night.jpg',
    })).toBeNull()
  })

  it('keeps the lab TMDB path when no Letterboxd url is present', () => {
    expect(filmImageSrc({ posterPath: '/abc.jpg', posterUrl: null })).toContain('image.tmdb.org')
  })
})

describe('year story fixtures', () => {
  it('classifies each account and drops TMDB posters', () => {
    const credits = yearStoryFromPayload(STORY_FIXTURES.find((fixture) => fixture.id === 'with-credits')!.payload)
    expect(credits.status).toBe('ok')
    expect(credits.spotlight?.person).toBe('Greta Lee')
    expect(credits.spotlight?.films.length).toBeGreaterThanOrEqual(3)
    expect(credits.quotes.hero?.text).toBeTruthy()
    expect(credits.echo?.quote).toBeTruthy()
    expect(credits.echo?.quote).not.toBe(credits.quotes.hero?.text)
    expect(credits.echo?.quote).not.toBe(credits.spotlight?.quote)
    expect(credits.films.find((film) => film.slug === 'night-moves')?.posterUrl).toBeNull()
    expect(credits.films.find((film) => film.slug === 'heat')?.posterUrl).toContain('ltrbxd.com')

    const english = yearStoryFromPayload(STORY_FIXTURES.find((fixture) => fixture.id === 'english-reviews')!.payload)
    expect(english.reviews.turkishPct).toBe(0)
    expect(english.quotes.hero?.text).toBeTruthy()
    expect(english.actor).toBeNull()

    expect(yearStoryFromPayload(STORY_FIXTURES.find((fixture) => fixture.id === 'tiny-one')!.payload).status).toBe('tiny')
    expect(yearStoryFromPayload(STORY_FIXTURES.find((fixture) => fixture.id === 'empty')!.payload).status).toBe('empty_year')
    expect(yearStoryFromPayload(STORY_FIXTURES.find((fixture) => fixture.id === 'private')!.payload).status).toBe('private_or_missing')
    expect(yearStoryFromPayload(STORY_FIXTURES.find((fixture) => fixture.id === 'diary-not-used')!.payload).status).toBe('diary_not_used')
    expect(yearStoryFromPayload(STORY_FIXTURES.find((fixture) => fixture.id === 'partial')!.payload).status).toBe('partial')
    expect(yearStoryFromPayload(STORY_FIXTURES.find((fixture) => fixture.id === 'no-ratings')!.payload).status).toBe('no_ratings')
    expect(yearStoryFromPayload(STORY_FIXTURES.find((fixture) => fixture.id === 'no-reviews')!.payload).status).toBe('no_reviews')
    expect(yearStoryFromPayload(STORY_FIXTURES.find((fixture) => fixture.id === 'heavy')!.payload).stats.logs).toBeGreaterThanOrEqual(500)
    expect(yearStoryFromPayload(STORY_FIXTURES.find((fixture) => fixture.id === 'tiny-one')!.payload).films[0]?.posterUrl).toContain('ltrbxd.com')
  })

  it('plans a card for every fixture', () => {
    const matrix = Object.fromEntries(STORY_FIXTURES.map((fixture) => {
      const story = yearStoryFromPayload(fixture.payload)
      const presence = cardPresence(story)
      return [fixture.id, ORDER.map((id) => `${id}:${presence[id]}`).join(' ')]
    }))
    expect(matrix).toMatchInlineSnapshot(`
      {
        "diary-not-used": "00-durum:shown 01-intro:hidden 02-toplam:hidden 03-ilk-son:hidden 04-tam-puan:hidden 05-ritim:hidden 06-incelemeler:hidden 07-cumlen:hidden 08-oyuncu:hidden 09-zendaya:hidden 10-you-can-see-everything:hidden 11-kulup:hidden 12-paylas:hidden",
        "empty": "00-durum:shown 01-intro:hidden 02-toplam:hidden 03-ilk-son:hidden 04-tam-puan:hidden 05-ritim:hidden 06-incelemeler:hidden 07-cumlen:hidden 08-oyuncu:hidden 09-zendaya:hidden 10-you-can-see-everything:hidden 11-kulup:hidden 12-paylas:hidden",
        "english-reviews": "00-durum:hidden 01-intro:shown 02-toplam:shown 03-ilk-son:shown 04-tam-puan:shown 05-ritim:shown 06-incelemeler:shown 07-cumlen:shown 08-oyuncu:hidden 09-zendaya:hidden 10-you-can-see-everything:shown 11-kulup:shown 12-paylas:shown",
        "heavy": "00-durum:hidden 01-intro:shown 02-toplam:fallback 03-ilk-son:shown 04-tam-puan:shown 05-ritim:shown 06-incelemeler:hidden 07-cumlen:hidden 08-oyuncu:hidden 09-zendaya:hidden 10-you-can-see-everything:hidden 11-kulup:shown 12-paylas:fallback",
        "missing-posters": "00-durum:hidden 01-intro:shown 02-toplam:fallback 03-ilk-son:shown 04-tam-puan:shown 05-ritim:shown 06-incelemeler:hidden 07-cumlen:hidden 08-oyuncu:hidden 09-zendaya:hidden 10-you-can-see-everything:hidden 11-kulup:shown 12-paylas:fallback",
        "no-credits": "00-durum:hidden 01-intro:shown 02-toplam:fallback 03-ilk-son:shown 04-tam-puan:shown 05-ritim:shown 06-incelemeler:hidden 07-cumlen:hidden 08-oyuncu:hidden 09-zendaya:hidden 10-you-can-see-everything:hidden 11-kulup:shown 12-paylas:fallback",
        "no-ratings": "00-durum:shown 01-intro:shown 02-toplam:fallback 03-ilk-son:shown 04-tam-puan:hidden 05-ritim:shown 06-incelemeler:hidden 07-cumlen:hidden 08-oyuncu:hidden 09-zendaya:hidden 10-you-can-see-everything:hidden 11-kulup:shown 12-paylas:fallback",
        "no-reviews": "00-durum:shown 01-intro:shown 02-toplam:shown 03-ilk-son:shown 04-tam-puan:fallback 05-ritim:shown 06-incelemeler:hidden 07-cumlen:hidden 08-oyuncu:hidden 09-zendaya:hidden 10-you-can-see-everything:hidden 11-kulup:shown 12-paylas:fallback",
        "no-rewatches": "00-durum:hidden 01-intro:shown 02-toplam:fallback 03-ilk-son:shown 04-tam-puan:shown 05-ritim:shown 06-incelemeler:hidden 07-cumlen:hidden 08-oyuncu:hidden 09-zendaya:hidden 10-you-can-see-everything:hidden 11-kulup:shown 12-paylas:fallback",
        "partial": "00-durum:shown 01-intro:shown 02-toplam:shown 03-ilk-son:shown 04-tam-puan:shown 05-ritim:shown 06-incelemeler:hidden 07-cumlen:hidden 08-oyuncu:hidden 09-zendaya:hidden 10-you-can-see-everything:hidden 11-kulup:shown 12-paylas:fallback",
        "private": "00-durum:shown 01-intro:hidden 02-toplam:hidden 03-ilk-son:hidden 04-tam-puan:hidden 05-ritim:hidden 06-incelemeler:hidden 07-cumlen:hidden 08-oyuncu:hidden 09-zendaya:hidden 10-you-can-see-everything:hidden 11-kulup:hidden 12-paylas:hidden",
        "tiny-one": "00-durum:shown 01-intro:shown 02-toplam:fallback 03-ilk-son:fallback 04-tam-puan:fallback 05-ritim:shown 06-incelemeler:hidden 07-cumlen:hidden 08-oyuncu:hidden 09-zendaya:hidden 10-you-can-see-everything:hidden 11-kulup:hidden 12-paylas:fallback",
        "tiny-three": "00-durum:shown 01-intro:shown 02-toplam:fallback 03-ilk-son:shown 04-tam-puan:shown 05-ritim:shown 06-incelemeler:hidden 07-cumlen:hidden 08-oyuncu:hidden 09-zendaya:hidden 10-you-can-see-everything:hidden 11-kulup:hidden 12-paylas:fallback",
        "with-credits": "00-durum:hidden 01-intro:shown 02-toplam:shown 03-ilk-son:shown 04-tam-puan:shown 05-ritim:shown 06-incelemeler:shown 07-cumlen:shown 08-oyuncu:shown 09-zendaya:shown 10-you-can-see-everything:shown 11-kulup:shown 12-paylas:shown",
      }
    `)
  })
})
