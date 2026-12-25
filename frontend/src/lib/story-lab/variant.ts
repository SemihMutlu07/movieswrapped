import { STORY_VIEWPORTS } from './viewports'

export const CARD_IDS = [
  '01-intro',
  '02-toplam',
  '03-ilk-son',
  '04-tam-puan',
  '16-tekrar',
  '13-seri',
  '05-ritim',
  '14-en-uzun',
  '15-kalpler',
  '06-incelemeler',
  '07-cumlen',
  '08-oyuncu',
  '09-zendaya',
  '10-you-can-see-everything',
  '11-kulup',
  '12-paylas',
] as const

export type CardId = (typeof CARD_IDS)[number]

export const CARD_LABELS: Record<CardId, string> = {
  '01-intro': 'Giriş',
  '02-toplam': 'Toplam',
  '03-ilk-son': 'İlk ve son',
  '04-tam-puan': '5 yıldız',
  '16-tekrar': 'Tekrar',
  '13-seri': 'Seri',
  '05-ritim': 'Ritim',
  '14-en-uzun': 'En uzun',
  '15-kalpler': 'Kalpler',
  '06-incelemeler': 'İncelemeler',
  '07-cumlen': 'Cümlen',
  '08-oyuncu': 'Oyuncu',
  '09-zendaya': 'Zendaya',
  '10-you-can-see-everything': 'Her şey',
  '11-kulup': 'Kulüp',
  '12-paylas': 'Paylaş',
}

export const CARD_LABELS_EN: Record<CardId, string> = {
  '01-intro': 'Intro',
  '02-toplam': 'Total',
  '03-ilk-son': 'First and last',
  '04-tam-puan': '5 stars',
  '16-tekrar': 'Rewatch',
  '13-seri': 'Streak',
  '05-ritim': 'Rhythm',
  '14-en-uzun': 'Longest',
  '15-kalpler': 'Hearts',
  '06-incelemeler': 'Reviews',
  '07-cumlen': 'Your line',
  '08-oyuncu': 'Actor',
  '09-zendaya': 'Zendaya',
  '10-you-can-see-everything': 'Everything',
  '11-kulup': 'Club',
  '12-paylas': 'Share',
}

export function cardLabel(card: CardId, locale: 'en' | 'tr' = 'tr'): string {
  return locale === 'en' ? CARD_LABELS_EN[card] : CARD_LABELS[card]
}

export const THEME_IDS = ['ink', 'paper', 'flame', 'cobalt', 'acid', 'forest', 'pink'] as const
export type ThemeId = (typeof THEME_IDS)[number]

export type Theme = { bg: string, fg: string, hi: string, hi2: string }

export const THEMES: Record<ThemeId, Theme> = {
  ink: { bg: '#14110F', fg: '#F2EBDD', hi: '#00E054', hi2: '#FF4A1C' },
  paper: { bg: '#F2EBDD', fg: '#14110F', hi: '#FF4A1C', hi2: '#2238FF' },
  flame: { bg: '#FF4A1C', fg: '#14110F', hi: '#F2EBDD', hi2: '#14110F' },
  cobalt: { bg: '#2238FF', fg: '#F2EBDD', hi: '#E6FF3D', hi2: '#FFB3D1' },
  acid: { bg: '#E6FF3D', fg: '#14110F', hi: '#FF4A1C', hi2: '#2238FF' },
  forest: { bg: '#0C4F3A', fg: '#F2EBDD', hi: '#E6FF3D', hi2: '#FFB3D1' },
  pink: { bg: '#FFB3D1', fg: '#14110F', hi: '#FF4A1C', hi2: '#2238FF' },
}

export const CARD_THEMES: Record<CardId, ThemeId> = {
  '01-intro': 'ink',
  '02-toplam': 'flame',
  '03-ilk-son': 'paper',
  '04-tam-puan': 'cobalt',
  '16-tekrar': 'flame',
  '13-seri': 'paper',
  '05-ritim': 'acid',
  '14-en-uzun': 'forest',
  '15-kalpler': 'pink',
  '06-incelemeler': 'forest',
  '07-cumlen': 'pink',
  '08-oyuncu': 'ink',
  '09-zendaya': 'cobalt',
  '10-you-can-see-everything': 'ink',
  '11-kulup': 'paper',
  '12-paylas': 'ink',
}

export const SCALES = ['sm', 'md', 'lg'] as const
export const LAYOUTS = ['standard', 'flip', 'stack'] as const
export const POSTERS = ['tilt', 'flat', 'frame', 'mono'] as const
export const MOTIONS = ['off', 'soft', 'snap', 'punch'] as const

