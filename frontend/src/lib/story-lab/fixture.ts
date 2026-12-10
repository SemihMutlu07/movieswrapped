import { buildYearStory } from './buildYearStory'
import type { DiaryFilm, DiaryReview, YearStory } from './types'
import films from './data/semihmutsuz-2026.json'
import reviews from './data/semihmutsuz-reviews-2026.json'

const dune: DiaryFilm = {
  title: 'Dune',
  release_year: 2021,
  watch_date: '2026-12-07',
  rating_fixed: 3.5,
  rewatch: true,
  slug: 'dune-2021',
  runtime: 155,
  cast: ['Timothée Chalamet', 'Zendaya', 'Rebecca Ferguson', 'Oscar Isaac'],
  directors: ['Denis Villeneuve'],
  tmdb_poster: '/d5NXSklXo0qyIYkgV94XAgMIckC.jpg',
}

/**
 * Owner fixture. Diary ratings are `rating_fixed` (review pages). Dune is a
 * 7 Dec review the diary file does not contain; the Zendaya card counts it.
 */
export function semihStory(): YearStory {
  return buildYearStory({
    username: 'semihmutsuz',
    displayName: 'Semih',
    year: 2026,
    asOf: '2026-12-10',
    films: (films as DiaryFilm[]).map((film) => film.slug === 'alone-2008'
    ? {
      ...film,
      // The diary merge pointed this slug at the Home Alone poster.
      // 27952 is Issız Adam; the image CDN path is the public poster.
      tmdb_poster: '/pXnyp80KoNa9iW2v6HHCAk0bWCd.jpg',
      poster_url: null,
    }
    : film),
    reviews: reviews as DiaryReview[],
    extraWatches: [dune],
    localTitles: { 'alone-2008': 'Issız Adam' },
    spotlight: {
      person: 'Zendaya',
      kicker: 'BU YIL KAÇ DEFA ZENDAYA İZLEDİN?',
    },
    echo: {
      slug: 'you-can-see-everything',
      kicker: 'YOU CAN SEE EVERYTHING',
      lines: ['BİZ DE', 'HER ŞEYİ', 'GÖRDÜK.'],
    },
  })
}

let cached: YearStory | null = null

export function getSemihStory(): YearStory {
  cached ??= semihStory()
  return cached
}
