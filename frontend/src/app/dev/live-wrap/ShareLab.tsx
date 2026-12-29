'use client'

import { useMemo, useRef, useState } from 'react'

import { ShareDesignCanvas } from '@/components/year/ShareDesignCanvas'
import { YearShareCard } from '@/components/year/wrap/YearShareCard'
import { designDataFromStory } from '@/lib/share-designs'
import { filmImageSrc } from '@/lib/story-lab/buildYearStory'
import { downloadBlob, exportSharePng } from '@/lib/story-year/exportShareCard'
import type { WrappedStory } from '@/lib/story-year/fromYearPayload'
import { SHARE_COLORS, isCanvasShareDesign, shareDesigns, type ShareColor } from '@/lib/wrap/share'
import { wrapTitles } from '@/lib/wrap/titles'

type ExpLayout = 'ticket' | 'strip' | 'badge-hero'
type BadgeId = 'futurist' | 'cinema' | 'marathon' | 'noone' | 'sinefil'

const BADGES: Record<BadgeId, { label: string, sub: string, accent: string }> = {
  futurist: { label: 'FÜTÜRİST', sub: 'Vizyon haftasında yakalayan', accent: '#40bcf4' },
  cinema: { label: 'ABSOLUTE CINEMA', sub: 'Yıl ortalaması zirvede', accent: '#ff8000' },
  marathon: { label: 'MARATHONER', sub: 'Tek günde 5 film rekoru', accent: '#00e054' },
  noone: { label: 'NO ONE ASKED', sub: 'Yine de incelemesini yazdı', accent: '#f59e0b' },
  sinefil: { label: 'SİNEFİL', sub: 'Arthouse & klasik derinliği', accent: '#e2e8f0' },
}

