'use client'

import { useId, useMemo, type CSSProperties } from 'react'

import { filmImageSrc } from '@/lib/story-lab/buildYearStory'
import type { StoryFilm } from '@/lib/story-lab/types'
import type { WrappedStory } from '@/lib/story-year/fromYearPayload'
import { posterExportSrc } from '@/lib/story-year/posterExport'
import { uniqueFilms } from '@/lib/wrap/cards'
import { wrapInt } from '@/lib/wrap/copy'
import { packOrbs, type PackedOrb } from '@/lib/wrap/orbPacking'
import { SHARE_COLORS, type ShareColor } from '@/lib/wrap/share'

import { useGrain } from './Orbs'
import { UserTag } from './WrapShell'

import './orbs-share.css'

const px = (value: number) => `calc(${value} * var(--s))`

const RADIAL: Record<string, string> = {
  orange: 'orb-orange',
  green: 'orb-green',
  blue: 'orb-blue',
}

export function OrbsShare({
  story,
  mode = 'display',
  color = 'night',
}: {
  story: WrappedStory
  mode?: 'display' | 'export'
  color?: ShareColor
}) {
  const grain = useGrain() as Record<string, string | undefined>
  const raw = grain['--grain']
  const grainUrl = typeof raw === 'string' ? raw.replace(/^url\(["']?|["']?\)$/g, '') : ''
  const theme = SHARE_COLORS[color]
  // Unique per mounted card so preview and export clones never share SVG defs.
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const id = (name: string) => `${uid}-${name}`
  const films = useMemo(() => uniqueFilms(story), [story])
  const orbs = useMemo(
    () => packOrbs(films.map((film) => ({
      slug: film.slug,
      rating: film.rating,
      hasPoster: Boolean(filmImageSrc(film)),
    })), { username: story.username }),
    [films, story.username],
  )
  const bySlug = useMemo(() => new Map(films.map((film) => [film.slug, film])), [films])
  const posterSrc = (film: StoryFilm): string | null =>
    mode === 'export' ? posterExportSrc(film) : filmImageSrc(film)
  const count = story.stats.uniqueFilms || story.stats.logs
  const n = (value: number) => wrapInt('en', value)
  const poster = (orb: PackedOrb) => {
    const film = bySlug.get(orb.slug)
    if (!film) return null
    const src = posterSrc(film)
    if (!src) return null
    const ring = Math.max(orb.r * 0.11, 1.6)
    const inner = Math.max(orb.r - ring, 1)
    return (
      <g key={orb.slug}>
        <circle cx={orb.x} cy={orb.y} r={orb.r} fill="#ffffff" />
        <clipPath id={id(`orb-p-${orb.index}`)}>
          <circle cx={orb.x} cy={orb.y} r={inner} />
        </clipPath>
        <image
          href={src}
          x={orb.x - inner}
          y={orb.y - inner}
          width={inner * 2}
          height={inner * 2}
          preserveAspectRatio="xMidYMid slice"
          clipPath={`url(#${id(`orb-p-${orb.index}`)})`}
          crossOrigin={mode === 'export' ? 'anonymous' : undefined}
        />
      </g>
    )
  }

  return (
    <>
      <div className="in orbs-head" style={{ '--cb': theme.ground, '--ci': theme.ink } as CSSProperties}>
        <UserTag username={story.username} max={30} room={262} unit="var(--s)" />
        <p className="huge orbs-year">{story.year}</p>
        <p className="orbs-count">
          <b className="huge">{n(count)}</b>
          <span>{count === 1 ? 'film' : 'films'}</span>
        </p>
      </div>
      <svg
        className="orbs-svg"
        viewBox="0 0 320 569"
        preserveAspectRatio="none"
        aria-label={`${n(count)} film orbs`}
      >
        <defs>
          <radialGradient id={id('orb-orange')} cx="36%" cy="20%" r="82%">
            <stop offset="0%" stopColor="#ffd08a" />
            <stop offset="18%" stopColor="#ff9a2e" />
            <stop offset="42%" stopColor="#ff8000" />
            <stop offset="72%" stopColor="#c94a00" />
            <stop offset="100%" stopColor="#3a1606" />
          </radialGradient>
          <radialGradient id={id('orb-green')} cx="36%" cy="22%" r="82%">
            <stop offset="0%" stopColor="#9dffc6" />
            <stop offset="18%" stopColor="#33ea7c" />
            <stop offset="40%" stopColor="#00d050" />
            <stop offset="72%" stopColor="#007a3a" />
            <stop offset="100%" stopColor="#0b2818" />
          </radialGradient>
          <radialGradient id={id('orb-blue')} cx="36%" cy="22%" r="82%">
            <stop offset="0%" stopColor="#b5e9ff" />
            <stop offset="18%" stopColor="#6accf8" />
            <stop offset="40%" stopColor="#40bcf4" />
            <stop offset="72%" stopColor="#1b6fae" />
            <stop offset="100%" stopColor="#0e2438" />
          </radialGradient>
          {grainUrl ? (
            <pattern id={id('orb-grain')} patternUnits="userSpaceOnUse" width="20" height="20">
              <image href={grainUrl} width="20" height="20" />
            </pattern>
          ) : null}
        </defs>
        <g>
          {orbs.map((orb) => orb.tier === 'poster'
            ? poster(orb)
            : (
                <g key={orb.slug}>
                  <circle cx={orb.x} cy={orb.y} r={orb.r} fill={`url(#${id(RADIAL[orb.tier])})`} />
                  {grainUrl ? <circle cx={orb.x} cy={orb.y} r={orb.r} fill={`url(#${id('orb-grain')})`} opacity="0.42" style={{ mixBlendMode: 'overlay' }} /> : null}
                </g>
              ))}
          {orbs.map((orb) => orb.tier === 'poster' && grainUrl
            ? <circle key={`g-${orb.slug}`} cx={orb.x} cy={orb.y} r={orb.r} fill={`url(#${id('orb-grain')})`} opacity="0.42" style={{ mixBlendMode: 'overlay' }} />
            : null)}
        </g>
      </svg>
    </>
  )
}
