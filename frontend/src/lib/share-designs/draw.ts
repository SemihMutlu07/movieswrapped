import type { Locale } from '@/i18n/locales'
import { nameWidthEm } from '@/components/year/FitUsername'
import { monthName } from '@/lib/story-lab/turkish'
import { storyCopy } from '@/lib/story-year/storyCopy'

export const W = 1080
export const H = 1920
const PAD = 56

export type DesignFilm = { key: string, title: string, date: string, rating: number | null, src: string | null }
export type DesignData = {
  username: string
  year: number
  /** Every log, oldest first. */
  logs: DesignFilm[]
  /** One row per film. */
  films: DesignFilm[]
  hours: number
  average: number | null
  streak: { days: number, start: string, end: string } | null
  /** Shown instead of the year when the wrap covers everything someone ever logged. */
  period?: string
  /** For the summary card. */
  summary?: { persona: string, facts: { label: string, value: string }[] }
}
export type DesignTheme = { id: string, bg: string, fg: string, hi: string, tag?: string, tagInk?: string }
export type DrawContext = { ctx: CanvasRenderingContext2D, data: DesignData, theme: DesignTheme, locale: Locale, family: string, images: Map<string, HTMLImageElement> }

const COPY = {
  en: {
    wrapped: 'Movies Wrapped', sorted: 'Sorted by colour', films: 'films', logs: 'logs', hours: 'hours', average: 'average', fives: 'five stars',
    gold: 'Gold frame: rated 5 stars', festival: 'Film Festival', edition: 'Edition', screenings: 'screenings', headliners: 'Headliners', special: 'Special screenings',
    official: 'Official selection', more: (n: number) => `and ${n} more`, pulse: (days: number) => `${days} days of film`, inFilm: 'in film', less: 'Less', moreFilms: 'More',
    busiest: 'busiest month', streak: 'day streak', days: 'days with a film',
  },
  tr: {
    wrapped: 'Movies Wrapped', sorted: 'Renge göre dizildi', films: 'film', logs: 'kayıt', hours: 'saat', average: 'ortalama', fives: 'beş yıldız',
    gold: 'Altın çerçeve: 5 yıldız verdiklerin', festival: 'Film Festivali', edition: 'Seçkisi', screenings: 'gösterim', headliners: 'Ana sahne', special: 'Özel gösterimler',
    official: 'Resmî seçki', more: (n: number) => `ve ${n} film daha`, pulse: (days: number) => `${days} günlük film takvimi`, inFilm: 'film yılı', less: 'Az', moreFilms: 'Çok',
    busiest: 'en yoğun ay', streak: 'gün üst üste', days: 'film izlenen gün',
  },
} as const

export function designCopy(locale: Locale) {
  return locale === 'tr' ? COPY.tr : COPY.en
}

/** "i" becomes "I" in English titles and "İ" in Turkish ones, whatever the page language is. */
export function upperTitle(title: string): string {
  return title.toLocaleUpperCase(/[ğışĞİŞ]/.test(title) ? 'tr-TR' : 'en-US')
}

export const fonts = {
  display: (size: number, family: string) => `900 extra-condensed ${size}px ${family}`,
  strong: (size: number, family: string) => `700 extra-condensed ${size}px ${family}`,
  light: (size: number, family: string) => `500 extra-condensed ${size}px ${family}`,
  label: (size: number, family: string) => `600 ${size}px ${family}`,
}

