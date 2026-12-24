'use client'

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'

import { StoryCard } from '@/components/story-lab/StoryCard'
import { useStoryPlayer } from '@/components/wrap-moments/useStoryPlayer'
import { approvedSide } from '@/lib/story-lab/variant'
import { downloadBlob, exportSharePng, shareImageFile } from '@/lib/story-year/exportShareCard'
import type { WrappedStory } from '@/lib/story-year/fromYearPayload'
import { wrapCopy } from '@/lib/wrap/copy'
import { deviceWrapLocale, type WrapLocale } from '@/lib/wrap/locale'
import { wrapPlan, type WrapCardId } from '@/lib/wrap/plan'

import { FILM_COUNT_VARIANT } from './wrap/filmCount'
import { WrapCardView } from './wrap/WrapCards'
import { YearShareCard } from './wrap/YearShareCard'

import './wrap/wrap-story.css'

type Beat = WrapCardId | 'share'

/** How long a card stays up before the story moves on. */
const BEAT_MS: Partial<Record<WrapCardId, number>> = {
  '01-intro': 5400,
  '22-yuzde': 6600,
  '02-toplam': 7250,
  '23-saat': 5600,
  '24-tek': 6600,
  '04-tam-puan': 7200,
  '08-oyuncu': 7000,
  '26-yonetmen': 7000,
  '27-sevdigin': 6600,
  '28-sevmedigin': 6600,
  '20-donem': 6800,
  '25-ortak': 6800,
  '03-ilk-son': 8600,
  '13-seri': 6200,
  '05-ritim': 6600,
  '14-en-uzun': 6000,
  '15-kalpler': 6000,
  '19-tur': 6600,
  '06-incelemeler': 6600,
  '07-cumlen': 7600,
  '09-zendaya': 6600,
  '17-ikiz': 7600,
  '21-karakter': 7000,
}

/** Long enough to read the verdict, short enough to run into the reveal. */
const VERDICT_MS = 2400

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
  const plan = wrapPlan(story)
  const beats: Beat[] = useMemo(
    () => [...plan.filter((item) => item.id !== '00-durum' && item.id !== '12-paylas').map((item) => item.id), 'share'],
    [plan],
  )
  const [locale] = useState<WrapLocale>(() => deviceWrapLocale())
  const copy = useMemo(() => wrapCopy(locale), [locale])
  const start = initialBeat && beats.includes(initialBeat) ? beats.indexOf(initialBeat) : 0
  const reduce = useReducedMotion()
  const [pick, setPick] = useState<string | null>(null)
  const timing = (at: number) => {
    const id = beats[at]
    if (id === 'share') return null
    if (id === '18-tahmin') return pick === null ? null : VERDICT_MS
    return beatLength(id, story)
  }
  const { index, setIndex, go, paused, setPaused, progress, stage, hit } = useStoryPlayer({ count: beats.length, start, timing })
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const requested = params.get('beat')
    if (requested && beats.includes(requested as Beat)) setIndex(beats.indexOf(requested as Beat))
    // The address bar chooses the opening beat once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const [exporting, setExporting] = useState(false)
  const [exportNote, setExportNote] = useState('')
  const exportRef = useRef<HTMLDivElement>(null)

  const beat = beats[index] ?? 'share'
  const onShare = beat === 'share'
  const asking = beat === '18-tahmin' && pick === null
  const length = timing(index)
  const elapsed = onShare || length == null ? 1_000_000 : progress * length

  async function exportCard(kind: 'image' | 'download') {
    const node = exportRef.current?.querySelector('[data-share-card="true"]')
    if (exporting) return
    setExporting(true)
    setExportNote('')
    try {
      if (!(node instanceof HTMLElement)) throw new Error('Share card is missing')
      const blob = await exportSharePng(node)
      const filename = `${story.username}-${story.year}.png`
      if (kind === 'image') {
        const result = await shareImageFile(blob, `@${story.username} · ${story.year}`, filename)
        setExportNote(result === 'shared' ? copy.ui.shared : copy.ui.downloaded)
      } else {
        downloadBlob(blob, filename)
        setExportNote(copy.ui.downloaded)
      }
    } catch {
      setExportNote(copy.ui.exportFailed)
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
      data-paused={paused ? 'true' : 'false'}
      data-locale={locale}
      lang={locale}
    >
      <div className="year-player-stage" {...(onShare ? {} : stage)}>
        {beat !== 'share' ? (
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
            {onShare ? (
              <div className="wr-frame">
                <YearShareCard story={story} />
              </div>
            ) : beat === '02-toplam' && FILM_COUNT_VARIANT === 'live' ? (
              <StoryCard
                story={story}
                card="02-toplam"
                side={{ ...approvedSide('02-toplam'), motion: reduce ? 'off' : 'soft' }}
                frame="story"
                play={!paused && !reduce}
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
                  onSkip={() => go(index + 1)}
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
          <button type="button" className="year-share-go" onClick={() => { void exportCard('image') }} disabled={exporting}>
            {exporting ? copy.ui.shareImageBusy : copy.ui.shareImage}
          </button>
          <div className="year-share-secondary">
            <button type="button" className="year-share-go ghost" onClick={() => { void exportCard('download') }} disabled={exporting}>
              {copy.ui.downloadPng}
            </button>
            <button type="button" className="year-share-go ghost" onClick={onShareLink}>
              {copy.ui.shareLink}
            </button>
          </div>
          {exportNote ? <p className="year-share-note">{exportNote}</p> : null}
        </div>
      ) : null}
      <div className="year-share-export" ref={exportRef} aria-hidden="true">
        <YearShareCard story={story} mode="export" />
      </div>
    </div>
  )
}
