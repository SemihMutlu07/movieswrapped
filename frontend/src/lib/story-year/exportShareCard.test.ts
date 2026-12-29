import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { downloadBlob, exportSharePng, shareImageFile } from './exportShareCard'

const toBlob = vi.hoisted(() => vi.fn())
vi.mock('html-to-image', () => ({ toBlob }))
vi.mock('@/components/share/modal/exportUtils', () => ({ readPngDimensions: async () => ({ width: 1080, height: 1920 }) }))

const png = () => new Blob(['png'], { type: 'image/png' })
const ok = () => ({ ok: true, blob: async () => png() })

function mount() {
  document.body.innerHTML = '<div class="host"><article><p>old</p><img src="https://x.test/old.jpg"></article></div>'
  return document.querySelector('article')!
}

describe('share export', () => {
  beforeEach(() => {
    toBlob.mockReset().mockResolvedValue(png())
    URL.createObjectURL = vi.fn(() => 'blob:x')
    URL.revokeObjectURL = vi.fn()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  it('1: exports a snapshot of the tap and leaves the live poster alone', async () => {
    let answer: (value: unknown) => void = () => {}
    vi.stubGlobal('fetch', vi.fn(() => new Promise((resolve) => { answer = resolve })))
    const root = mount()
    const image = root.querySelector('img')!
    const done = exportSharePng(root)
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled())
    // Design changes while the poster is still loading.
    root.querySelector('p')!.textContent = 'new'
    image.src = 'https://x.test/new.jpg'
    answer(ok())
    await done
    expect(image.getAttribute('src')).toBe('https://x.test/new.jpg')
    const shot = toBlob.mock.calls[0][0] as HTMLElement
    expect(shot.textContent).toBe('old')
    expect(shot.querySelector('img')!.src).toMatch(/^data:/)
    expect(document.querySelectorAll('article')).toHaveLength(1)
  })

  it('inlines SVG poster images and skips grain data URLs', async () => {
    const fetch = vi.fn(async () => ok())
    vi.stubGlobal('fetch', fetch)
    document.body.innerHTML = `<div class="host"><article><svg>
      <defs><pattern id="p"><image href="data:image/png;base64,grain" width="4" height="4"/></pattern></defs>
      <image href="https://x.test/poster.jpg" width="10" height="10"/>
    </svg></article></div>`
    const root = document.querySelector('article')!
    const result = await exportSharePng(root)
    expect(result.missing).toBe(0)
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch).toHaveBeenCalledWith('https://x.test/poster.jpg', { mode: 'cors' })
    const shot = toBlob.mock.calls[0][0] as HTMLElement
    const images = shot.querySelectorAll('image')
    expect(images[1].getAttribute('href')).toMatch(/^data:/)
    expect(shot.querySelector('image[href^="data:image/png;base64,grain"]')).not.toBeNull()
    expect(root.querySelectorAll('image')[1].getAttribute('href')).toBe('https://x.test/poster.jpg')
  })

  it('retries a failed SVG poster once and blanks the external reference', async () => {
    const fetch = vi.fn(async () => ({ ok: false }))
    vi.stubGlobal('fetch', fetch)
    document.body.innerHTML = '<div class="host"><article><svg><image href="https://x.test/missing.jpg" width="10" height="10"/></svg></article></div>'
    const root = document.querySelector('article')!
    const result = await exportSharePng(root)
    expect(result.missing).toBe(1)
    expect(fetch).toHaveBeenCalledTimes(2)
    const shot = toBlob.mock.calls[0][0] as HTMLElement
    const href = shot.querySelector('image')!.getAttribute('href')!
    expect(href).toMatch(/^data:image\/svg\+xml/)
    expect(root.querySelector('image')!.getAttribute('href')).toBe('https://x.test/missing.jpg')
  })

  it('keeps cloned SVG defs isolated from the live preview', async () => {
    document.body.innerHTML = `<div class="host"><article>
      <svg><defs>
        <radialGradient id="orb-orange"><stop offset="0%"/></radialGradient>
        <clipPath id="clip-0"><circle r="5"/></clipPath>
      </defs>
      <circle fill="url(#orb-orange)" clip-path="url(#clip-0)"/>
      <use href="#orb-orange"/>
      </svg>
    </article></div>`
    const root = document.querySelector('article')!
    await exportSharePng(root)
    const shot = toBlob.mock.calls[0][0] as HTMLElement
    const liveIds = [...root.querySelectorAll('[id]')].map((el) => el.id)
    const shotIds = [...shot.querySelectorAll('[id]')].map((el) => el.id)
    expect(shotIds).toHaveLength(2)
    expect(shotIds.every((id) => !liveIds.includes(id))).toBe(true)
    const circle = shot.querySelector('svg > circle')!
    expect(circle.getAttribute('fill')).toBe(`url(#${shotIds.find((id) => id.endsWith('orb-orange'))})`)
    expect(circle.getAttribute('clip-path')).toBe(`url(#${shotIds.find((id) => id.endsWith('clip-0'))})`)
    expect(shot.querySelector('use')!.getAttribute('href')).toBe(`#${shotIds.find((id) => id.endsWith('orb-orange'))}`)
    expect(root.querySelector('[id]')!.id).toBe('orb-orange')
  })

  it('4: retries a poster once and reports it when it still fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false })))
    const result = await exportSharePng(mount())
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(result.missing).toBe(1)
  })

  it('4: a retry that works is not reported', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new TypeError('net')).mockResolvedValue(ok()))
    expect((await exportSharePng(mount())).missing).toBe(0)
  })

  const share = (name: string) => {
    vi.stubGlobal('navigator', { canShare: () => true, share: vi.fn().mockRejectedValue(new DOMException('no', name)) })
    return shareImageFile(png(), 't', 'a.png')
  }

  it('2: closing the share sheet is a cancelled result', async () => {
    await expect(share('AbortError')).resolves.toBe('cancelled')
    expect(URL.createObjectURL).not.toHaveBeenCalled()
  })

  it('5: an expired share permission falls back to the download', async () => {
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    await expect(share('NotAllowedError')).resolves.toBe('downloaded')
    expect(URL.createObjectURL).toHaveBeenCalled()
  })

  it('5: keeps the object URL alive after the click, then frees it', () => {
    vi.useFakeTimers()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    downloadBlob(png(), 'a.png')
    expect(URL.revokeObjectURL).not.toHaveBeenCalled()
    vi.runAllTimers()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:x')
  })
})
