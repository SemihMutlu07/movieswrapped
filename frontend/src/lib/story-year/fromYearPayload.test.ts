import { describe, expect, it } from 'vitest'

import { filmImageSrc } from '@/lib/story-lab/buildYearStory'
import { WRAP_CARD_IDS } from '@/lib/wrap/plan'

import { cardPresence, type StoryCardId } from './cardPlan'
import { STORY_FIXTURES } from './fixtures'
import { yearStoryFromPayload } from './fromYearPayload'

const ORDER: StoryCardId[] = WRAP_CARD_IDS

describe('letterboxd posters', () => {
  it('uses the Letterboxd poster when the film has one', () => {
    const src = filmImageSrc({
      posterPath: '/tmdb-alternate.jpg',
      posterUrl: 'https://a.ltrbxd.com/resized/film-poster/1/2/heat-0-230-0-345-crop.jpg',
    })
    expect(src).toBe('https://a.ltrbxd.com/resized/film-poster/1/2/heat-0-230-0-345-crop.jpg')
  })

  it('uses a TMDB url when the film has no Letterboxd poster', () => {
    expect(filmImageSrc({
      posterPath: null,
      posterUrl: 'https://image.tmdb.org/t/p/w342/night.jpg',
    })).toBe('https://image.tmdb.org/t/p/w342/night.jpg')
  })

  it('keeps the lab TMDB path when no Letterboxd url is present', () => {
    expect(filmImageSrc({ posterPath: '/abc.jpg', posterUrl: null })).toContain('image.tmdb.org')
  })
})