function tint(hex: string, alpha: number): string {
  const n = Number.parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`
}

type Align = 'left' | 'center' | 'right'

/** Letter-spaced text. Canvas letterSpacing is missing in older Safari. */
function spaced(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, gap: number, align: Align = 'left'): number {
  const letters = [...text]
  const width = letters.reduce((sum, letter) => sum + ctx.measureText(letter).width + gap, -gap)
  let at = align === 'left' ? x : align === 'right' ? x - width : x - width / 2
  ctx.textAlign = 'left'
  for (const letter of letters) {
    ctx.fillText(letter, at, y)
    at += ctx.measureText(letter).width + gap
  }
  return width
}

function fit(ctx: CanvasRenderingContext2D, text: string, font: (size: number) => string, size: number, room: number): number {
  ctx.font = font(size)
  const width = ctx.measureText(text).width
  const fitted = width > room ? Math.floor(size * room / width) : size
  ctx.font = font(fitted)
  return fitted
}

function cover(ctx: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const ratio = Math.max(w / image.naturalWidth, h / image.naturalHeight)
  const sw = w / ratio
  const sh = h / ratio
  ctx.drawImage(image, (image.naturalWidth - sw) / 2, (image.naturalHeight - sh) / 2, sw, sh, x, y, w, h)
}

function poster({ ctx, images, theme }: DrawContext, film: DesignFilm, x: number, y: number, w: number, h: number) {
  const image = film.src ? images.get(film.src) : undefined
  if (image) return cover(ctx, image, x, y, w, h)
  ctx.fillStyle = tint(theme.fg, 0.1)
  ctx.fillRect(x, y, w, h)
}

function begin({ ctx, theme }: DrawContext) {
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = theme.bg
  ctx.fillRect(0, 0, W, H)
}

/** Smallest column count whose rows still fit, so the posters are as big as they can be. */
export function mosaicGrid(count: number, width: number, height: number, gap: number) {
  for (let cols = 2; ; cols += 1) {
    const w = (width - gap * (cols - 1)) / cols
    const h = w * 1.5
    const rows = Math.ceil(count / cols)
    if (rows * (h + gap) - gap <= height) return { cols, rows, w, h }
  }
}

export type Tone = { hue: number, saturation: number, lightness: number }

export function toneOf(pixels: Uint8ClampedArray): Tone {
  let x = 0, y = 0, weight = 0, light = 0
  const total = pixels.length / 4
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i] / 255, g = pixels[i + 1] / 255, b = pixels[i + 2] / 255
    const max = Math.max(r, g, b), min = Math.min(r, g, b), chroma = max - min
    light += (max + min) / 2
    if (chroma < 0.04) continue
    const hue = (max === r ? ((g - b) / chroma + 6) % 6 : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4) * 60
    x += Math.cos(hue * Math.PI / 180) * chroma
    y += Math.sin(hue * Math.PI / 180) * chroma
    weight += chroma
  }
  return { hue: (Math.atan2(y, x) * 180 / Math.PI + 360) % 360, saturation: weight / total * (weight ? Math.hypot(x, y) / weight : 0), lightness: light / total }
}

/** Colours first, round the wheel from red. Then the greys, dark to light. */
export function compareTones(a: Tone, b: Tone): number {
  const grey = (tone: Tone) => tone.saturation < 0.07
  if (grey(a) !== grey(b)) return grey(a) ? 1 : -1
  if (grey(a)) return a.lightness - b.lightness
  const band = (tone: Tone) => Math.floor(((tone.hue + 15) % 360) / 24)
  return band(a) - band(b) || a.lightness - b.lightness
}

function sortByColour(films: DesignFilm[], images: Map<string, HTMLImageElement>): DesignFilm[] {
  const probe = document.createElement('canvas')
  probe.width = probe.height = 12
  const ctx = probe.getContext('2d', { willReadFrequently: true })
  if (!ctx) return films
  try {
    return films
      .map((film) => {
        const image = film.src ? images.get(film.src) : undefined
        if (!image) return { film, tone: { hue: 0, saturation: 0, lightness: 2 } }
        ctx.drawImage(image, 0, 0, 12, 12)
        return { film, tone: toneOf(ctx.getImageData(0, 0, 12, 12).data) }
      })
      .sort((a, b) => compareTones(a.tone, b.tone))
      .map((item) => item.film)
  } catch {
    return films
  }
}

const MOSAIC_MAX = 260

export function mosaicFilms(data: DesignData): DesignFilm[] {
  const withPoster = data.films.filter((film) => film.src)
  if (withPoster.length <= MOSAIC_MAX) return withPoster
  return [...withPoster].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0)).slice(0, MOSAIC_MAX)
}

function statRow(d: DrawContext, items: { value: string, label: string, hi?: boolean }[], y: number, size: number) {
  const { ctx, theme, family } = d
  const room = (W - PAD * 2 - 24 * (items.length - 1)) / items.length
  items.forEach((item, index) => {
    const x = PAD + index * (room + 24)
    ctx.textAlign = 'left'
    ctx.fillStyle = item.hi ? theme.hi : theme.fg
    fit(ctx, item.value, (s) => fonts.display(s, family), size, room)
    ctx.fillText(item.value, x, y)
    ctx.fillStyle = tint(theme.fg, 0.72)
    fit(ctx, item.label, (s) => fonts.label(s, family), 25, room)
    ctx.fillText(item.label, x, y + 38)
  })
}

function rule({ ctx, theme }: DrawContext, y: number, from = PAD, to = W - PAD) {
  ctx.fillStyle = tint(theme.fg, 0.2)
  ctx.fillRect(from, y, to - from, 2)
}

function foot(d: DrawContext, y: number, left: string) {
  const { ctx, theme, family } = d
  ctx.font = fonts.label(25, family)
  ctx.fillStyle = tint(theme.fg, 0.72)
  ctx.textAlign = 'left'
  ctx.fillText(left, PAD, y)
  ctx.textAlign = 'right'
  ctx.fillText('movieswrapped.com', W - PAD, y)
}

export function drawMosaic(d: DrawContext, ready: boolean) {
  const { ctx, data, theme, locale, family } = d
  const L = designCopy(locale)
  const nf = (value: number) => value.toLocaleString(locale === 'tr' ? 'tr-TR' : 'en-US')
  begin(d)
  const name = `@${data.username}`
  fit(ctx, name, (s) => fonts.display(s, family), 84, 600)
  ctx.textAlign = 'left'
  ctx.fillStyle = theme.hi
  ctx.fillText('@', PAD, 122)
  const at = ctx.measureText('@').width
  ctx.fillStyle = theme.fg
  ctx.fillText(data.username, PAD + at, 122)
  ctx.textAlign = 'right'
  ctx.font = fonts.label(30, family)
  ctx.fillText(data.period ? L.wrapped : `${data.year} ${L.wrapped}`, W - PAD, 88)
  ctx.font = fonts.label(25, family)
  ctx.fillStyle = tint(theme.fg, 0.72)
  ctx.fillText(L.sorted, W - PAD, 122)

  const picked = mosaicFilms(data)
  const films = ready ? sortByColour(picked, d.images) : picked
  const top = 168
  const room = 1420
  const gap = 4
  const grid = mosaicGrid(films.length, W, room, gap)
  const height = grid.rows * (grid.h + gap) - gap
  const offset = top + (room - height) / 2
  const last = films.length - grid.cols * (grid.rows - 1)
  films.forEach((film, index) => {
    const row = Math.floor(index / grid.cols)
    const shift = row === grid.rows - 1 ? (grid.cols - last) * (grid.w + gap) / 2 : 0
    const x = shift + (index % grid.cols) * (grid.w + gap)
    const y = offset + row * (grid.h + gap)
    poster(d, film, x, y, grid.w, grid.h)
    if (film.rating === 5) {
      const line = Math.max(4, grid.w * 0.045)
      ctx.strokeStyle = '#F5C518'
      ctx.lineWidth = line
      ctx.strokeRect(x + line / 2, y + line / 2, grid.w - line, grid.h - line)
    }
  })

  const fives = data.films.filter((film) => film.rating === 5).length
  statRow(d, [
    { value: nf(data.films.length), label: L.films },
    ...(data.logs.length !== data.films.length ? [{ value: nf(data.logs.length), label: L.logs }] : []),
    ...(data.hours > 0 ? [{ value: nf(data.hours), label: L.hours }] : []),
    ...(data.average != null ? [{ value: `${data.average.toFixed(2)}★`, label: L.average }] : []),
    ...(fives > 0 ? [{ value: nf(fives), label: L.fives, hi: true }] : []),
  ], 1700, 84)
  rule(d, 1780)
  foot(d, 1840, fives > 0 ? L.gold : `@${data.username}`)
}

const WRAP_MOSAIC_MAX = 120
const WRAP_S = W / 320

/** Same whole-row grid the wrap Mosaic card used, capped so a phone loads fewer posters. */
export function wrapMosaicLayout(count: number) {
  const all = Math.max(0, count)
  const room = 452
  let cols = 3
  let best = Infinity
  for (let c = 3; c <= 19; c += 1) {
    const r = Math.min(Math.floor(all / c), Math.ceil((room * c) / 480))
    if (r < 1) break
    const crop = Math.abs(Math.log((room / r) / ((320 / c) * 1.5)))
    const cost = crop * 2 + (1 - (r * c) / Math.max(1, all))
    if (cost < best) { best = cost; cols = c }
  }
  const rows = Math.max(1, Math.min(Math.floor(all / cols) || 1, Math.ceil((room * cols) / 480)))
  return { cols, rows, tiles: Math.min(all, rows * cols) }
}

export function wrapMosaicFilms(data: DesignData): DesignFilm[] {
  const all = data.films.filter((film) => film.src).slice(0, WRAP_MOSAIC_MAX)
  return all.slice(0, wrapMosaicLayout(all.length).tiles)
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

/** Wrap Mosaic: poster wall, username pill, film count, site mark. */
export function drawWrapMosaic(d: DrawContext) {
  const { ctx, data, theme, family } = d
  begin(d)
  const films = wrapMosaicFilms(data)
  const { cols, rows } = wrapMosaicLayout(films.length)
  const wallH = 452 * WRAP_S
  const gap = 1 * WRAP_S
  const cellW = (W - gap * (cols - 1)) / cols
  const cellH = (wallH - gap * (rows - 1)) / rows
  films.forEach((film, index) => {
    const col = index % cols
    const row = Math.floor(index / cols)
    poster(d, film, col * (cellW + gap), row * (cellH + gap), cellW, cellH)
  })

  const tag = `@${data.username}`
  const tagSize = Math.min(25, 170 / nameWidthEm(tag))
  ctx.font = `italic 900 ${Math.round(tagSize * WRAP_S)}px ${family}`
  const tagW = ctx.measureText(tag).width
  const padX = 0.31 * tagSize * WRAP_S
  const padY = 0.22 * tagSize * WRAP_S
  const pillW = tagW + padX * 2
  const pillH = tagSize * WRAP_S + padY * 2
  const countSize = 38 * WRAP_S
  const filmSize = 15 * WRAP_S
  const footH = countSize + 3 * WRAP_S + filmSize * 1.1
  const footBottom = H - 50 * WRAP_S
  const footTop = footBottom - footH
  const midY = (footTop + footBottom) / 2
  const pillY = midY - pillH / 2
  roundRect(ctx, 18 * WRAP_S, pillY, pillW, pillH, 0.32 * tagSize * WRAP_S)
  ctx.fillStyle = theme.tag ?? theme.hi
  ctx.fill()
  ctx.fillStyle = theme.tagInk ?? theme.bg
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(tag, 18 * WRAP_S + padX, midY)

  const count = String(data.films.length)
  ctx.textAlign = 'right'
  ctx.textBaseline = 'top'
  ctx.fillStyle = theme.fg
  ctx.font = `italic 900 ${Math.round(countSize)}px ${family}`
  ctx.fillText(count, W - 18 * WRAP_S, footTop)
  ctx.font = `800 ${Math.round(filmSize)}px ${family}`
  ctx.fillText(`${data.films.length === 1 ? 'film' : 'films'} in ${data.year}`, W - 18 * WRAP_S, footTop + countSize + 3 * WRAP_S)

  const mark = 20 * WRAP_S
  const markLabel = 'movieswrapped.com'
  ctx.font = `800 ${Math.round(14 * WRAP_S)}px ${family}`
  const markTextW = ctx.measureText(markLabel).width
  const markGap = 6 * WRAP_S
  const markX = (W - (mark + markGap + markTextW)) / 2
  const markY = H - 15 * WRAP_S - mark
  roundRect(ctx, markX, markY, mark, mark, 8 * WRAP_S / 3.375)
  ctx.fillStyle = theme.fg
  ctx.fill()
  ctx.strokeStyle = theme.bg
  ctx.lineWidth = 3.4 * WRAP_S / 3.375
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  const mx = markX + mark * 0.22
  const my = markY + mark * 0.28
  ctx.moveTo(mx, markY + mark * 0.75)
  ctx.lineTo(mx, my)
  ctx.lineTo(mx + mark * 0.18, my + mark * 0.28)
  ctx.lineTo(mx + mark * 0.28, my + mark * 0.08)
  ctx.lineTo(mx + mark * 0.38, my + mark * 0.28)
  ctx.lineTo(mx + mark * 0.56, my)
  ctx.lineTo(mx + mark * 0.56, markY + mark * 0.75)
  ctx.stroke()
  ctx.fillStyle = theme.fg
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(markLabel, markX + mark + markGap, markY + mark / 2)
  ctx.textBaseline = 'alphabetic'
}

export type Tier = { id: 'headliners' | 'special' | 'official', films: DesignFilm[], stars: string }

/** Your own ratings decide the size of the type. */
export function lineupTiers(films: DesignFilm[]): Tier[] {
  const byName = (a: DesignFilm, b: DesignFilm) => a.title.localeCompare(b.title)
  const rated = films.filter((film) => film.rating != null)
  const best = Math.max(0, ...rated.map((film) => film.rating ?? 0))
  const top = best >= 5 ? 5 : best
  const second = best >= 5 ? 4 : best - 1
  const label = (value: number) => `${'★'.repeat(Math.floor(value))}${value % 1 ? '½' : ''}`
  const head = rated.filter((film) => film.rating === top)
  const mid = rated.filter((film) => (film.rating ?? 0) < top && (film.rating ?? 0) >= second)
  const rest = films.filter((film) => film.rating == null || film.rating < second)
  return [
    { id: 'headliners' as const, films: head.sort(byName), stars: top > 0 ? label(top) : '' },
    { id: 'special' as const, films: mid.sort(byName), stars: second > 0 ? `${label(second)}+` : '' },
    { id: 'official' as const, films: rest.sort(byName), stars: '' },
  ].filter((tier) => tier.films.length > 0)
}

/** The headliners' posters, along the bottom. */
export function lineupPosters(films: DesignFilm[]): DesignFilm[] {
  const [first] = lineupTiers(films)
  return first?.id === 'headliners' ? first.films.filter((film) => film.src).slice(0, 14) : []
}

function wrapTitles(ctx: CanvasRenderingContext2D, titles: string[], separator: number, room: number) {
  const lines: { text: string, x: number, width: number }[][] = []
  let line: { text: string, x: number, width: number }[] = []
  let at = 0
  let cut = false
  for (const raw of titles) {
    let text = raw
    let width = ctx.measureText(text).width
    while (width > room && text.length > 4) {
      cut = true
      text = `${text.slice(0, -2).trimEnd()}…`
      width = ctx.measureText(text).width
    }
    if (line.length > 0 && at + separator + width > room) {
      lines.push(line)
      line = []
      at = 0
    }
    const x = line.length > 0 ? at + separator : 0
    line.push({ text, x, width })
    at = x + width
  }
  if (line.length > 0) lines.push(line)
  return { lines, cut }
}

const TYPE = {
  headliners: { size: 66, lead: 1.02, gap: 0.62, font: fonts.display, alpha: 1 },
  special: { size: 37, lead: 1.14, gap: 0.8, font: fonts.strong, alpha: 1 },
  official: { size: 28, lead: 1.2, gap: 0.7, font: fonts.light, alpha: 0.8 },
}

export function drawLineup(d: DrawContext) {
  const { ctx, data, theme, locale, family } = d
  const L = designCopy(locale)
  const nf = (value: number) => value.toLocaleString(locale === 'tr' ? 'tr-TR' : 'en-US')
  const accents = theme.id === 'ink' ? ['#FF8000', '#00E054', '#40BCF4'] : [theme.hi, theme.hi, theme.hi]
  const dots = (x: number, y: number) => accents.forEach((color, index) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x + (index - 1) * 24, y, 8, 0, Math.PI * 2)
    ctx.fill()
  })
  begin(d)
  ctx.strokeStyle = tint(theme.fg, 0.32)
  ctx.lineWidth = 2
  ctx.strokeRect(24, 24, W - 48, H - 48)
  ctx.strokeRect(34, 34, W - 68, H - 68)

  const upper = locale === 'tr' ? 'tr-TR' : 'en-US'
  ctx.font = fonts.label(28, family)
  ctx.fillStyle = theme.fg
  const title = `${data.username.toUpperCase()} ${L.festival.toLocaleUpperCase(upper)}`
  const spacing = title.length > 34 ? 2 : 6
  const width = spaced(ctx, title, W / 2, 100, spacing, 'center')
  if (width < 800) {
    dots(W / 2 - width / 2 - 62, 90)
    dots(W / 2 + width / 2 + 62, 90)
  }
  const edition = L.edition.toLocaleUpperCase(upper)
  const lead = `${data.period?.toLocaleUpperCase(upper) ?? data.year} `
  ctx.font = fonts.display(118, family)
  const yearWidth = ctx.measureText(lead).width
  const editionWidth = ctx.measureText(edition).width
  ctx.textAlign = 'left'
  ctx.fillStyle = theme.fg
  ctx.fillText(lead, (W - yearWidth - editionWidth) / 2, 214)
  ctx.fillStyle = accents[0]
  ctx.fillText(edition, (W - yearWidth - editionWidth) / 2 + yearWidth, 214)
  ctx.font = fonts.label(27, family)
  ctx.fillStyle = tint(theme.fg, 0.8)
  const facts = [`${nf(data.films.length)} ${L.films}`, ...(data.logs.length !== data.films.length ? [`${nf(data.logs.length)} ${L.screenings}`] : []), ...(data.hours > 0 ? [`${nf(data.hours)} ${L.hours}`] : [])]
  spaced(ctx, facts.join('  ·  ').toLocaleUpperCase(upper), W / 2, 264, 3, 'center')
  rule(d, 292)

  const tiers = lineupTiers(data.films)
  const strip = lineupPosters(data.films)
  const top = 316
  const bottom = strip.length > 0 ? 1676 : 1780
  const room = W - 140
  const layout = (scale: number, officialLimit: number) => {
    let height = 0
    let cut = false
    const blocks = tiers.map((tier) => {
      const type = TYPE[tier.id]
      const size = Math.max(tier.id === 'official' ? 17 : 19, type.size * scale)
      const shown = tier.id === 'official' ? tier.films.slice(0, officialLimit) : tier.films
      const titles = shown.map((film) => upperTitle(film.title).replaceAll(' ', ' \u2009'))
      if (shown.length < tier.films.length) titles.push(L.more(tier.films.length - shown.length).toLocaleUpperCase(upper))
      ctx.font = type.font(size, family)
      const wrapped = wrapTitles(ctx, titles, size * type.gap, room)
      const lines = wrapped.lines
      cut ||= wrapped.cut
      height += 52 + lines.length * size * type.lead + 14
      return { tier, type, size, lines }
    })
    return { blocks, height, cut }
  }
  let scale = 1.5
  let limit = Number.POSITIVE_INFINITY
  let plan = layout(scale, limit)
  // Smaller type before a title loses its ending.
  while ((plan.height > bottom - top || (plan.cut && scale > 0.8)) && scale > 0.5) plan = layout(scale -= 0.03, limit)
  for (limit = tiers.find((tier) => tier.id === 'official')?.films.length ?? 0; plan.height > bottom - top && limit > 0; limit -= 5) plan = layout(scale, limit)

  const slack = Math.max(0, bottom - top - plan.height) / (plan.blocks.length + 1)
  let y = top + slack
  plan.blocks.forEach(({ tier, type, size, lines }) => {
    const accent = accents[tier.id === 'headliners' ? 0 : tier.id === 'special' ? 1 : 2]
    ctx.font = fonts.label(24, family)
    ctx.fillStyle = accent
    const heading = `${L[tier.id].toLocaleUpperCase(upper)}${tier.stars ? `  ${tier.stars}` : ''}  ${nf(tier.films.length)}`
    spaced(ctx, heading, W / 2, y + 30, 5, 'center')
    y += 52
    ctx.textAlign = 'left'
    for (const line of lines) {
      const end = line[line.length - 1]
      const start = (W - end.x - end.width) / 2
      const base = y + size * 0.84
      line.forEach((item, index) => {
        ctx.font = type.font(size, family)
        ctx.fillStyle = tint(theme.fg, type.alpha)
        ctx.fillText(item.text, start + item.x, base)
        if (index === 0) return
        const r = size * 0.11
        const cx = start + item.x - size * type.gap / 2
        const cy = base - size * 0.34
        ctx.fillStyle = accent
        ctx.beginPath()
        ctx.moveTo(cx, cy - r)
        ctx.lineTo(cx + r, cy)
        ctx.lineTo(cx, cy + r)
        ctx.lineTo(cx - r, cy)
        ctx.fill()
      })
      y += size * type.lead
    }
    y += 14 + slack
  })

  if (strip.length > 0) {
    const w = Math.min(86, (room - 6 * (strip.length - 1)) / strip.length)
    const from = (W - strip.length * (w + 6) + 6) / 2
    strip.forEach((film, index) => poster(d, film, from + index * (w + 6), 1700, w, w * 1.5 > 116 ? 116 : w * 1.5))
  }
  ctx.font = fonts.label(25, family)
  ctx.fillStyle = tint(theme.fg, 0.8)
  ctx.textAlign = 'left'
  ctx.fillText(`@${data.username}`, 70, 1864)
  ctx.textAlign = 'right'
  ctx.fillText('movieswrapped.com', W - 70, 1864)
  dots(W / 2, 1856)
}

export function summaryPosters(data: DesignData): DesignFilm[] {
  return [...data.films].filter((film) => film.src).sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0)).slice(0, 4)
}

/** Name, who you are, the four numbers and the names behind them. */
export function drawSummary(d: DrawContext) {
  const { ctx, data, theme, locale, family } = d
  const L = designCopy(locale)
  const nf = (value: number) => value.toLocaleString(locale === 'tr' ? 'tr-TR' : 'en-US')
  begin(d)
  ctx.textAlign = 'left'
  ctx.font = fonts.label(28, family)
  ctx.fillStyle = tint(theme.fg, 0.8)
  ctx.fillText(`${L.wrapped} · ${data.period ?? data.year}`, PAD, 100)
  ctx.fillStyle = theme.fg
  fit(ctx, `@${data.username}`, (s) => fonts.display(s, family), 116, W - PAD * 2)
  ctx.fillText(`@${data.username}`, PAD, 212)
  if (data.summary) {
    ctx.fillStyle = theme.hi
    fit(ctx, data.summary.persona, (s) => fonts.display(s, family), 116, W - PAD * 2)
    ctx.fillText(data.summary.persona, PAD, 322)
  }
  statRow(d, [
    { value: nf(data.films.length), label: L.films },
    ...(data.hours > 0 ? [{ value: nf(data.hours), label: L.hours }] : []),
    ...(data.average != null ? [{ value: `${data.average.toFixed(2)}★`, label: L.average }] : []),
  ], 510, 150)
  const posters = summaryPosters(data)
  const gap = 20
  const w = (W - PAD * 2 - gap * 3) / 4
  posters.forEach((film, index) => poster(d, film, PAD + index * (w + gap), 620, w, w * 1.5))
  let y = 620 + w * 1.5 + 100
  for (const fact of data.summary?.facts ?? []) {
    rule(d, y - 58)
    ctx.textAlign = 'left'
    ctx.font = fonts.label(36, family)
    ctx.fillStyle = tint(theme.fg, 0.8)
    ctx.fillText(fact.label, PAD, y + 34)
    ctx.textAlign = 'right'
    ctx.fillStyle = theme.fg
    fit(ctx, fact.value, (s) => fonts.display(s, family), 92, 620)
    ctx.fillText(fact.value, W - PAD, y + 50)
    y += 162
  }
  foot(d, 1850, `@${data.username}`)
}

const DAY = 86_400_000

export function heatCells(year: number, logs: { date: string }[]) {
  const counts = new Map<string, number>()
  for (const log of logs) counts.set(log.date, (counts.get(log.date) ?? 0) + 1)
  const start = Date.UTC(year, 0, 1)
  const days = Math.round((Date.UTC(year + 1, 0, 1) - start) / DAY)
  const lead = (new Date(start).getUTCDay() + 6) % 7
  return Array.from({ length: days }, (_, index) => {
    const date = new Date(start + index * DAY).toISOString().slice(0, 10)
    return { date, count: counts.get(date) ?? 0, week: Math.floor((index + lead) / 7), day: (index + lead) % 7 }
  })
}

function calendarMonthLayout(statTop: number) {
  const rowsTop = statTop + 78
  const rowH = (1830 - rowsTop) / 12
  const h = rowH - 12
  const w = h * 2 / 3
  const postersAt = PAD + 226
  const fits = Math.floor((W - PAD - postersAt + 6) / (w + 6))
  return { rowsTop, rowH, h, w, postersAt, fits }
}

/** Posters `drawCalendar` actually paints: the first `fits` films of each month, minus the overflow tile. */
export function calendarPosters(data: DesignData): DesignFilm[] {
  const cells = heatCells(data.year, data.logs)
  const weeks = Math.max(...cells.map((cell) => cell.week), 0) + 1
  const step = (W - PAD * 2 + 3) / weeks
  const heatTop = 296
  const legendY = heatTop + 7 * step + 26
  const { fits } = calendarMonthLayout(legendY + 104)
  const months = Array.from({ length: 12 }, (_, index) => data.logs.filter((film) => Number(film.date.slice(5, 7)) === index + 1))
  return months.flatMap((films) => {
    const shown = films.length > fits ? fits - 1 : films.length
    return films.slice(0, shown)
  })
}

export function drawCalendar(d: DrawContext) {
  const { ctx, data, theme, locale, family } = d
  const L = designCopy(locale)
  const story = storyCopy(locale)
  const nf = (value: number) => value.toLocaleString(locale === 'tr' ? 'tr-TR' : 'en-US')
  const cells = heatCells(data.year, data.logs)
  begin(d)
  ctx.textAlign = 'left'
  ctx.font = fonts.label(27, family)
  ctx.fillStyle = tint(theme.fg, 0.72)
  ctx.fillText(`@${data.username} · ${L.pulse(cells.length)}`, PAD, 92)
  ctx.font = fonts.display(124, family)
  ctx.fillStyle = theme.fg
  ctx.fillText(`${data.year} `, PAD, 208)
  const at = ctx.measureText(`${data.year} `).width
  ctx.fillStyle = theme.hi
  ctx.fillText(L.inFilm.toLocaleUpperCase(locale === 'tr' ? 'tr-TR' : 'en-US'), PAD + at, 208)
  rule(d, 240)

  const weeks = Math.max(...cells.map((cell) => cell.week)) + 1
  const step = (W - PAD * 2 + 3) / weeks
  const box = step - 3
  const heatTop = 296
  const level = (count: number) => (count === 0 ? tint(theme.fg, 0.09) : count === 1 ? tint(theme.hi, 0.45) : count === 2 ? tint(theme.hi, 0.68) : count === 3 ? tint(theme.hi, 0.85) : theme.hi)
  ctx.font = fonts.label(20, family)
  for (let month = 1; month <= 12; month += 1) {
    const first = cells.find((cell) => cell.date === `${data.year}-${String(month).padStart(2, '0')}-01`)
    if (!first) continue
    ctx.fillStyle = tint(theme.fg, 0.72)
    ctx.fillText(story.shortMonth(month), PAD + (first.week + (first.day > 0 ? 1 : 0)) * step, heatTop - 16)
  }
  for (const cell of cells) {
    ctx.fillStyle = level(cell.count)
    ctx.fillRect(PAD + cell.week * step, heatTop + cell.day * step, box, box)
  }
  const legendY = heatTop + 7 * step + 26
  ctx.textAlign = 'right'
  ctx.fillStyle = tint(theme.fg, 0.72)
  ctx.fillText(L.moreFilms, W - PAD, legendY)
  const legendRight = W - PAD - ctx.measureText(L.moreFilms).width - 12
  ;[4, 3, 2, 1, 0].forEach((count, index) => {
    ctx.fillStyle = level(count)
    ctx.fillRect(legendRight - (index + 1) * 21, legendY - 16, 17, 17)
  })
  ctx.fillStyle = tint(theme.fg, 0.72)
  ctx.fillText(L.less, legendRight - 5 * 21 - 10, legendY)

  const months = Array.from({ length: 12 }, (_, index) => data.logs.filter((film) => Number(film.date.slice(5, 7)) === index + 1))
  const busiest = months.reduce((best, films, index) => (films.length > months[best].length ? index : best), 0)
  const statTop = legendY + 104
  rule(d, legendY + 18)
  const active = cells.filter((cell) => cell.count > 0).length
  statRow(d, [
    { value: nf(data.films.length), label: L.films },
    ...(data.hours > 0 ? [{ value: nf(data.hours), label: L.hours }] : []),
    { value: `${locale === 'tr' ? monthName(busiest + 1) : story.month(busiest + 1)}`.toLocaleUpperCase(locale === 'tr' ? 'tr-TR' : 'en-US'), label: L.busiest, hi: true },
    ...(data.streak && data.streak.days > 1 ? [{ value: nf(data.streak.days), label: L.streak }] : []),
    { value: nf(active), label: L.days },
  ], statTop, 66)
  rule(d, statTop + 58)

  const layout = calendarMonthLayout(statTop)
  const max = Math.max(1, ...months.map((films) => films.length))
  months.forEach((films, index) => {
    const y = layout.rowsTop + index * layout.rowH
    const middle = y + layout.h / 2
    const peak = index === busiest && films.length > 0
    ctx.textAlign = 'left'
    ctx.font = fonts.strong(46, family)
    ctx.fillStyle = peak ? theme.hi : theme.fg
    const month = story.shortMonth(index + 1).toLocaleUpperCase(locale === 'tr' ? 'tr-TR' : 'en-US')
    // No highlight colour of its own: the busiest month sits on an inverted chip.
    if (peak && theme.hi === theme.fg) {
      ctx.fillRect(PAD - 10, middle - 30, ctx.measureText(month).width + 20, 60)
      ctx.fillStyle = theme.bg
    }
    ctx.fillText(month, PAD, middle + 16)
    ctx.font = fonts.label(27, family)
    ctx.fillStyle = theme.fg
    ctx.textAlign = 'right'
    ctx.fillText(String(films.length), PAD + 138, middle + 10)
    ctx.fillStyle = tint(theme.fg, 0.16)
    ctx.fillRect(PAD + 152, middle - 3, 54, 6)
    ctx.fillStyle = peak ? theme.hi : tint(theme.fg, 0.7)
    ctx.fillRect(PAD + 152, middle - 3, 54 * films.length / max, 6)
    const shown = films.length > layout.fits ? layout.fits - 1 : films.length
    films.slice(0, shown).forEach((film, k) => poster(d, film, layout.postersAt + k * (layout.w + 6), y, layout.w, layout.h))
    if (films.length > shown) {
      ctx.fillStyle = tint(theme.fg, 0.12)
      ctx.fillRect(layout.postersAt + shown * (layout.w + 6), y, layout.w, layout.h)
      ctx.fillStyle = theme.fg
      ctx.textAlign = 'center'
      ctx.font = fonts.label(23, family)
      ctx.fillText(`+${films.length - shown}`, layout.postersAt + shown * (layout.w + 6) + layout.w / 2, middle + 8)
    }
  })
  foot(d, 1870, `@${data.username}`)
}
