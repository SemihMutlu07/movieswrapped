import { filmImageSrc } from '@/lib/story-lab/buildYearStory'
import type { StoryFilm } from '@/lib/story-lab/types'

/** Same-origin proxy URL so PNG exports can read Letterboxd and TMDB pixels with CORS. */
export function exportProxyUrl(url: string): string {
  if (!url || url.startsWith('/') || url.startsWith('data:')) return url
  return `/api/poster-proxy?src=${encodeURIComponent(url)}`
}

/** Same-origin proxy so the PNG can include Letterboxd and TMDB pixels without the Render backend. */
export function posterExportSrc(film: Pick<StoryFilm, 'posterPath' | 'posterUrl'>): string | null {
  const display = filmImageSrc(film, 'display')
  if (!display) return null
  return exportProxyUrl(display)
}
