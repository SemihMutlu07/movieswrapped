'use client'

import { useMemo, useState } from 'react'

import { ShareDesignCanvas } from '@/components/year/ShareDesignCanvas'
import { YearShareCard } from '@/components/year/wrap/YearShareCard'
import { designDataFromStory } from '@/lib/share-designs'
import type { WrappedStory } from '@/lib/story-year/fromYearPayload'
import { SHARE_COLORS, isCanvasShareDesign, shareDesigns, type ShareColor } from '@/lib/wrap/share'
import { wrapTitles } from '@/lib/wrap/titles'

export function ShareLab({
  stories,
  onOpenFullShare,
}: {
  stories: { kisa: WrappedStory, semih: WrappedStory, makine: WrappedStory }
  onOpenFullShare: (accountId: 'kisa' | 'semih' | 'makine') => void
}) {
  const [account, setAccount] = useState<'kisa' | 'semih' | 'makine'>('semih')
  const [color, setColor] = useState<ShareColor>('night')

  const story = stories[account]
  const designs = useMemo(() => shareDesigns(story), [story])
  const designData = useMemo(() => designDataFromStory(story), [story])
  const titles = wrapTitles('en')
  const theme = SHARE_COLORS[color]
  const canvasTheme = useMemo(
    () => ({ id: color, bg: theme.ground, fg: theme.ink, hi: theme.hi }),
    [color, theme],
  )

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#141821]/95 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1.5">
            {([
              ['kisa', '@kisa_gece (18)'],
              ['semih', '@semihmutsuz (124)'],
              ['makine', '@sinema_makinesi (320)'],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setAccount(id)}
                className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                  account === id ? 'bg-white text-black' : 'bg-white/10 text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            {(Object.keys(SHARE_COLORS) as ShareColor[]).map((cid) => (
              <button
                key={cid}
                type="button"
                aria-label={cid}
                onClick={() => setColor(cid)}
                className={`h-6 w-6 rounded-full border transition ${
                  color === cid ? 'scale-110 border-white ring-2 ring-white/50' : 'border-white/30'
                }`}
                style={{ backgroundColor: SHARE_COLORS[cid].ground }}
              />
            ))}
          </div>
        </div>
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={() => onOpenFullShare(account)}
            className="rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-xs font-bold text-white active:scale-95"
          >
            Tam Ekran Paylaşım →
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-white/10 bg-[#141821]/95 p-4 sm:p-5">
        <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-sky-300">
          Canlıdaki {designs.length} Share Card
        </span>
        <h2 className="mt-0.5 text-lg font-extrabold text-white">Tüm Tasarımları Yan Yana Kıyasla</h2>

        <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2">
          {designs.map((design) => (
            <div key={`${account}-${design}`} className="flex flex-col items-center gap-2">
              <div className="flex w-full max-w-[300px] items-center justify-between px-1">
                <span className="font-mono text-xs font-bold uppercase text-white">
                  {titles.share.designs[design]}
                </span>
                <span className="font-mono text-[10px] text-slate-400">
                  {isCanvasShareDesign(design) ? 'Canvas' : 'Card'}
                </span>
              </div>
              <div
                className="relative aspect-[9/16] w-full max-w-[300px] overflow-hidden rounded-2xl border border-white/15 bg-[#14181c] shadow-xl"
                style={{ containerType: 'size' }}
              >
                {isCanvasShareDesign(design) ? (
                  <ShareDesignCanvas
                    design={design}
                    data={designData}
                    theme={canvasTheme}
                    locale="en"
                    label={`${story.year} ${titles.share.designs[design]}`}
                  />
                ) : (
                  <YearShareCard story={story} design={design} color={color} />
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
