import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'

const HOLD_MS = 220
const SWIPE_PX = 48

/**
 * Tap, swipe, hold and arrow keys for a deck of cards.
 * `timing` gives a card's length in ms, or null for a card that waits for the person.
 */
export function useStoryPlayer({ count, start = 0, timing }: { count: number, start?: number, timing: (index: number) => number | null }) {
  const [index, setIndex] = useState(start)
  /** An explicit pause: the button or Space. A finger on the stage is `holding`, never this. */
  const [paused, setPaused] = useState(false)
  const [holding, setHolding] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [progress, setProgress] = useState(0)
  /** How far into the card we are, so letting go of a hold carries on instead of starting over. */
  const elapsedRef = useRef(0)
  const holdRef = useRef<{ x: number, from: number, timer: number, held: boolean } | null>(null)
  const length = timing(index)
  const stopped = paused || holding

  const go = useCallback((next: number) => {
    setIndex(Math.max(0, Math.min(count - 1, next)))
    setProgress(0)
  }, [count])

  useEffect(() => { elapsedRef.current = 0 }, [index])

  useEffect(() => {
    const onVisibility = () => setHidden(document.visibilityState === 'hidden')
    onVisibility()
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  // The release can land outside the stage, or on a control that stops propagation: listen in capture.
  useEffect(() => {
    function release() {
      window.clearTimeout(holdRef.current?.timer)
      setHolding(false)
    }
    window.addEventListener('pointerup', release, true)
    window.addEventListener('pointercancel', release, true)
    return () => {
      release()
      window.removeEventListener('pointerup', release, true)
      window.removeEventListener('pointercancel', release, true)
    }
  }, [])

  useEffect(() => {
    if (stopped || hidden || length == null) return
    let frame = 0
    let painted = -1
    const started = performance.now() - elapsedRef.current
    const tick = (now: number) => {
      elapsedRef.current = now - started
      const t = Math.min(1, elapsedRef.current / length)
      // Keep the bar moving without rebuilding the whole player every frame.
      if (t >= 1 || now - painted >= 50) {
        painted = now
        setProgress(t)
      }
      if (t >= 1) {
        setIndex((current) => Math.min(count - 1, current + 1))
        setProgress(0)
        return
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [index, count, length, stopped, hidden])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'ArrowRight') go(index + 1)
      if (event.key === 'ArrowLeft') go(index - 1)
      if (event.key === ' ' && !(event.target as HTMLElement).closest?.('button, a')) {
        event.preventDefault()
        setPaused((value) => !value)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, index])

  function onPointerDown(event: ReactPointerEvent) {
    // Something to drag or scroll: the finger belongs to it, not to the story.
    if ((event.target as HTMLElement).closest('[data-free]')) return
    window.clearTimeout(holdRef.current?.timer)
    const hold = { x: event.clientX, from: index, held: false, timer: 0 }
    hold.timer = window.setTimeout(() => {
      hold.held = true
      setHolding(true)
    }, HOLD_MS)
    holdRef.current = hold
  }

  function onPointerUp(event: ReactPointerEvent) {
    const hold = holdRef.current
    holdRef.current = null
    if (!hold || hold.held) return
    const target = event.target as HTMLElement
    if (target.closest('button:not(.year-hit), a')) return
    // One gesture, one card, counted from where the press began: the clock may have moved on since.
    const move = (step: 1 | -1) => {
      if (hold.from + step !== index) go(hold.from + step)
    }
    const dx = event.clientX - hold.x
    if (Math.abs(dx) > SWIPE_PX) {
      move(dx < 0 ? 1 : -1)
      return
    }
    if (target.closest('.year-hit')) {
      move(target.closest('.year-hit-back') ? -1 : 1)
      return
    }
    const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect()
    move(event.clientX - bounds.left < bounds.width * 0.32 ? -1 : 1)
  }

  /** The tap zones. A real tap is handled on the stage, so a hold or a swipe can start on them too; this is for the keyboard. */
  const hit = (step: 1 | -1) => ({ onClick: (event: { detail: number }) => { if (event.detail === 0) go(index + step) } })

  const stage = { onPointerDown, onPointerUp, onPointerCancel: () => { holdRef.current = null } }
  return { index, setIndex, go, paused, setPaused, stopped, progress, stage, hit }
}
