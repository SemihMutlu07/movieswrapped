'use client'

import { memo, useEffect, useState, type CSSProperties } from 'react'

import { SCENES } from '@/lib/wrap/orbs'
import type { WrapCardId } from '@/lib/wrap/plan'

let grain: string | null = null

/** Film grain, drawn once per visit. A data URL, so the saved picture carries it too. */
function drawGrain(): string {
  if (grain != null) return grain
  grain = ''
  try {
    const canvas = document.createElement('canvas')
    canvas.width = 240
    canvas.height = 240
    const context = canvas.getContext('2d')
    if (!context) return grain
    const image = context.createImageData(240, 240)
    for (let at = 0; at < image.data.length; at += 4) {
      const value = Math.random() * 255
      image.data[at] = value
      image.data[at + 1] = value
      image.data[at + 2] = value
      image.data[at + 3] = 255
    }
    context.putImageData(image, 0, 0)
    grain = `url(${canvas.toDataURL()})`
  } catch {
    /* no canvas: the circles stay smooth */
  }
  return grain
}

export function useGrain(): CSSProperties {
  const [url, setUrl] = useState('')
  useEffect(() => setUrl(drawGrain()), [])
  return url ? { ['--grain' as string]: url } : {}
}

const COLORS = ['orange', 'green', 'blue'] as const

/** The three circles behind a card. With `live` they stay on screen and glide from card to card. */
export const Orbs = memo(function Orbs({ card, live = false }: { card: WrapCardId, live?: boolean }) {
  const style = useGrain()
  const { orbs } = SCENES[card]
  return (
    <div className="wr-orbs" data-live={live ? 'true' : undefined} style={style} aria-hidden="true">
      {orbs.map(([size, x, y], index) => (
        <span
          key={COLORS[index]}
          className="wr-orb"
          data-color={COLORS[index]}
          style={{
            transform: `translate(${((x + size / 2) / 3.9).toFixed(2)}cqw, ${((y + size / 2) / 8.44).toFixed(2)}cqh) translate(-50%, -50%) scale(${(size / 400).toFixed(3)})`,
          }}
        >
          <i />
        </span>
      ))}
    </div>
  )
})
