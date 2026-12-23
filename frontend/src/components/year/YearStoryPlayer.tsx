'use client'

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'

import { StoryLanguageSwitch } from '@/components/LanguageSwitcher'
import { StoryCard } from '@/components/story-lab/StoryCard'
import { FilmTwinCard } from '@/components/year/FilmTwinCard'
import { useOptionalI18n } from '@/i18n/I18nProvider'
import { storyCopy } from '@/lib/story-year/storyCopy'
import { approvedSide, type CardId } from '@/lib/story-lab/variant'
import { FILM_TWIN_CARD_ID } from '@/lib/story-year/filmTwin'
import { isMoment, type MomentId } from '@/lib/story-year/yearMoments'
import type { WrappedStory } from '@/lib/story-year/fromYearPayload'
import { SHARE_THEME_IDS, shareTheme, type ShareThemeId } from '@/lib/story-year/shareThemes'
import { availableDesigns, designDataFromStory, designLabel, SHARE_DESIGN_IDS, type ShareDesignId } from '@/lib/share-designs'
import { downloadBlob, exportSharePng, shareImageFile } from '@/lib/story-year/exportShareCard'

import { ShareDesignCanvas, type ShareDesignHandle } from './ShareDesignCanvas'
import { YearMomentCard } from './YearMomentCard'
import { YearShareCard } from './YearShareCard'

const BEAT_MS = 5600
/** Long enough to read the verdict, short enough to run into the reveal. */
const VERDICT_MS = 2400

type Beat = CardId | MomentId | typeof FILM_TWIN_CARD_ID | 'share'

