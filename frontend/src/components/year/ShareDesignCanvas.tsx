'use client'

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'

import type { Locale } from '@/i18n/locales'
import { calendarPosters, drawCalendar, drawLineup, drawMosaic, drawSummary, drawWrapMosaic, fonts, H, lineupPosters, mosaicFilms, summaryPosters, wrapMosaicFilms, W, type DesignData, type DesignTheme, type DrawContext } from '@/lib/share-designs/draw'
import type { CanvasDesign } from '@/lib/share-designs'

export type ShareDesignHandle = { toBlob: () => Promise<Blob> }

const cache = new Map<string, Promise<HTMLImageElement | null>>()

function loadPoster(src: string): Promise<HTMLImageElement | null> {
  const known = cache.get(src)
  if (known) return known
  const loading = new Promise<HTMLImageElement | null>((resolve) => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = () => { cache.delete(src); resolve(null) }
    image.src = src
  })
  cache.set(src, loading)
  return loading
}

export function sourcesFor(design: CanvasDesign, data: DesignData, look: 'live' | 'wrap' = 'live'): string[] {
  const films = design === 'mosaic' ? (look === 'wrap' ? wrapMosaicFilms(data) : mosaicFilms(data)) : design === 'lineup' ? lineupPosters(data.films) : design === 'summary' ? summaryPosters(data) : design === 'calendar' ? calendarPosters(data) : data.logs
  return [...new Set(films.flatMap((film) => (film.src ? [film.src] : [])))]
}

/** One picture for both the preview and the file, so what you see is what you share. */
export const ShareDesignCanvas = forwardRef<ShareDesignHandle, { design: CanvasDesign, data: DesignData, theme: DesignTheme, locale: Locale, label: string, onReady?: (ready: boolean) => void, look?: 'live' | 'wrap' }>(
  function ShareDesignCanvas({ design, data, theme, locale, label, onReady, look = 'live' }, ref) {
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const doneRef = useRef<Promise<void>>(Promise.resolve())
    const [progress, setProgress] = useState(0)

    useEffect(() => {
      const canvas = canvasRef.current
      const ctx = canvas?.getContext('2d')
      if (!canvas || !ctx) return
      let live = true
      const family = getComputedStyle(canvas).getPropertyValue('--slab-sans').trim() || 'sans-serif'
      const images = new Map<string, HTMLImageElement>()
      const draw: DrawContext = { ctx, data, theme, locale, family, images }
      const paint = (ready: boolean) => {
        if (design === 'mosaic' && look === 'wrap') drawWrapMosaic(draw)
        else if (design === 'mosaic') drawMosaic(draw, ready)
        else if (design === 'lineup') drawLineup(draw)
        else if (design === 'summary') drawSummary(draw)
        else drawCalendar(draw)
      }
      const sources = sourcesFor(design, data, look)
      const queue = [...sources]
      let loaded = 0
      const worker = async () => {
        for (let src = queue.shift(); src && live; src = queue.shift()) {
          const image = await loadPoster(src)
          if (image) images.set(src, image)
          loaded += 1
          if (live) setProgress(loaded / sources.length)
          if (live && loaded % 24 === 0) paint(false)
        }
      }
      setProgress(sources.length > 0 ? 0 : 1)
      onReady?.(sources.length === 0)
      doneRef.current = (async () => {
        await Promise.all([fonts.display(80, family), fonts.strong(40, family), fonts.light(30, family), fonts.label(26, family)].map((font) => document.fonts?.load(font, 'Ağ★').catch(() => [])))
        if (!live) return
        paint(false)
        await Promise.all(Array.from({ length: 10 }, worker))
        if (live) {
          paint(true)
          onReady?.(true)
        }
      })()
      return () => { live = false }
    }, [design, data, theme, locale, onReady, look])

    useImperativeHandle(ref, () => ({
      async toBlob() {
        await doneRef.current
        const canvas = canvasRef.current
        const blob = canvas ? await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png')) : null
        if (!blob) throw new Error('Share export produced no image')
        return blob
      },
    }), [])

    return (
      <div className="share-design" data-design={design} data-ready={progress >= 1 ? 'true' : 'false'}>
        <canvas ref={canvasRef} width={W} height={H} role="img" aria-label={label} />
        {progress < 1 ? <span className="share-design-load" aria-hidden="true"><b style={{ width: `${Math.round(progress * 100)}%` }} /></span> : null}
      </div>
    )
  },
)
