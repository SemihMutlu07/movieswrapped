type Point = [number, number]
type Keys = [at: number, degrees: number][]

const TURN = Math.PI * 2
const rad = (degrees: number) => (degrees * Math.PI) / 180
const num = (value: number) => value.toFixed(1)

/** Joint angles over one stride: thigh, knee, foot. */
const THIGH: Keys = [[0, 28], [0.15, 6], [0.34, -26], [0.46, -16], [0.6, 20], [0.76, 56], [0.9, 44]]
const KNEE: Keys = [[0, 14], [0.13, 34], [0.33, 14], [0.48, 78], [0.62, 116], [0.76, 92], [0.9, 34]]
const FOOT: Keys = [[0, -8], [0.15, 0], [0.33, 46], [0.5, 52], [0.7, 18], [0.9, -6]]

/** The angle between two keys, eased, wrapping at the end of the stride. */
function angleAt(keys: Keys, phase: number): number {
  const at = ((phase % 1) + 1) % 1
  const found = keys.findIndex((key) => key[0] > at)
  const next = found < 0 ? keys.length : found
  const from = keys[next - 1] ?? keys[keys.length - 1]
  const to = keys[next] ?? [1 + keys[0][0], keys[0][1]]
  const ease = (1 - Math.cos((Math.PI * (at - from[0])) / (to[0] - from[0]))) / 2
  return from[1] + (to[1] - from[1]) * ease
}

/** Two circles joined by their outer tangents: one piece of a limb. */
function limb(a: Point, b: Point, ra: number, rb: number): string {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const length = Math.hypot(dx, dy) || 0.01
  const turn = Math.atan2(dy, dx)
  const open = Math.acos(Math.max(-1, Math.min(1, (ra - rb) / length)))
  const on = (c: Point, r: number, angle: number) => `${num(c[0] + r * Math.cos(angle))} ${num(c[1] + r * Math.sin(angle))}`
  const wide = open < Math.PI / 2
  return `M${on(a, ra, turn + open)}A${num(ra)} ${num(ra)} 0 ${wide ? 1 : 0} 1 ${on(a, ra, turn - open)}`
    + `L${on(b, rb, turn - open)}A${num(rb)} ${num(rb)} 0 ${wide ? 0 : 1} 1 ${on(b, rb, turn + open)}Z`
}

const reach = (from: Point, length: number, degrees: number): Point => [from[0] + length * Math.sin(rad(degrees)), from[1] + length * Math.cos(rad(degrees))]
const along = (a: Point, b: Point, part: number, x = 0, y = 0): Point => [a[0] + (b[0] - a[0]) * part + x, a[1] + (b[1] - a[1]) * part + y]

/** The moment in the stride that reads best as a still. */
export const RUNNER_POSE = 0.43

/** A running figure built from joints, as one SVG path. `phase` is the moment in the stride, 0 to 1. */
export function runnerPath(phase: number): string {
  const lean = 171
  const hip: Point = [55, 62 + 2.2 * Math.cos(2 * TURN * (phase - 0.1))]
  const neck = reach(hip, 30, lean)
  const shoulder = reach(hip, 27, lean)
  const head: Point = [neck[0] + 4.5, neck[1] - 11]

  const leg = (at: number) => {
    const thigh = angleAt(THIGH, at)
    const shin = thigh - angleAt(KNEE, at)
    const foot = shin + 90 - angleAt(FOOT, at) * 0.75
    const knee = reach(hip, 25, thigh)
    const ankle = reach(knee, 25, shin)
    const heel = reach(ankle, 2.6, foot - 180)
    const calf = along(knee, ankle, 0.32, -1.3 * Math.cos(rad(shin)), 1.3 * Math.sin(rad(shin)))
    return limb(hip, knee, 7.6, 4.5) + limb(knee, calf, 4.4, 4.7) + limb(calf, ankle, 4.7, 2.5)
      + limb([heel[0], heel[1] + 1], reach(ankle, 10, foot), 3, 1.9)
  }
  const arm = (at: number) => {
    const swing = Math.cos(TURN * (at - 0.04))
    const angle = -14 - 46 * swing
    const elbow = reach(shoulder, 16, angle)
    const wrist = reach(elbow, 14.5, angle + 92 - 6 * swing)
    return limb(shoulder, elbow, 4.6, 3.2) + limb(elbow, wrist, 3.3, 2.1) + limb(wrist, along(elbow, wrist, 1.2), 2.6, 2.4)
  }
  const waist = reach(hip, 12, lean)
  const chest = along(hip, neck, 0.76, 0.8)
  return leg(phase) + leg(phase + 0.5) + arm(phase) + arm(phase + 0.5)
    + limb(hip, waist, 8, 6.9) + limb(waist, chest, 6.9, 8.6) + limb(chest, neck, 8, 4.2)
    + limb(neck, [head[0] - 1.2, head[1] + 2], 3.7, 4)
    + limb([head[0] - 0.9, head[1] - 1.2], [head[0] + 0.9, head[1] + 2.2], 6.8, 5.4)
    + limb([head[0] + 2.4, head[1] + 3.4], [head[0] + 4.4, head[1] + 5], 3, 2)
    + limb([head[0] + 5, head[1]], [head[0] + 7, head[1] + 1.6], 1.8, 0.8)
}
