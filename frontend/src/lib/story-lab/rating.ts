/**
 * The only place a diary rating becomes a number the cards may show.
 * 0, null, and anything that is not a positive finite score are unrated.
 */
export function scoreOf(value: number | null | undefined): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null
  return value
}
