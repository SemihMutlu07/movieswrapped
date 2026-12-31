'use client'

import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'

import { nameWidthEm } from '@/components/year/FitUsername'
import type { Accent } from '@/lib/wrap/copy'
import { SCENES } from '@/lib/wrap/orbs'
import type { WrapCardId } from '@/lib/wrap/plan'

import { Orbs, useGrain } from './Orbs'

export const delay = (seconds: number) => ({ ['--d' as string]: `${seconds}s` }) as CSSProperties

/** Shrinks a single line until it fits the column. `watch` re-measures when the text changes. */
export function useFit(base: number, watch?: unknown) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let frame = 0
    let lastSize = ''
    const apply = () => {
      frame = 0
      let size = base
      const initial = `${size}cqw`
      if (el.style.fontSize !== initial) el.style.fontSize = initial
      for (let step = 0; step < 8; step += 1) {
        const avail = el.clientWidth
        const need = el.scrollWidth
        if (!avail || need <= avail + 0.5) break
        size *= (avail / need) * 0.99
        const next = `${size.toFixed(2)}cqw`
        if (next === lastSize) break
        lastSize = next
        el.style.fontSize = next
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

/** The card's title: huge, slanted capitals that say the whole fact. See `titles.ts` for the marks. */
export function Title({ text, base = 11.6, big = 33, wrap = false }: { text: string, base?: number, big?: number, wrap?: boolean }) {
  const blocks: { huge: boolean, lines: string[] }[] = []
  for (const raw of text.split('\n')) {
    const huge = raw.startsWith('#')
    const line = huge ? raw.slice(1) : raw
    const last = blocks[blocks.length - 1]
    if (last && !huge && !last.huge) last.lines.push(line)
    else blocks.push({ huge, lines: [line] })
  }
  const words = (line: string) => line.split('*').map((part, index) => (index % 2 ? <em key={index} className={part.startsWith('@') ? 'user' : undefined}>{part}</em> : part))
  return (
    <h1 className="wr-hl wr-left">
      {blocks.map((block, index) => (wrap ? (
        <span key={index} className="wrap" style={{ fontSize: `${base}cqw` }}>{words(block.lines.join(' '))}</span>
      ) : (
        <Fit key={index} base={block.huge ? big : base} className={block.huge ? 'huge' : 'say'} watch={block.lines.join('').replace(/\d/g, '8')}>
          {block.lines.map((line) => <span key={line}>{words(line)}</span>)}
        </Fit>
      )))}
    </h1>
  )
}

/** `@username` on a tilted label. Long names shrink, they never break. */
export function UserTag({ username, max, room, unit = '1cqw' }: { username: string, max: number, room: number, unit?: string }) {
  const size = Math.min(max, room / nameWidthEm(`@${username}`))
  return <span className="wr-who-tag" style={{ fontSize: `calc(${size.toFixed(2)} * ${unit})` }}>@{username}</span>
}

export function Mark({ ink = '#fff', cut = '#14181c' }: { ink?: string, cut?: string }) {
  return (
    <svg className="mk" viewBox="0 0 30 30" aria-hidden="true">
      <rect width="30" height="30" rx="8" fill={ink} />
      <path d="M6.6 22.4V8.6l5.4 8 3-6 3 6 5.4-8v13.8" fill="none" stroke={cut} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** movieswrapped.com: white on every card, small. */
export function Brand() {
  return (
    <div className="wr-brand">
      <div className="bin">
        <Mark />
        <span>movieswrapped.com</span>
      </div>
    </div>
  )
}

export function Shell({
  id,
  motion = true,
  lead,
  className,
  role,
  label,
  children,
}: {
  id: WrapCardId
  motion?: boolean
  /** Overrides the card's own colour, for the cards whose colour depends on the person. */
  lead?: 'orange' | 'green' | 'blue'
  className?: string
  role?: string
  label?: string
  children: ReactNode
}) {
  const grain = useGrain()
  return (
    <article
      className={`wr-card${motion ? '' : ' wr-still'}${className ? ` ${className}` : ''}`}
      data-wrap-card="true"
      data-card={id}
      data-lead={lead ?? SCENES[id].lead}
      role={role}
      aria-label={label}
      style={grain}
    >
      <Orbs card={id} />
      {children}
      <Brand />
    </article>
  )
}

/** A poster: the whole 2:3 frame, never a crop. Active story posters load eagerly so transitions never flash blank. */
export function Poster({ src, title, className, eager = true, priority }: {
  src: string | null | undefined
  title: string
  className?: string
  eager?: boolean
  priority?: 'high' | 'low' | 'auto'
}) {
  if (!src) return null
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={className}
      src={src}
      alt={title}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={priority}
      draggable={false}
    />
  )
}