export function ShareLab({
  stories,
  onOpenFullShare,
}: {
  stories: { kisa: WrappedStory, semih: WrappedStory, makine: WrappedStory }
  onOpenFullShare: (accountId: 'kisa' | 'semih' | 'makine') => void
}) {
  const [account, setAccount] = useState<'kisa' | 'semih' | 'makine'>('semih')
  const [color, setColor] = useState<ShareColor>('night')
  const [expLayout, setExpLayout] = useState<ExpLayout>('ticket')
  const [badge, setBadge] = useState<BadgeId>('futurist')
  const [downloading, setDownloading] = useState(false)
  const expRef = useRef<HTMLDivElement>(null)

  const story = stories[account]
  const designs = useMemo(() => shareDesigns(story), [story])
  const designData = useMemo(() => designDataFromStory(story), [story])
  const titles = wrapTitles('en')
  const theme = SHARE_COLORS[color]
  const canvasTheme = useMemo(
    () => ({ id: color, bg: theme.ground, fg: theme.ink, hi: theme.tag }),
    [color, theme],
  )
  const topPosters = useMemo(
    () => [...story.fiveStars, ...story.films].map((f) => ({ slug: f.slug, title: f.displayTitle, src: filmImageSrc(f) })).filter((f) => Boolean(f.src)).slice(0, 4),
    [story],
  )
  const activeBadge = BADGES[badge]
  const totalFilms = story.stats.uniqueFilms || story.stats.logs
  const totalHours = story.stats.hours

  async function downloadExperiment() {
    if (!expRef.current || downloading) return
    setDownloading(true)
    try {
      const { blob } = await exportSharePng(expRef.current)
      downloadBlob(blob, `${story.username}-2026-${expLayout}-${badge}.png`)
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Controls */}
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
      </section>

      {/* SECTION A: NEW EXPERIMENTAL SHARE CARDS WITH BADGES */}
      <section className="rounded-2xl border border-emerald-400/25 bg-[#141821]/95 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-300">
              Yeni Deneysel Share Cardlar · Rozetli
            </span>
            <h2 className="mt-0.5 text-lg font-extrabold text-white">
              Fütürist / Rozetli Kart Konseptleri (PNG İndirilebilir)
            </h2>
          </div>
        </div>

        {/* Layout pills */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {([
            ['ticket', '🎟️ Sinema Bileti'],
            ['strip', '🎞️ 35mm Film Şeridi'],
            ['badge-hero', '🏛️ Rozet + Scorsese'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setExpLayout(id)}
              className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                expLayout === id ? 'bg-[#00e054] text-black' : 'bg-white/10 text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Badge pills */}
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {(Object.keys(BADGES) as BadgeId[]).map((bid) => (
            <button
              key={bid}
              type="button"
              onClick={() => setBadge(bid)}
              className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] font-bold ${
                badge === bid
                  ? 'border-white bg-white text-black'
                  : 'border-white/10 bg-black/30 text-slate-300'
              }`}
            >
              {BADGES[bid].label}
            </button>
          ))}
        </div>

        <div className="mt-5 flex flex-col items-center gap-4">
          {/* 9:16 Experimental Card */}
          <div
            ref={expRef}
            data-share-card="true"
            className="relative aspect-[9/16] w-full max-w-[330px] overflow-hidden rounded-2xl shadow-2xl"
            style={{ backgroundColor: theme.ground, color: theme.ink }}
          >
            {expLayout === 'ticket' ? (
              <div className="flex h-full flex-col justify-between p-5">
                <div>
                  <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-widest opacity-70">
                    <span>ADMIT ONE · 2026</span>
                    <span>NO. {String(totalFilms).padStart(3, '0')}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span
                      className="rounded-md px-2.5 py-1 font-mono text-sm font-black italic"
                      style={{ backgroundColor: theme.tag, color: theme.tagInk }}
                    >
                      @{story.username}
                    </span>
                    <span
                      className="rounded-full px-2.5 py-1 font-mono text-[10px] font-black uppercase text-black"
                      style={{ backgroundColor: activeBadge.accent }}
                    >
                      {activeBadge.label}
                    </span>
                  </div>
                  <p className="mt-3 text-4xl font-black italic leading-none tracking-tight">
                    {totalFilms} FILMS
                  </p>
                  <p className="mt-1 font-mono text-[11px] font-bold opacity-75">
                    {totalHours} HOURS · {story.stats.fiveStarCount} FIVE STARS
                  </p>
                </div>

                {/* 4 crisp posters */}
                <div className="mx-auto grid w-[68%] grid-cols-2 gap-1.5">
                  {topPosters.map((p) => (
                    <div key={p.slug} className="aspect-[2/3] overflow-hidden rounded-md border border-white/15 bg-black">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.src ?? ''} alt={p.title} className="h-full w-full object-cover" />
                    </div>
                  ))}
                </div>

                {/* Ticket tear line + stub */}
                <div className="border-t-2 border-dashed border-current/25 pt-3">
                  <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase opacity-80">
                    <span>{activeBadge.sub}</span>
                    <span>movieswrapped.com</span>
                  </div>
                </div>
              </div>
            ) : null}

            {expLayout === 'strip' ? (
              <div className="flex h-full flex-col justify-between bg-[#0e1116] p-4 text-white">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-slate-400">
                      35MM YEAR REEL · 2026
                    </p>
                    <p className="text-xl font-black italic">@{story.username}</p>
                  </div>
                  <span
                    className="rounded-md px-2 py-1 font-mono text-[10px] font-black text-black"
                    style={{ backgroundColor: activeBadge.accent }}
                  >
                    {activeBadge.label}
                  </span>
                </div>

                {/* Vertical sprocket film strip */}
                <div className="flex flex-1 items-stretch gap-2 py-2.5">
                  <div className="flex flex-col justify-between py-1">
                    {Array.from({ length: 10 }).map((_, i) => (
                      <span key={`l-${i}`} className="h-2.5 w-2 rounded-[2px] bg-white/20" />
                    ))}
                  </div>
                  <div className="grid flex-1 grid-rows-3 gap-2">
                    {topPosters.slice(0, 3).map((p) => (
                      <div key={p.slug} className="relative overflow-hidden rounded-md border border-white/15 bg-black">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.src ?? ''} alt={p.title} className="h-full w-full object-cover" />
                        <span className="absolute bottom-1 left-1.5 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white">
                          {p.title}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-col justify-between py-1">
                    {Array.from({ length: 10 }).map((_, i) => (
                      <span key={`r-${i}`} className="h-2.5 w-2 rounded-[2px] bg-white/20" />
                    ))}
                  </div>
                </div>

                <div className="flex items-end justify-between border-t border-white/10 pt-2">
                  <div>
                    <span className="text-2xl font-black italic text-[#00e054]">{totalFilms}</span>
                    <span className="ml-1.5 font-mono text-[11px] font-bold text-slate-300">
                      FILMS · {totalHours}H
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-slate-400">movieswrapped.com</span>
                </div>
              </div>
            ) : null}

            {expLayout === 'badge-hero' ? (
              <div
                className="flex h-full flex-col justify-between p-5"
                style={{
                  background: `radial-gradient(280px 260px at 80% 18%, ${activeBadge.accent}44, transparent 70%), ${theme.ground}`,
                }}
              >
                <div className="flex items-center justify-between">
                  <span
                    className="rounded-md px-2.5 py-0.5 font-mono text-xs font-black italic"
                    style={{ backgroundColor: theme.tag, color: theme.tagInk }}
                  >
                    @{story.username}
                  </span>
                  <span className="font-mono text-xs font-black opacity-80">2026</span>
                </div>

                <div className="space-y-3">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-widest opacity-70">
                    2026 BADGE
                  </p>
                  <h3
                    className="text-3xl font-black italic uppercase leading-[0.92] tracking-tight"
                    style={{ color: activeBadge.accent }}
                  >
                    {activeBadge.label}
                  </h3>
                  <p className="text-xs font-bold opacity-85">{activeBadge.sub}</p>

                  {badge === 'cinema' ? (
                    <div className="overflow-hidden rounded-xl border border-white/15">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/images/scorsese-absolute-cinema.jpg"
                        alt="Martin Scorsese"
                        className="aspect-[16/9] w-full object-cover object-top"
                      />
                    </div>
                  ) : null}

                  <div className="grid grid-cols-4 gap-1.5 pt-1">
                    {topPosters.map((p) => (
                      <div key={p.slug} className="aspect-[2/3] overflow-hidden rounded-md border border-white/15">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.src ?? ''} alt={p.title} className="h-full w-full object-cover" />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5 border-t border-current/15 pt-2.5">
                  <div className="flex justify-between font-mono text-xs font-extrabold">
                    <span>{totalFilms} films</span>
                    <span>{story.stats.fiveStarCount} five stars</span>
                    <span>{totalHours}h</span>
                  </div>
                  <p className="text-center font-mono text-[10px] opacity-70">movieswrapped.com</p>
                </div>
              </div>
            ) : null}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => { void downloadExperiment() }}
              disabled={downloading}
              className="rounded-xl bg-white px-4 py-2 text-xs font-extrabold text-slate-950 active:scale-95 disabled:opacity-50"
            >
              {downloading ? 'Hazırlanıyor…' : '⬇ Bu Deneyi PNG İndir'}
            </button>
            <button
              type="button"
              onClick={() => onOpenFullShare(account)}
              className="rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-xs font-bold text-white active:scale-95"
            >
              Tam Ekran Paylaşım →
            </button>
          </div>
        </div>
      </section>

      {/* SECTION B: ALL LIVE PRODUCTION SHARE CARDS SIDE BY SIDE */}
      <section className="rounded-2xl border border-white/10 bg-[#141821]/95 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-sky-300">
              Canlıdaki {designs.length} Share Card · @{story.username}
            </span>
            <h2 className="mt-0.5 text-lg font-extrabold text-white">Tüm Tasarımları Yan Yana Kıyasla</h2>
          </div>
        </div>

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
                    label={`${story.username} ${design}`}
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
