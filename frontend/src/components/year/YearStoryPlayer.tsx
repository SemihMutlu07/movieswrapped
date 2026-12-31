'use client'

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { StoryCard } from '@/components/story-lab/StoryCard'
import { useStoryPlayer } from '@/components/wrap-moments/useStoryPlayer'
import { designDataFromStory } from '@/lib/share-designs'
import { approvedSide } from '@/lib/story-lab/variant'
import { downloadBlob, exportSharePng, shareImageFile } from '@/lib/story-year/exportShareCard'
import type { WrappedStory } from '@/lib/story-year/fromYearPayload'
import { wrapCopy } from '@/lib/wrap/copy'
import { deviceWrapLocale, type WrapLocale } from '@/lib/wrap/locale'
import { wrapPlan, type WrapCardId } from '@/lib/wrap/plan'
import { ELAPSED_BEATS, warmBeatAssets } from '@/lib/wrap/preload'
import { waitForPersonPhotos } from '@/lib/wrap/people'
import { SHARE_COLORS, isCanvasShareDesign, shareDesigns, type ShareColor, type ShareDesign } from '@/lib/wrap/share'
import { topActors, topDirectors } from '@/lib/wrap/yearStats'
import { wrapTitles } from '@/lib/wrap/titles'

import { ShareDesignCanvas, type ShareDesignHandle } from './ShareDesignCanvas'
import { FILM_COUNT_VARIANT } from './wrap/filmCount'
import { Orbs } from './wrap/Orbs'
import { WrapCardView } from './wrap/WrapCards'
import { YearShareCard } from './wrap/YearShareCard'

import './wrap/wrap-story.css'

type Beat = WrapCardId | 'share'

/** How long a card stays up before the story moves on. */
const BEAT_MS: Partial<Record<WrapCardId, number>> = {
  '01-intro': 5400,
  '22-yuzde': 6600,
  '02-toplam': 7250,
  '29-kulup': 9000,
  '23-saat': 5600,
  '24-tek': 6600,
  '04-tam-puan': 7200,
  '32-karar': 6600,
  '08-oyuncu': 7000,
  '26-yonetmen': 7000,
  '27-sevdigin': 6600,
  '28-sevmedigin': 6600,
  '20-donem': 6800,
  '25-ortak': 6800,
  '03-ilk-son': 8600,
  '13-seri': 8200,
  '30-gunler': 9000,
  '05-ritim': 6600,
  '14-en-uzun': 6000,
  '15-kalpler': 6000,
  '19-tur': 6600,
  '06-incelemeler': 6600,
  '07-cumlen': 7600,
  '09-zendaya': 6600,
  '17-ikiz': 7600,
  '21-karakter': 12500,
}

/** Long enough to read the verdict, short enough to run into the reveal. */
const VERDICT_MS = 2400

/** Cards with something to press or drag: the tap zones stay under it. */
const TOUCH_BEATS: Beat[] = ['29-kulup', '03-ilk-son', '30-gunler']

function beatLength(beat: WrapCardId, story: WrappedStory): number {
  if (beat === '02-toplam' && story.stats.uniqueFilms < 8) return 5800
  if (beat === '08-oyuncu' || beat === '26-yonetmen') {
    const count = beat === '08-oyuncu' ? story.actor?.films.length ?? 0 : story.directors[0]?.films.length ?? 0
    return count <= 5 ? 6400 : 7200
  }
  return BEAT_MS[beat] ?? 6200
}

