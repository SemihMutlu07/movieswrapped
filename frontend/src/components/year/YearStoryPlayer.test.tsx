import { act, fireEvent, render, screen } from '@testing-library/react'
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
    // FileReader answers on a real macrotask, which fake timers do not drive; rAF waits need the fake clock.
    for (let turn = 0; turn < 400 && document.querySelector('.year-share-go:disabled'); turn += 1) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(20)
        await new Promise<void>((resolve) => setImmediate(resolve))
      })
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

  it.each<[string, RegExp]>([
    ['colour', /^orange$/i],
    ['design', /^picks$/i],
  ])('6: changing %s clears the export note', async (_, name) => {
    onShare()
    await save(/download png/i)
    expect(note()).toBe('Downloaded')
    fireEvent.click(screen.getByRole('button', { name }))
    expect(note()).toBe('')
  })

  it('4: keeps the missing poster note on the default badge design', async () => {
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

  it('shows every share design without any picks drawer or username', () => {
    onShare()
    expect(screen.queryAllByTestId('year-picks-drawer')).toHaveLength(0)
    for (const card of document.querySelectorAll('[data-share-card="true"]')) {
      expect(card.textContent).not.toContain('@yeliz')
      expect(card.textContent).not.toContain('Film of the year')
    }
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
