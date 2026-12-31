'use client'

import { useMemo, useState } from 'react'

import { MovieTypeIcon, MOVIE_TYPES } from '@/components/year/wrap/MovieTypes'
import { ClubCard } from '@/components/year/wrap/TouchCards'
import { ClapperSnapCard, IrisSpotlightCard, SplitFlapCard } from '@/components/year/wrap/PersonaRevealLab'
import { filmImageSrc } from '@/lib/story-lab/buildYearStory'
import type { WrappedStory } from '@/lib/story-year/fromYearPayload'
import { wrapCopy } from '@/lib/wrap/copy'
import { PERSONA_IDS, type PersonaId } from '@/lib/wrap-moments/moments'

export function IdeasPlayground({
  stories,
}: {
  stories: { kisa: WrappedStory, semih: WrappedStory, makine: WrappedStory }
}) {
  const [locale, setLocale] = useState<'tr' | 'en'>('tr')
  const [activeType, setActiveType] = useState<PersonaId>('firstWeek')
  const [clubProfile, setClubProfile] = useState<'semih' | 'makine'>('semih')

  const copy = useMemo(() => wrapCopy(locale), [locale])
  const selectedTypeMeta = MOVIE_TYPES[activeType]
  const selectedPersona = copy.personas[activeType]
  const semihPosters = useMemo(
    () => stories.semih.fiveStars.map((f) => ({ title: f.displayTitle, src: filmImageSrc(f) })).filter((f) => Boolean(f.src)).slice(0, 6),
    [stories.semih],
  )

  return (
    <div className="flex flex-col gap-7">
      {/* 0. YOU ARE… — 3 REVEAL DIRECTIONS */}
      <section className="rounded-2xl border border-white/10 bg-[#141821]/95 p-4 sm:p-5">
        <div>
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#40bcf4]">
            Canlı Konsept · 21-karakter
          </span>
          <h2 className="mt-0.5 text-lg font-extrabold text-white">YOU ARE… — 3 yön (seçim bekliyor)</h2>
        </div>
        <div className="mt-4 grid grid-cols-1 justify-items-center gap-6 sm:grid-cols-3">
          <div className="flex w-full max-w-[340px] flex-col items-center gap-3">
            <ClapperSnapCard />
            <div className="w-full text-center">
              <span className="inline-block rounded-full bg-[#ff8000]/20 px-2 py-0.5 font-mono text-[10px] font-bold text-[#ff8000]">1</span>
              <h3 className="mt-1 text-sm font-extrabold italic uppercase text-white">Klap sesi</h3>
              <p className="mt-0.5 text-xs leading-snug text-slate-300">Klap kapanır, yazı damgalanır ve kart kişiye döner.</p>
            </div>
          </div>
          <div className="flex w-full max-w-[340px] flex-col items-center gap-3">
            <IrisSpotlightCard />
            <div className="w-full text-center">
              <span className="inline-block rounded-full bg-[#00e054]/20 px-2 py-0.5 font-mono text-[10px] font-bold text-[#00e054]">2</span>
              <h3 className="mt-1 text-sm font-extrabold italic uppercase text-white">Işık iris</h3>
              <p className="mt-0.5 text-xs leading-snug text-slate-300">Karanlık iris gibi açılır, isim alttan yükselir.</p>
            </div>
          </div>
          <div className="flex w-full max-w-[340px] flex-col items-center gap-3">
            <SplitFlapCard />
            <div className="w-full text-center">
              <span className="inline-block rounded-full bg-[#40bcf4]/20 px-2 py-0.5 font-mono text-[10px] font-bold text-[#40bcf4]">3</span>
              <h3 className="mt-1 text-sm font-extrabold italic uppercase text-white">Split-flap ruleti</h3>
              <p className="mt-0.5 text-xs leading-snug text-slate-300">Tip ikonları ve isimler şerit gibi döner, kişide kilitlenir.</p>
            </div>
          </div>
        </div>
      </section>

      {/* 1. ABSOLUTE CINEMA BADGE CONCEPT */}
      <section className="rounded-2xl border border-white/10 bg-[#141821]/95 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-amber-300">
              Canlı Konsept · Senin Notlarından
            </span>
            <h2 className="mt-0.5 text-lg font-extrabold text-white">Absolute Cinema Rozeti</h2>
          </div>
        </div>

        <div className="mt-4 flex flex-col items-center gap-4">
          <div className="relative aspect-[9/16] w-full max-w-[330px] overflow-hidden rounded-[26px] border border-white/15 bg-[#12161c] shadow-2xl">
            <div className="flex h-full flex-col justify-between p-5" style={{ background: 'radial-gradient(280px 260px at 85% 78%, rgba(255,128,0,0.34), transparent 70%), #11151b' }}>
              <div>
                <span className="inline-block rounded-full bg-amber-400/20 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest text-amber-300">
                  Rozet Konsepti · Metinsiz HD
                </span>
                <h3 className="mt-2 text-3xl font-black italic uppercase leading-[0.94] tracking-tight text-white">
                  ABSOLUTE<br /><span className="text-[#ff8000]">CINEMA</span>
                </h3>
              </div>
              <div className="overflow-hidden rounded-2xl border border-white/15 shadow-2xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/scorsese-absolute-cinema.jpg"
                  alt="Martin Scorsese"
                  className="aspect-[2/1] w-full object-cover object-top"
                />
              </div>
              <div className="space-y-3">
                <p className="text-sm font-semibold leading-snug text-slate-200">
                  Yıl ortalaman <strong className="text-[#00e054]">{stories.semih.stats.average > 0 ? stories.semih.stats.average.toFixed(1) : '—'} ★</strong>. Seçtiğin filmler ortalamanın çok üstünde.
                </p>
                <div className="grid grid-cols-4 gap-1.5">
                  {semihPosters.slice(0, 4).map((p) => (
                    <div key={p.title} className="aspect-[2/3] overflow-hidden rounded-md border border-white/10">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.src ?? ''} alt={p.title} className="h-full w-full object-cover" />
                    </div>
                  ))}
                </div>
                <p className="text-center font-mono text-[10px] text-slate-400">movieswrapped.com</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. ALL 10 MOVIE TYPES INTERACTIVE ROULETTE */}
      <section className="rounded-2xl border border-white/10 bg-[#141821]/95 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-300">
              10 Film Tipi · Canlı İkonlar
            </span>
            <h2 className="mt-0.5 text-lg font-extrabold text-white">Movie Types Sandbox</h2>
          </div>
          <div className="flex rounded-full border border-white/15 bg-black/40 p-0.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => setLocale('tr')}
              className={`rounded-full px-2.5 py-1 ${locale === 'tr' ? 'bg-white text-black' : 'text-slate-300'}`}
            >
              TR
            </button>
            <button
              type="button"
              onClick={() => setLocale('en')}
              className={`rounded-full px-2.5 py-1 ${locale === 'en' ? 'bg-white text-black' : 'text-slate-300'}`}
            >
              EN
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row sm:items-start">
          {/* Live card preview matching real wrap-story style */}
          <div
            className="flex w-full max-w-[260px] shrink-0 flex-col justify-between rounded-3xl p-5 shadow-2xl"
            style={{
              aspectRatio: '4 / 5',
              background:
                selectedTypeMeta.color === 'orange'
                  ? 'linear-gradient(150deg, #ffc27a, #ff8c1a 45%, #ee6f00)'
                  : selectedTypeMeta.color === 'green'
                    ? 'linear-gradient(150deg, #8dffb8, #00e054 45%, #00b344)'
                    : selectedTypeMeta.color === 'blue'
                      ? 'linear-gradient(150deg, #b5e9ff, #40bcf4 45%, #1f98d6)'
                      : 'linear-gradient(160deg, #f6f2e8, #e4ddd0)',
              color: '#14181c',
            }}
          >
            <span className="font-mono text-[11px] font-extrabold uppercase tracking-wider opacity-75">
              2026 · {activeType}
            </span>
            <div className="my-auto h-24 w-24">
              <MovieTypeIcon id={activeType} live />
            </div>
            <div>
              <p className="text-2xl font-black italic uppercase leading-none tracking-tight">
                {selectedPersona.name}
              </p>
              <p className="mt-2 text-xs font-bold leading-snug opacity-85">
                {selectedPersona.line}
              </p>
            </div>
          </div>

          <div className="grid w-full flex-1 grid-cols-2 gap-2">
            {PERSONA_IDS.map((pid) => {
              const p = copy.personas[pid]
              return (
                <button
                  key={pid}
                  type="button"
                  onClick={() => setActiveType(pid)}
                  className={`flex flex-col items-start rounded-xl border px-3 py-2 text-left transition ${
                    activeType === pid
                      ? 'border-white bg-white text-slate-950'
                      : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <span className="text-xs font-extrabold">{p.name}</span>
                  <span className={`font-mono text-[10px] ${activeType === pid ? 'text-slate-600' : 'text-slate-400'}`}>
                    {pid}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </section>

      {/* 3. INTERACTIVE 3D FOIL CLUB CARD (HIDDEN GEM!) */}
      <section className="rounded-2xl border border-white/10 bg-[#141821]/95 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-sky-300">
              Gizli 3D Kart · Dokun &amp; Çevir
            </span>
            <h2 className="mt-0.5 text-lg font-extrabold text-white">Holografik Movie Club Kartı</h2>
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setClubProfile('semih')}
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                clubProfile === 'semih' ? 'bg-[#40bcf4] text-black' : 'bg-white/10 text-slate-200'
              }`}
            >
              100+ Club
            </button>
            <button
              type="button"
              onClick={() => setClubProfile('makine')}
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                clubProfile === 'makine' ? 'bg-[#ff8000] text-black' : 'bg-white/10 text-slate-200'
              }`}
            >
              200+ Club
            </button>
          </div>
        </div>

        <div className="mt-4 flex justify-center">
          <div
            className="relative aspect-[9/16] w-full max-w-[330px] overflow-hidden rounded-[26px] border border-white/15 bg-[#14181c] shadow-2xl"
            style={{ containerType: 'size' }}
          >
            <ClubCard
              key={clubProfile}
              story={clubProfile === 'semih' ? stories.semih : stories.makine}
              copy={copy}
              locale={locale}
              elapsed={10_000}
              motion
            />
          </div>
        </div>
      </section>
    </div>
  )
}
