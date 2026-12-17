import type { DiaryReview, StoryFilm, StoryQuote, YearStory } from '@/lib/story-lab/types'
import { formatDayMonth, stars } from '@/lib/story-lab/turkish'

function filmFor(films: StoryFilm[], title: string): StoryFilm | null {
  const key = title.trim().toLocaleLowerCase('tr-TR')
  return films.find((film) => film.title.toLocaleLowerCase('tr-TR') === key) ?? null
}

function quoteFrom(film: StoryFilm, text: string): StoryQuote {
  return {
    text,
    film,
    dateLabel: formatDayMonth(film.date, 'full'),
    stars: stars(film.rating),
  }
}

/** Short lines in any language. The lab's one-line picker stays on the owner fixture. */
export function shortReviewLines(films: StoryFilm[], reviews: DiaryReview[]): StoryQuote[] {
  const found: StoryQuote[] = []
  for (const review of reviews) {
    const parts = (review.text ?? '').split(/\n+|(?<=[.!?])\s+/)
    for (const part of parts) {
      const text = part.trim()
      if (text.length < 12 || text.length > 90) continue
      if (/https?:\/\/|youtu/i.test(text)) continue
      if (!/\p{L}/u.test(text)) continue
      const film = filmFor(films, review.title)
      if (!film) continue
      found.push(quoteFrom(film, text))
    }
  }
  found.sort((a, b) => a.text.length - b.text.length || a.film.date.localeCompare(b.film.date))
  return found
}

function visualLines(text: string): string[] {
  const words = text.replace(/[.!?]+$/g, '').split(/\s+/).filter(Boolean)
  if (words.length <= 3) return [words.join(' ').toLocaleUpperCase('tr-TR')]
  const size = Math.ceil(words.length / 3)
  const lines: string[] = []
  for (let index = 0; index < words.length && lines.length < 3; index += size) {
    lines.push(words.slice(index, index + size).join(' ').toLocaleUpperCase('tr-TR'))
  }
  return lines
}

export function withReviewSlots(story: YearStory, reviews: DiaryReview[]): YearStory {
  const lines = shortReviewLines(story.films, reviews)
  const quotes = story.quotes.hero
    ? story.quotes
    : { hero: lines[0] ?? null, more: lines.slice(1, 3) }
  const heroText = quotes.hero?.text ?? null
  const spotlightQuote = story.spotlight?.quote ?? null
  const second = lines.find((line) => line.text !== heroText && line.text !== spotlightQuote) ?? null
  const echo = second
    ? {
      kicker: second.film.displayTitle.toLocaleUpperCase('tr-TR'),
      lines: visualLines(second.text),
      film: second.film,
      quote: second.text,
      credit: `SEN, ${formatDayMonth(second.film.date, 'upper')}`,
    }
    : null
  const fives = story.films.filter((film) => film.rating === 5)
  const fiveStars = fives.slice(0, 6)
  const shareSource = fiveStars.length > 0 ? fiveStars : story.films
  return {
    ...story,
    quotes,
    echo: story.echo ?? echo,
    fiveStars,
    sharePosters: shareSource.slice(0, 4),
    spotlight: story.spotlight && story.spotlight.films.length >= 3 ? story.spotlight : null,
  }
}
