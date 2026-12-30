import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { storyFixture } from '@/lib/story-year/fixtures'
import { yearStoryFromPayload } from '@/lib/story-year/fromYearPayload'
import * as plan from '@/lib/wrap/plan'

import { YearStoryPlayer } from './YearStoryPlayer'

vi.mock('html-to-image', () => ({ toBlob: vi.fn(async () => new Blob(['png'], { type: 'image/png' })) }))
vi.mock('@/components/share/modal/exportUtils', () => ({ readPngDimensions: async () => ({ width: 1080, height: 1920 }) }))

const story = yearStoryFromPayload(storyFixture('compare')!.payload)
const beats = [...plan.wrapPlan(story).map((item) => item.id).filter((id) => id !== '00-durum' && id !== '12-paylas'), 'share']

/** jsdom has no PointerEvent, so coordinates would be lost. */
class TestPointerEvent extends MouseEvent {
  pointerId = 1
}

const root = () => screen.getByTestId('year-story')
const stage = () => document.querySelector('.year-player-stage') as HTMLElement
const index = () => beats.indexOf(root().getAttribute('data-beat') as (typeof beats)[number])
const paused = () => root().getAttribute('data-paused') === 'true'
const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })
const down = () => fireEvent.pointerDown(stage(), { clientX: 200, clientY: 200 })
const up = (on: Element = stage()) => fireEvent.pointerUp(on, { clientX: 200, clientY: 200 })
const pauseButton = () => document.querySelector('.year-pause') as HTMLButtonElement | null

function visibility(state: 'hidden' | 'visible') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: state })
  fireEvent(document, new Event('visibilitychange'))
}

