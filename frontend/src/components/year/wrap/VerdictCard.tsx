'use client'

import { useMemo } from 'react'

import { nameWidthEm } from '@/components/year/FitUsername'
import { stars } from '@/lib/story-lab/turkish'
import { wrapTitles } from '@/lib/wrap/titles'
import { verdictPair } from '@/lib/wrap/verdict'

import { posterOf, type CardProps } from './cardKit'
import { Poster, Shell, delay } from './WrapShell'
import './verdict.css'

/** Uppercase Figtree Black Italic runs wider than the lowercase widths we store. */
const CAP_WIDTH = 1.12
const SPACE_EM = 0.28 * CAP_WIDTH
const ROOM_CQW = 82
const MIN_CQW = 5.15
const MAX_CQW = 11.2

function linesFor(text: string, roomEm: number): number {
  let lines = 1
  let used = 0
  const words = text.trim().split(/\s+/)
  for (const word of words) {
    const width = nameWidthEm(word) * CAP_WIDTH
    if (width > roomEm) return Number.POSITIVE_INFINITY
    if (used > 0 && used + SPACE_EM + width > roomEm) {
      lines += 1
      used = 0
    }
    used += (used > 0 ? SPACE_EM : 0) + width
  }
  return lines
}

/** Largest size that keeps every word whole in the column, never under 20 px at 390 wide. */
function titleSize(name: string, maxLines = 4): number {
  let lo = MIN_CQW
  let hi = MAX_CQW
  for (let step = 0; step < 16; step += 1) {
    const mid = (lo + hi) / 2
    if (linesFor(name, ROOM_CQW / mid) <= maxLines) lo = mid
    else hi = mid
  }
  return Math.floor(lo * 100) / 100
}

export function VerdictCard({ story, locale, motion }: CardProps) {
  const pair = useMemo(() => verdictPair(story), [story])
  if (!pair) return null
  const winPoster = posterOf(pair.winner)
  const losePoster = posterOf(pair.loser)
  const winSize = titleSize(pair.winner.displayTitle)
  const loseSize = titleSize(pair.loser.displayTitle)
  const beats = wrapTitles(locale).verdict
  return (
    <Shell id="32-karar" motion={motion} className="wr-verdict">
      <div className="wr-p">
        <h1 className="wr-hl wr-left vr-title" aria-label={`${pair.winner.displayTitle} ${beats} ${pair.loser.displayTitle}`}>
          <span className="vr-name vr-win" style={{ fontSize: `${winSize}cqw` }}>{pair.winner.displayTitle}</span>
          <span className="vr-beats wr-up" style={delay(0.28)}>{beats}</span>
          <span className="vr-name vr-lose wr-up" style={{ ...delay(0.42), fontSize: `${loseSize}cqw` }}>{pair.loser.displayTitle}</span>
        </h1>
        <div className="vr-pair">
          <div className="vr-film wr-up" style={delay(0.62)}>
            <Poster src={winPoster} title={pair.winner.displayTitle} />
            <span className="vr-stars">{stars(pair.winner.rating)}</span>
          </div>
          <div className="vr-film wr-up" style={delay(0.74)}>
            <Poster src={losePoster} title={pair.loser.displayTitle} />
            <span className="vr-stars">{stars(pair.loser.rating)}</span>
          </div>
        </div>
      </div>
    </Shell>
  )
}
