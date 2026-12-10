'use client'

import html2canvas from 'html2canvas'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'

import { readPngDimensions } from '@/components/share/modal/exportUtils'
import { getSemihStory } from '@/lib/story-lab/fixture'
import { THEMES } from '@/lib/story-lab/variant'
import { isWideStage, stageForViewport, STORY_VIEWPORTS, viewportById } from '@/lib/story-lab/viewports'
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

import { StoryCard, type CardFrame } from './StoryCard'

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
      </div>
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

function FitCard({
  variant,
  playKey,
  onShare,
  onSave,
}: {
  variant: Variant
  playKey: number
  onShare: () => void
  onSave: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const box = useSize(ref)
  const story = getSemihStory()
  const preview = viewportById(variant.device)
  const wide = !preview && box.h > 0 && isWideStage(box.w, box.h)
  const live = wide
    ? { width: box.w, height: box.h, frame: 'wide' as CardFrame }
    : {
      width: Math.min(box.w, box.h * 9 / 16),
      height: 0,
      frame: 'story' as CardFrame,
    }
  if (!wide) live.height = live.width * 16 / 9
  const deviceStage = preview ? stageForViewport(preview.width, preview.height) : null
  const scale = deviceStage
    ? Math.min((box.w - 8) / deviceStage.width, (box.h - 28) / deviceStage.height)
    : 1

  return (
    <div ref={ref} className="slab-cell">
      {deviceStage && scale > 0 && box.w > 0 ? (
        <div>
          <div className="slab-device-slot" style={{ width: deviceStage.width * scale, height: deviceStage.height * scale }}>
            <div className="slab-stage slab-device" style={{ width: deviceStage.width, height: deviceStage.height, transform: `scale(${scale})` }}>
              <StoryCard key={playKey} story={story} card={variant.card} side={variant} frame={deviceStage.frame} play onShare={onShare} onSave={onSave} />
            </div>
          </div>
          <p className="slab-device-label">{preview?.label} · {preview?.width}×{preview?.height}</p>
        </div>
      ) : null}
      {!deviceStage && live.width > 0 && live.height > 0 ? (
        <div className="slab-stage" style={{ width: live.width, height: live.height }}>
          <StoryCard key={playKey} story={story} card={variant.card} side={variant} frame={live.frame} play onShare={onShare} onSave={onSave} />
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
  const [job, setJob] = useState<ExportId | null>(null)
  const exportRef = useRef<HTMLDivElement>(null)
  const story = getSemihStory()

  const commit = (next: Variant) => {
    const query = variantQuery(next)
    router.replace(query ? `${pathname}${query}` : pathname, { scroll: false })
  }

  const pickCard = (card: CardId) => {
    const stuck = variant.theme !== CARD_THEMES[variant.card]
    commit({ ...variant, card, theme: stuck ? variant.theme : CARD_THEMES[card] })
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
          <FitCard variant={variant} playKey={playKey} onShare={() => { void share() }} onSave={() => setJob('story')} />
          {variant.compare ? <FitCard variant={sideB} playKey={playKey} onShare={() => { void share() }} onSave={() => setJob('story')} /> : null}
        </div>
      </div>
      <aside className="slab-panel">
        <p className="slab-kicker" style={{ fontFamily: 'var(--slab-mono), monospace', letterSpacing: '0.08em', textTransform: 'uppercase', fontSize: 12 }}>Movies Wrapped · laboratuvar</p>
        <h1>{CARD_LABELS[variant.card]}</h1>
        <Controls
          variant={variant}
          onCard={pickCard}
          onSide={(side) => commit({ ...variant, ...side })}
          onDevice={(device) => commit({ ...variant, device })}
          onRandom={() => commit({ ...variant, ...randomSide() })}
          onCompare={() => commit({ ...variant, compare: !variant.compare, b: variant.compare ? variant.b : randomSide() })}
          onApproved={() => commit({ ...variant, ...approvedSide(variant.card), compare: false })}
          onReplay={() => setPlayKey((value) => value + 1)}
          onCopy={() => { void share() }}
          onExport={(format) => setJob(format)}
          copied={copied}
        />
      </aside>
      <aside className="slab-drawer" data-open={open ? 'true' : 'false'}>
        <Controls
          variant={variant}
          onCard={(card) => { pickCard(card); setOpen(false) }}
          onSide={(side) => commit({ ...variant, ...side })}
          onDevice={(device) => commit({ ...variant, device })}
          onRandom={() => commit({ ...variant, ...randomSide() })}
          onCompare={() => commit({ ...variant, compare: !variant.compare, b: variant.compare ? variant.b : randomSide() })}
          onApproved={() => commit({ ...variant, ...approvedSide(variant.card), compare: false })}
          onReplay={() => setPlayKey((value) => value + 1)}
          onCopy={() => { void share() }}
          onExport={(format) => setJob(format)}
          copied={copied}
        />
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
