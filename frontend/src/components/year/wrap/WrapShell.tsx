'use client'

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'

import type { Accent } from '@/lib/wrap/copy'
import { INK_PALETTE, paletteForPosters, type Palette } from '@/lib/wrap/palette'

export type { Palette }

/** Poster colours for one card, read once per poster list. Ink until it answers. */
export function usePalette(urls: (string | null | undefined)[]): Palette {
  const list = urls.filter((url): url is string => Boolean(url)).slice(0, 6)
  const key = list.join('|')
  const [palette, setPalette] = useState<Palette>(INK_PALETTE)
  useEffect(() => {
    if (!key) {
      setPalette(INK_PALETTE)
      return
    }
    let live = true
    void paletteForPosters(key.split('|')).then((value) => {
      if (live && value) setPalette(value)
    })
    return () => { live = false }
  }, [key])
  return palette
}

export function paletteVars(palette: Palette): CSSProperties {
  return {
    ['--bg' as string]: palette.bg,
    ['--mid' as string]: palette.mid,
    ['--num' as string]: palette.num,
    ['--acc' as string]: palette.acc,
  }
}

export const delay = (seconds: number) => ({ ['--d' as string]: `${seconds}s` }) as CSSProperties

/** Shrinks a single line until it fits the column. `watch` re-measures when the text changes. */
export function useFit(base: number, watch?: unknown) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let frame = 0
    const apply = () => {
      frame = 0
      let size = base
      el.style.fontSize = `${size}cqw`
      for (let step = 0; step < 8; step += 1) {
        const avail = el.clientWidth
        const need = el.scrollWidth
        if (!avail || need <= avail + 0.5) break
        size *= (avail / need) * 0.99
        el.style.fontSize = `${size.toFixed(2)}cqw`
      }
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(apply)
    }
    schedule()
    window.addEventListener('resize', schedule)
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(schedule).catch(() => undefined)
    }
    return () => {
      window.removeEventListener('resize', schedule)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [base, watch])
  return ref
}

export function Fit({ base, className, children, style, watch }: {
  base: number
  className?: string
  children: ReactNode
  style?: CSSProperties
  watch?: unknown
}) {
  const ref = useFit(base, watch)
  return (
    <div ref={ref} className={className} style={style}>
      {children}
    </div>
  )
}

/** The line with the one word or number that is the point of it. */
export function Line({ parts, className = 'wr-line', style }: { parts: Accent | string, className?: string, style?: CSSProperties }) {
  if (typeof parts === 'string') return <p className={className} style={style}>{parts}</p>
  return (
    <p className={className} style={style}>
      {parts[0]}
      <b>{parts[1]}</b>
      {parts[2]}
    </p>
  )
}

export function Mark({ bg }: { bg: string }) {
  return (
    <svg className="mk" viewBox="0 0 30 30" aria-hidden="true">
      <rect width="30" height="30" rx="8" fill="#fff" />
      <path d="M6.6 22.4V8.6l5.4 8 3-6 3 6 5.4-8v13.8" fill="none" stroke={bg} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** movieswrapped.com: white on every card, small. */
export function Brand({ bg, pill = false }: { bg: string, pill?: boolean }) {
  return (
    <div className="wr-brand" data-ink={pill ? 'pill' : undefined}>
      <div className="bin">
        <Mark bg={pill ? '#14181c' : bg} />
        <span>movieswrapped.com</span>
      </div>
    </div>
  )
}

export function Shell({
  id,
  palette,
  motion = true,
  ground,
  className,
  brand = true,
  style,
  role,
  label,
  share = false,
  children,
}: {
  id: string
  palette?: Palette
  motion?: boolean
  ground?: 'ink' | 'paper'
  className?: string
  brand?: boolean
  style?: CSSProperties
  role?: string
  label?: string
  /** The share card is the picture people save: mark it for the PNG export. */
  share?: boolean
  children: ReactNode
}) {
  const colors = palette ?? INK_PALETTE
  return (
    <article
      className={`wr-card${motion ? '' : ' wr-still'}${className ? ` ${className}` : ''}`}
      data-wrap-card="true"
      data-share-card={share ? 'true' : undefined}
      data-card={id}
      data-ground={ground}
      role={role}
      aria-label={label}
      style={{ ...paletteVars(colors), ...style }}
    >
      {children}
      {brand ? <Brand bg={colors.bg} pill={ground === 'paper'} /> : null}
    </article>
  )
}

/** A poster: the whole 2:3 frame, never a crop. */
export function Poster({ src, title, className }: { src: string | null | undefined, title: string, className?: string }) {
  if (!src) return null
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className={className} src={src} alt={title} loading="lazy" />
  )
}
