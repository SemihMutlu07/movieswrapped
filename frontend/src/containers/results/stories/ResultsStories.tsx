'use client'

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useMemo, useRef, useState } from 'react'

import { StoryLanguageSwitch } from '@/components/LanguageSwitcher'
import { useStoryPlayer } from '@/components/wrap-moments/useStoryPlayer'
import { ShareDesignCanvas, type ShareDesignHandle } from '@/components/year/ShareDesignCanvas'
import { useResultsCopy } from '@/containers/results/resultsCopy'
import type { StatsData } from '@/containers/results/sections/types'
import { useOptionalI18n } from '@/i18n/I18nProvider'
import { trackConsentedEvent } from '@/lib/analytics'
import { designLabel, type CanvasDesign } from '@/lib/share-designs'
import { mosaicFilms } from '@/lib/share-designs/draw'
import { downloadBlob, shareImageFile } from '@/lib/story-year/exportShareCard'
import { SHARE_THEME_IDS, shareTheme, type ShareThemeId } from '@/lib/story-year/shareThemes'
import { storyCopy } from '@/lib/story-year/storyCopy'

import { ResultStoryCard } from './ResultStoryCard'
import { resultCards, resultDesignData } from './resultsStory'

import '@/components/story-lab/story-lab.css'
import '@/components/year/year-story.css'

const CARD_MS = 6200
const VERDICT_MS = 2400

