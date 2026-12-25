'use client'

import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'

import type { PersonaId } from '@/lib/wrap-moments/moments'
import { RUNNER_POSE, runnerPath } from '@/lib/wrap/runner'

/** One stride, in ms. */
const STRIDE_MS = 620

function Runner({ live }: { live: boolean }) {
  const ref = useRef<SVGPathElement>(null)
  useEffect(() => {
    if (!live) return
    let frame = 0
    let stride = 0
    let last = performance.now()
    const run = (now: number) => {
      const path = ref.current
      if (path && !path.closest('[data-paused="true"]')) {
        stride += Math.min(60, now - last) / STRIDE_MS
        path.setAttribute('d', runnerPath(RUNNER_POSE + stride))
      }
      last = now
      frame = requestAnimationFrame(run)
    }
    frame = requestAnimationFrame(run)
    return () => cancelAnimationFrame(frame)
  }, [live])
  return <path ref={ref} transform="translate(-4 -4) scale(1.07)" d={runnerPath(RUNNER_POSE)} fill="currentColor" />
}

const step = (index: number) => ({ ['--i' as string]: index }) as CSSProperties

type MovieType = { color: 'orange' | 'green' | 'blue' | 'all', icon: (live: boolean) => ReactNode }

/** A colour and an icon for each of the ten movie types. The names and lines live in the copy. */
export const MOVIE_TYPES: Record<PersonaId, MovieType> = {
  timeTraveller: {
    color: 'blue',
    icon: () => (
      <>
        <g fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="60" cy="60" r="48"/>
          <path d="M4 40l8 14 14-8"/>
          <path className="h1" d="M60 60L42 74"/>
          <path className="h2" d="M60 60V30"/>
        </g>
      </>
    ),
  },
  firstWeek: {
    color: 'orange',
    icon: () => (
      <>
        <path d="M8 34H80V88H8V70a10 10 0 0 0 0-18z" fill="currentColor"/>
        <path className="stub" d="M86 34h26v18a10 10 0 0 0 0 18v18H86z" fill="currentColor"/>
        <path d="M38 78l7-30-9 5 1-9 13-7h7l-10 41z" fill="var(--cut)"/>
      </>
    ),
  },
  comfort: {
    color: 'green',
    icon: () => (
      <>
        <g className="loop" fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M102 50A44 44 0 1 0 104 66"/>
          <path d="M106 26v26H80"/>
        </g>
        <path className="play" d="M50 44l28 17-28 17z" fill="currentColor"/>
      </>
    ),
  },
  marathoner: {
    color: 'green',
    icon: (live) => (
      <>
        {live ? <path className="dash" d="M2 40h16M-2 62h12M4 84h14" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round"/> : null}
        <Runner live={live} />
      </>
    ),
  },
  completionist: {
    color: 'blue',
    icon: () => (
      <>
        <path d="M10 50h100v52a8 8 0 0 1-8 8H18a8 8 0 0 1-8-8z" fill="currentColor"/>
        <g className="clap" transform="rotate(-14 12 46)">
          <rect x="10" y="24" width="100" height="22" rx="4" fill="currentColor"/>
          <path d="M29 24l-11 22M54 24L43 46M79 24L68 46M104 24L93 46" stroke="var(--cut)" strokeWidth="7"/>
        </g>
      </>
    ),
  },
  toughCrowd: {
    color: 'blue',
    icon: () => (
      <>
        <g className="no">
          <path d="M60 8l15 33 36 4-27 25 8 36-32-18-32 18 8-36L9 45l36-4z" fill="none" stroke="currentColor" strokeWidth="8" strokeLinejoin="round"/>
          <path className="half" d="M60 8v80l-32 18 8-36L9 45l36-4z" fill="currentColor"/>
        </g>
      </>
    ),
  },
  easyCrush: {
    color: 'green',
    icon: () => (
      <>
        <path className="beat" d="M60 106S10 74 10 42a26 26 0 0 1 50-10 26 26 0 0 1 50 10c0 32-50 64-50 64z" fill="currentColor"/>
      </>
    ),
  },
  writer: {
    color: 'orange',
    icon: () => (
      <>
        <path className="q1" d="M14 66c0-28 12-44 36-50v16c-10 4-14 10-14 18h16v38H14z" fill="currentColor"/>
        <path className="q2" d="M68 66c0-28 12-44 36-50v16c-10 4-14 10-14 18h16v38H68z" fill="currentColor"/>
      </>
    ),
  },
  regular: {
    color: 'orange',
    icon: () => (
      <>
        <g fill="currentColor">
          <circle className="dot" style={step(0)} cx="20" cy="40" r="11"/>
          <circle className="dot" style={step(1)} cx="47" cy="40" r="11"/>
          <circle className="dot" style={step(2)} cx="74" cy="40" r="11"/>
          <circle className="dot" style={step(3)} cx="101" cy="40" r="11"/>
          <circle className="dot" style={step(4)} cx="20" cy="76" r="11"/>
          <circle className="dot" style={step(5)} cx="47" cy="76" r="11"/>
          <circle className="dot" style={step(6)} cx="74" cy="76" r="11"/>
          <circle className="dot" style={step(7)} cx="101" cy="76" r="11"/>
        </g>
      </>
    ),
  },
  explorer: {
    color: 'all',
    icon: () => (
      <>
        <circle cx="60" cy="60" r="48" fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round"/>
        <path className="needle" d="M84 36L68 68 36 84l16-32z" fill="currentColor"/>
      </>
    ),
  },
}

/** `live` makes the icon do its own move: the ticket tears, the clapper closes, the runner runs. */
export function MovieTypeIcon({ id, live = false }: { id: PersonaId, live?: boolean }) {
  return (
    <svg className={`wr-icon${live ? ' live' : ''}`} viewBox="0 0 120 120" aria-hidden="true">
      {MOVIE_TYPES[id].icon(live)}
    </svg>
  )
}
