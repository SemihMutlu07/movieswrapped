const DISPLAY = { fontFamily: 'var(--font-anton), Impact, "Arial Narrow Bold", sans-serif' };

// Advance widths of Anton's glyphs, in em (from the font's hmtx table).
// Letterboxd usernames are only [a-z0-9_], so this covers every real name.
const ANTON_EM: Record<string, number> = {
  a: 0.483, b: 0.501, c: 0.491, d: 0.498, e: 0.488, f: 0.28, g: 0.504, h: 0.505, i: 0.243,
  j: 0.263, k: 0.491, l: 0.248, m: 0.758, n: 0.499, o: 0.497, p: 0.501, q: 0.498, r: 0.347,
  s: 0.475, t: 0.305, u: 0.499, v: 0.461, w: 0.696, x: 0.459, y: 0.461, z: 0.386,
  '0': 0.494, '1': 0.331, '2': 0.494, '3': 0.494, '4': 0.494, '5': 0.494, '6': 0.494,
  '7': 0.494, '8': 0.494, '9': 0.494, _: 0.365, '@': 0.864,
};

// A little slack for rounding and for the fallback font before Anton loads.
const SAFETY = 1.06;

export function antonWidthEm(text: string): number {
  let total = 0;
  for (const char of text.toLowerCase()) total += ANTON_EM[char] ?? 0.55;
  return total * SAFETY;
}

type Props = {
  username: string;
  /** Largest size in px, used for short names. */
  max?: number;
  /** Smallest size in px; past this the name wraps instead of shrinking further. */
  min?: number;
  className?: string;
};

/**
 * "@username" in Anton, sized so the whole name fills exactly one line of
 * its container: short names stay big, long names shrink instead of
 * breaking mid-word. Pure CSS (container query width), so it follows
 * resizes and needs no measuring on the client.
 */
export default function FitUsername({ username, max = 72, min = 24, className = '' }: Props) {
  const em = antonWidthEm(`@${username}`);
  return (
    <span className="block w-full" style={{ containerType: 'inline-size' }}>
      <span
        style={{ ...DISPLAY, fontSize: `clamp(${min}px, calc(100cqw / ${em.toFixed(3)}), ${max}px)` }}
        className={`block leading-none [overflow-wrap:anywhere] ${className}`.trim()}
      >
        @{username}
      </span>
    </span>
  );
}
