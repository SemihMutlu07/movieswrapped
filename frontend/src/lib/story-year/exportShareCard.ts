import { toBlob } from 'html-to-image'

import { readPngDimensions } from '@/components/share/modal/exportUtils'

export const SHARE_PNG = { width: 1080, height: 1920 } as const

/** Stands in for a poster that would not load: nothing to see, same 2:3 box. */
const BLANK_POSTER = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="2" height="3"/%3E'

async function fetchDataUrl(src: string): Promise<string> {
  const response = await fetch(src, { mode: 'cors' })
  if (!response.ok) throw new Error(`Poster answered ${response.status}`)
  const blob = await response.blob()
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

const XLINK = 'http://www.w3.org/1999/xlink'

type InlinableImage = HTMLImageElement | SVGImageElement

function isSvgImage(el: Element): el is SVGImageElement {
  return el.namespaceURI === 'http://www.w3.org/2000/svg' && el.tagName.toLowerCase() === 'image'
}

function imageSrcOf(el: InlinableImage): string {
  if (el instanceof HTMLImageElement) return el.src || el.getAttribute('src') || ''
  return el.getAttribute('href') || el.getAttributeNS(XLINK, 'href') || el.href?.baseVal || ''
}

function setImageSrc(el: InlinableImage, value: string) {
  if (el instanceof HTMLImageElement) {
    el.removeAttribute('crossorigin')
    el.setAttribute('loading', 'eager')
    el.setAttribute('decoding', 'sync')
    el.src = value
    return
  }
  el.setAttribute('href', value)
  if (el.hasAttributeNS(XLINK, 'href')) el.setAttributeNS(XLINK, 'xlink:href', value)
}

function isWebKitExport(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  if (/iPhone|iPad|iPod/i.test(ua)) return true
  return /AppleWebKit/i.test(ua) && !/Chrome|Chromium|Edg|Android|jsdom/i.test(ua)
}

/** Returns how many images still failed after one retry. */
async function inlineImages(root: HTMLElement): Promise<number> {
  let missing = 0
  const nodes = [...root.querySelectorAll<Element>('img, image')].filter((el): el is InlinableImage =>
    el instanceof HTMLImageElement || isSvgImage(el),
  )
  await Promise.all(nodes.map(async (image) => {
    const src = imageSrcOf(image)
    if (!src || src.startsWith('data:')) return
    try {
      setImageSrc(image, await fetchDataUrl(src).catch(() => fetchDataUrl(src)))
    } catch {
      missing += 1
      setImageSrc(image, BLANK_POSTER)
    }
    await (image as HTMLImageElement).decode?.().catch(() => undefined)
  }))
  return missing
}

let cloneSeq = 0

/** Renames SVG ids in the detached export copy so in-document defs never collide with the preview. */
function isolateSvgIds(root: HTMLElement) {
  const prefix = `mw-export-${++cloneSeq}-`
  const map = new Map<string, string>()
  const elements = [root, ...root.querySelectorAll<Element>('*')]
  for (const el of elements) {
    const id = el.getAttribute('id')
    if (id) map.set(id, prefix + id)
  }
  if (!map.size) return
  const rewrite = (value: string) =>
    value.replace(/url\(\s*#([^)'"\s]+)\s*\)/g, (all, ref: string) => (map.has(ref) ? `url(#${map.get(ref)})` : all))
  for (const el of elements) {
    const id = el.getAttribute('id')
    if (id) el.setAttribute('id', map.get(id)!)
    for (const attr of ['href', 'xlink:href']) {
      const value = el.getAttribute(attr)
      if (value && value.startsWith('#') && map.has(value.slice(1))) {
        el.setAttribute(attr, `#${map.get(value.slice(1))}`)
      }
    }
    for (const attr of ['fill', 'stroke', 'clip-path', 'mask', 'filter', 'marker-start', 'marker-mid', 'marker-end', 'style']) {
      const value = el.getAttribute(attr)
      if (!value || !value.includes('url(')) continue
      const next = rewrite(value)
      if (next !== value) el.setAttribute(attr, next)
    }
  }
}

/** A PNG of `node` as it is at the moment of the call. The live nodes are never written to. */
export async function exportSharePng(node: HTMLElement): Promise<{ blob: Blob, missing: number }> {
  // Copied before the first await. The copy sits beside the original's wrapper so the same CSS applies.
  const root = node.cloneNode(true) as HTMLElement
  const wrapper = node.parentElement!.cloneNode(false) as HTMLElement
  wrapper.append(root)
  node.parentElement!.after(wrapper)
  try {
    if (document.fonts) await document.fonts.ready
    isolateSvgIds(root)
    // Lock container-query scale to explicit pixels so SVG foreignObject never collapses cqw on Safari/iOS.
    root.style.setProperty('--s', `${SHARE_PNG.width * 0.003125}px`)
    const missing = await inlineImages(root)
    const options = {
      width: SHARE_PNG.width,
      height: SHARE_PNG.height,
      pixelRatio: 1,
      cacheBust: false,
      backgroundColor: getComputedStyle(root).backgroundColor || '#14110F',
    }
    // iOS Safari/WebKit often paints foreignObject data-URL images blank on the first pass; warm up first.
    let blob: Blob | null = null
    if (isWebKitExport()) {
      const first = await toBlob(root, options).catch(() => null)
      await new Promise<void>((resolve) => setTimeout(resolve, 120))
      const second = await toBlob(root, options).catch(() => null)
      await new Promise<void>((resolve) => setTimeout(resolve, 80))
      const third = await toBlob(root, options)
      const candidates = [first, second, third].filter((b): b is Blob => Boolean(b))
      blob = candidates.sort((a, b) => b.size - a.size)[0] ?? null
    } else {
      blob = await toBlob(root, options)
    }
    if (!blob) throw new Error('Share export produced no image')
    const size = await readPngDimensions(blob)
    if (size?.width !== SHARE_PNG.width || size.height !== SHARE_PNG.height) {
      throw new Error(`Share export was ${size?.width ?? 0}×${size?.height ?? 0}`)
    }
    return { blob, missing }
  } finally {
    wrapper.remove()
  }
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  // Safari may still be reading the URL after click() returns.
  window.setTimeout(() => URL.revokeObjectURL(url), 40_000)
}

export async function shareImageFile(blob: Blob, title: string, filename: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = new File([blob], filename, { type: 'image/png' })
  const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean }
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title })
      return 'shared'
    } catch (error) {
      const name = (error as { name?: string } | null)?.name
      // Closing the share sheet is a choice. NotAllowedError: the tap expired during a slow export, so download.
      if (name === 'AbortError') return 'cancelled'
      if (name !== 'NotAllowedError') throw error
    }
  }
  downloadBlob(blob, filename)
  return 'downloaded'
}
