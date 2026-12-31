import { describe, expect, it } from 'vitest'

import {
  averageWordsPerReview,
  longestReview,
  mostUsedWords,
  topLikedReviews,
  totalLikes,
  writtenReviewCount,
  type ReviewRecord,
} from './reviewStats'

function review(over: Partial<ReviewRecord> & { filmTitle: string, text: string }): ReviewRecord {
  return {
    likes: 0,
    ...over,
  }
}

describe('writtenReviewCount', () => {
  it('counts only reviews with readable text', () => {
    const reviews = [
      review({ filmTitle: 'A', text: 'A real review.' }),
      review({ filmTitle: 'B', text: '' }),
      review({ filmTitle: 'C', text: '   \n\t ' }),
      review({ filmTitle: 'D', text: 'https://example.com/review' }),
      review({ filmTitle: 'E', text: '<p>   </p>' }),
      review({ filmTitle: 'F', text: 'Another one.' }),
    ]
    expect(writtenReviewCount(reviews)).toBe(2)
  })

  it('is zero for an empty list', () => {
    expect(writtenReviewCount([])).toBe(0)
  })
})

describe('averageWordsPerReview', () => {
  it('averages words over written reviews and rounds to one decimal', () => {
    const reviews = [
      review({ filmTitle: 'A', text: 'The quiet forest hides a hidden secret.' }),
      review({ filmTitle: 'B', text: '   ' }),
      review({ filmTitle: 'C', text: 'Sinematografi deneyimdi.' }),
      review({ filmTitle: 'D', text: 'https://example.com/abc' }),
    ]
    expect(averageWordsPerReview(reviews)).toBe(4.5)
  })

  it('rounds repeating averages to one decimal', () => {
    expect(averageWordsPerReview([
      review({ filmTitle: 'A', text: 'one' }),
      review({ filmTitle: 'B', text: 'one two' }),
      review({ filmTitle: 'C', text: 'one two' }),
    ])).toBe(1.7)
  })

  it('is zero for an empty or unwritten list', () => {
    expect(averageWordsPerReview([])).toBe(0)
    expect(averageWordsPerReview([review({ filmTitle: 'A', text: '   ' })])).toBe(0)
  })
})

describe('totalLikes', () => {
  it('sums likes across all reviews', () => {
    const reviews = [
      review({ filmTitle: 'A', text: 'Good.', likes: 5 }),
      review({ filmTitle: 'B', text: '   ', likes: 10 }),
      review({ filmTitle: 'C', text: 'Great.', likes: 2 }),
    ]
    expect(totalLikes(reviews)).toBe(17)
    expect(totalLikes([])).toBe(0)
  })
})

describe('longestReview', () => {
  it('returns null when there are no written reviews', () => {
    expect(longestReview([])).toBeNull()
    expect(longestReview([review({ filmTitle: 'A', text: '   ' })])).toBeNull()
  })

  it('picks the review with the most words and reports its word count', () => {
    const short = review({ filmTitle: 'A', text: 'one two three' })
    const long = review({ filmTitle: 'B', text: 'one two three four five six' })
    const result = longestReview([short, long])
    expect(result?.review).toBe(long)
    expect(result?.words).toBe(6)
  })

  it('breaks ties by film title, then date, then slug', () => {
    const beta = review({ filmTitle: 'Beta', text: 'one two three', date: '2026-01-01' })
    const alphaLater = review({ filmTitle: 'Alpha', text: 'one two three', date: '2026-02-01' })
    const alphaEarlier = review({ filmTitle: 'Alpha', text: 'one two three', date: '2026-01-01' })
    const result = longestReview([beta, alphaLater, alphaEarlier])
    expect(result?.review).toBe(alphaEarlier)
  })

  it('ignores empty and URL-only reviews', () => {
    const empty = review({ filmTitle: 'A', text: '   ' })
    const urlOnly = review({ filmTitle: 'B', text: 'https://example.com/very/long/url' })
    const real = review({ filmTitle: 'C', text: 'one two' })
    const result = longestReview([empty, urlOnly, real])
    expect(result?.review).toBe(real)
    expect(result?.words).toBe(2)
  })
})

describe('mostUsedWords', () => {
  it('lowercases, strips punctuation, drops short words and stopwords', () => {
    const reviews = [
      review({
        filmTitle: 'A',
        text: 'The quiet forest hides a hidden secret. Sinematografi deneyimdi; ve için bir bu güzel film.',
      }),
      review({
        filmTitle: 'B',
        text: 'Secret, forest! FOREST -- hides. really movie just very good things?',
      }),
    ]
    expect(mostUsedWords(reviews)).toEqual([
      { word: 'forest', count: 3 },
      { word: 'hides', count: 2 },
      { word: 'secret', count: 2 },
      { word: 'deneyimdi', count: 1 },
      { word: 'good', count: 1 },
      { word: 'hidden', count: 1 },
      { word: 'quiet', count: 1 },
      { word: 'sinematografi', count: 1 },
    ])
  })

  it('keeps Turkish characters and respects the limit', () => {
    const reviews = [
      review({ filmTitle: 'A', text: 'ışıklı şarkılar, ışıklı geceler; karanlık sokaklar.' }),
    ]
    expect(mostUsedWords(reviews, 2)).toEqual([
      { word: 'ışıklı', count: 2 },
      { word: 'geceler', count: 1 },
    ])
  })

  it('returns an empty list for empty reviews or limit zero', () => {
    expect(mostUsedWords([])).toEqual([])
    expect(mostUsedWords([review({ filmTitle: 'A', text: 'the and bir ve' })])).toEqual([])
    expect(mostUsedWords([review({ filmTitle: 'A', text: 'forest forest' })], 0)).toEqual([])
  })
})

describe('topLikedReviews', () => {
  it('ranks written reviews with likes above zero by likes, ties by title', () => {
    const reviews = [
      review({ filmTitle: 'Gamma', text: 'one two', likes: 2 }),
      review({ filmTitle: 'Beta', text: 'one two', likes: 5 }),
      review({ filmTitle: 'Alpha', text: 'one two', likes: 5 }),
      review({ filmTitle: 'Zero', text: 'one two', likes: 0 }),
      review({ filmTitle: 'Empty', text: '   ', likes: 99 }),
    ]
    expect(topLikedReviews(reviews).map((r) => r.filmTitle)).toEqual(['Alpha', 'Beta', 'Gamma'])
    expect(topLikedReviews(reviews, 2).map((r) => r.filmTitle)).toEqual(['Alpha', 'Beta'])
  })

  it('returns an empty list when no review has likes', () => {
    expect(topLikedReviews([review({ filmTitle: 'A', text: 'one two', likes: 0 })])).toEqual([])
    expect(topLikedReviews([])).toEqual([])
  })

  it('breaks like ties by date, then slug', () => {
    const late = review({ filmTitle: 'Same', text: 'one two', likes: 3, date: '2026-02-01' })
    const early = review({ filmTitle: 'Same', text: 'one two', likes: 3, date: '2026-01-01' })
    expect(topLikedReviews([late, early]).map((r) => r.date)).toEqual(['2026-01-01', '2026-02-01'])
  })
})