export function YearStoryPlayer({
  story,
  cards,
  onShareLink,
  initialBeat = null,
  initialTheme = null,
}: {
  story: WrappedStory
  cards: Array<CardId | MomentId | typeof FILM_TWIN_CARD_ID>
  onShareLink?: () => void
  initialBeat?: Beat | null
  initialTheme?: ShareThemeId | null
}) {
  const beats: Beat[] = [...cards.filter((card) => card !== '12-paylas'), 'share']
  const start = initialBeat && beats.includes(initialBeat) ? beats.indexOf(initialBeat) : 0
  const reduce = useReducedMotion()
  const locale = useOptionalI18n()?.locale ?? 'tr'
  const copy = storyCopy(locale)
  const [index, setIndex] = useState(start)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const theme = params.get('theme')
    const requested = params.get('beat')
    const wanted = SHARE_DESIGN_IDS.find((id) => id === params.get('design'))
    if (wanted && designs.includes(wanted)) setDesign(wanted)
    if (theme && (SHARE_THEME_IDS as readonly string[]).includes(theme)) setThemeId(theme as ShareThemeId)
    if (requested && beats.includes(requested as Beat)) setIndex(beats.indexOf(requested as Beat))
    // The address bar chooses the opening beat once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const [paused, setPaused] = useState(false)
  const [progress, setProgress] = useState(0)
  const [themeId, setThemeId] = useState<ShareThemeId>(initialTheme ?? 'ink')
  const [exporting, setExporting] = useState(false)
  const [exportNote, setExportNote] = useState('')
  const exportRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<ShareDesignHandle>(null)
  const [design, setDesign] = useState<ShareDesignId>('card')
  const designData = useMemo(() => designDataFromStory(story), [story])
  const designs = useMemo(() => availableDesigns(designData), [designData])
  const [pick, setPick] = useState<string | null>(null)
  /** How far into the beat we are, so letting go of a hold carries on instead of starting over. */
  const elapsedRef = useRef(0)
  const holdRef = useRef<{ x: number, y: number, at: number, held: boolean } | null>(null)

  const beat = beats[index] ?? 'share'
  const onShare = beat === 'share'
  const asking = beat === '18-tahmin' && pick === null
  const beatMs = beat === '18-tahmin' ? VERDICT_MS : BEAT_MS

  const go = useCallback((next: number) => {
    setIndex(Math.max(0, Math.min(beats.length - 1, next)))
    setProgress(0)
  }, [beats.length])

  useEffect(() => { elapsedRef.current = 0 }, [beat])

  useEffect(() => {
    if (paused || onShare || reduce || asking) return
    let frame = 0
    const started = performance.now() - elapsedRef.current
    const tick = (now: number) => {
      elapsedRef.current = now - started
      const t = Math.min(1, elapsedRef.current / beatMs)
      setProgress(t)
      if (t >= 1) {
        setIndex((current) => Math.min(beats.length - 1, current + 1))
        setProgress(0)
        return
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [asking, beat, beatMs, beats.length, onShare, paused, reduce])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'ArrowRight') go(index + 1)
      if (event.key === 'ArrowLeft') go(index - 1)
      if (event.key === ' ') {
        event.preventDefault()
        setPaused((value) => !value)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, index])

  function pointerDown(event: ReactPointerEvent) {
    if (onShare) return
    holdRef.current = { x: event.clientX, y: event.clientY, at: performance.now(), held: false }
    window.setTimeout(() => {
      const hold = holdRef.current
      if (hold && performance.now() - hold.at >= 220) {
        hold.held = true
        setPaused(true)
      }
    }, 220)
  }

  function pointerUp(event: ReactPointerEvent) {
    const hold = holdRef.current
    holdRef.current = null
    if (!hold || onShare || (event.target as HTMLElement).closest('button, a')) return
    if (hold.held) {
      setPaused(false)
      return
    }
    const dx = event.clientX - hold.x
    if (Math.abs(dx) > 48) {
      go(index + (dx < 0 ? 1 : -1))
      return
    }
    const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect()
    go(index + (event.clientX - bounds.left < bounds.width * 0.32 ? -1 : 1))
  }

  async function exportCard(kind: 'image' | 'download') {
    const node = exportRef.current?.querySelector('[data-share-card="true"]')
    if (exporting) return
    setExporting(true)
    setExportNote('')
    try {
      if (design === 'card' && !(node instanceof HTMLElement)) throw new Error('Share card is missing')
      const blob = design !== 'card' && canvasRef.current ? await canvasRef.current.toBlob() : await exportSharePng(node as HTMLElement)
      const filename = `${story.username}-${story.year}-${design === 'card' ? themeId : `${design}-${themeId}`}.png`
      if (kind === 'image') {
        const result = await shareImageFile(blob, `@${story.username} · ${story.year}`, filename)
        setExportNote(result === 'shared' ? copy.shared : copy.downloaded)
      } else {
        downloadBlob(blob, filename)
        setExportNote(copy.downloaded)
      }
    } catch {
      setExportNote(copy.exportFailed)
    } finally {
      setExporting(false)
    }
  }

  const theme = shareTheme(themeId)

  return (
    <div
      className="year-player"
      data-testid="year-story"
      data-status={story.status}
      data-player="true"
      data-beat={beat}
      data-paused={paused ? 'true' : 'false'}
      lang={locale}
    >
      <div
        className="year-player-stage"
        onPointerDown={pointerDown}
        onPointerUp={pointerUp}
        onPointerCancel={() => { holdRef.current = null; setPaused(false) }}
      >
        {beat !== 'share' ? (
          <div
            className="year-chrome"
            onPointerDown={(event) => event.stopPropagation()}
            onPointerUp={(event) => event.stopPropagation()}
          >
            <StoryLanguageSwitch />
            <button
              type="button"
              className="year-pause"
              aria-pressed={paused}
              aria-label={paused ? copy.play : copy.pause}
              onClick={() => setPaused((value) => !value)}
            >
              {paused ? '▶' : '❚❚'}
            </button>
          </div>
        ) : null}
        <div className="year-bars" aria-hidden="true">
          {beats.map((id, bar) => (
            <i key={id}>
              <b style={{ width: bar < index ? '100%' : bar === index ? `${Math.round((onShare ? 1 : progress) * 100)}%` : '0%' }} />
            </i>
          ))}
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={beat}
            className="year-player-slide"
            initial={reduce ? { opacity: 0 } : { opacity: 0, x: 36 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, x: -28 }}
            transition={{ duration: reduce ? 0.01 : 0.38, ease: [0.22, 1, 0.36, 1] }}
          >
            {beat === 'share' && design !== 'card' ? (
              <ShareDesignCanvas ref={canvasRef} design={design} data={designData} theme={theme} locale={locale} label={`@${story.username} · ${story.year} · ${designLabel(design, locale)}`} />
            ) : beat === 'share' ? <YearShareCard story={story} theme={theme} /> : beat === FILM_TWIN_CARD_ID && story.filmTwin ? (
              <FilmTwinCard story={story} twin={story.filmTwin} step={index} steps={beats.length} />
            ) : isMoment(beat) ? (
              <YearMomentCard
                story={story}
                card={beat}
                step={index}
                steps={beats.length}
                motion={!paused && !reduce}
                pick={pick}
                onPick={setPick}
                onSkip={() => go(index + 1)}
              />
            ) : beat !== FILM_TWIN_CARD_ID ? (
              <StoryCard
                story={story}
                card={beat}
                side={{ ...approvedSide(beat), motion: reduce ? 'off' : 'soft' }}
                frame="story"
                play={!paused && !reduce}
                step={index}
                steps={beats.length}
              />
            ) : null}
          </motion.div>
        </AnimatePresence>
        {beat !== 'share' && !asking ? (
          <>
            <button type="button" className="year-hit year-hit-back" aria-label="Previous story" onPointerDown={(event) => event.stopPropagation()} onClick={() => go(index - 1)} />
            <button type="button" className="year-hit year-hit-next" aria-label="Next story" onPointerDown={(event) => event.stopPropagation()} onClick={() => go(index + 1)} />
          </>
        ) : null}
      </div>
      {onShare ? (
        <div className="year-share-ui">
          <div className="year-share-tools">
            <StoryLanguageSwitch />
          </div>
          {designs.length > 1 ? (
            <div className="year-share-designs" role="group" aria-label={copy.designs}>
              {designs.map((id) => (
                <button key={id} type="button" aria-pressed={id === design} onClick={() => setDesign(id)}>{designLabel(id, locale)}</button>
              ))}
            </div>
          ) : null}
          <div className="year-share-themes" role="listbox" aria-label={copy.themes}>
            {SHARE_THEME_IDS.map((id) => (
              <button
                key={id}
                type="button"
                role="option"
                aria-selected={id === themeId}
                aria-label={shareTheme(id).label}
                data-theme={id}
                style={{ background: shareTheme(id).bg, color: shareTheme(id).fg }}
                onClick={() => setThemeId(id)}
              />
            ))}
          </div>
          <button type="button" className="year-share-go" onClick={() => { void exportCard('image') }} disabled={exporting}>
            {exporting ? copy.shareImageBusy : copy.shareImage}
          </button>
          <div className="year-share-secondary">
            <button type="button" className="year-share-go ghost" onClick={() => { void exportCard('download') }} disabled={exporting}>
              {copy.downloadPng}
            </button>
            <button type="button" className="year-share-go ghost" onClick={onShareLink}>
              {copy.shareLink}
            </button>
          </div>
          {exportNote ? <p className="year-share-note">{exportNote}</p> : null}
        </div>
      ) : null}
      <div className="year-share-export" ref={exportRef} aria-hidden="true">
        <YearShareCard story={story} theme={theme} mode="export" />
      </div>
    </div>
  )
}
