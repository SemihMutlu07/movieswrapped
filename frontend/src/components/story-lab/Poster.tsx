'use client'

import { useState } from 'react'

import { filmHasPoster, filmImageSrc } from '@/lib/story-lab/buildYearStory'
import type { StoryFilm } from '@/lib/story-lab/types'

export function Poster({
  film,
  mode = 'display',
}: {
  film: StoryFilm
  mode?: 'display' | 'export'
}) {
  const [failed, setFailed] = useState(false)
  const src = filmImageSrc(film, mode)
  if (!src || failed) return null
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className="slab-poster"
      src={src}
      alt={film.displayTitle}
      crossOrigin={mode === 'export' ? 'anonymous' : undefined}
      onError={() => setFailed(true)}
    />
  )
}

export function Shot({
  film,
  index,
  mode,
}: {
  film: StoryFilm
  index?: number
  mode?: 'display' | 'export'
}) {
  if (!filmHasPoster(film)) return null
  return (
    <div className={`slab-shot${index ? ` is-${index}` : ''}`}>
      <div className="slab-rot">
        <Poster film={film} mode={mode} />
      </div>
    </div>
  )
}
