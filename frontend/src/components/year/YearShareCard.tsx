'use client'

import { filmHasPoster, filmImageSrc } from '@/lib/story-lab/buildYearStory'
import { scoreOf } from '@/lib/story-lab/rating'
import { yearMomentStats } from '@/lib/story-year/yearMoments'
import { momentCopy, personaFor } from '@/lib/wrap-moments/moments'
import type { WrappedStory } from '@/lib/story-year/fromYearPayload'
import { useOptionalI18n } from '@/i18n/I18nProvider'
import { posterExportSrc } from '@/lib/story-year/posterExport'
import { storyCopy } from '@/lib/story-year/storyCopy'
import type { ShareTheme } from '@/lib/story-year/shareThemes'

export function shareFilms(story: WrappedStory) {
  const pool = [...story.sharePosters, ...story.fiveStars, ...story.films]
  const seen = new Set<string>()
  return pool.filter((film) => {
    if (!filmHasPoster(film) || seen.has(film.slug)) return false
    seen.add(film.slug)
    return true
  }).slice(0, 4)
}

export function YearShareCard({
  story,
  theme,
  mode = 'display',
}: {
  story: WrappedStory
  theme: ShareTheme
  mode?: 'display' | 'export'
}) {
  const films = shareFilms(story)
  const locale = useOptionalI18n()?.locale ?? 'tr'
  const copy = storyCopy(locale)
  const average = scoreOf(story.stats.average)
  const persona = story.stats.uniqueFilms >= 8 ? momentCopy(locale).personas[personaFor(yearMomentStats(story))].name : null
  const count = story.stats.uniqueFilms || story.stats.logs
  return (
    <article
      className="share-card"
      data-share-card="true"
      data-share-theme={theme.id}
      data-export-root={mode === 'export' ? 'true' : undefined}
      style={{
        background: theme.bg,
        color: theme.fg,
        fontFamily: theme.font,
        ['--hi' as string]: theme.hi,
      }}
    >
      <p className="share-kicker" lang="en">Movies Wrapped · {story.year}</p>
      <h2 className="share-name"><span className="share-at">@</span>{story.username}</h2>
      {persona ? <p className="share-persona">{persona}</p> : null}
      <p className="share-count">{count.toLocaleString('tr-TR')}</p>
      <p className="share-label">{copy.filmsWord(count)}</p>
      {average != null ? <p className="share-avg">{copy.average} {average.toFixed(2)}</p> : null}
      <div className="share-row">
        {films.map((film) => {
          const src = mode === 'export' ? posterExportSrc(film) : filmImageSrc(film)
          if (!src) return null
          return (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={film.slug} src={src} alt={film.displayTitle} crossOrigin={mode === 'export' ? 'anonymous' : undefined} />
          )
        })}
      </div>
      <p className="share-foot" lang="en">movieswrapped.com/u/{story.username}</p>
    </article>
  )
}
