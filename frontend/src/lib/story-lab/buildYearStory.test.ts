import { describe, expect, it } from 'vitest'

import { bingeSentence, buildYearStory } from './buildYearStory'
import { semihStory } from './fixture'
import { namePossessive, numberPossessive, stars } from './turkish'
import { parseVariant, variantQuery } from './variant'

describe('semih 2026 story', () => {
  const story = semihStory()

  it('counts the diary the way the approved cards do', () => {
    expect(story.stats).toMatchObject({
      logs: 166,
      uniqueFilms: 165,
      rewatches: 15,
      releasesThisYear: 19,
      hours: 262,
      days: 10,
      leftoverHours: 22,
      ratedCount: 133,
      average: 3.37,
      fiveStarCount: 14,
    })
    expect(story.opening?.title).toBe('The Worst Person in the World')
    expect(story.closing?.slug).toBe('wild-horse-nine')
    expect(story.firstWatch?.title).toBe('CMXXIV')
    expect(story.lastWatch).toMatchObject({ slug: 'dune-2021', rewatch: true, date: '2026-12-07' })
    expect(story.streak).toMatchObject({ days: 8, start: '2026-02-11', end: '2026-02-18', label: '11–18 Şubat' })
    expect(story.longest).toMatchObject({ slug: 'la-commune-paris-1871', runtime: 345 })
    expect(story.hearts).toBeNull()
    expect(story.topGenre).toBeNull()
    expect(story.rewatchFilms).toHaveLength(16)
    expect(story.months.map((month) => month.count)).toEqual([17, 23, 16, 13, 7, 16, 15, 25, 8, 15, 10, 1])
    expect(story.peakMonth).toEqual({ name: 'Ağustos', count: 25 })
    expect(story.quietMonth).toEqual({ name: 'Mayıs', count: 7 })
  })

  it('phrases the August Marvel run and the director spans', () => {
    expect(bingeSentence(story)).toBe('3–10 Ağustos: Iron Man’den Endgame’e 8 günde 6 Marvel.')
    expect(story.actor).toMatchObject({ name: 'Robert Downey Jr.', count: 7 })
    expect(story.actor?.strip.map((film) => film.slug)).toEqual([
      'iron-man-2008',
      'avengers-endgame',
      'tropic-thunder',
    ])
    expect(story.directors.map((director) => [director.shortName, director.count, director.spanLabel])).toEqual([
      ['Hitchcock', 5, 'hepsi 13 günde (5–18 Şubat)'],
      ['Louis Malle', 5, 'Nisan’dan Haziran’a'],
    ])
  })

  it('reads review stats, the laugh line, and the two joke cards from the export', () => {
    expect(story.reviews).toMatchObject({
      count: 163,
      words: 7973,
      avgChars: 353,
      turkishPct: 86,
      youtubeMentions: 12,
    })
    expect(story.reviews.topWord).toEqual({ word: 'baya', count: 26 })
    expect(story.reviews.chips[0]).toEqual({ word: 'falan', count: 24 })
    expect(story.quotes.hero?.text).toBe('yılın en çok güldüğüm filmi')
    expect(story.quotes.hero?.film.localTitle).toBe('Issız Adam')
    expect(story.quotes.more.map((quote) => quote.text)).toEqual([
      'Nasıl filmler yapmak istediğim buldum',
      'hakikatten daha bi film filmmiş',
    ])
    expect(story.spotlight?.films.map((film) => film.slug)).toEqual([
      'the-drama',
      'spider-man-brand-new-day',
      'dune-2021',
    ])
    expect(story.spotlight?.quote).toBe('Rüyamda zendaya görücem sonra uyanıcam korkarak.')
    expect(story.echo?.quote).toBe("elizbath'le havuza girdin mi girmedin mi")
    expect(story.busiestDay).toMatchObject({ count: 7, label: '14 Mart' })
    expect(story.club).toMatchObject({ label: '100+', remaining: 35, daysLeft: 21, perDay: '1,7' })
  })

  it('does not fold extra watches into the diary totals', () => {
    expect(story.films.some((film) => film.slug === 'dune-2021')).toBe(false)
    expect(story.stats.logs).toBe(166)
  })
})

describe('turkish possessives', () => {
  it('matches the intro headline', () => {
    expect(namePossessive('Semih')).toBe('Semih’in')
    expect(numberPossessive(2026)).toBe('2026’sı')
    expect(numberPossessive(6)).toBe('6’sı')
  })
})

