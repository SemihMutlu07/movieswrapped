'use client'

import { useMemo, useState } from 'react'

import { MovieTypeIcon, MOVIE_TYPES } from '@/components/year/wrap/MovieTypes'
import { ClubCard } from '@/components/year/wrap/TouchCards'
import { filmImageSrc } from '@/lib/story-lab/buildYearStory'
import type { WrappedStory } from '@/lib/story-year/fromYearPayload'
import { wrapCopy } from '@/lib/wrap/copy'
import { PERSONA_IDS, type PersonaId } from '@/lib/wrap-moments/moments'

type ConceptId = 'scorsese' | 'futurist' | 'noone' | 'actorstrip' | 'bomba'
type NoOneVariant = 'receipt' | 'quote' | 'polaroid'

export function IdeasPlayground({
  stories,
}: {
  stories: { kisa: WrappedStory, semih: WrappedStory, makine: WrappedStory }
}) {
  const [locale, setLocale] = useState<'tr' | 'en'>('tr')
  const [activeType, setActiveType] = useState<PersonaId>('firstWeek')
  const [clubProfile, setClubProfile] = useState<'semih' | 'makine'>('semih')
  const [concept, setConcept] = useState<ConceptId>('scorsese')
  const [noOneStyle, setNoOneStyle] = useState<NoOneVariant>('receipt')
  const [bombaJokeOn, setBombaJokeOn] = useState(true)
  const [futuristOnShare, setFuturistOnShare] = useState(true)

  const copy = useMemo(() => wrapCopy(locale), [locale])
  const selectedTypeMeta = MOVIE_TYPES[activeType]
  const selectedPersona = copy.personas[activeType]
  const semihPosters = useMemo(
    () => stories.semih.fiveStars.map((f) => ({ title: f.displayTitle, src: filmImageSrc(f) })).filter((f) => Boolean(f.src)).slice(0, 6),
    [stories.semih],
  )
  const actorFilms = useMemo(
    () => (stories.semih.actor?.films ?? []).map((f) => ({ title: f.displayTitle, rating: f.rating, src: filmImageSrc(f) })).filter((f) => Boolean(f.src)).slice(0, 8),
    [stories.semih],
  )
  const sampleReview = stories.semih.quotes.hero?.text ?? 'Bazen tek bir plan bütün yılı özetler.'
  const sampleReviewFilm = stories.semih.quotes.hero?.film.displayTitle ?? stories.semih.fiveStars[0]?.displayTitle ?? '—'

  return (
    <div className="flex flex-col gap-7">
      {/* 1. CONCEPTS FROM SEMIH'S COMMENTS */}
      <section className="rounded-2xl border border-white/10 bg-[#141821]/95 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-amber-300">
              Canlı Konseptler · Senin Notlarından
            </span>
            <h2 className="mt-0.5 text-lg font-extrabold text-white">Fikirler &amp; Yeni Gösterimler</h2>
          </div>
        </div>

        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
          {([
            ['scorsese', '🎬 Absolute Cinema'],
            ['futurist', '🚀 Fütürist'],
            ['noone', '🎭 No One Asked (3x)'],
            ['actorstrip', '🔁 Aynı Oyuncu (Yeni)'],
            ['bomba', '💥 2026 Bombaları'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setConcept(id)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                concept === id
                  ? 'bg-white text-slate-950'
                  : 'border border-white/10 bg-white/5 text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="mt-4 flex flex-col items-center gap-4">
          {/* 9:16 Live Prototype Phone Stage */}
          <div className="relative aspect-[9/16] w-full max-w-[330px] overflow-hidden rounded-[26px] border border-white/15 bg-[#12161c] shadow-2xl">
            {concept === 'scorsese' ? (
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
                    Yıl ortalaman <strong className="text-[#00e054]">4.2 ★</strong>. Seçtiğin filmler ortalamanın çok üstünde.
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
            ) : null}

            {concept === 'futurist' ? (
              <div className="flex h-full flex-col justify-between p-5" style={{ background: 'radial-gradient(260px 260px at 15% 20%, rgba(64,188,244,0.35), transparent 68%), radial-gradient(240px 240px at 90% 82%, rgba(0,224,84,0.28), transparent 68%), #10141a' }}>
                <div>
                  <span className="inline-block rounded-full bg-[#40bcf4]/20 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#7dd3fc]">
                    Senin Rozetin · Share Card&apos;a Eklenebilir
                  </span>
                  <h3 className="mt-2.5 text-4xl font-black italic uppercase leading-[0.9] tracking-tight text-white">
                    FÜTÜRİST
                  </h3>
                  <p className="mt-1.5 text-xs font-semibold text-slate-300">
                    İlk haftadan yakalayanlar kulübü.
                  </p>
                </div>

                <div className="rounded-2xl border border-[#40bcf4]/35 bg-black/50 p-4 text-center backdrop-blur-md">
                  <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full border-2 border-[#40bcf4] bg-[#40bcf4]/15 text-[#40bcf4]">
                    <div className="h-12 w-12">
                      <MovieTypeIcon id="firstWeek" live />
                    </div>
                  </div>
                  <p className="mt-3 text-2xl font-black italic text-white">%68 VİZYONDA</p>
                  <p className="mt-1 text-xs text-slate-300">2026 filmlerini kimse spoiler vermeden izledin.</p>
                </div>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setFuturistOnShare((v) => !v)}
                    className={`w-full rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                      futuristOnShare
                        ? 'bg-[#00e054] text-slate-950'
                        : 'border border-white/20 bg-white/10 text-white'
                    }`}
                  >
                    {futuristOnShare ? '✓ Share Card rozetinde gösteriliyor' : '+ Share Card rozetine ekle'}
                  </button>
                  <p className="text-center font-mono text-[10px] text-slate-400">movieswrapped.com</p>
                </div>
              </div>
            ) : null}

            {concept === 'noone' ? (
              <div className="flex h-full flex-col justify-between p-5" style={{ background: 'radial-gradient(240px 240px at 80% 18%, rgba(255,128,0,0.28), transparent 65%), #11151b' }}>
                <div>
                  <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-orange-300">
                    Alternatif Gösterim · 3 Seçenek
                  </span>
                  <h3 className="mt-1 text-2xl font-black italic uppercase leading-none text-white">
                    NO ONE ASKED
                  </h3>
                  <p className="mt-1 text-xs text-slate-400">Ama sen yine de yazdın. (Gerçek yorumun)</p>
                </div>

                {noOneStyle === 'receipt' ? (
                  <div className="rounded-lg bg-[#f3efe6] p-4 font-mono text-[#14181c] shadow-xl" style={{ transform: 'rotate(-1.5deg)' }}>
                    <div className="flex justify-between border-b border-dashed border-black/30 pb-2 text-[10px] font-bold uppercase">
                      <span>CINEMA RECEIPT</span>
                      <span>2026</span>
                    </div>
                    <p className="mt-3 text-xs font-bold uppercase text-black/60">{sampleReviewFilm}</p>
                    <p className="mt-1.5 font-sans text-sm font-bold leading-snug text-[#14181c]">
                      &ldquo;{sampleReview}&rdquo;
                    </p>
                    <div className="mt-3 flex justify-between border-t border-dashed border-black/30 pt-2 text-[10px] font-bold">
                      <span>@{stories.semih.username}</span>
                      <span>5 İNCELEME</span>
                    </div>
                  </div>
                ) : noOneStyle === 'quote' ? (
                  <div className="rounded-2xl border border-white/15 bg-[#1b222c] p-4 shadow-xl">
                    <div className="flex items-center gap-2.5">
                      <div className="h-12 w-8 shrink-0 overflow-hidden rounded border border-white/15">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={semihPosters[0]?.src ?? ''} alt="" className="h-full w-full object-cover" />
                      </div>
                      <div>
                        <p className="text-xs font-extrabold text-white">{sampleReviewFilm}</p>
                        <p className="font-mono text-[10px] text-[#00e054]">★★★★★ · @{stories.semih.username}</p>
                      </div>
                    </div>
                    <p className="mt-3 border-l-2 border-[#ff8000] pl-3 text-sm font-semibold leading-relaxed text-slate-100">
                      &ldquo;{sampleReview}&rdquo;
                    </p>
                  </div>
                ) : (
                  <div className="mx-auto w-[86%] rounded-sm bg-white p-2.5 pb-5 text-[#14181c] shadow-2xl" style={{ transform: 'rotate(2deg)' }}>
                    <div className="aspect-[4/3] overflow-hidden bg-black">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={semihPosters[0]?.src ?? ''} alt="" className="h-full w-full object-cover" />
                    </div>
                    <p className="mt-2.5 text-center text-xs font-extrabold leading-snug">
                      &ldquo;{sampleReview}&rdquo;
                    </p>
                    <p className="mt-1 text-center font-mono text-[10px] text-black/50">{sampleReviewFilm}</p>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-1.5">
                  {([
                    ['receipt', 'A · Fiş'],
                    ['quote', 'B · Kart'],
                    ['polaroid', 'C · Polaroid'],
                  ] as const).map(([v, label]) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setNoOneStyle(v)}
                      className={`rounded-lg py-1.5 text-[11px] font-extrabold ${
                        noOneStyle === v ? 'bg-[#ff8000] text-black' : 'bg-white/10 text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {concept === 'actorstrip' ? (
              <div className="flex h-full flex-col justify-between p-4" style={{ background: 'radial-gradient(240px 240px at 82% 20%, rgba(64,188,244,0.28), transparent 66%), #10141a' }}>
                <div>
                  <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#7dd3fc]">
                    35mm Contact Sheet · Yeni Gösterim
                  </span>
                  <h3 className="mt-1 text-2xl font-black italic uppercase leading-tight text-white">
                    {stories.semih.actor?.name ?? 'OYUNCU'}
                    <span className="block text-[#40bcf4]">{stories.semih.actor?.films.length ?? 17} FİLMDE KARŞINDAYDI</span>
                  </h3>
                </div>

                {/* 35mm perforated film strip */}
                <div className="rounded-xl border border-white/15 bg-black/80 px-2 py-2.5">
                  <div className="mb-1.5 flex justify-between px-1">
                    {Array.from({ length: 10 }).map((_, i) => (
                      <span key={`t-${i}`} className="h-1.5 w-3 rounded-[2px] bg-white/20" />
                    ))}
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {actorFilms.slice(0, 8).map((f) => (
                      <div key={f.title} className="relative aspect-[2/3] overflow-hidden rounded-sm border border-white/10">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={f.src ?? ''} alt={f.title} className="h-full w-full object-cover" />
                        {f.rating ? (
                          <span className="absolute bottom-0.5 right-0.5 rounded bg-black/80 px-1 font-mono text-[9px] font-bold text-[#00e054]">
                            {f.rating}★
                          </span>
                        ) : null}
                      </div>
                    ))}
                  </div>
                  <div className="mt-1.5 flex justify-between px-1">
                    {Array.from({ length: 10 }).map((_, i) => (
                      <span key={`b-${i}`} className="h-1.5 w-3 rounded-[2px] bg-white/20" />
                    ))}
                  </div>
                </div>

                <p className="text-center text-xs font-semibold text-slate-300">
                  Karmakarışık üst üste yığın yerine temiz 35mm kontakt baskı.
                </p>
              </div>
            ) : null}

            {concept === 'bomba' ? (
              <div className="flex h-full flex-col justify-between p-5" style={{ background: 'radial-gradient(280px 260px at 20% 80%, rgba(255,128,0,0.34), transparent 68%), #10141a' }}>
                <div>
                  <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-amber-300">
                    Lansman Sonrası · Senin Akış Notun
                  </span>
                  <h3 className="mt-2 text-2xl font-black italic uppercase leading-tight text-white">
                    SON YILLARIN EN BÜYÜK SİNEMA YILIYDI
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-300">
                    2026&apos;nın büyük filmlerinden <strong>3 tanesini</strong> yakaladın.
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {semihPosters.slice(0, 3).map((p, idx) => (
                    <div key={p.title} className="flex flex-col gap-1">
                      <div className="aspect-[2/3] overflow-hidden rounded-lg border border-amber-400/35 shadow-lg">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.src ?? ''} alt={p.title} className="h-full w-full object-cover" />
                      </div>
                      {bombaJokeOn && idx === 1 ? (
                        <span className="rounded bg-amber-400 px-1.5 py-0.5 text-center text-[9px] font-black text-black">
                          ÖZEL ŞAKA
                        </span>
                      ) : null}
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setBombaJokeOn((v) => !v)}
                    className="w-full rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold text-white"
                  >
                    {bombaJokeOn ? 'Şaka: Yalnız seçili filme ✓' : 'Şaka kapalı (yalnız liste)'}
                  </button>
                  <p className="text-center font-mono text-[10px] text-slate-400">
                    &ldquo;Şaka her filme değil bazı filmlere.&rdquo;
                  </p>
                </div>
              </div>
            ) : null}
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
              @semihmutsuz · {activeType}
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
