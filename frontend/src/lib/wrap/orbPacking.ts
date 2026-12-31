/**
 * Every film of the year as one grainy circle, packed tight inside the card's
 * middle band. Pure and deterministic: the same username and ratings always
 * give the same picture. Large radii are placed first and shrink a little when
 * the band is full, so a thousand films get smaller circles instead of dropped.
 */

export type OrbTier = 'poster' | 'orange' | 'green' | 'blue'

export type OrbFilm = {
  slug: string
  rating: number | null
  hasPoster: boolean
}

export type PackedOrb = {
  index: number
  slug: string
  tier: OrbTier
  x: number
  y: number
  r: number
}

export type OrbBox = { x: number, y: number, w: number, h: number }

/** The band under the header and above the brand line on the 320 x 569 card. */
export const ORB_CLUSTER: OrbBox = { x: 12, y: 184, w: 296, h: 318 }

/** Share of the band area the circles cover together. */
export const ORB_FILL = 0.65

/** At most this many five-star films carry their poster. */
export const ORB_POSTERS = 24

const WEIGHT: Record<OrbTier, number> = { poster: 1, orange: 0.58, green: 0.38, blue: 0.24 }

function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function random(seed: number): () => number {
  let a = seed || 1
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function tiers(films: OrbFilm[]): OrbTier[] {
  let posters = 0
  return films.map((film) => {
    if (film.rating != null && film.rating >= 5 && film.hasPoster && posters < ORB_POSTERS) {
      posters += 1
      return 'poster'
    }
    if (film.rating != null && film.rating >= 4) return 'orange'
    if (film.rating != null && film.rating >= 3) return 'green'
    return 'blue'
  })
}

type Placed = { x: number, y: number, r: number }

/** Card-unit orbs from `films` in film order. */
export function packOrbs(films: OrbFilm[], options: { username?: string, box?: OrbBox } = {}): PackedOrb[] {
  const box = options.box ?? ORB_CLUSTER
  const n = films.length
  if (n === 0) return []
  const tiersList = tiers(films)
  const weights = tiersList.map((tier) => WEIGHT[tier])
  let sumSquares = 0
  for (const w of weights) sumSquares += w * w
  // Aim close to ORB_FILL for tiny sets (no shrinkage) and slightly above for dense packs.
  const targetFill = n <= 4 ? ORB_FILL : 0.69
  const scale = Math.sqrt((targetFill * box.w * box.h) / (Math.PI * sumSquares))
  const order = films.map((_, index) => index).sort((a, b) => weights[b] - weights[a] || a - b)
  const rng = random(hash(options.username ?? 'movieswrapped'))

  const maxR = Math.max(...weights) * scale
  const cell = Math.max(maxR * 2, 1)
  const gridW = Math.ceil(box.w / cell) + 3
  const gridH = Math.ceil(box.h / cell) + 3
  const buckets: number[][] = Array.from({ length: gridW * gridH }, () => [])
  const placed: Placed[] = new Array(n)
  const cellOf = (value: number, origin: number) => Math.min(Math.max(Math.floor((value - origin) / cell) + 1, 0), 9999)

  const fits = (x: number, y: number, r: number): boolean => {
    const cx = cellOf(x, box.x)
    const cy = cellOf(y, box.y)
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const gx = cx + dx
        const gy = cy + dy
        if (gx < 0 || gy < 0 || gx >= gridW || gy >= gridH) continue
        for (const j of buckets[gy * gridW + gx]) {
          const p = placed[j]
          const dxp = p.x - x
          const dyp = p.y - y
          const min = p.r + r
          if (dxp * dxp + dyp * dyp < min * min) return false
        }
      }
    }
    return true
  }

  const triesPerStep = n <= 40 ? 96 : 36
  const shrinkFactor = n <= 40 ? 0.94 : 0.86
  const maxShrinks = n <= 40 ? 28 : 14

  for (const index of order) {
    let r = weights[index] * scale
    let placedAt = false
    const limit = Math.min((box.w - 0.2) / 2, (box.h - 0.2) / 2)
    if (r > limit) r = limit
    for (let shrinkAt = 0; shrinkAt < maxShrinks && !placedAt; shrinkAt += 1) {
      const minX = box.x + r
      const maxX = box.x + box.w - r
      const minY = box.y + r
      const maxY = box.y + box.h - r
      for (let attempt = 0; attempt < triesPerStep; attempt += 1) {
        const x = minX + rng() * Math.max(maxX - minX, 0)
        const y = minY + rng() * Math.max(maxY - minY, 0)
        if (!fits(x, y, r)) continue
        placed[index] = { x, y, r }
        const cx = cellOf(x, box.x)
        const cy = cellOf(y, box.y)
        buckets[cy * gridW + cx].push(index)
        placedAt = true
        break
      }
      if (!placedAt) r *= shrinkFactor
    }
    if (!placedAt) {
      // Last resort: centre it at a point the grid says is free even if tiny.
      let r0 = Math.max(0.4, r)
      for (let attempt = 0; attempt < 4000; attempt += 1) {
        const x = box.x + r0 + rng() * Math.max(box.w - r0 * 2, 0)
        const y = box.y + r0 + rng() * Math.max(box.h - r0 * 2, 0)
        if (fits(x, y, r0)) {
          placed[index] = { x, y, r: r0 }
          buckets[cellOf(y, box.y) * gridW + cellOf(x, box.x)].push(index)
          placedAt = true
          break
        }
        if (attempt % 400 === 399) r0 *= 0.8
      }
      if (!placedAt) placed[index] = { x: box.x + box.w / 2, y: box.y + box.h / 2, r: 0.1 }
    }
  }

  return films.map((film, index) => {
    const p = placed[index]
    return {
      index,
      slug: film.slug,
      tier: tiersList[index],
      x: Number(p.x.toFixed(3)),
      y: Number(p.y.toFixed(3)),
      r: Number(p.r.toFixed(3)),
    }
  })
}

/** How much of the band the circles cover together. */
export function coverage(orbs: PackedOrb[], box: OrbBox = ORB_CLUSTER): number {
  let area = 0
  for (const orb of orbs) area += orb.r * orb.r
  return (Math.PI * area) / (box.w * box.h)
}
