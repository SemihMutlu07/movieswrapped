/**
 * The optional `compare` block from `GET /api/year-wrapped`.
 * Every card that needs it hides when it is missing, null, or not sane.
 * The rules are the backend's (see CONTRACT.md); this only refuses bad shapes.
 */
export const COMPARE_MIN_PEOPLE = 100
export const COMPARE_MIN_RATERS = 10
export const COMPARE_MIN_GAP = 1.0

export type CompareRating = { slug: string, you: number, them: number, raters: number }

export type WrapCompare = {
  people: number
  percentile: number
  only: string[]
  shared: { count: number, slugs: string[] } | null
  loved: CompareRating | null
  missed: CompareRating | null
}

function number(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function slugs(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of value) {
    if (typeof item !== 'string') continue
    const slug = item.trim()
    if (!slug || seen.has(slug)) continue
    seen.add(slug)
    out.push(slug)
  }
  return out
}

function rating(value: unknown): CompareRating | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const slug = typeof row.slug === 'string' ? row.slug.trim() : ''
  const you = number(row.you)
  const them = number(row.them)
  const raters = number(row.raters)
  if (!slug || you == null || them == null || raters == null) return null
  if (raters < COMPARE_MIN_RATERS) return null
  if (Math.abs(you - them) < COMPARE_MIN_GAP - 1e-9) return null
  return { slug, you, them, raters: Math.round(raters) }
}

/** The compare block on a payload, or null when it is absent or not usable. */
export function parseCompare(payload: unknown): WrapCompare | null {
  if (!payload || typeof payload !== 'object') return null
  const source = payload as { compare?: unknown, stats?: { compare?: unknown } }
  const raw = source.compare ?? source.stats?.compare
  if (!raw || typeof raw !== 'object') return null
  const row = raw as Record<string, unknown>
  const people = number(row.people)
  const percentile = number(row.percentile)
  if (people == null || percentile == null) return null
  if (people < COMPARE_MIN_PEOPLE) return null

  const sharedRow = row.shared && typeof row.shared === 'object' ? row.shared as Record<string, unknown> : null
  const sharedSlugs = sharedRow ? slugs(sharedRow.slugs) : []
  const sharedCount = sharedRow ? number(sharedRow.count) : null
  const shared = sharedRow && sharedSlugs.length > 0
    ? { count: Math.max(sharedSlugs.length, Math.round(sharedCount ?? sharedSlugs.length)), slugs: sharedSlugs }
    : null

  return {
    people: Math.round(people),
    percentile: Math.max(0, Math.min(99, Math.round(percentile))),
    only: slugs(row.only),
    shared,
    loved: rating(row.loved),
    missed: rating(row.missed),
  }
}
