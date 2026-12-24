'use client'

import { filmImageSrc } from '@/lib/story-lab/buildYearStory'
import type { StoryFilm } from '@/lib/story-lab/types'
import type { WrappedStory } from '@/lib/story-year/fromYearPayload'
import { posterExportSrc } from '@/lib/story-year/posterExport'
import { wrapInt } from '@/lib/wrap/copy'
import { usePersonPhoto } from '@/lib/wrap/people'
import { fiveStarFilms } from '@/lib/wrap/plan'

import { Mark, Shell, usePalette } from './WrapShell'

/** The share card is always English, whoever opens it. */
function filmsLabel(count: number): string {
  return count === 1 ? '1 film' : `${count} films`
}

function posterSrc(film: StoryFilm, mode: 'display' | 'export'): string | null {
  return mode === 'export' ? posterExportSrc(film) : filmImageSrc(film)
}

function Face({ src, name }: { src: string | null, name: string }) {
  return (
    <span className="face">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name} crossOrigin="anonymous" />
      ) : (
        (name.trim()[0] || '?').toUpperCase()
      )}
    </span>
  )
}

export function YearShareCard({
  story,
  mode = 'display',
}: {
  story: WrappedStory
  mode?: 'display' | 'export'
}) {
  const films = fiveStarFilms(story, 4)
  const palette = usePalette(films.map((film) => filmImageSrc(film)))
  const actor = story.actor
  const director = story.directors[0] ?? null
  const actorPhoto = usePersonPhoto(actor?.name ?? null, 'actor')
  const directorPhoto = usePersonPhoto(director?.name ?? null, 'director')

  const count = story.stats.uniqueFilms || story.stats.logs
  const numbers: { value: string, label: string }[] = [
    { value: wrapInt('en', count), label: count === 1 ? 'film' : 'films' },
  ]
  if (story.stats.minutes > 0 && story.stats.hours > 0) {
    numbers.push({ value: wrapInt('en', story.stats.hours), label: 'hours' })
  }
  if (story.compare) numbers.push({ value: wrapInt('en', story.compare.only.length), label: 'only you' })
  if (story.stats.fiveStarCount > 0) {
    numbers.push({ value: wrapInt('en', story.stats.fiveStarCount), label: 'five stars' })
  }

  return (
    <Shell
      id="12-paylas"
      palette={palette}
      motion={false}
      brand={false}
      share
      className="wr-share"
      style={{ ['--cols' as string]: String(numbers.length) }}
    >
      <p className="cu">@{story.username}</p>
      <span className="c26">{story.year}</span>
      {films.length > 0 ? (
        <div className="cfavs">
          {films.map((film) => {
            const src = posterSrc(film, mode)
            if (!src) return null
            return (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={film.slug}
                src={src}
                alt={film.displayTitle}
                crossOrigin={mode === 'export' ? 'anonymous' : undefined}
              />
            )
          })}
        </div>
      ) : null}
      <div className="cnums">
        {numbers.map((item) => (
          <div key={item.label}>
            <b>{item.value}</b>
            <span>{item.label}</span>
          </div>
        ))}
      </div>
      {actor || director ? (
        <div>
          {actor ? (
            <div className="cwho">
              <Face src={actorPhoto} name={actor.name} />
              <div>
                <b>{actor.name}</b>
                <span>favourite actor · {filmsLabel(actor.count)}</span>
              </div>
            </div>
          ) : null}
          {director ? (
            <div className="cwho">
              <Face src={directorPhoto} name={director.name} />
              <div>
                <b>{director.name}</b>
                <span>favourite director · {filmsLabel(director.count)}</span>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
      <div className="wr-brand cbrand">
        <div className="bin">
          <Mark bg={palette.bg} />
          <span>movieswrapped.com</span>
        </div>
      </div>
    </Shell>
  )
}
