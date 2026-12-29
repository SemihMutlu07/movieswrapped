import { describe, expect, it } from 'vitest'

import { ORB_CLUSTER, coverage, packOrbs, type OrbFilm, type PackedOrb } from './orbPacking'

function makeFilms(count: number): OrbFilm[] {
  return Array.from({ length: count }, (_, i) => ({
    slug: `film-${i}`,
    rating: [5, 4.5, 4, 3.5, 3, 2.5, 2, null][i % 8],
    hasPoster: i % 5 !== 4,
  }))
}

function overlaps(orbs: PackedOrb[]): number {
  let worst = 0
  for (let i = 0; i < orbs.length; i += 1) {
    for (let j = i + 1; j < orbs.length; j += 1) {
      const a = orbs[i]
      const b = orbs[j]
      const d = Math.hypot(a.x - b.x, a.y - b.y)
      worst = Math.max(worst, a.r + b.r - d)
    }
  }
  return worst
}

describe('orb packing', () => {
  for (const count of [1, 5, 12, 88, 400, 1500]) {
    it(`packs ${count} films with no overlap, inside the band, every film present`, () => {
      const films = makeFilms(count)
      const orbs = packOrbs(films, { username: 'yeliz' })
      expect(orbs).toHaveLength(count)
      expect(orbs.map((orb) => orb.slug)).toEqual(films.map((film) => film.slug))
      expect(new Set(orbs.map((orb) => orb.slug)).size).toBe(count)
      for (const orb of orbs) {
        expect(orb.r).toBeGreaterThan(0)
        expect(orb.x - orb.r).toBeGreaterThanOrEqual(ORB_CLUSTER.x - 0.05)
        expect(orb.x + orb.r).toBeLessThanOrEqual(ORB_CLUSTER.x + ORB_CLUSTER.w + 0.05)
        expect(orb.y - orb.r).toBeGreaterThanOrEqual(ORB_CLUSTER.y - 0.05)
        expect(orb.y + orb.r).toBeLessThanOrEqual(ORB_CLUSTER.y + ORB_CLUSTER.h + 0.05)
      }
      expect(overlaps(orbs)).toBeLessThanOrEqual(0.01)
    })
  }

  it('fills about 65 percent of the band and gives few films big circles', () => {
    const one = packOrbs(makeFilms(1), { username: 'yeliz' })
    const many = packOrbs(makeFilms(88), { username: 'yeliz' })
    const crowd = packOrbs(makeFilms(1500), { username: 'yeliz' })
    expect(one[0].r).toBeGreaterThan(100)
    for (const orbs of [one, many, crowd]) {
      expect(coverage(orbs)).toBeGreaterThan(0.6)
      expect(coverage(orbs)).toBeLessThan(0.7)
    }
    expect(crowd[0].r).toBeLessThan(many[0].r)
  })

  it('is deterministic for the same person and changes with another name', () => {
    const films = makeFilms(88)
    const a = packOrbs(films, { username: 'yeliz' })
    const b = packOrbs(films, { username: 'yeliz' })
    const c = packOrbs(films, { username: 'deniz' })
    expect(b).toEqual(a)
    expect(c).not.toEqual(a)
  })

  it('takes the rating for size and colour, with at most 24 posters', () => {
    const films: OrbFilm[] = [
      { slug: 'five', rating: 5, hasPoster: true },
      { slug: 'four', rating: 4, hasPoster: true },
      { slug: 'three', rating: 3, hasPoster: true },
      { slug: 'unrated', rating: null, hasPoster: true },
    ]
    const orbs = packOrbs(films, { username: 'yeliz' })
    expect(orbs.map((orb) => orb.tier)).toEqual(['poster', 'orange', 'green', 'blue'])
    expect(orbs[0].r).toBeGreaterThan(orbs[1].r)
    expect(orbs[1].r).toBeGreaterThan(orbs[2].r)
    expect(orbs[2].r).toBeGreaterThan(orbs[3].r)
    const stars = Array.from({ length: 40 }, (_, i) => ({ slug: `s-${i}`, rating: 5, hasPoster: true }))
    expect(packOrbs(stars, { username: 'yeliz' }).filter((orb) => orb.tier === 'poster')).toHaveLength(24)
  })

  it('packs 1500 films fast', () => {
    const films = makeFilms(1500)
    const started = performance.now()
    const orbs = packOrbs(films, { username: 'yeliz' })
    const took = performance.now() - started
    expect(orbs).toHaveLength(1500)
    // Generous on purpose: 250 ms on this laptop, much slower CI still passes.
    expect(took).toBeLessThan(2000)
  })
})