export function YearStoryPlayer({
  story,
  onShareLink,
  initialBeat = null,
}: {
  story: WrappedStory
  onShareLink?: () => void
  initialBeat?: Beat | null
}) {
  const plan = useMemo(() => wrapPlan(story), [story])
  const beats: Beat[] = useMemo(
    () => [...plan.filter((item) => item.id !== '00-durum' && item.id !== '12-paylas').map((item) => item.id), 'share'],
    [plan],
  )
  const [locale] = useState<WrapLocale>(() => deviceWrapLocale())
  const copy = useMemo(() => wrapCopy(locale), [locale])
  const start = initialBeat && beats.includes(initialBeat) ? beats.indexOf(initialBeat) : 0
  const reduce = useReducedMotion()
  const [pick, setPick] = useState<string | null>(null)
  /** The card the person is playing with. Its clock stops until they move on. */
  const [held, setHeld] = useState<Beat | null>(null)
  const designs = useMemo(() => shareDesigns(story), [story])
  const [design, setDesign] = useState<ShareDesign>(() => designs[0] ?? 'badge')
  const [color, setColor] = useState<ShareColor>('night')
  const titles = wrapTitles(locale)
  const timing = (at: number) => {
    const id = beats[at]
    if (id === 'share' || id === held) return null
    if (id === '18-tahmin') return pick === null ? null : VERDICT_MS
    return beatLength(id, story)
  }
  const { index, setIndex, go, paused, setPaused, stopped, progress, stage, hit } = useStoryPlayer({ count: beats.length, start, timing })
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const requested = params.get('beat')
    if (requested && beats.includes(requested as Beat)) setIndex(beats.indexOf(requested as Beat))
    // The address bar chooses the opening beat once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // A new card always starts fresh: playing, and with its clock running.
  useEffect(() => {
    setHeld(null)
    setPaused(false)
  }, [index, setPaused])
  useEffect(() => {
    if (!designs.includes(design)) setDesign(designs[0] ?? 'badge')
  }, [designs, design])
  const [exporting, setExporting] = useState(false)
  const [exportNote, setExportNote] = useState('')
  const [readyLook, setReadyLook] = useState('')
  const exportRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<ShareDesignHandle>(null)
  const designData = useMemo(() => designDataFromStory(story), [story])
  const canvasTheme = useMemo(() => {
    const theme = SHARE_COLORS[color]
    return { id: color, bg: theme.ground, fg: theme.ink, hi: theme.hi, tag: theme.tag, tagInk: theme.tagInk }
  }, [color])
  const canvasLocale = locale === 'tr' ? 'tr' : 'en'

  const beat = beats[index] ?? 'share'
  const onShare = beat === 'share'
  /** Warm posters and TMDB portraits for the current and next two beats so transitions never flash blank. */
  useEffect(() => {
    warmBeatAssets(story, beats, index)
  }, [story, beats, index])
  /** What the share card looks like now: a note about another look is stale. */
  const look = `${onShare}|${design}|${color}`
  const lookRef = useRef(look)
  lookRef.current = look
  useEffect(() => setExportNote(''), [look])
  const canvasLook = `${design}|${color}|${canvasLocale}`
  const onCanvasReady = useCallback((ready: boolean) => { if (ready) setReadyLook(canvasLook) }, [canvasLook])
  const shareReady = !isCanvasShareDesign(design) || readyLook === canvasLook
  const asking = beat === '18-tahmin' && pick === null
  const length = timing(index)
  const rawElapsed = onShare || length == null ? 1_000_000 : progress * length
  const elapsed = ELAPSED_BEATS.has(beat) ? rawElapsed : 0
  const handleSkip = useCallback(() => go(index + 1), [go, index])
  const handleHold = useCallback(() => setHeld(beat), [beat])

  function playAgain() {
    setPick(null)
    setExportNote('')
    go(0)
  }

  async function exportCard(kind: 'image' | 'download') {
    const node = exportRef.current?.querySelector('[data-share-card="true"]')
    if (exporting || !shareReady) return
    setExporting(true)
    setExportNote('')
    const tapped = lookRef.current
    const note = (text: string) => {
      if (lookRef.current === tapped) setExportNote(text)
    }
    try {
      let blob: Blob
      let missing = 0
      if (isCanvasShareDesign(design)) {
        if (!canvasRef.current) throw new Error('Share canvas is missing')
        blob = await canvasRef.current.toBlob()
      } else {
        if (!(node instanceof HTMLElement)) throw new Error('Share card is missing')
        if (design === 'picks' || design === 'credits') {
          await waitForPersonPhotos([
            ...topActors(story, 5).map((person) => ({ name: person.name, role: 'actor' as const })),
            ...topDirectors(story, 5).map((person) => ({ name: person.name, role: 'director' as const })),
          ])
          // Let React commit the resolved portraits into the hidden export card before cloning it.
          await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
        }
        const exported = await exportSharePng(node)
        blob = exported.blob
        missing = exported.missing
      }
      const filename = `movieswrapped-${story.year}-${design}.png`
      let result: 'shared' | 'downloaded' | 'cancelled' = 'downloaded'
      if (kind === 'image') result = await shareImageFile(blob, `Movies Wrapped ${story.year}`, filename)
      else downloadBlob(blob, filename)
      if (result === 'cancelled') return
      // A saved file with a hole in it is worth saying even if the look has changed since.
      if (missing > 0) setExportNote(titles.share.posterMissing)
      else note(result === 'shared' ? copy.ui.shared : copy.ui.downloaded)
    } catch {
      note(copy.ui.exportFailed)
    } finally {
      setExporting(false)
    }
  }

  return (
    <div
      className="year-player"
      data-testid="year-story"
      data-status={story.status}
      data-player="true"
      data-beat={beat}
      data-paused={stopped ? 'true' : 'false'}
      data-touch={TOUCH_BEATS.includes(beat) ? 'true' : undefined}
      data-locale={locale}
      lang={locale}
    >
      <div className="year-player-stage" {...(onShare ? {} : stage)}>
        <Orbs card={beat === 'share' ? '12-paylas' : beat} live />
        {beat !== 'share' && !asking ? (
          <div
            className="year-chrome"
            onPointerDown={(event) => event.stopPropagation()}
            onPointerUp={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="year-pause"
              aria-pressed={paused}
              aria-label={paused ? copy.ui.play : copy.ui.pause}
              onClick={() => setPaused((value) => !value)}
            >
              {paused ? '▶' : '❚❚'}
            </button>
          </div>
        ) : null}
        <div className="year-bars" aria-hidden="true">
          {beats.map((id, bar) => {
            const fill = bar < index ? 1 : bar === index ? (onShare ? 1 : progress) : 0
            return (
              <i key={id}>
                <b style={{ transform: `scaleX(${fill.toFixed(4)})` }} />
              </i>
            )
          })}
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
            {onShare ? (
              <div className="wr-frame">
                {isCanvasShareDesign(design) ? (
                  <ShareDesignCanvas
                    ref={canvasRef}
                    design={design}
                    data={designData}
                    theme={canvasTheme}
                    locale={canvasLocale}
                    label={`${story.year} ${titles.share.designs[design]}`}
                    onReady={onCanvasReady}
                    look="wrap"
                    key={canvasLook}
                  />
                ) : (
                  <YearShareCard story={story} design={design} color={color} />
                )}
              </div>
            ) : beat === '02-toplam' && FILM_COUNT_VARIANT === 'live' ? (
              <StoryCard
                story={story}
                card="02-toplam"
                side={{ ...approvedSide('02-toplam'), motion: reduce ? 'off' : 'soft' }}
                frame="story"
                play={!stopped && !reduce}
                step={index}
                steps={beats.length}
              />
            ) : (
              <div className="wr-frame">
                <WrapCardView
                  story={story}
                  card={beat}
                  copy={copy}
                  locale={locale}
                  elapsed={elapsed}
                  motion={!reduce}
                  pick={pick}
                  onPick={setPick}
                  onSkip={handleSkip}
                  onHold={handleHold}
                />
              </div>
            )}
          </motion.div>
        </AnimatePresence>
        {beat !== 'share' && !asking ? (
          <>
            <button type="button" className="year-hit year-hit-back" aria-label={copy.ui.previous} {...hit(-1)} />
            <button type="button" className="year-hit year-hit-next" aria-label={copy.ui.next} {...hit(1)} />
          </>
        ) : null}
      </div>
      {onShare ? (
        <div className="year-share-ui">
          {designs.length > 1 ? (
            <div className="year-share-tabs" role="group" aria-label={titles.share.design}>
              {designs.map((id) => (
                <button key={id} type="button" aria-pressed={id === design} onClick={() => setDesign(id)}>{titles.share.designs[id]}</button>
              ))}
            </div>
          ) : null}
          <div className="year-share-colors">
            <div role="group" aria-label={titles.share.color}>
              {(Object.keys(SHARE_COLORS) as ShareColor[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-label={titles.share.colors[id]}
                  aria-pressed={id === color}
                  style={{ ['--c' as string]: SHARE_COLORS[id].ground }}
                  onClick={() => setColor(id)}
                />
              ))}
            </div>
            <button type="button" className="year-share-swap" onClick={playAgain}>{titles.share.again}</button>
          </div>
          <div className="year-share-primary">
            <button type="button" className="year-share-go" onClick={() => { void exportCard('image') }} disabled={exporting || !shareReady}>
              {exporting || !shareReady ? copy.ui.shareImageBusy : copy.ui.shareImage}
            </button>
          </div>
          <div className="year-share-secondary">
            <button type="button" className="year-share-go ghost" onClick={() => { void exportCard('download') }} disabled={exporting || !shareReady}>
              {exporting || !shareReady ? copy.ui.shareImageBusy : copy.ui.downloadPng}
            </button>
            <button type="button" className="year-share-go ghost" onClick={onShareLink}>
              {copy.ui.shareLink}
            </button>
          </div>
          {exportNote ? <p className="year-share-note" role="status">{exportNote}</p> : null}
        </div>
      ) : null}
      <div className="year-share-export" ref={exportRef} aria-hidden="true">
        {onShare && !isCanvasShareDesign(design) ? <YearShareCard story={story} mode="export" design={design} color={color} /> : null}
      </div>
    </div>
  )
}
