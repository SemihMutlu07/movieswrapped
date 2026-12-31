'use client'

import './persona-reveal-lab.css'

import { MovieTypeIcon, MOVIE_TYPES } from '@/components/year/wrap/MovieTypes'
import { wrapCopy } from '@/lib/wrap/copy'
import { wrapTitles } from '@/lib/wrap/titles'
import { PERSONA_IDS, type PersonaId } from '@/lib/wrap-moments/moments'

const PERSONA: PersonaId = 'firstWeek'

function useReveal(persona: PersonaId = PERSONA) {
  const copy = wrapCopy('tr')
  const t = wrapTitles('tr')
  return {
    id: persona,
    type: MOVIE_TYPES[persona],
    persona: copy.personas[persona],
    youAre: t.youAre,
  }
}

function Orbs() {
  return (
    <div className="prl-orbs" aria-hidden="true">
      <span className="prl-orb prl-orb-o" />
      <span className="prl-orb prl-orb-g" />
      <span className="prl-orb prl-orb-b" />
      <span className="prl-grain" />
    </div>
  )
}

export function ClapperSnapCard() {
  const { id, type, persona, youAre } = useReveal()
  return (
    <div className="prl-card prl-v1" data-variant="1" data-color={type.color}>
      <Orbs />
      <div className="prl-tilt">
        <div className="prl-clapper" aria-hidden="true">
          <div className="prl-clap-arm">
            {Array.from({ length: 6 }).map((_, i) => (
              <span key={i} />
            ))}
          </div>
          <div className="prl-clap-body">
            <MovieTypeIcon id={id} />
          </div>
        </div>
        <div className="prl-flip">
          <div className="prl-face prl-front">
            <p className="prl-you">{youAre}</p>
            <span className="prl-tap" />
          </div>
          <div className="prl-face prl-back">
            <MovieTypeIcon id={id} />
            <p className="prl-name">{persona.name}</p>
            <p className="prl-line">{persona.line}</p>
          </div>
        </div>
      </div>
    </div>
  )
}

export function IrisSpotlightCard() {
  const { id, type, persona, youAre } = useReveal()
  return (
    <div className="prl-card prl-v2" data-variant="2" data-color={type.color}>
      <Orbs />
      <div className="prl-spot-ring" aria-hidden="true" />
      <div className="prl-spot-card">
        <div className="prl-spot-icon">
          <MovieTypeIcon id={id} />
        </div>
        <p className="prl-you">{youAre}</p>
        <p className="prl-name">{persona.name}</p>
        <p className="prl-line">{persona.line}</p>
      </div>
      <div className="prl-veil" aria-hidden="true" />
    </div>
  )
}

export function SplitFlapCard() {
  const { id, type, persona, youAre } = useReveal()
  const reel: PersonaId[] = [...PERSONA_IDS.filter((p) => p !== id), id]
  return (
    <div className="prl-card prl-v3" data-variant="3" data-color={type.color}>
      <Orbs />
      <div className="prl-v3-inner">
        <p className="prl-you">{youAre}</p>
        <div className="prl-flap-wrap">
          <div className="prl-flap-window">
            <div className="prl-flap-reel">
              {reel.map((p) => (
                <div key={p} className="prl-flap-tile" data-color={MOVIE_TYPES[p].color}>
                  <MovieTypeIcon id={p} />
                  <span>{wrapCopy('tr').personas[p].name}</span>
                </div>
              ))}
            </div>
            <span className="prl-flap-seam" aria-hidden="true" />
          </div>
        </div>
        <div className="prl-v3-reveal">
          <p className="prl-name">{persona.name}</p>
          <p className="prl-line">{persona.line}</p>
        </div>
      </div>
    </div>
  )
}