/** The ZIP results as full-screen stories. The long page stays one tap away. */
export function ResultsStories({ stats, username, hours, range, window: period, onWindowChange, onShowList }: {
  stats: StatsData
  username: string
  hours: number
  range: string
  window: 'lifetime' | 'year'
  /** Missing when the export has no dated watches in the last 12 months. */
  onWindowChange?: (next: 'lifetime' | 'year') => void
  onShowList: () => void
}) {
  const i18n = useOptionalI18n()
  const locale = i18n?.locale ?? 'en'
  const c = useResultsCopy()
  const copy = storyCopy(locale)
  const reduce = useReducedMotion()
  const cards = useMemo(() => resultCards(stats, username), [stats, username])
  const [pick, setPick] = useState<string | null>(null)
  const { index, go, paused, setPaused, progress, stage, hit } = useStoryPlayer({
    count: cards.length,
    timing: (at) => {
      if (reduce || cards[at] === 'share') return null
      if (cards[at] === 'guess') return pick === null ? null : VERDICT_MS
      return CARD_MS
    },
  })
  const [themeId, setThemeId] = useState<ShareThemeId>('ink')
  const [design, setDesign] = useState<CanvasDesign>('summary')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const canvasRef = useRef<ShareDesignHandle>(null)
  const periodLabel = period === 'year' ? c.last12 : c.allTime
  const data = useMemo(() => resultDesignData(stats, username, Math.round(hours), periodLabel, locale), [stats, username, hours, periodLabel, locale])
  const designs: CanvasDesign[] = ['summary', ...(mosaicFilms(data).length >= 9 ? ['mosaic' as const] : []), ...(data.films.length >= 10 ? ['lineup' as const] : [])]
  const theme = shareTheme(themeId)
  const card = cards[index] ?? 'share'
  const onShare = card === 'share'
  const asking = card === 'guess' && pick === null

  async function save(kind: 'share' | 'download') {
    if (busy || !canvasRef.current) return
    setBusy(true)
    setNote('')
    try {
      const blob = await canvasRef.current.toBlob()
      const filename = `${username || 'movieswrapped'}-${design}.png`
      const result = kind === 'share' ? await shareImageFile(blob, `@${username} · Movies Wrapped`, filename) : (downloadBlob(blob, filename), 'downloaded')
      setNote(result === 'shared' ? copy.shared : copy.downloaded)
      trackConsentedEvent('results_story_shared', { design, theme: themeId, result })
    } catch (error) {
      // Closing the phone's share sheet is a choice, not a failure.
      if (!(error instanceof DOMException && error.name === 'AbortError')) setNote(copy.exportFailed)
    } finally {
      setBusy(false)
    }
  }

  return (
      <div className="year-player results-stories" data-testid="results-stories" data-beat={card} data-paused={paused ? 'true' : 'false'} lang={locale}>
        <div className="year-player-stage" {...(onShare ? {} : stage)}>
          {!onShare ? (
            <div className="year-chrome" onPointerDown={(event) => event.stopPropagation()} onPointerUp={(event) => event.stopPropagation()}>
              <StoryLanguageSwitch />
              <button type="button" className="year-pause" aria-pressed={paused} aria-label={paused ? copy.play : copy.pause} onClick={() => setPaused((value) => !value)}>
                {paused ? '▶' : '❚❚'}
              </button>
              <button type="button" className="results-list-link" onClick={onShowList}>{c.seeList}</button>
            </div>
          ) : null}
          <div className="year-bars" aria-hidden="true">
            {cards.map((id, bar) => <i key={id}><b style={{ width: bar < index ? '100%' : bar === index ? `${Math.round((onShare ? 1 : progress) * 100)}%` : '0%' }} /></i>)}
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={card}
              className="year-player-slide"
              initial={reduce ? { opacity: 0 } : { opacity: 0, x: 36 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, x: -28 }}
              transition={{ duration: reduce ? 0.01 : 0.32, ease: [0.22, 1, 0.36, 1] }}
            >
              {card === 'share' ? (
                <ShareDesignCanvas ref={canvasRef} design={design} data={data} theme={theme} locale={locale} label={`@${username} · ${periodLabel}`} />
              ) : (
                <ResultStoryCard
                  card={card}
                  stats={stats}
                  username={username}
                  hours={Math.round(hours)}
                  days={Math.round(hours / 24)}
                  range={range}
                  frame={{ id: `sonuc-${card}`, label: 'movieswrapped.com', step: index, steps: cards.length, motion: !paused && !reduce }}
                  pick={pick}
                  onPick={setPick}
                  onSkip={() => go(index + 1)}
                />
              )}
            </motion.div>
          </AnimatePresence>
          {!onShare && !asking ? (
            <>
              <button type="button" className="year-hit year-hit-back" aria-label={copy.previous} {...hit(-1)} />
              <button type="button" className="year-hit year-hit-next" aria-label={copy.next} {...hit(1)} />
            </>
          ) : null}
        </div>
        {onShare ? (
          <div className="year-share-ui">
            <div className="year-share-designs" role="group" aria-label={copy.designs}>
              {designs.map((id) => (
                <button key={id} type="button" aria-pressed={id === design} onClick={() => setDesign(id)}>{designLabel(id === 'summary' ? 'card' : id, locale)}</button>
              ))}
            </div>
            <div className="year-share-themes" role="listbox" aria-label={copy.themes}>
              {SHARE_THEME_IDS.map((id) => (
                <button key={id} type="button" role="option" aria-selected={id === themeId} aria-label={shareTheme(id).label} style={{ background: shareTheme(id).bg }} onClick={() => setThemeId(id)} />
              ))}
            </div>
            <button type="button" className="year-share-go" onClick={() => { void save('share') }} disabled={busy}>{busy ? copy.shareImageBusy : copy.shareImage}</button>
            <div className="year-share-secondary">
              <button type="button" className="year-share-go ghost" onClick={() => { void save('download') }} disabled={busy}>{copy.downloadPng}</button>
              <button type="button" className="year-share-go ghost" onClick={onShowList}>{c.seeEverything}</button>
            </div>
            <div className="results-story-again">
              <button type="button" onClick={() => { setPick(null); go(0) }}>{c.watchAgain}</button>
              {onWindowChange ? (
                <button type="button" onClick={() => { onWindowChange(period === 'year' ? 'lifetime' : 'year'); setPick(null); go(0) }}>{period === 'year' ? c.watchAllTime : c.watchLast12}</button>
              ) : null}
            </div>
            {note ? <p className="year-share-note" role="status">{note}</p> : null}
          </div>
        ) : null}
      </div>
  )
}
