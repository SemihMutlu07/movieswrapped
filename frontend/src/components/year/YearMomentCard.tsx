'use client'

import { EraCard, GenreCard, GuessCard, PersonaCard, type MomentFrame, type MomentPoster } from '@/components/wrap-moments/moments'
import { useOptionalI18n } from '@/i18n/I18nProvider'
import { genreName } from '@/containers/results/resultsCopy'
import { filmHasPoster, filmImageSrc } from '@/lib/story-lab/buildYearStory'
import type { StoryFilm } from '@/lib/story-lab/types'
import type { WrappedStory } from '@/lib/story-year/fromYearPayload'
import { eraOf, genreCounts, guessLabel, uniqueFilms, yearGuess, yearMomentStats, type MomentId } from '@/lib/story-year/yearMoments'
import { momentCopy } from '@/lib/wrap-moments/moments'

function posters(films: StoryFilm[], limit: number): MomentPoster[] {
  return films.filter(filmHasPoster).slice(0, limit).map((film) => ({ key: film.slug, src: filmImageSrc(film) ?? '', title: film.displayTitle }))
}

export function YearMomentCard({ story, card, step, steps, motion, pick = null, onPick, onSkip }: {
  story: WrappedStory
  card: MomentId
  step: number
  steps: number
  motion: boolean
  pick?: string | null
  onPick?: (id: string) => void
  onSkip?: () => void
}) {
  const locale = useOptionalI18n()?.locale ?? 'tr'
  const L = momentCopy(locale)
  const frame: MomentFrame = { id: card, label: story.profileLabel, step, steps, motion }
  const films = uniqueFilms(story)

  if (card === '18-tahmin') {
    const guess = yearGuess(story)
    if (!guess) return null
    return (
      <GuessCard
        frame={frame}
        question={guess.kind === 'month' ? L.askMonth : L.askDirector}
        options={guess.options.map((id) => ({ id, label: guessLabel(guess, id, locale), name: guess.kind === 'director' }))}
        answer={guess.answer}
        pick={pick}
        onPick={(id) => onPick?.(id)}
        onSkip={() => onSkip?.()}
      />
    )
  }
  if (card === '19-tur') {
    const counts = genreCounts(films)
    const top = counts[0]
    if (!top) return null
    return (
      <GenreCard
        frame={frame}
        bars={counts.map((item) => ({ ...item, name: genreName(locale, item.name) }))}
        total={films.length}
        posters={posters(films.filter((film) => film.genres.includes(top.name)).sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0)), 6)}
      />
    )
  }
  if (card === '20-donem') {
    const era = eraOf(story)
    return era ? <EraCard frame={frame} wrappedYear={story.year} {...era} /> : null
  }
  return <PersonaCard frame={frame} username={story.username} stats={yearMomentStats(story)} posters={posters([...story.fiveStars, ...films], 4)} />
}
