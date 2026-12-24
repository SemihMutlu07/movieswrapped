'use client'

import type { CSSProperties, ReactNode } from 'react'

import { useOptionalI18n } from '@/i18n/I18nProvider'
import { momentCopy, nameLang, personaFacts, personaFor, type MomentStats } from '@/lib/wrap-moments/moments'
import { THEMES, type ThemeId } from '@/lib/story-lab/variant'

import './moments.css'

export type MomentFrame = { id: string, label: string, step: number, steps: number, motion: boolean }
export type MomentPoster = { key: string, src: string, title: string }

/** The same card shell as the 2026 story, for cards that don't need a diary. */
export function MomentShell({ frame, theme, title, children }: { frame: MomentFrame, theme: ThemeId, title: string, children: ReactNode }) {
  const locale = useOptionalI18n()?.locale ?? 'tr'
  const colors = THEMES[theme]
  return (
    <article
      className="slab-card"
      lang={locale}
      data-card={frame.id}
      data-frame="story"
      data-scale="md"
      data-layout="standard"
      data-poster="flat"
      data-motion={frame.motion ? 'soft' : 'off'}
      aria-label={title}
      style={{ ['--bg']: colors.bg, ['--fg']: colors.fg, ['--hi']: colors.hi, ['--hi2']: colors.hi2 } as CSSProperties}
    >
      <div className="slab-body">{children}</div>
      <footer className="slab-foot">
        <span>{frame.label}</span>
        <span>{String(frame.step + 1).padStart(2, '0')} / {String(frame.steps).padStart(2, '0')}</span>
      </footer>
    </article>
  )
}

export function MomentPosters({ posters, columns = 3 }: { posters: MomentPoster[], columns?: number }) {
  if (posters.length === 0) return null
  const cols = posters.length <= 3 ? posters.length : Math.min(columns, Math.ceil(posters.length / 2))
  return (
    <div className="slab-grid slab-mosaic" style={{ ['--cols']: String(cols), ['--rows']: String(Math.ceil(posters.length / cols)) } as CSSProperties}>
      {posters.map((poster) => (
        <div key={poster.key} className="slab-shot">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="slab-poster" src={poster.src} alt={poster.title} onError={(event) => { event.currentTarget.style.visibility = 'hidden' }} />
        </div>
      ))}
    </div>
  )
}

export type GuessOption = { id: string, label: string, name?: boolean, image?: string | null }

/** Ask before telling. The player waits here until a pick or a skip. */
export function GuessCard({
  frame, question, options, answer, pick, onPick, onSkip,
}: {
  frame: MomentFrame
  question: string
  options: GuessOption[]
  answer: string
  pick: string | null
  onPick: (id: string) => void
  onSkip: () => void
}) {
  const L = momentCopy(useOptionalI18n()?.locale ?? 'tr')
  const right = pick === answer
  const answerLabel = options.find((option) => option.id === answer)?.label ?? ''
  return (
    <MomentShell frame={frame} theme="cobalt" title={question}>
      <p className="slab-kicker hi">{L.guess}</p>
      <h2 className="slab-h1 wm-question">{question}</h2>
      <div className="wm-options" data-picked={pick ? 'true' : 'false'}>
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            className="wm-option"
            disabled={Boolean(pick)}
            data-state={!pick ? 'open' : option.id === answer ? 'right' : option.id === pick ? 'wrong' : 'off'}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => {
              navigator.vibrate?.(option.id === answer ? [12, 40, 18] : 12)
              onPick(option.id)
            }}
          >
            {option.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={option.image} alt="" />
            ) : null}
            <span lang={option.name ? nameLang(option.label) : undefined}>{option.label}</span>
          </button>
        ))}
      </div>
      <p className="slab-copy wm-verdict" role="status">
        {pick ? <><b className="hi">{right ? L.right : L.wrong}</b>{right ? null : <> {L.answer(answerLabel)}</>}</> : null}
      </p>
      <button type="button" className="wm-skip" style={pick ? { visibility: 'hidden' } : undefined} onPointerDown={(event) => event.stopPropagation()} onClick={onSkip}>{L.skip}</button>
    </MomentShell>
  )
}

export type Bar = { name: string, count: number }

