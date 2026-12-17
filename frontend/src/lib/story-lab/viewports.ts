export type StoryViewport = {
  id: string
  label: string
  width: number
  height: number
  /** Phone, foldable, tablet, or desktop. Drives the preview bezel, not the layout. */
  kind: 'phone' | 'fold' | 'tablet' | 'laptop' | 'desktop'
}

/**
 * The 18 screens the lab has to survive.
 * Phone sizes are CSS viewports. Fold 6 cover and Flip 7 cover follow the
 * sizes already used for this product; the Flip 7 cover is the 4.1" outer
 * screen at the same 3× density as its 360×840 main display.
 */
export const STORY_VIEWPORTS: readonly StoryViewport[] = [
  { id: 'iphone-se', label: 'iPhone SE', width: 375, height: 667, kind: 'phone' },
  { id: 'iphone-16', label: 'iPhone 16', width: 393, height: 852, kind: 'phone' },
  { id: 'iphone-17', label: 'iPhone 17', width: 402, height: 874, kind: 'phone' },
  { id: 'iphone-promax', label: 'iPhone Pro Max', width: 440, height: 956, kind: 'phone' },
  { id: 'iphone-promax-land', label: 'iPhone Pro Max yatay', width: 956, height: 440, kind: 'phone' },
  { id: 'galaxy-s24', label: 'Galaxy S24', width: 360, height: 780, kind: 'phone' },
  { id: 'galaxy-s25', label: 'Galaxy S25', width: 360, height: 780, kind: 'phone' },
  { id: 'galaxy-s25-ultra', label: 'Galaxy S25 Ultra', width: 384, height: 832, kind: 'phone' },
  { id: 'flip7-cover', label: 'Z Flip7 kapak', width: 348, height: 316, kind: 'fold' },
  { id: 'flip7-main', label: 'Z Flip7', width: 360, height: 840, kind: 'fold' },
  { id: 'fold6-cover', label: 'Z Fold6 kapak', width: 344, height: 882, kind: 'fold' },
  { id: 'fold6-open', label: 'Z Fold6 açık', width: 690, height: 829, kind: 'fold' },
  { id: 'fold7-cover', label: 'Z Fold7 kapak', width: 412, height: 960, kind: 'fold' },
  { id: 'fold7-open', label: 'Z Fold7 açık', width: 750, height: 832, kind: 'fold' },
  { id: 'ipad', label: 'iPad', width: 820, height: 1180, kind: 'tablet' },
  { id: 'macbook-air', label: 'MacBook Air', width: 1470, height: 956, kind: 'laptop' },
  { id: 'macbook-air-scaled', label: 'MacBook Air ölçekli', width: 1280, height: 832, kind: 'laptop' },
  { id: 'desktop-1440', label: 'Masaüstü 1440', width: 1440, height: 900, kind: 'desktop' },
  { id: 'desktop', label: 'Masaüstü', width: 1920, height: 1080, kind: 'desktop' },
] as const

export function orientedSize(
  width: number,
  height: number,
  orient: 'native' | 'land' | 'port',
): { width: number, height: number } {
  if (orient === 'native') return { width, height }
  const long = Math.max(width, height)
  const short = Math.min(width, height)
  return orient === 'land' ? { width: long, height: short } : { width: short, height: long }
}

export function viewportById(id: string | null | undefined): StoryViewport | null {
  if (!id || id === 'live') return null
  return STORY_VIEWPORTS.find((viewport) => viewport.id === id) ?? null
}

export type StageBox = {
  width: number
  height: number
  frame: 'story' | 'wide'
  chrome: 'panel' | 'bar'
}

const PANEL_WIDTH = 360
const BAR_HEIGHT = 52

/** Two-column share layout needs room. A short cover screen stays a shrunk story. */
export function isWideStage(width: number, height: number): boolean {
  return width >= 560 && width > height * 1.05 && height < 640
}

/** The card box a viewport actually gives the story, chrome included. */
export function stageForViewport(width: number, height: number): StageBox {
  const panel = width >= 1100 && height >= 700
  if (panel) {
    const contentW = Math.max(280, width - PANEL_WIDTH - 48)
    const contentH = Math.max(320, height - 48)
    const cardW = Math.min(contentW, contentH * 9 / 16)
    return { width: Math.round(cardW), height: Math.round(cardW * 16 / 9), frame: 'story', chrome: 'panel' }
  }
  const cardW = width
  const cardH = Math.max(180, height - BAR_HEIGHT)
  const wide = isWideStage(cardW, cardH)
  return {
    width: Math.round(cardW),
    height: Math.round(cardH),
    frame: wide ? 'wide' : 'story',
    chrome: 'bar',
  }
}