describe('year story player', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'Date'] })
    vi.stubGlobal('PointerEvent', TestPointerEvent)
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, blob: async () => new Blob(['i'], { type: 'image/png' }) })))
    URL.createObjectURL = vi.fn(() => 'blob:x')
    URL.revokeObjectURL = vi.fn()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  })
  afterEach(() => {
    visibility('visible')
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  const onShare = () => render(<YearStoryPlayer story={story} initialBeat="share" />)
  const save = async (name: RegExp) => {
    fireEvent.click(screen.getByRole('button', { name }))
    // FileReader answers on a real macrotask, which fake timers do not drive.
    for (let turn = 0; turn < 200 && document.querySelector('.year-share-go:disabled'); turn += 1) {
      await act(() => new Promise<void>((resolve) => setImmediate(resolve)))
    }
  }
  const note = () => document.querySelector('.year-share-note')?.textContent ?? ''

  it('2: a closed share sheet shows no error', async () => {
    vi.stubGlobal('navigator', { languages: ['en'], canShare: () => true, share: vi.fn().mockRejectedValue(new DOMException('no', 'AbortError')) })
    onShare()
    await save(/share image/i)
    expect(note()).toBe('')
  })

  it('4: says a poster is missing instead of claiming success', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false })))
    onShare()
    await save(/download png/i)
    expect(note()).toMatch(/poster is missing/i)
  })

  it.each<[string, RegExp, boolean]>([
    ['colour', /^orange$/i, false],
    ['design', /^picks$/i, false],
    ['film', /change film/i, true],
  ])('6: changing %s clears the export note', async (_, name, crownFirst) => {
    onShare()
    if (crownFirst) fireEvent.click(screen.getByRole('button', { name: /^crown$/i }))
    await save(/download png/i)
    expect(note()).toBe('Downloaded')
    fireEvent.click(screen.getByRole('button', { name }))
    expect(note()).toBe('')
  })

  it('4: keeps the missing poster note on the default crown design', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false })))
    onShare()
    await save(/download png/i)
    expect(note()).toMatch(/poster is missing/i)
    expect(note()).not.toMatch(/downloaded/i)
  })

  it.each(['pointerUp', 'pointerCancel'] as const)('7: a hold ending in %s keeps an explicit pause', async (end) => {
    render(<YearStoryPlayer story={story} />)
    fireEvent.click(pauseButton()!)
    down()
    await wait(400)
    fireEvent[end](stage())
    expect(paused()).toBe(true)
    expect(index()).toBe(0)
  })

  it('picks favorite director and actor independently and syncs preview with the export card', () => {
    onShare()
    fireEvent.click(screen.getByRole('button', { name: /^picks$/i }))
    expect(screen.queryByTestId('year-picks-drawer')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /^favorites$/i }))
    const drawer = screen.getByTestId('year-picks-drawer')
    const groups = within(drawer).getAllByRole('group')
    expect(groups).toHaveLength(2)
    const directorButtons = within(drawer).getByRole('group', { name: /director/i }).querySelectorAll('button')
    const actorButtons = within(drawer).getByRole('group', { name: /actor/i }).querySelectorAll('button')
    expect(directorButtons[0].getAttribute('aria-pressed')).toBe('true')
    expect(actorButtons[0].getAttribute('aria-pressed')).toBe('true')
    const directorButton = [...directorButtons].find((button) => button.getAttribute('aria-pressed') === 'false')!
    const actorButton = [...actorButtons].find((button) => button.getAttribute('aria-pressed') === 'false')!
    const directorName = directorButton.querySelector('.year-pick-name')!.textContent!
    const actorName = actorButton.querySelector('.year-pick-name')!.textContent!
    fireEvent.click(directorButton)
    expect(directorButton.getAttribute('aria-pressed')).toBe('true')
    expect(actorButtons[0].getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(actorButton)
    expect(actorButton.getAttribute('aria-pressed')).toBe('true')
    expect(directorButton.getAttribute('aria-pressed')).toBe('true')
    const preview = document.querySelector('.year-player-slide [data-share-card="true"]')!
    const exported = document.querySelector('.year-share-export [data-share-card="true"]')!
    for (const card of [preview, exported]) {
      expect(card.textContent).toContain('Director')
      expect(card.textContent).toContain(directorName)
      expect(card.textContent).toContain('Actor / Actress')
      expect(card.textContent).toContain(actorName)
    }
    expect(exported.querySelector('button')).toBeNull()
    expect(drawer.querySelectorAll('button[aria-pressed="true"]')).toHaveLength(2)
  })

  it('closes the picks drawer, traps Tab, returns focus, and renders an empty target', () => {
    render(<YearStoryPlayer story={story} initialBeat="share" />)
    fireEvent.click(screen.getByRole('button', { name: /^picks$/i }))
    const toggle = screen.getByRole('button', { name: /^favorites$/i })
    fireEvent.click(toggle)
    const drawer = screen.getByTestId('year-picks-drawer')
    expect(toggle.getAttribute('aria-controls')).toBe(drawer.id)
    const buttons = within(drawer).getAllByRole('button')
    buttons[buttons.length - 1].focus()
    fireEvent.keyDown(document, { key: 'Tab' })
    expect(document.activeElement).toBe(buttons[0])
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(buttons[buttons.length - 1])
    fireEvent.click(screen.getByRole('button', { name: /^close$/i }))
    expect(screen.queryByTestId('year-picks-drawer')).toBeNull()
    expect(document.activeElement).toBe(toggle)
    fireEvent.click(toggle)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByTestId('year-picks-drawer')).toBeNull()
    expect(document.activeElement).toBe(toggle)
  })

  it('resets favorite people for another diary and handles a diary without credits', () => {
    const { rerender } = render(<YearStoryPlayer story={story} initialBeat="share" />)
    fireEvent.click(screen.getByRole('button', { name: /^picks$/i }))
    fireEvent.click(screen.getByRole('button', { name: /^favorites$/i }))
    const directorButtons = () => within(screen.getByTestId('year-picks-drawer')).getByRole('group', { name: /director/i }).querySelectorAll('button')
    const second = [...directorButtons()].find((button) => button.getAttribute('aria-pressed') === 'false')!
    const secondName = second.querySelector('.year-pick-name')!.textContent
    fireEvent.click(second)
    expect(document.querySelector('.year-player-slide')!.textContent).toContain(secondName!)
    const other = structuredClone(yearStoryFromPayload(storyFixture('compare')!.payload))
    other.username = 'baska'
    other.films = [...other.films].reverse()
    rerender(<YearStoryPlayer story={other} initialBeat="share" />)
    fireEvent.click(screen.getByRole('button', { name: /^favorites$/i }))
    const resetButtons = directorButtons()
    expect(resetButtons[0].getAttribute('aria-pressed')).toBe('true')
    expect(document.querySelector('.year-player-slide')!.textContent).toContain('@baska')
    expect(document.querySelector('.year-player-slide')!.textContent).not.toContain(secondName!)
    rerender(<YearStoryPlayer story={yearStoryFromPayload(storyFixture('no-credits')!.payload)} initialBeat="share" />)
    fireEvent.click(screen.getByRole('button', { name: /^favorites$/i }))
    expect(screen.getAllByText(/no credits in this diary/i).length).toBeGreaterThan(0)
    const emptyToggle = screen.getByRole('button', { name: /^favorites$/i })
    expect(document.getElementById(emptyToggle.getAttribute('aria-controls')!)).not.toBeNull()
    const cards = document.querySelectorAll('[data-share-card="true"]')
    for (const card of cards) expect(card.querySelectorAll('.pick[data-empty="true"]')).toHaveLength(2)
  })

  it('keeps the next control on the weekday card', () => {
    const heavy = yearStoryFromPayload(storyFixture('heavy')!.payload)
    render(<YearStoryPlayer story={heavy} initialBeat="30-gunler" />)
    expect(root().getAttribute('data-beat')).toBe('30-gunler')
    expect(root().getAttribute('data-touch')).toBe('true')
    expect(document.querySelector('.year-hit-next')).not.toBeNull()
  })

  it('8: a press across the end of a card moves one card', async () => {
    render(<YearStoryPlayer story={story} />)
    await wait(5300)
    expect(index()).toBe(0)
    down()
    await wait(150)
    expect(index()).toBe(1)
    up()
    expect(index()).toBe(1)
  })

  it('9: time in a hidden tab does not count', async () => {
    render(<YearStoryPlayer story={story} />)
    await wait(1000)
    act(() => visibility('hidden'))
    await wait(60_000)
    act(() => visibility('visible'))
    await wait(100)
    expect(index()).toBe(0)
    await wait(4600)
    expect(index()).toBe(1)
  })

  it('10: a mouse hold released outside the stage lets go', async () => {
    render(<YearStoryPlayer story={story} />)
    down()
    await wait(400)
    expect(paused()).toBe(true)
    up(document.body)
    expect(paused()).toBe(false)
    expect(index()).toBe(0)
  })

  it('perf: the plan is not rebuilt on every animation frame', async () => {
    const spy = vi.spyOn(plan, 'wrapPlan')
    render(<YearStoryPlayer story={story} />)
    await wait(100)
    const before = spy.mock.calls.length
    await wait(1000)
    expect(spy.mock.calls.length).toBe(before)
  })

  it('random events keep the index, one-card moves and the explicit pause', async () => {
    let seed = 20261228
    const random = () => {
      seed = (seed + 0x6d2b79f5) | 0
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    const key = (value: string) => { fireEvent.keyDown(document.body, { key: value }) }
    const tapOn = async (selector: string) => {
      const target = document.querySelector(selector) ?? stage()
      fireEvent.pointerDown(target, { clientX: 200, clientY: 200 })
      await wait(Math.floor(random() * 200))
      up(document.querySelector(selector) ?? stage())
    }
    /** Each returns whether it toggled the explicit pause. */
    const events: Record<string, () => Promise<boolean> | boolean> = {
      next: async () => { await tapOn('.year-hit-next'); return false },
      back: async () => { await tapOn('.year-hit-back'); return false },
      hold: async () => { down(); await wait(250 + Math.floor(random() * 2000)); up(random() < 0.3 ? document.body : stage()); return false },
      cancel: async () => { down(); await wait(Math.floor(random() * 600)); fireEvent.pointerCancel(stage()); return false },
      pause: () => { const button = pauseButton(); if (!button) return false; fireEvent.click(button); return true },
      space: () => { key(' '); return true },
      right: () => { key('ArrowRight'); return false },
      left: () => { key('ArrowLeft'); return false },
      hidden: () => { act(() => visibility('hidden')); return false },
      shown: () => { act(() => visibility('visible')); return false },
      wait: async () => { await wait(Math.floor(random() * 9000)); return false },
    }
    const names = Object.keys(events)
    render(<YearStoryPlayer story={story} />)
    let explicit = false
    for (let step = 0; step < 500; step += 1) {
      // Go back to the start now and then: the share page has no stage.
      if (index() === beats.length - 1 && random() < 0.5) {
        fireEvent.click(screen.getByRole('button', { name: /play again/i }))
        explicit = false
      }
      const name = names[Math.floor(random() * names.length)]
      const from = index()
      const toggled = await events[name]()
      const at = index()
      const label = `step ${step} ${name} ${from}->${at}`
      expect(at >= 0 && at < beats.length, label).toBe(true)
      if (name !== 'wait') expect(Math.abs(at - from), label).toBeLessThanOrEqual(1)
      if (at !== from) explicit = false
      else if (toggled) explicit = !explicit
      expect(paused(), label).toBe(explicit)
    }
  }, 60_000)
})