describe('year story fixtures', () => {
  it('classifies each account and keeps a TMDB poster when Letterboxd has none', () => {
    const credits = yearStoryFromPayload(STORY_FIXTURES.find((fixture) => fixture.id === 'with-credits')!.payload)
    expect(credits.status).toBe('ok')
    expect(credits.spotlight?.person).toBe('Greta Lee')
    expect(credits.spotlight?.films.length).toBeGreaterThanOrEqual(3)
    expect(credits.quotes.hero?.text).toBeTruthy()
    expect(credits.echo?.quote).toBeTruthy()
    expect(credits.echo?.quote).not.toBe(credits.quotes.hero?.text)
    expect(credits.echo?.quote).not.toBe(credits.spotlight?.quote)
    expect(credits.films.find((film) => film.slug === 'night-moves')?.posterUrl).toContain('image.tmdb.org')
    expect(credits.films.find((film) => film.slug === 'heat')?.posterUrl).toContain('ltrbxd.com')

    const english = yearStoryFromPayload(STORY_FIXTURES.find((fixture) => fixture.id === 'english-reviews')!.payload)
    expect(english.reviews.turkishPct).toBe(0)
    expect(english.quotes.hero?.text).toBeTruthy()
    expect(english.actor).toBeNull()

    expect(yearStoryFromPayload(STORY_FIXTURES.find((fixture) => fixture.id === 'tiny-one')!.payload).status).toBe('tiny')
    expect(yearStoryFromPayload(STORY_FIXTURES.find((fixture) => fixture.id === 'empty')!.payload).status).toBe('empty_year')
    expect(yearStoryFromPayload(STORY_FIXTURES.find((fixture) => fixture.id === 'private')!.payload).status).toBe('preparing')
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
        "compare": "00-durum:hidden 01-intro:shown 22-yuzde:shown 02-toplam:shown 29-kulup:shown 23-saat:shown 24-tek:shown 04-tam-puan:shown 08-oyuncu:shown 26-yonetmen:shown 27-sevdigin:shown 28-sevmedigin:shown 20-donem:shown 25-ortak:shown 03-ilk-son:shown 18-tahmin:shown 13-seri:shown 30-gunler:shown 05-ritim:shown 14-en-uzun:shown 15-kalpler:shown 19-tur:shown 06-incelemeler:shown 07-cumlen:shown 09-zendaya:shown 17-ikiz:hidden 21-karakter:shown 31-tac:shown 12-paylas:shown",
        "diary-not-used": "00-durum:shown 01-intro:hidden 22-yuzde:hidden 02-toplam:hidden 29-kulup:hidden 23-saat:hidden 24-tek:hidden 04-tam-puan:hidden 08-oyuncu:hidden 26-yonetmen:hidden 27-sevdigin:hidden 28-sevmedigin:hidden 20-donem:hidden 25-ortak:hidden 03-ilk-son:hidden 18-tahmin:hidden 13-seri:hidden 30-gunler:hidden 05-ritim:hidden 14-en-uzun:hidden 15-kalpler:hidden 19-tur:hidden 06-incelemeler:hidden 07-cumlen:hidden 09-zendaya:hidden 17-ikiz:hidden 21-karakter:hidden 31-tac:hidden 12-paylas:hidden",
        "empty": "00-durum:shown 01-intro:hidden 22-yuzde:hidden 02-toplam:hidden 29-kulup:hidden 23-saat:hidden 24-tek:hidden 04-tam-puan:hidden 08-oyuncu:hidden 26-yonetmen:hidden 27-sevdigin:hidden 28-sevmedigin:hidden 20-donem:hidden 25-ortak:hidden 03-ilk-son:hidden 18-tahmin:hidden 13-seri:hidden 30-gunler:hidden 05-ritim:hidden 14-en-uzun:hidden 15-kalpler:hidden 19-tur:hidden 06-incelemeler:hidden 07-cumlen:hidden 09-zendaya:hidden 17-ikiz:hidden 21-karakter:hidden 31-tac:hidden 12-paylas:hidden",
        "english-reviews": "00-durum:hidden 01-intro:shown 22-yuzde:hidden 02-toplam:shown 29-kulup:hidden 23-saat:shown 24-tek:hidden 04-tam-puan:shown 08-oyuncu:hidden 26-yonetmen:hidden 27-sevdigin:hidden 28-sevmedigin:hidden 20-donem:shown 25-ortak:hidden 03-ilk-son:shown 18-tahmin:hidden 13-seri:hidden 30-gunler:hidden 05-ritim:shown 14-en-uzun:shown 15-kalpler:hidden 19-tur:hidden 06-incelemeler:shown 07-cumlen:shown 09-zendaya:hidden 17-ikiz:hidden 21-karakter:shown 31-tac:shown 12-paylas:shown",
        "film-twin": "00-durum:shown 01-intro:shown 22-yuzde:hidden 02-toplam:shown 29-kulup:hidden 23-saat:hidden 24-tek:hidden 04-tam-puan:shown 08-oyuncu:hidden 26-yonetmen:hidden 27-sevdigin:hidden 28-sevmedigin:hidden 20-donem:hidden 25-ortak:hidden 03-ilk-son:shown 18-tahmin:hidden 13-seri:shown 30-gunler:hidden 05-ritim:hidden 14-en-uzun:hidden 15-kalpler:hidden 19-tur:hidden 06-incelemeler:hidden 07-cumlen:hidden 09-zendaya:hidden 17-ikiz:shown 21-karakter:hidden 31-tac:shown 12-paylas:shown",
        "heavy": "00-durum:hidden 01-intro:shown 22-yuzde:hidden 02-toplam:shown 29-kulup:shown 23-saat:hidden 24-tek:hidden 04-tam-puan:shown 08-oyuncu:hidden 26-yonetmen:hidden 27-sevdigin:hidden 28-sevmedigin:hidden 20-donem:shown 25-ortak:hidden 03-ilk-son:hidden 18-tahmin:shown 13-seri:shown 30-gunler:shown 05-ritim:shown 14-en-uzun:hidden 15-kalpler:hidden 19-tur:hidden 06-incelemeler:hidden 07-cumlen:hidden 09-zendaya:hidden 17-ikiz:hidden 21-karakter:shown 31-tac:shown 12-paylas:shown",
        "missing-posters": "00-durum:hidden 01-intro:shown 22-yuzde:hidden 02-toplam:shown 29-kulup:hidden 23-saat:hidden 24-tek:hidden 04-tam-puan:hidden 08-oyuncu:hidden 26-yonetmen:hidden 27-sevdigin:hidden 28-sevmedigin:hidden 20-donem:shown 25-ortak:hidden 03-ilk-son:hidden 18-tahmin:hidden 13-seri:shown 30-gunler:hidden 05-ritim:hidden 14-en-uzun:hidden 15-kalpler:hidden 19-tur:hidden 06-incelemeler:hidden 07-cumlen:hidden 09-zendaya:hidden 17-ikiz:hidden 21-karakter:shown 31-tac:hidden 12-paylas:shown",
        "no-credits": "00-durum:hidden 01-intro:shown 22-yuzde:hidden 02-toplam:shown 29-kulup:hidden 23-saat:hidden 24-tek:hidden 04-tam-puan:shown 08-oyuncu:hidden 26-yonetmen:hidden 27-sevdigin:hidden 28-sevmedigin:hidden 20-donem:shown 25-ortak:hidden 03-ilk-son:hidden 18-tahmin:hidden 13-seri:shown 30-gunler:hidden 05-ritim:hidden 14-en-uzun:hidden 15-kalpler:hidden 19-tur:hidden 06-incelemeler:hidden 07-cumlen:hidden 09-zendaya:hidden 17-ikiz:hidden 21-karakter:shown 31-tac:shown 12-paylas:shown",
        "no-ratings": "00-durum:shown 01-intro:shown 22-yuzde:hidden 02-toplam:shown 29-kulup:hidden 23-saat:hidden 24-tek:hidden 04-tam-puan:hidden 08-oyuncu:hidden 26-yonetmen:hidden 27-sevdigin:hidden 28-sevmedigin:hidden 20-donem:shown 25-ortak:hidden 03-ilk-son:hidden 18-tahmin:shown 13-seri:shown 30-gunler:hidden 05-ritim:shown 14-en-uzun:hidden 15-kalpler:hidden 19-tur:hidden 06-incelemeler:hidden 07-cumlen:hidden 09-zendaya:hidden 17-ikiz:hidden 21-karakter:shown 31-tac:hidden 12-paylas:shown",
        "no-reviews": "00-durum:shown 01-intro:shown 22-yuzde:hidden 02-toplam:shown 29-kulup:hidden 23-saat:shown 24-tek:hidden 04-tam-puan:hidden 08-oyuncu:hidden 26-yonetmen:hidden 27-sevdigin:hidden 28-sevmedigin:hidden 20-donem:shown 25-ortak:hidden 03-ilk-son:shown 18-tahmin:hidden 13-seri:hidden 30-gunler:hidden 05-ritim:shown 14-en-uzun:shown 15-kalpler:hidden 19-tur:hidden 06-incelemeler:hidden 07-cumlen:hidden 09-zendaya:hidden 17-ikiz:hidden 21-karakter:shown 31-tac:shown 12-paylas:shown",
        "no-rewatches": "00-durum:hidden 01-intro:shown 22-yuzde:hidden 02-toplam:shown 29-kulup:hidden 23-saat:hidden 24-tek:hidden 04-tam-puan:shown 08-oyuncu:hidden 26-yonetmen:hidden 27-sevdigin:hidden 28-sevmedigin:hidden 20-donem:shown 25-ortak:hidden 03-ilk-son:shown 18-tahmin:shown 13-seri:shown 30-gunler:hidden 05-ritim:shown 14-en-uzun:hidden 15-kalpler:hidden 19-tur:hidden 06-incelemeler:hidden 07-cumlen:hidden 09-zendaya:hidden 17-ikiz:hidden 21-karakter:shown 31-tac:shown 12-paylas:shown",
        "partial": "00-durum:shown 01-intro:shown 22-yuzde:hidden 02-toplam:shown 29-kulup:hidden 23-saat:shown 24-tek:hidden 04-tam-puan:shown 08-oyuncu:hidden 26-yonetmen:hidden 27-sevdigin:hidden 28-sevmedigin:hidden 20-donem:shown 25-ortak:hidden 03-ilk-son:shown 18-tahmin:hidden 13-seri:hidden 30-gunler:hidden 05-ritim:shown 14-en-uzun:shown 15-kalpler:hidden 19-tur:hidden 06-incelemeler:hidden 07-cumlen:hidden 09-zendaya:hidden 17-ikiz:hidden 21-karakter:shown 31-tac:shown 12-paylas:shown",
        "private": "00-durum:shown 01-intro:hidden 22-yuzde:hidden 02-toplam:hidden 29-kulup:hidden 23-saat:hidden 24-tek:hidden 04-tam-puan:hidden 08-oyuncu:hidden 26-yonetmen:hidden 27-sevdigin:hidden 28-sevmedigin:hidden 20-donem:hidden 25-ortak:hidden 03-ilk-son:hidden 18-tahmin:hidden 13-seri:hidden 30-gunler:hidden 05-ritim:hidden 14-en-uzun:hidden 15-kalpler:hidden 19-tur:hidden 06-incelemeler:hidden 07-cumlen:hidden 09-zendaya:hidden 17-ikiz:hidden 21-karakter:hidden 31-tac:hidden 12-paylas:hidden",
        "tiny-one": "00-durum:shown 01-intro:shown 22-yuzde:hidden 02-toplam:shown 29-kulup:hidden 23-saat:hidden 24-tek:hidden 04-tam-puan:hidden 08-oyuncu:hidden 26-yonetmen:hidden 27-sevdigin:hidden 28-sevmedigin:hidden 20-donem:hidden 25-ortak:hidden 03-ilk-son:hidden 18-tahmin:hidden 13-seri:hidden 30-gunler:hidden 05-ritim:hidden 14-en-uzun:hidden 15-kalpler:hidden 19-tur:hidden 06-incelemeler:hidden 07-cumlen:hidden 09-zendaya:hidden 17-ikiz:hidden 21-karakter:hidden 31-tac:hidden 12-paylas:shown",
        "tiny-three": "00-durum:shown 01-intro:shown 22-yuzde:hidden 02-toplam:shown 29-kulup:hidden 23-saat:hidden 24-tek:hidden 04-tam-puan:shown 08-oyuncu:hidden 26-yonetmen:hidden 27-sevdigin:hidden 28-sevmedigin:hidden 20-donem:hidden 25-ortak:hidden 03-ilk-son:shown 18-tahmin:hidden 13-seri:shown 30-gunler:hidden 05-ritim:hidden 14-en-uzun:hidden 15-kalpler:hidden 19-tur:hidden 06-incelemeler:hidden 07-cumlen:hidden 09-zendaya:hidden 17-ikiz:hidden 21-karakter:hidden 31-tac:shown 12-paylas:shown",
        "with-credits": "00-durum:hidden 01-intro:shown 22-yuzde:hidden 02-toplam:shown 29-kulup:hidden 23-saat:shown 24-tek:hidden 04-tam-puan:shown 08-oyuncu:shown 26-yonetmen:shown 27-sevdigin:hidden 28-sevmedigin:hidden 20-donem:shown 25-ortak:hidden 03-ilk-son:shown 18-tahmin:shown 13-seri:hidden 30-gunler:hidden 05-ritim:shown 14-en-uzun:shown 15-kalpler:hidden 19-tur:hidden 06-incelemeler:shown 07-cumlen:shown 09-zendaya:shown 17-ikiz:hidden 21-karakter:shown 31-tac:shown 12-paylas:shown",
      }
    `)
  })
})
