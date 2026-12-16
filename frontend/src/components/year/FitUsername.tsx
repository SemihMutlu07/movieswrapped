// Advance widths of Figtree Black Italic's glyphs, in em (from the font's hmtx table at wght 900).
// Letterboxd usernames are only [a-z0-9_], so this covers every real name.
const FIGTREE_EM: Record<string, number> = {
  a: 0.606, b: 0.606, c: 0.558, d: 0.606, e: 0.568, f: 0.415, g: 0.606, h: 0.579, i: 0.29,
  j: 0.296, k: 0.587, l: 0.27, m: 0.892, n: 0.578, o: 0.589, p: 0.612, q: 0.612, r: 0.417,
  s: 0.491, t: 0.425, u: 0.579, v: 0.59, w: 0.893, x: 0.592, y: 0.622, z: 0.464,
  '0': 0.657, '1': 0.436, '2': 0.598, '3': 0.566, '4': 0.646, '5': 0.586, '6': 0.593,
  '7': 0.573, '8': 0.61, '9': 0.593, _: 0.43, '@': 1.006,
};

// A little slack for rounding and for the fallback font before Figtree loads.
const SAFETY = 1.06;

export function nameWidthEm(text: string): number {
  let total = 0;
  for (const char of text.toLowerCase()) total += FIGTREE_EM[char] ?? 0.6;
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
 * "@username" in Figtree Black Italic, sized so the whole name fills exactly one line of
 * its container: short names stay big, long names shrink instead of
 * breaking mid-word. Pure CSS (container query width), so it follows
 * resizes and needs no measuring on the client.
 */
export default function FitUsername({ username, max = 72, min = 24, className = '' }: Props) {
  const em = nameWidthEm(`@${username}`);
  return (
    <span className="block w-full" style={{ containerType: 'inline-size' }}>
      <span
        style={{ fontSize: `clamp(${min}px, calc(100cqw / ${em.toFixed(3)}), ${max}px)` }}
        className={`block font-black italic leading-none [overflow-wrap:anywhere] ${className}`.trim()}
      >
        @{username}
      </span>
    </span>
  );
}
