import type { YearWrappedPayload } from '@/lib/api'

export type FilmTwinFilm = {
  slug: string
  title: string
  poster: string
  userRating: number | null
  twinRating: number | null
}

export type FilmTwin = {
  twinUsername: string
  profileUrl: string
  matchPct: number
  sharedCount: number
  coreFilm: FilmTwinFilm
  wildcardFilm: FilmTwinFilm
  giftFilm: FilmTwinFilm
}

export const FILM_TWIN_CARD_ID = '17-ikiz' as const
export const FILM_TWIN_OPT_OUT_EMAIL = 'semihmutlu220@gmail.com'

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function rating(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null
}

function filmOf(value: unknown, requireUserRating: boolean): FilmTwinFilm | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const slug = text(row.slug)
  const title = text(row.title) || slug
  const poster = text(row.poster)
  if (!slug || !title || !poster) return null
  const userRating = rating(row.user_rating)
  const twinRating = rating(row.twin_rating)
  if (twinRating == null) return null
  if (requireUserRating && userRating == null) return null
  return { slug, title, poster, userRating, twinRating }
}

/** A stored twin is shown only when every signature film has a poster. */
export function parseFilmTwin(payload: YearWrappedPayload): FilmTwin | null {
  const raw = payload.stats?.film_twin
  if (!raw || typeof raw !== 'object') return null
  const twinUsername = text(raw.twin_username).replace(/^@/, '').toLowerCase()
  if (!/^[a-z0-9_]{1,30}$/.test(twinUsername)) return null
  const coreFilm = filmOf(raw.core_film, true)
  const wildcardFilm = filmOf(raw.wildcard_film, true)
  const giftFilm = filmOf(raw.gift_film, false)
  if (!coreFilm || !wildcardFilm || !giftFilm) return null
  if (coreFilm.slug === wildcardFilm.slug) return null
  const matchPct = typeof raw.match_pct === 'number' && Number.isFinite(raw.match_pct)
    ? Math.max(0, Math.min(100, Math.round(raw.match_pct)))
    : 0
  const sharedCount = typeof raw.shared_count === 'number' && Number.isFinite(raw.shared_count)
    ? Math.max(0, Math.round(raw.shared_count))
    : 0
  const profileUrl = text(raw.profile_url) || `https://letterboxd.com/${twinUsername}/`
  return {
    twinUsername,
    profileUrl,
    matchPct,
    sharedCount,
    coreFilm,
    wildcardFilm,
    giftFilm,
  }
}

export function filmTwinOptOutHref(username: string): string {
  const subject = encodeURIComponent(`Film Twin opt-out @${username}`)
  const body = encodeURIComponent(`Please opt @${username} out of Film Twin matching.`)
  return `mailto:${FILM_TWIN_OPT_OUT_EMAIL}?subject=${subject}&body=${body}`
}
