'use client'

import { useEffect, useMemo, useState } from 'react'

import { YearStoryFonts } from '@/components/year/YearStoryFonts'
import { YearStoryPlayer } from '@/components/year/YearStoryPlayer'
import type { YearWrappedPayload } from '@/lib/api'
import { yearStoryFromPayload, type WrappedStory } from '@/lib/story-year/fromYearPayload'
import { registerLocalPortraits } from '@/lib/wrap/people'
import { wrapPlan, type WrapCardId } from '@/lib/wrap/plan'

import { IdeasPlayground } from './IdeasPlayground'
import { ShareLab } from './ShareLab'

import '@/components/story-lab/story-lab.css'
import '@/components/year/year-story.css'
import '@/components/year/wrap/wrap-story.css'

type LiveProfile = {
  id: 'kisa' | 'semih' | 'makine'
  label: string
  tagline: string
  badge: string
  accent: string
  payload: YearWrappedPayload
}

type ProfilesBundle = {
  portraits: Record<string, string>
  profiles: LiveProfile[]
}

type TopTab = 'accounts' | 'ideas' | 'sharelab'
type BeatId = WrapCardId | 'share'

/** Promo shows only: raw diary payload keeps every credit; the demo story drops these actor/director credits. */
const EXCLUDED_PROMO_CREDITS: Record<string, true> = { 'woody allen': true }

function promoStory(payload: YearWrappedPayload): WrappedStory {
  return yearStoryFromPayload({
    ...payload,
    entries: payload.entries?.map((entry) => ({
      ...entry,
      cast: entry.cast?.filter((name) => !EXCLUDED_PROMO_CREDITS[name.trim().toLocaleLowerCase('en-US')]),
      directors: entry.directors?.filter((name) => !EXCLUDED_PROMO_CREDITS[name.trim().toLocaleLowerCase('en-US')]),
    })),
  })
}

const BEAT_LABELS: Record<string, string> = {
  '01-intro': '01 · Giriş',
  '02-toplam': '02 · Toplam Film',
  '23-saat': '03 · Toplam Saat',
  '04-tam-puan': '04 · 5 Yıldız (2×2)',
  '32-karar': '05 · Verdict (Karar)',
  '08-oyuncu': '06 · En Çok Oyuncu',
  '26-yonetmen': '07 · Yönetmen / Scorsese',
  '20-donem': '08 · Dönemin',
  '03-ilk-son': '09 · İlk & Son Film',
  '18-tahmin': '10 · Ay Tahmini',
  '13-seri': '11 · İzleme Serisi',
  '30-gunler': '12 · Film Gecesi',
  '05-ritim': '13 · Zirve Ay',
  '14-en-uzun': '14 · En Uzun Film',
  '19-tur': '15 · En Çok Tür',
  '06-incelemeler': '16 · İncelemeler',
  '07-cumlen': '17 · Yılın Cümlesi',
  '21-karakter': '18 · Karakterin',
  '31-tac': '19 · Yılın Filmi (Taç)',
  share: '🎴 Share Cardlar',
}