export function BarList({ bars, format }: { bars: Bar[], format?: (count: number) => string }) {
  const max = Math.max(1, ...bars.map((bar) => bar.count))
  return (
    <ol className="wm-bars">
      {bars.map((bar) => (
        <li key={bar.name}>
          <span>{bar.name}</span>
          <i><b style={{ width: `${Math.max(3, (bar.count / max) * 100)}%` }} /></i>
          <em>{format ? format(bar.count) : bar.count}</em>
        </li>
      ))}
    </ol>
  )
}

/** Long words get a smaller size instead of a break in the middle. */
export function fitStyle(text: string, max: number, room = 128): CSSProperties {
  const longest = Math.max(...text.split(/\s+/).map((word) => word.length), 1)
  return { fontSize: `calc(${Math.min(max, room / longest).toFixed(2)} * var(--u))` }
}

export function GenreCard({ frame, bars, total, posters }: { frame: MomentFrame, bars: Bar[], total: number, posters: MomentPoster[] }) {
  const L = momentCopy(useOptionalI18n()?.locale ?? 'tr')
  const top = bars[0]
  return (
    <MomentShell frame={frame} theme="pink" title={`${L.genreKicker} ${top.name}`}>
      <p className="slab-kicker">{L.genreKicker}</p>
      <h2 className="slab-h1 wm-big" style={fitStyle(top.name, 24)}><span className="hi">{top.name}</span></h2>
      <p className="slab-copy">{L.genreShare(top.count, Math.round((top.count / Math.max(1, total)) * 100))}</p>
      <MomentPosters posters={posters.slice(0, 6)} />
      <BarList bars={bars.slice(0, 5)} />
    </MomentShell>
  )
}

export type EraFilm = { title: string, year: number, poster: string | null }

export function DecadeBars({ decades, peak }: { decades: { decade: number, count: number }[], peak: number }) {
  const max = Math.max(1, ...decades.map((item) => item.count))
  return (
    <div className="slab-chart wm-decades" aria-hidden="true">
      {decades.map((item) => (
        <div key={item.decade} className={`slab-col${item.decade === peak ? ' peak' : ''}`}>
          <em>{item.count}</em>
          <div className="slab-track"><b style={{ height: `${Math.max(4, Math.round((item.count / max) * 100))}%` }} /></div>
          <span>{item.decade}</span>
        </div>
      ))}
    </div>
  )
}

export function EraCard({ frame, median, wrappedYear, oldest, newest, decades }: { frame: MomentFrame, decades: { decade: number, count: number }[], median: number, wrappedYear: number | null, oldest: EraFilm, newest: EraFilm }) {
  const L = momentCopy(useOptionalI18n()?.locale ?? 'tr')
  return (
    <MomentShell frame={frame} theme="acid" title={`${L.eraKicker} ${median}`}>
      <p className="slab-kicker">{L.eraKicker}</p>
      <p className="slab-huge wm-year">{median}</p>
      <p className="slab-copy">{wrappedYear === median ? L.eraNow(median) : L.eraLine}</p>
      <div className="slab-pair wm-ends">
        {[[L.oldest, oldest] as const, [L.newest, newest] as const].map(([label, film]) => (
          <div key={label}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {film.poster ? <img className="slab-poster" src={film.poster} alt={film.title} /> : null}
            <p className="slab-date">{label} · {film.year}</p>
            <p className="slab-tt">{film.title}</p>
          </div>
        ))}
      </div>
      <DecadeBars decades={decades} peak={Math.floor(median / 10) * 10} />
    </MomentShell>
  )
}

export function PersonaCard({ frame, username, stats, posters }: { frame: MomentFrame, username: string, stats: MomentStats, posters: MomentPoster[] }) {
  const locale = useOptionalI18n()?.locale ?? 'tr'
  const L = momentCopy(locale)
  const id = personaFor(stats)
  const persona = L.personas[id]
  return (
    <MomentShell frame={frame} theme="flame" title={persona.name}>
      <p className="slab-kicker wm-user">{L.personaKicker(username)}</p>
      <h2 className="slab-h1 wm-big" data-persona={id} style={fitStyle(persona.name, 19)}><span className="hi">{persona.name}</span></h2>
      <p className="slab-copy wm-line">{persona.line}</p>
      <MomentPosters posters={posters.slice(0, 4)} columns={2} />
      <p className="slab-kicker">{L.because}</p>
      <div className="slab-row3 wm-facts">
        {personaFacts(id, stats, locale).map((fact) => (
          <div key={fact.label}><b>{fact.value}</b><span>{fact.label}</span></div>
        ))}
      </div>
    </MomentShell>
  )
}
