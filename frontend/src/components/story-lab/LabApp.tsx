'use client'

import html2canvas from 'html2canvas'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'

import { readPngDimensions } from '@/components/share/modal/exportUtils'
import { getSemihStory } from '@/lib/story-lab/fixture'
import { decodeNotes, encodeNotes, loadNotes, notesToMarkdown, saveNotes, type LabNote } from '@/lib/story-lab/notes'
import { THEMES } from '@/lib/story-lab/variant'
import { orientedSize, STORY_VIEWPORTS, viewportById } from '@/lib/story-lab/viewports'
import {
  approvedSide,
  CARD_IDS,
  CARD_LABELS,
  CARD_THEMES,
  cardAt,
  cardIndex,
  LAYOUT_CHOICES,
  MOTION_CHOICES,
  parseVariant,
  POSTER_CHOICES,
  randomSide,
  SCALE_CHOICES,
  THEME_IDS,
  variantQuery,
  type CardId,
  type Variant,
  type VariantSide,
} from '@/lib/story-lab/variant'

import { StoryCard } from './StoryCard'

const EXPORTS = {
  story: { w: 1080, h: 1920, frame: 'story' as const, label: '9:16' },
  four: { w: 1080, h: 1350, frame: 'story' as const, label: '4:5' },
  og: { w: 1200, h: 630, frame: 'wide' as const, label: '1200×630' },
}

type ExportId = keyof typeof EXPORTS

function useSize(ref: RefObject<HTMLDivElement | null>) {
  const [box, setBox] = useState({ w: 0, h: 0 })
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const measure = () => {
      const rect = element.getBoundingClientRect()
      setBox({ w: rect.width, h: rect.height })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])
  return box
}