export type ScaleId = (typeof SCALES)[number]
export type LayoutId = (typeof LAYOUTS)[number]
export type PosterId = (typeof POSTERS)[number]
export type MotionId = (typeof MOTIONS)[number]

export type VariantSide = {
  theme: ThemeId
  scale: ScaleId
  layout: LayoutId
  poster: PosterId
  motion: MotionId
}

export type Variant = VariantSide & {
  card: CardId
  device: string
  compare: boolean
  b: VariantSide
}

const SCALE_LABELS: Record<ScaleId, string> = { sm: 'Küçük', md: 'Orta', lg: 'Büyük' }
const LAYOUT_LABELS: Record<LayoutId, string> = { standard: 'Düz', flip: 'Ters', stack: 'Yığın' }
const POSTER_LABELS: Record<PosterId, string> = { tilt: 'Eğik', flat: 'Düz poster', frame: 'Çerçeve', mono: 'Tek renk' }
const MOTION_LABELS: Record<MotionId, string> = { off: 'Kapalı', soft: 'Yumuşak', snap: 'Keskin', punch: 'Sert' }

export const SCALE_CHOICES = SCALES.map((id) => ({ id, label: SCALE_LABELS[id] }))
export const LAYOUT_CHOICES = LAYOUTS.map((id) => ({ id, label: LAYOUT_LABELS[id] }))
export const POSTER_CHOICES = POSTERS.map((id) => ({ id, label: POSTER_LABELS[id] }))
export const MOTION_CHOICES = MOTIONS.map((id) => ({ id, label: MOTION_LABELS[id] }))

function oneOf<T extends string>(value: string | null, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? value as T : fallback
}

function sideFrom(params: URLSearchParams, prefix: string, fallback: VariantSide): VariantSide {
  return {
    theme: oneOf(params.get(`${prefix}theme`), THEME_IDS, fallback.theme),
    scale: oneOf(params.get(`${prefix}scale`), SCALES, fallback.scale),
    layout: oneOf(params.get(`${prefix}layout`), LAYOUTS, fallback.layout),
    poster: oneOf(params.get(`${prefix}poster`), POSTERS, fallback.poster),
    motion: oneOf(params.get(`${prefix}motion`), MOTIONS, fallback.motion),
  }
}

export function approvedSide(card: CardId): VariantSide {
  return { theme: CARD_THEMES[card], scale: 'md', layout: 'standard', poster: 'tilt', motion: 'soft' }
}

export function parseVariant(params: URLSearchParams): Variant {
  const card = oneOf(params.get('card'), CARD_IDS, '01-intro')
  const approved = approvedSide(card)
  const deviceId = params.get('device')
  const device = deviceId === 'live' || STORY_VIEWPORTS.some((viewport) => viewport.id === deviceId)
    ? (deviceId || 'live')
    : 'live'
  return {
    card,
    ...sideFrom(params, '', approved),
    device,
    compare: params.get('compare') === '1',
    b: sideFrom(params, 'b', { ...approved, theme: card === '01-intro' ? 'flame' : 'ink', motion: 'punch' }),
  }
}

function writeSide(params: URLSearchParams, prefix: string, side: VariantSide, fallback: VariantSide) {
  const entries: [keyof VariantSide, string][] = [
    ['theme', 'theme'],
    ['scale', 'scale'],
    ['layout', 'layout'],
    ['poster', 'poster'],
    ['motion', 'motion'],
  ]
  for (const [key, name] of entries) {
    if (side[key] !== fallback[key]) params.set(`${prefix}${name}`, side[key])
  }
}

export function variantQuery(variant: Variant): string {
  const params = new URLSearchParams()
  if (variant.card !== '01-intro') params.set('card', variant.card)
  const approved = approvedSide(variant.card)
  writeSide(params, '', variant, approved)
  if (variant.device !== 'live') params.set('device', variant.device)
  if (variant.compare) {
    params.set('compare', '1')
    params.set('btheme', variant.b.theme)
    params.set('bscale', variant.b.scale)
    params.set('blayout', variant.b.layout)
    params.set('bposter', variant.b.poster)
    params.set('bmotion', variant.b.motion)
  }
  const query = params.toString()
  return query ? `?${query}` : ''
}

export function randomSide(rng: () => number = Math.random): VariantSide {
  const pick = <T extends string>(values: readonly T[]) => values[Math.floor(rng() * values.length)]
  return {
    theme: pick(THEME_IDS),
    scale: pick(SCALES),
    layout: pick(LAYOUTS),
    poster: pick(POSTERS),
    motion: pick(MOTIONS),
  }
}

export function cardIndex(card: CardId): number {
  return CARD_IDS.indexOf(card)
}

export function cardAt(index: number): CardId {
  const count = CARD_IDS.length
  return CARD_IDS[((index % count) + count) % count]
}