function LiveWrapInner() {
  const [bundle, setBundle] = useState<ProfilesBundle | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<TopTab>('accounts')
  const [selectedId, setSelectedId] = useState<'kisa' | 'semih' | 'makine' | null>(null)
  const [initialBeat, setInitialBeat] = useState<BeatId | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [runKey, setRunKey] = useState(0)
  const [linkCopied, setLinkCopied] = useState(false)

  useEffect(() => {
    let active = true
    fetch('/demo/live-wrap-profiles.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json() as Promise<ProfilesBundle>
      })
      .then((data) => {
        if (!active) return
        if (data.portraits) registerLocalPortraits(data.portraits)
        setBundle(data)
        const params = new URLSearchParams(window.location.search)
        const requestedTab = params.get('tab')
        if (requestedTab === 'ideas' || requestedTab === 'sharelab' || requestedTab === 'accounts') {
          setTab(requestedTab)
        }
        const acct = params.get('account')
        const beat = params.get('beat')
        if (acct && data.profiles.some((p) => p.id === acct)) {
          setSelectedId(acct as 'kisa' | 'semih' | 'makine')
          setInitialBeat(beat ? (beat as BeatId) : null)
        }
      })
      .catch((err) => {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Profil verisi yüklenemedi.')
      })
    return () => {
      active = false
    }
  }, [])

  const stories = useMemo(() => {
    if (!bundle) return null
    const find = (id: 'kisa' | 'semih' | 'makine') => {
      const match = bundle.profiles.find((p) => p.id === id) ?? bundle.profiles[0]
      return promoStory(match.payload)
    }
    return { kisa: find('kisa'), semih: find('semih'), makine: find('makine') }
  }, [bundle])

  const selected = useMemo(
    () => bundle?.profiles.find((p) => p.id === selectedId) ?? null,
    [bundle, selectedId],
  )

  const story = useMemo(
    () => (selected && stories ? stories[selected.id] : null),
    [selected, stories],
  )

  const activeBeats = useMemo<BeatId[]>(() => {
    if (!story) return []
    const plan = wrapPlan(story)
    return [...plan.filter((item) => item.id !== '00-durum' && item.id !== '12-paylas').map((item) => item.id), 'share']
  }, [story])

  const syncUrl = (nextTab: TopTab, id: string | null, beat: BeatId | null) => {
    const url = new URL(window.location.href)
    if (id) {
      url.searchParams.delete('tab')
      url.searchParams.set('account', id)
    } else {
      url.searchParams.delete('account')
      if (nextTab === 'accounts') url.searchParams.delete('tab')
      else url.searchParams.set('tab', nextTab)
    }
    if (id && beat) url.searchParams.set('beat', beat)
    else url.searchParams.delete('beat')
    window.history.replaceState(null, '', url.toString())
  }

  const switchTab = (next: TopTab) => {
    setTab(next)
    setSelectedId(null)
    setInitialBeat(null)
    setDrawerOpen(false)
    syncUrl(next, null, null)
  }

  const openProfile = (id: 'kisa' | 'semih' | 'makine', beat: BeatId | null) => {
    syncUrl(tab, id, beat)
    setSelectedId(id)
    setInitialBeat(beat)
    setDrawerOpen(false)
    setRunKey((k) => k + 1)
  }

  const closeProfile = () => {
    syncUrl(tab, null, null)
    setSelectedId(null)
    setInitialBeat(null)
    setDrawerOpen(false)
  }

  const handleShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setLinkCopied(true)
      window.setTimeout(() => setLinkCopied(false), 1800)
    } catch {
      // Ignore clipboard permission denials on non-secure origins.
    }
  }

  if (error) {
    return (
      <main className="grid min-h-dvh place-items-center bg-[#0c0e13] p-6 text-center text-red-300">
        <p>{error}</p>
      </main>
    )
  }

  if (!bundle || !stories) {
    return (
      <main className="grid min-h-dvh place-items-center bg-[#0c0e13] p-6 text-slate-400">
        <p className="font-mono text-xs uppercase tracking-[0.2em]">Movies Wrapped Lab yükleniyor…</p>
      </main>
    )
  }

  if (selected && story) {
    return (
      <div className="live-wrap-host relative min-h-dvh w-full bg-[#070605]">
        <style>{`
          .live-wrap-host .year-player {
            top: calc(46px + env(safe-area-inset-top));
          }
          .live-wrap-host .year-player-stage {
            height: calc(100dvh - 46px - env(safe-area-inset-top));
            width: min(100vw, calc((100dvh - 46px - env(safe-area-inset-top)) * 9 / 16));
          }
          .live-wrap-host .year-player[data-beat='share'] .year-player-stage {
            height: auto;
            max-height: calc(100dvh - 322px - env(safe-area-inset-top));
            width: min(100%, calc((100dvh - 322px - env(safe-area-inset-top)) * 9 / 16));
          }
        `}</style>
        <header
          className="fixed inset-x-0 top-0 z-50 flex items-center justify-between gap-2 border-b border-white/10 bg-[#070605]/95 px-3 py-1.5 backdrop-blur-md"
          style={{ paddingTop: 'calc(6px + env(safe-area-inset-top))', height: 'calc(46px + env(safe-area-inset-top))' }}
        >
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={closeProfile}
              className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-bold text-white active:scale-95"
            >
              ← Menü
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-bold text-sky-300 active:scale-95"
            >
              ≡ Ekranlar
            </button>
          </div>
          <span className="hidden font-mono text-xs font-semibold text-slate-300 sm:inline">
            @{selected.payload.username}
          </span>
          <button
            type="button"
            onClick={() => openProfile(selected.id, initialBeat === 'share' ? null : 'share')}
            className="mr-10 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-300 active:scale-95"
          >
            {initialBeat === 'share' ? '▶ Akış' : '🎴 Share'}
          </button>
        </header>

        {drawerOpen ? (
          <div
            className="fixed inset-x-0 z-50 border-b border-white/15 bg-[#0e1218]/98 p-3 shadow-2xl backdrop-blur-lg"
            style={{ top: 'calc(46px + env(safe-area-inset-top))' }}
          >
            <div className="mx-auto max-w-xl">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-[11px] font-bold uppercase text-slate-400">
                  @{selected.payload.username} · İstediğin Ekrana Atla
                </span>
                <div className="flex gap-1.5">
                  {(['kisa', 'semih', 'makine'] as const).map((pid) => (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => openProfile(pid, initialBeat)}
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                        pid === selected.id ? 'bg-white text-black' : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      {pid}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid max-h-[52dvh] grid-cols-2 gap-1.5 overflow-y-auto sm:grid-cols-3">
                {activeBeats.map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => openProfile(selected.id, b)}
                    className={`rounded-lg border px-2.5 py-2 text-left text-xs font-bold transition ${
                      initialBeat === b
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                        : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    {BEAT_LABELS[b] ?? b}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {linkCopied ? (
          <div className="fixed left-1/2 top-16 z-50 -translate-x-1/2 rounded-full border border-emerald-400/30 bg-black/85 px-3.5 py-1.5 text-xs font-semibold text-emerald-300 shadow-lg">
            Link kopyalandı
          </div>
        ) : null}
        <YearStoryPlayer
          key={`${selected.id}-${initialBeat ?? 'flow'}-${runKey}`}
          story={story}
          initialBeat={initialBeat}
          onShareLink={() => { void handleShareLink() }}
        />
      </div>
    )
  }

  return (
    <main
      className="min-h-dvh w-full bg-[#0c0e13] px-4 pb-12 pt-5 text-slate-100 sm:px-6 sm:pt-8"
      style={{
        background:
          'radial-gradient(640px 420px at 12% 0%, rgba(255,128,0,0.14), transparent 62%), radial-gradient(640px 420px at 90% 8%, rgba(64,188,244,0.13), transparent 62%), #0c0e13',
      }}
    >
      <div className="mx-auto flex max-w-3xl flex-col gap-5">
        <header className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#ff8000]" />
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#00e054]" />
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#40bcf4]" />
            <span className="ml-1 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
              Movies Wrapped 2026 · Canlı Showroom &amp; Lab
            </span>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Akış, Share Cardlar &amp; Tüm Fikirler
          </h1>

          {/* Sticky 3-tab switcher */}
          <nav
            aria-label="Test bölümleri"
            className="grid grid-cols-3 gap-1.5 rounded-2xl border border-white/10 bg-[#141821]/95 p-1.5"
          >
            {([
              ['accounts', '🎬 3 Hesap'],
              ['ideas', '🧪 Fikirler'],
              ['sharelab', '🎴 Share Lab'],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => switchTab(id)}
                className={`min-h-10 rounded-xl px-3 py-2 text-xs font-extrabold transition sm:text-sm ${
                  tab === id
                    ? 'bg-white text-slate-950 shadow'
                    : 'text-slate-300 hover:bg-white/5'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>
        </header>

        {tab === 'accounts' ? (
          <section className="grid gap-4">
            {bundle.profiles.map((p) => {
              const entries = p.payload.entries ?? []
              const fiveCount = entries.filter((e) => e.rating === 5).length
              const hours = Math.round(entries.reduce((acc, e) => acc + (e.runtime ?? 0), 0) / 60)
              const previewPosters = entries.slice(0, 5).map((e) => e.poster_path).filter(Boolean) as string[]
              return (
                <article
                  key={p.id}
                  className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#141821]/95 p-4 shadow-xl sm:p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold text-white">@{p.payload.username}</span>
                        <span
                          className="rounded-full px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-black"
                          style={{ backgroundColor: p.accent }}
                        >
                          {p.badge}
                        </span>
                      </div>
                      <h2 className="mt-1 text-lg font-extrabold text-white">{p.label}</h2>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-400">{p.tagline}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-5 gap-2">
                    {previewPosters.map((src, idx) => (
                      <div key={`${p.id}-p-${idx}`} className="aspect-[2/3] overflow-hidden rounded-lg border border-white/10 bg-black">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={src} alt="" className="h-full w-full object-cover" />
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-slate-300">
                    <span>{entries.length} film</span>
                    <span>·</span>
                    <span>{fiveCount} adet 5★</span>
                    <span>·</span>
                    <span>~{hours} saat</span>
                    <span>·</span>
                    <span>{(p.payload.reviews ?? []).length} inceleme</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => openProfile(p.id, null)}
                      className="min-h-11 rounded-xl bg-white px-4 py-2.5 text-sm font-extrabold text-slate-950 transition active:scale-[0.98]"
                    >
                      ▶ Akışı İzle
                    </button>
                    <button
                      type="button"
                      onClick={() => openProfile(p.id, 'share')}
                      className="min-h-11 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-sm font-bold text-white transition active:scale-[0.98]"
                    >
                      🎴 Share Cards
                    </button>
                  </div>
                </article>
              )
            })}
          </section>
        ) : null}

        {tab === 'ideas' ? <IdeasPlayground stories={stories} /> : null}

        {tab === 'sharelab' ? (
          <ShareLab
            stories={stories}
            onOpenFullShare={(acct) => openProfile(acct, 'share')}
          />
        ) : null}
      </div>
    </main>
  )
}

export default function LiveWrapPage() {
  return (
    <YearStoryFonts>
      <LiveWrapInner />
    </YearStoryFonts>
  )
}
