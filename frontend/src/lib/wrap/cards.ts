import type { YearGuess } from '@/lib/story-year/yearMoments'

import type { WrapCopy } from './copy'
import type { WrapLocale } from './locale'

export { eraOf, genreCounts, uniqueFilms, yearGuess, yearMomentStats } from '@/lib/story-year/yearMoments'

/** A month guess shows the month name; a director guess shows the name as it is. */
export function guessLabelOf(guess: YearGuess, option: string, _locale: WrapLocale, copy: WrapCopy): string {
  return guess.kind === 'month' ? copy.month(Number(option)) : option
}