describe('variant urls', () => {
  it('round-trips a shared variant', () => {
    const variant = parseVariant(new URLSearchParams(
      'card=05-ritim&theme=paper&scale=lg&layout=flip&poster=mono&motion=punch&device=fold6-cover&compare=1&btheme=acid&bscale=sm&blayout=stack&bposter=frame&bmotion=off',
    ))
    expect(variant).toMatchObject({
      card: '05-ritim',
      theme: 'paper',
      scale: 'lg',
      layout: 'flip',
      poster: 'mono',
      motion: 'punch',
      device: 'fold6-cover',
      compare: true,
      b: { theme: 'acid', scale: 'sm', layout: 'stack', poster: 'frame', motion: 'off' },
    })
    expect(parseVariant(new URLSearchParams(variantQuery(variant).slice(1)))).toEqual(variant)
  })

  it('falls back when the query is empty or nonsense', () => {
    expect(parseVariant(new URLSearchParams()).card).toBe('01-intro')
    expect(parseVariant(new URLSearchParams()).theme).toBe('ink')
    expect(parseVariant(new URLSearchParams('card=nope&theme=glitter&device=toaster')).card).toBe('01-intro')
    expect(parseVariant(new URLSearchParams('card=nope&theme=glitter&device=toaster')).theme).toBe('ink')
    expect(parseVariant(new URLSearchParams('card=nope&theme=glitter&device=toaster')).device).toBe('live')
  })
})

describe('buildYearStory with a tiny diary', () => {
  it('stays renderable when a year has almost nothing', () => {
    const story = buildYearStory({
      username: 'ada',
      year: 2026,
      asOf: '2026-12-01',
      films: [{ title: 'Heat', watch_date: '2026-01-02', rating_fixed: 5, slug: 'heat', runtime: 170 }],
      reviews: [],
    })
    expect(story.stats.logs).toBe(1)
    expect(story.reviews.topWord).toBeNull()
    expect(story.quotes.hero).toBeNull()
    expect(story.spotlight).toBeNull()
    expect(story.club.label).toBe('50+')
  })

  it('repeats an interesting review word only with ten reviews and five uses', () => {
    const films = Array.from({ length: 10 }, (_, index) => ({
      title: `Film ${index}`,
      watch_date: `2026-02-${String(index + 1).padStart(2, '0')}`,
      rating: 4,
      slug: `film-${index}`,
    }))
    const texts = [
      'A quiet ending that stays with you.',
      'A quiet middle section keeps it going.',
      'It is quiet and patient.',
      'Long quiet takes make it land.',
      'A quiet story about memory.',
      'The film is fine, the film is warm.',
      'Another film with a bright start.',
      'The film slows down for a minute.',
      'A film with two great performances.',
      'The film turns sharp at the end.',
    ]
    const reviews = texts.map((text, index) => ({ title: `Film ${index}`, date: `2026-02-${String(index + 1).padStart(2, '0')}`, lang: 'en', text }))
    const story = buildYearStory({ username: 'nisa', year: 2026, asOf: '2026-12-01', films, reviews })
    expect(story.reviews.repeated?.word).toBe('quiet')
    expect(story.reviews.repeated?.count).toBe(5)
    expect(story.reviews.repeated?.cards.length).toBeGreaterThan(0)
    expect(story.reviews.repeated?.cards[0].before).not.toContain('film')
    const fewer = buildYearStory({ username: 'nisa', year: 2026, asOf: '2026-12-01', films, reviews: reviews.slice(0, 9) })
    expect(fewer.reviews.repeated).toBeNull()
  })

  it('drops zero and null ratings from the average and from star labels', () => {
    const story = buildYearStory({
      username: 'ada',
      year: 2026,
      asOf: '2026-12-01',
      films: [
        { title: 'Heat', watch_date: '2026-01-03', rating: 4, slug: 'heat' },
        { title: 'Blank', watch_date: '2026-01-01', rating: 0, slug: 'blank' },
        { title: 'Missing', watch_date: '2026-01-02', rating: null, slug: 'missing' },
      ],
      reviews: [],
    })
    expect(story.stats.ratedCount).toBe(1)
    expect(story.stats.average).toBe(4)
    expect(story.films.map((film) => film.rating)).toEqual([null, null, 4])
    expect(stars(0)).toBe('')
    expect(stars(null)).toBe('')
    expect(stars(4)).toBe('★★★★')
  })
})
