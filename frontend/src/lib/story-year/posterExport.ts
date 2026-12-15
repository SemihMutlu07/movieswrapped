import { filmImageSrc, isLetterboxdPoster } from '@/lib/story-lab/buildYearStory'
import type { StoryFilm } from '@/lib/story-lab/types'

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:8000').replace(/\/$/, '')

/** Same pixels as the card, fetched through a CORS-open proxy so the PNG can include them. */
export function posterExportSrc(film: Pick<StoryFilm, 'posterPath' | 'posterUrl'>): string | null {
  const display = filmImageSrc(film, 'display')
  if (!display) return null
  if (isLetterboxdPoster(display)) {
    return `${API_BASE}/poster-proxy?src=${encodeURIComponent(display)}`
  }
  const tmdb = display.match(/^https:\/\/image\.tmdb\.org\/(.+)$/)
  if (tmdb) return `${API_BASE}/tmdb-proxy/${tmdb[1]}`
  return display
}
