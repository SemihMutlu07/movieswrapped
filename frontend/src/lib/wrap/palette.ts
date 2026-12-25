/**
 * Card colours come from the posters on the card: the strongest hue wins, and
 * the ground, the band and the accent are three shades of it. The read needs a
 * CORS-readable image; when the poster host says no, the ink palette stays.
 */
export type Palette = { bg: string, mid: string, num: string, acc: string }

/** No poster colour to read: the wrap's own ink and Letterboxd green. */
export const INK_PALETTE: Palette = { bg: '#14181c', mid: '#2c3440', num: '#ffffff', acc: '#00e054' }

const BINS = 24

type Hsl = [number, number, number]

function rgbToHsl(r: number, g: number, b: number): Hsl {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h: number
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6
  else if (max === g) h = ((b - r) / d + 2) / 6
  else h = ((r - g) / d + 4) / 6
  return [h, s, l]
}

function hslToHex(h: number, s: number, l: number): string {
  const hue = (channel: number) => {
    if (s === 0) return l
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s
    const p = 2 * l - q
    const t = ((channel % 1) + 1) % 1
    if (t < 1 / 6) return p + (q - p) * 6 * t
    if (t < 1 / 2) return q
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
    return p
  }
  return `#${[hue(h + 1 / 3), hue(h), hue(h - 1 / 3)].map((value) => Math.round(value * 255).toString(16).padStart(2, '0')).join('')}`
}

/** The three shades the prototype used, from one hue: a dark ground, a band, a light accent. */
export function paletteFromHue(hue: number): Palette {
  // No yellow or lime cards: posters in that band keep the ink palette.
  if (hue >= 32 / 360 && hue <= 105 / 360) return INK_PALETTE
  const hi = hslToHex(hue, 0.7, 0.8)
  return {
    bg: hslToHex(hue, 0.38, 0.11),
    mid: hslToHex(hue, 0.42, 0.22),
    num: hi,
    acc: hi,
  }
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    let done = false
    const finish = (value: HTMLImageElement | null) => {
      if (done) return
      done = true
      resolve(value)
    }
    image.onload = () => finish(image)
    image.onerror = () => finish(null)
    window.setTimeout(() => finish(null), 8000)
    image.src = src
  })
}

const cache = new Map<string, Promise<Palette | null>>()

async function readHue(urls: string[]): Promise<Palette | null> {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 30
  canvas.height = 45
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  const votes = new Array<number>(BINS).fill(0)
  for (const url of urls.slice(0, 6)) {
    const image = await loadImage(url)
    if (!image) continue
    try {
      ctx.clearRect(0, 0, 30, 45)
      ctx.drawImage(image, 0, 0, 30, 45)
      const { data } = ctx.getImageData(0, 0, 30, 45)
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 24) continue
        const [h, s, l] = rgbToHsl(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255)
        if (s <= 0.25 || l <= 0.15 || l >= 0.85) continue
        votes[Math.min(BINS - 1, Math.floor(h * BINS))] += s
      }
    } catch {
      // The poster host did not allow reading its pixels. Keep the ink palette.
    }
  }
  let best = -1
  let bestVotes = 0
  votes.forEach((count, index) => {
    if (count > bestVotes) {
      bestVotes = count
      best = index
    }
  })
  if (best < 0) return null
  return paletteFromHue((best + 0.5) / BINS)
}

/** Cached by the poster list, so a card asks once per session. */
export function paletteForPosters(urls: (string | null | undefined)[]): Promise<Palette | null> {
  const list = urls.filter((url): url is string => Boolean(url)).slice(0, 6)
  if (list.length === 0) return Promise.resolve(null)
  const key = list.join('|')
  const known = cache.get(key)
  if (known) return known
  const loading = readHue(list).catch(() => null)
  cache.set(key, loading)
  return loading
}
