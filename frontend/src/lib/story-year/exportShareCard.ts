import { toBlob } from 'html-to-image'

import { readPngDimensions } from '@/components/share/modal/exportUtils'

export const SHARE_PNG = { width: 1080, height: 1920 } as const

async function inlineImages(root: HTMLElement) {
  const images = [...root.querySelectorAll('img')]
  await Promise.all(images.map(async (image) => {
    if (!image.src || image.src.startsWith('data:')) return
    try {
      const response = await fetch(image.src, { mode: 'cors' })
      if (!response.ok) return
      const blob = await response.blob()
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = () => reject(reader.error)
        reader.readAsDataURL(blob)
      })
      image.src = dataUrl
      await image.decode().catch(() => undefined)
    } catch {
      /* html-to-image still tries the original pixels */
    }
  }))
}

export async function exportSharePng(root: HTMLElement): Promise<Blob> {
  if (document.fonts) await document.fonts.ready
  await inlineImages(root)
  const blob = await toBlob(root, {
    width: SHARE_PNG.width,
    height: SHARE_PNG.height,
    pixelRatio: 1,
    cacheBust: true,
    backgroundColor: getComputedStyle(root).backgroundColor || '#14110F',
  })
  if (!blob) throw new Error('Share export produced no image')
  const size = await readPngDimensions(blob)
  if (size?.width !== SHARE_PNG.width || size.height !== SHARE_PNG.height) {
    throw new Error(`Share export was ${size?.width ?? 0}×${size?.height ?? 0}`)
  }
  return blob
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

export async function shareImageFile(blob: Blob, title: string, filename: string): Promise<'shared' | 'downloaded'> {
  const file = new File([blob], filename, { type: 'image/png' })
  const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean }
  if (nav.share && nav.canShare?.({ files: [file] })) {
    await nav.share({ files: [file], title })
    return 'shared'
  }
  downloadBlob(blob, filename)
  return 'downloaded'
}