function Choice<T extends string>({
  legend,
  value,
  options,
  onChange,
}: {
  legend: string
  value: T
  options: { id: T, label: string }[]
  onChange: (id: T) => void
}) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="slab-choices">
        {options.map((option) => (
          <button key={option.id} type="button" aria-pressed={option.id === value} onClick={() => onChange(option.id)}>
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

function Controls({
  variant,
  onCard,
  onSide,
  onDevice,
  onRandom,
  onCompare,
  onApproved,
  onReplay,
  onCopy,
  onExport,
  copied,
  onOrient,
  soloHref,
  noting,
  onToggleNotes,
  notes,
  onCopyNotes,
  onClearNotes,
}: {
  variant: Variant
  onCard: (card: CardId) => void
  onSide: (side: Partial<VariantSide>) => void
  onDevice: (device: string) => void
  onRandom: () => void
  onCompare: () => void
  onApproved: () => void
  onReplay: () => void
  onCopy: () => void
  onExport: (format: ExportId) => void
  copied: boolean
  onOrient: () => void
  soloHref: string
  noting: boolean
  onToggleNotes: () => void
  notes: LabNote[]
  onCopyNotes: () => void
  onClearNotes: () => void
}) {
  return (
    <div className="slab-controls">
      <fieldset>
        <legend>Kart</legend>
        <select className="slab-select" aria-label="Kart" value={variant.card} onChange={(event) => onCard(event.target.value as CardId)}>
          {CARD_IDS.map((id, index) => (
            <option key={id} value={id}>{String(index + 1).padStart(2, '0')} {CARD_LABELS[id]}</option>
          ))}
        </select>
      </fieldset>
      <fieldset>
        <legend>Renk</legend>
        <div className="slab-swatches">
          {THEME_IDS.map((id) => (
            <button
              key={id}
              type="button"
              className="slab-swatch"
              aria-label={id}
              aria-pressed={variant.theme === id}
              style={{ background: THEMES[id].bg, boxShadow: `inset 0 0 0 4px ${THEMES[id].hi}` }}
              onClick={() => onSide({ theme: id })}
            />
          ))}
        </div>
      </fieldset>
      <Choice legend="Yazı ölçeği" value={variant.scale} options={[...SCALE_CHOICES]} onChange={(scale) => onSide({ scale })} />
      <Choice legend="Yerleşim" value={variant.layout} options={[...LAYOUT_CHOICES]} onChange={(layout) => onSide({ layout })} />
      <Choice legend="Poster" value={variant.poster} options={[...POSTER_CHOICES]} onChange={(poster) => onSide({ poster })} />
      <Choice legend="Hareket" value={variant.motion} options={[...MOTION_CHOICES]} onChange={(motion) => onSide({ motion })} />
      <fieldset>
        <legend>Cihaz</legend>
        <div className="slab-text">
          <button type="button" onClick={onOrient}>
            {variant.orient === 'land' ? 'Yatay' : variant.orient === 'port' ? 'Dikey' : 'Cihaz yönü'}
          </button>
          <a className="slab-link" href={soloHref} target="_blank" rel="noreferrer">Tam ekran</a>
        </div>
        <select className="slab-select" aria-label="Cihaz" value={variant.device} onChange={(event) => onDevice(event.target.value)}>
          <option value="live">Bu ekran</option>
          {STORY_VIEWPORTS.map((viewport) => (
            <option key={viewport.id} value={viewport.id}>{viewport.label} · {viewport.width}×{viewport.height}</option>
          ))}
        </select>
      </fieldset>
      <div className="slab-text">
        <button type="button" onClick={onRandom}>Rastgele</button>
        <button type="button" aria-pressed={variant.compare} onClick={onCompare}>Karşılaştır</button>
        <button type="button" onClick={onApproved}>Onaylı hali</button>
        <button type="button" onClick={onReplay}>Yeniden oynat</button>
        <button type="button" onClick={onCopy}>{copied ? 'Kopyalandı' : 'Linki kopyala'}</button>
        <button type="button" aria-pressed={noting} onClick={onToggleNotes}>{noting ? 'Not açık' : 'Not bırak'}</button>
        <button type="button" onClick={onCopyNotes}>Notları kopyala</button>
        <button type="button" onClick={onClearNotes}>Notları sil</button>
      </div>
      {notes.length > 0 ? (
        <ol className="slab-note-list">
          {notes.map((note) => (
            <li key={note.id}><a href={note.href}>{note.card}</a> · {note.device}: {note.text}</li>
          ))}
        </ol>
      ) : <p className="slab-note">Not bırak açıkken karta tıklayınca iğne düşer. Liste bu tarayıcıda durur.</p>}
      <fieldset>
        <legend>PNG</legend>
        <div className="slab-text">
          {(Object.keys(EXPORTS) as ExportId[]).map((id) => (
            <button key={id} type="button" data-export={id} onClick={() => onExport(id)}>{EXPORTS[id].label}</button>
          ))}
        </div>
      </fieldset>
      <p className="slab-note">
        Link, renk, yazı, yerleşim, poster ve hareketi taşır. Cihaz çerçevesi yaklaşık bir önizlemedir; kart o cihazın piksel kutusuna göre kurulur.
      </p>
    </div>
  )
}

function useNotes(encoded: string | null) {
  const [notes, setNotes] = useState<LabNote[]>([])
  useEffect(() => {
    const fromUrl = decodeNotes(encoded)
    const stored = loadNotes()
    const next = fromUrl.length > 0 ? fromUrl : stored
    setNotes(next)
    if (fromUrl.length > 0) saveNotes(next)
    const onStorage = (event: StorageEvent) => {
      if (event.key === 'mw-lab-notes') setNotes(loadNotes())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [encoded])
  const update = (next: LabNote[]) => {
    setNotes(next)
    saveNotes(next)
  }
  return { notes, update }
}

function PreviewFrame({
  variant,
  noting,
}: {
  variant: Variant
  noting: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const box = useSize(ref)
  const [live, setLive] = useState({ width: 1280, height: 800 })
  useEffect(() => {
    const read = () => setLive({ width: window.innerWidth, height: window.innerHeight })
    read()
    window.addEventListener('resize', read)
    return () => window.removeEventListener('resize', read)
  }, [])
  const device = viewportById(variant.device)
  const base = device ?? live
  const size = orientedSize(base.width, base.height, variant.orient)
  const scale = box.w > 0 && box.h > 0 ? Math.min((box.w - 8) / size.width, (box.h - 36) / size.height) : 0.2
  const previewParams = new URLSearchParams(variantQuery({
    ...variant,
    solo: true,
    device: 'live',
    compare: false,
  }).replace(/^\?/, ''))
  previewParams.set('solo', '1')
  if (noting) previewParams.set('note', '1')
  const src = `/lab?${previewParams.toString()}`
  const label = device ? device.label : 'Bu ekran'
  return (
    <div ref={ref} className="slab-cell">
      {scale > 0 ? (
        <div>
          <div className="slab-iframe-slot" style={{ width: Math.round(size.width * scale), height: Math.round(size.height * scale) }}>
            <iframe
              key={`${size.width}x${size.height}-${src}`}
              title={`${label} ${size.width}×${size.height}`}
              src={src}
              style={{ width: size.width, height: size.height, transform: `scale(${scale})` }}
            />
          </div>
          <p className="slab-device-label">{label} · {size.width}×{size.height}</p>
        </div>
      ) : null}
    </div>
  )
}

export default function LabApp() {
  const params = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const variant = useMemo(() => parseVariant(new URLSearchParams(params.toString())), [params])
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [playKey, setPlayKey] = useState(0)
  const [noting, setNoting] = useState(params.get('note') === '1')
  const [draft, setDraft] = useState<{ x: number, y: number } | null>(null)
  const [draftText, setDraftText] = useState('')
  const { notes, update } = useNotes(params.get('notes'))
  const [job, setJob] = useState<ExportId | null>(null)
  const exportRef = useRef<HTMLDivElement>(null)
  const story = getSemihStory()

  const commit = (next: Variant) => {
    const query = variantQuery(next)
    router.replace(query ? `${pathname}${query}` : pathname, { scroll: false })
  }

  const pickCard = (card: CardId) => {
    const stuck = variant.theme !== CARD_THEMES[variant.card]
    const next = { ...variant, card, theme: stuck ? variant.theme : CARD_THEMES[card] }
    const apply = () => commit(next)
    const start = (document as Document & { startViewTransition?: (callback: () => void) => void }).startViewTransition
    if (variant.motion === 'transit' && start) start.call(document, apply)
    else apply()
  }

  const cycleOrient = () => {
    const order = ['native', 'land', 'port'] as const
    const next = order[(order.indexOf(variant.orient) + 1) % order.length]
    commit({ ...variant, orient: next })
  }

  const soloHref = `/lab?${new URLSearchParams({
    ...Object.fromEntries(new URLSearchParams(variantQuery({ ...variant, solo: true, device: 'live', compare: false }).replace(/^\?/, ''))),
    solo: '1',
  }).toString()}`

  const saveDraft = () => {
    if (!draft || !draftText.trim()) return
    const note: LabNote = {
      id: `${Date.now()}`,
      text: draftText.trim(),
      x: draft.x,
      y: draft.y,
      card: variant.card,
      device: variant.device,
      href: window.location.href,
      at: new Date().toISOString(),
    }
    update([note, ...notes].slice(0, 40))
    setDraft(null)
    setDraftText('')
  }

  const share = async () => {
    const url = `${window.location.origin}${pathname}${variantQuery(variant)}`
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Movies Wrapped', url })
        return
      } catch {
        // The visitor dismissed the sheet. The link is still copied below.
      }
    }
    await navigator.clipboard.writeText(url)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return
      if (event.key === 'ArrowRight') pickCard(cardAt(cardIndex(variant.card) + 1))
      if (event.key === 'ArrowLeft') pickCard(cardAt(cardIndex(variant.card) - 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  useEffect(() => {
    if (!job) return
    let cancel = false
    const spec = EXPORTS[job]
    const finish = async () => {
      const root = exportRef.current
      if (!root) return
      document.body.dataset.exportStatus = 'running'
      try {
        if (document.fonts) await document.fonts.ready
        await Promise.all([...root.querySelectorAll('img')].map((image) => image.decode().catch(() => undefined)))
        await new Promise((resolve) => requestAnimationFrame(() => resolve(null)))
        if (cancel) return
        const canvas = await html2canvas(root, {
          width: spec.w,
          height: spec.h,
          scale: 1,
          backgroundColor: THEMES[variant.theme].bg,
          useCORS: true,
          logging: false,
        })
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
        if (!blob) throw new Error('Export did not produce a file')
        const dimensions = await readPngDimensions(blob)
        if (dimensions?.width !== spec.w || dimensions.height !== spec.h) {
          throw new Error(`Export was ${dimensions?.width}×${dimensions?.height}`)
        }
        const link = document.createElement('a')
        link.href = URL.createObjectURL(blob)
        link.download = `${variant.card}-${spec.label.replace('×', 'x')}.png`
        link.click()
        window.setTimeout(() => URL.revokeObjectURL(link.href), 1500)
        document.body.dataset.exportStatus = 'complete'
      } catch (error) {
        document.body.dataset.exportStatus = error instanceof Error ? error.message : 'export failed'
      } finally {
        if (!cancel) setJob(null)
      }
    }
    const timer = window.setTimeout(() => { void finish() }, 60)
    return () => {
      cancel = true
      window.clearTimeout(timer)
    }
  }, [job, variant.card, variant.theme])

  const sideB: Variant = { ...variant, ...variant.b }
  const exportSpec = job ? EXPORTS[job] : null
  const controlProps = {
    variant,
    onCard: pickCard,
    onSide: (side: Partial<VariantSide>) => commit({ ...variant, ...side }),
    onDevice: (device: string) => commit({ ...variant, device }),
    onRandom: () => commit({ ...variant, ...randomSide() }),
    onCompare: () => commit({ ...variant, compare: !variant.compare, b: variant.compare ? variant.b : randomSide() }),
    onApproved: () => commit({ ...variant, ...approvedSide(variant.card), compare: false }),
    onReplay: () => setPlayKey((value) => value + 1),
    onCopy: () => { void share() },
    onExport: (format: ExportId) => setJob(format),
    copied,
    onOrient: cycleOrient,
    soloHref,
    noting,
    onToggleNotes: () => setNoting((value) => !value),
    notes,
    onCopyNotes: () => {
      const encoded = encodeNotes(notes)
      const page = `${window.location.origin}/lab?notes=${encoded}`
      const body = encoded.length < 1600 ? `${notesToMarkdown(notes)}\n\n${page}` : notesToMarkdown(notes)
      void navigator.clipboard.writeText(body)
    },
    onClearNotes: () => update([]),
  }

  if (variant.solo) {
    return (
      <div
        className="slab-fill"
        data-ready="true"
        data-card={variant.card}
        data-layout={variant.layout}
        data-motion={variant.motion}
        onClick={(event) => {
          if (!noting) return
          const target = event.target as HTMLElement
          if (target.closest('button, a, textarea, input')) return
          const card = (event.currentTarget.querySelector('.slab-card') ?? event.currentTarget) as HTMLElement
          const rect = card.getBoundingClientRect()
          setDraft({
            x: Math.min(0.92, Math.max(0.04, (event.clientX - rect.left) / rect.width)),
            y: Math.min(0.92, Math.max(0.04, (event.clientY - rect.top) / rect.height)),
          })
        }}
      >
        <div className="slab-stage" style={{ width: '100%', height: '100%' }}>
          <StoryCard key={playKey} story={story} card={variant.card} side={variant} frame="story" play onShare={() => { void share() }} onSave={() => setJob('story')} />
        </div>
        {notes.filter((note) => note.card === variant.card).map((note, index) => (
          <button key={note.id} type="button" className="slab-pin" style={{ left: `${note.x * 100}%`, top: `${note.y * 100}%` }} title={note.text}>{index + 1}</button>
        ))}
        {draft ? (
          <form className="slab-note-pop" style={{ left: `${draft.x * 100}%`, top: `${draft.y * 100}%` }} onSubmit={(event) => { event.preventDefault(); saveDraft() }}>
            <textarea aria-label="Not" value={draftText} onChange={(event) => setDraftText(event.target.value)} />
            <button type="submit" className="slab-link">Kaydet</button>
          </form>
        ) : null}
        <a className="slab-link slab-exit" href={variantQuery({ ...variant, solo: false }) || '/lab'}>Laboratuvar</a>
      </div>
    )
  }

  return (
    <div
      className="slab-app"
      data-ready="true"
      data-card={variant.card}
      data-theme={variant.theme}
      data-scale={variant.scale}
      data-layout={variant.layout}
      data-poster={variant.poster}
      data-motion={variant.motion}
      data-device={variant.device}
      data-compare={variant.compare ? '1' : '0'}
    >
      <header className="slab-top">
        <button type="button" aria-label="Önceki kart" onClick={() => pickCard(cardAt(cardIndex(variant.card) - 1))}>‹</button>
        <strong>{CARD_LABELS[variant.card]}</strong>
        <button type="button" aria-label="Sonraki kart" onClick={() => pickCard(cardAt(cardIndex(variant.card) + 1))}>›</button>
        <button type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)}>Kontroller</button>
      </header>
      <div className="slab-main">
        <div className={variant.compare ? 'slab-compare' : 'slab-compare'} style={variant.compare ? undefined : { gridTemplateRows: '1fr', gridTemplateColumns: '1fr' }}>
          <PreviewFrame key={playKey} variant={variant} noting={noting} />
          {variant.compare ? <PreviewFrame key={`b-${playKey}`} variant={sideB} noting={noting} /> : null}
        </div>
      </div>
      <aside className="slab-panel">
        <p className="slab-kicker" style={{ fontFamily: 'var(--slab-mono), monospace', letterSpacing: '0.08em', textTransform: 'uppercase', fontSize: 12 }}>Movies Wrapped · laboratuvar</p>
        <h1>{CARD_LABELS[variant.card]}</h1>
        <Controls {...controlProps} onCard={(card) => { pickCard(card) }} />
      </aside>
      <aside className="slab-drawer" data-open={open ? 'true' : 'false'}>
        <Controls {...controlProps} onCard={(card) => { pickCard(card); setOpen(false) }} />
      </aside>
      {exportSpec ? (
        <div
          ref={exportRef}
          aria-hidden="true"
          style={{
            position: 'fixed',
            left: -20000,
            top: 0,
            width: exportSpec.w,
            height: exportSpec.h,
            background: THEMES[variant.theme].bg,
          }}
        >
          <StoryCard
            story={story}
            card={variant.card}
            side={variant}
            frame={exportSpec.frame}
            mode="export"
            play={false}
            exportUnit={exportSpec.frame === 'wide'
              ? Math.min(1.15 * exportSpec.h / 100, 0.62 * exportSpec.w / 100)
              : Math.min(exportSpec.w / 100, 0.5625 * exportSpec.h / 100)}
          />
        </div>
      ) : null}
    </div>
  )
}
