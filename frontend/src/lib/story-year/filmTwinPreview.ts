import type { YearWrappedPayload } from '@/lib/api'
import { yearWrapState } from '@/lib/yearWrapState'

import { STORY_FIXTURES } from './fixtures'

const twinFixture = STORY_FIXTURES.find((fixture) => fixture.id === 'film-twin')!

/** Overlay the Film Twin preview fixture. Ready wraps keep their own diary. */
export function withFilmTwinPreview(payload: YearWrappedPayload | null): YearWrappedPayload {
  const fixtureTwin = twinFixture.payload.stats?.film_twin
  if (!payload || yearWrapState(payload) !== 'ready' || !fixtureTwin) {
    return twinFixture.payload
  }
  return {
    ...payload,
    stats: {
      ...(payload.stats ?? { entry_count: payload.entries?.length ?? 0 }),
      film_twin: fixtureTwin,
    },
  }
}
