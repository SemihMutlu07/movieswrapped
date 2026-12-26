import type { YearWrappedPayload } from '@/lib/api'

import compare from './compare.json'
import diaryNotUsed from './diary-not-used.json'
import empty from './empty.json'
import englishReviews from './english-reviews.json'
import filmTwin from './film-twin.json'
import heavy from './heavy.json'
import missingPosters from './missing-posters.json'
import noCredits from './no-credits.json'
import noRatings from './no-ratings.json'
import noReviews from './no-reviews.json'
import noRewatches from './no-rewatches.json'
import partial from './partial.json'
import privateDiary from './private.json'
import tinyOne from './tiny-one.json'
import tinyThree from './tiny-three.json'
import withCredits from './with-credits.json'

export type StoryFixture = {
  id: string
  sourceNote: string
  payload: YearWrappedPayload
}

export const STORY_FIXTURES: StoryFixture[] = [
  compare,
  tinyOne,
  tinyThree,
  filmTwin,
  empty,
  heavy,
  noCredits,
  missingPosters,
  noRewatches,
  noRatings,
  privateDiary,
  diaryNotUsed,
  partial,
  englishReviews,
  withCredits,
  noReviews,
] as StoryFixture[]

export function storyFixture(id: string): StoryFixture | null {
  return STORY_FIXTURES.find((fixture) => fixture.id === id) ?? null
}
