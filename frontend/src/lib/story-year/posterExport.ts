import { filmImageSrc } from '@/lib/story-lab/buildYearStory'
import type { StoryFilm } from '@/lib/story-lab/types'

/** Same-origin proxy so the PNG can include Letterboxd and TMDB pixels without the Render backend. */
export function posterExportSrc(film: Pick<StoryFilm, 'posterPath' | 'posterUrl'>): string | null {
  const display = filmImageSrc(film, 'display')
  if (!display) return null
  if (display.startsWith('/')) return display
  return `/api/poster-proxy?src=${encodeURIComponent(display)}`
}
