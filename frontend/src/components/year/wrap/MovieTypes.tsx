import type { CSSProperties, ReactNode } from 'react'

import type { PersonaId } from '@/lib/wrap-moments/moments'

const step = (index: number) => ({ ['--i' as string]: index }) as CSSProperties

type MovieType = { color: 'orange' | 'green' | 'blue' | 'all', icon: ReactNode }

/** A colour and an icon for each of the ten movie types. The names and lines live in the copy. */
export const MOVIE_TYPES: Record<PersonaId, MovieType> = {
  // Old Soul
  timeTraveller: {
    color: 'blue',
    icon: (
      <>
        <path className="cap" d="M14 44C16 18 38 8 60 8s42 10 46 32l10 6c3 3 1 8-4 8H20c-4 0-6-4-6-10z" fill="currentColor"/>
        <g className="specs" fill="none" stroke="currentColor" strokeWidth="6">
          <circle cx="39" cy="70" r="12"/>
          <circle cx="81" cy="70" r="12"/>
          <path d="M51 68q9-6 18 0"/>
        </g>
        <path className="stache" d="M60 90c-6-8-20-8-26 0-4 6-12 6-17 2 2 14 15 20 27 18 8-1 14-6 16-10 2 4 8 9 16 10 12 2 25-4 27-18-5 4-13 4-17-2-6-8-20-8-26 0z" fill="currentColor"/>
      </>
    ),
  },
  // Opening Night
  firstWeek: {
    color: 'orange',
    icon: (
      <>
        <path className="star" d="M60 38l7 15 17 2-13 11 4 17-15-9-15 9 4-17-13-11 17-2z" fill="currentColor"/>
        <g className="cl">
          <path d="M8 20h52v78H8z" fill="currentColor"/>
          <path d="M25 26v66M42 26v66" stroke="var(--cut)" fill="none" strokeLinecap="round" strokeWidth="4"/>
        </g>
        <g className="cr">
          <path d="M60 20h52v78H60z" fill="currentColor"/>
          <path d="M78 26v66M95 26v66" stroke="var(--cut)" fill="none" strokeLinecap="round" strokeWidth="4"/>
        </g>
        <path d="M4 8h112v16H4zM4 102h112v10H4z" fill="currentColor"/>
      </>
    ),
  },
  // Again?
  comfort: {
    color: 'green',
    icon: (
      <>
        <g className="loop" fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M102 50A44 44 0 1 0 104 66"/>
          <path d="M106 26v26H80"/>
        </g>
        <g className="ask">
          <path d="M48 50a12.5 12.5 0 1 1 18 11c-5 3-6 5-6 9" fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round"/>
          <circle cx="60" cy="84" r="5.5" fill="currentColor"/>
        </g>
      </>
    ),
  },
  // All-Day Pass
  marathoner: {
    color: 'orange',
    icon: (
      <>
        <g className="sun">
          <circle cx="60" cy="22" r="10" fill="currentColor"/>
          <path d="M60 2v3M60 39v3M40 22h3M77 22h3M46 8l2 2M72 34l2 2M74 8l-2 2M48 34l-2 2" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round"/>
        </g>
        <path className="moon" d="M66 6a17 17 0 1 0 10 25A15 15 0 0 1 66 6z" fill="currentColor"/>
        <path d="M6 54h108v16a10 10 0 0 0 0 20v18H6V90a10 10 0 0 0 0-20z" fill="currentColor"/>
        <circle className="hole" style={step(0)} cx="28" cy="80" r="6" fill="var(--cut)"/>
        <circle className="hole" style={step(1)} cx="44" cy="80" r="6" fill="var(--cut)"/>
        <circle className="hole" style={step(2)} cx="60" cy="80" r="6" fill="var(--cut)"/>
        <circle className="hole" style={step(3)} cx="76" cy="80" r="6" fill="var(--cut)"/>
        <circle className="hole" style={step(4)} cx="92" cy="80" r="6" fill="var(--cut)"/>
      </>
    ),
  },
  // Director’s Cut
  completionist: {
    color: 'blue',
    icon: (
      <>
        <path d="M10 50h100v52a8 8 0 0 1-8 8H18a8 8 0 0 1-8-8z" fill="currentColor"/>
        <g className="clap" transform="rotate(-14 12 46)">
          <rect x="10" y="24" width="100" height="22" rx="4" fill="currentColor"/>
          <path d="M29 24l-11 22M54 24L43 46M79 24L68 46M104 24L93 46" stroke="var(--cut)" strokeWidth="7"/>
        </g>
      </>
    ),
  },
  // Cinephile
  toughCrowd: {
    color: 'blue',
    icon: (
      <>
        <g className="blink">
          <path d="M6 60Q60 2 114 60Q60 118 6 60z" fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round"/>
          <g className="reel">
            <circle cx="60" cy="60" r="24" fill="currentColor"/>
            <g fill="var(--cut)">
              <circle cx="60" cy="60" r="3.5"/>
              <circle cx="60" cy="46" r="5.5"/>
              <circle cx="73.3" cy="55.7" r="5.5"/>
              <circle cx="68.2" cy="71.3" r="5.5"/>
              <circle cx="51.8" cy="71.3" r="5.5"/>
              <circle cx="46.7" cy="55.7" r="5.5"/>
            </g>
          </g>
        </g>
      </>
    ),
  },
  // Film Flirt
  easyCrush: {
    color: 'green',
    icon: (
      <>
        <path className="mini" d="M98 26s-13-8-13-16a6.5 6.5 0 0 1 13-2.5A6.5 6.5 0 0 1 111 10c0 8-13 16-13 16z" fill="currentColor"/>
        <g className="beat">
          <path d="M60 112S10 80 10 48a26 26 0 0 1 50-10 26 26 0 0 1 50 10c0 32-50 64-50 64z" fill="currentColor"/>
          <circle cx="42" cy="54" r="6.5" fill="var(--cut)"/>
          <circle className="wk1" cx="78" cy="54" r="6.5" fill="var(--cut)"/>
          <path className="wk2" d="M69 56q9-8 18 0" stroke="var(--cut)" fill="none" strokeLinecap="round" strokeWidth="6"/>
          <path d="M44 71q18 17 34-2" stroke="var(--cut)" fill="none" strokeLinecap="round" strokeWidth="6"/>
        </g>
      </>
    ),
  },
  // No One Asked
  writer: {
    color: 'orange',
    icon: (
      <>
        <g className="talk">
          <path d="M18 8h84a12 12 0 0 1 12 12v56a12 12 0 0 1-12 12H56l-26 24V88H18A12 12 0 0 1 6 76V20A12 12 0 0 1 18 8z" fill="currentColor"/>
          <path className="ln" style={step(0)} pathLength="1" d="M24 28h72" stroke="var(--cut)" fill="none" strokeLinecap="round" strokeWidth="7"/>
          <path className="ln" style={step(1)} pathLength="1" d="M24 48h64" stroke="var(--cut)" fill="none" strokeLinecap="round" strokeWidth="7"/>
          <path className="ln" style={step(2)} pathLength="1" d="M24 68h42" stroke="var(--cut)" fill="none" strokeLinecap="round" strokeWidth="7"/>
        </g>
      </>
    ),
  },
  // Regular
  regular: {
    color: 'green',
    icon: (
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
  // Wildcard
  explorer: {
    color: 'all',
    icon: (
      <>
        <rect className="bk1" x="28" y="10" width="64" height="100" rx="10" fill="none" stroke="currentColor" strokeWidth="6"/>
        <g className="flip">
          <rect x="26" y="8" width="68" height="104" rx="11" fill="currentColor"/>
          <g className="fa" fill="var(--cut)">
            <path d="M44 76C44 58 40 50 35 60 36 38 52 38 54 54 54 44 58 40 60 36 62 40 66 44 66 54 68 38 84 38 85 60 80 50 76 58 76 76zM43 81h34v7H43z"/>
            <circle cx="35" cy="63" r="5"/>
            <circle cx="60" cy="33" r="5"/>
            <circle cx="85" cy="63" r="5"/>
          </g>
          <path className="fb" d="M60 38l7 15 17 2-13 11 4 17-15-9-15 9 4-17-13-11 17-2z" fill="var(--cut)"/>
        </g>
      </>
    ),
  },
}

/** `live` makes the icon do its own move: the curtains open, the clapper closes, the heart winks. */
export function MovieTypeIcon({ id, live = false }: { id: PersonaId, live?: boolean }) {
  return (
    <svg className={`wr-icon${live ? ' live' : ''}`} viewBox="0 0 120 120" aria-hidden="true">
      {MOVIE_TYPES[id].icon}
    </svg>
  )
}
