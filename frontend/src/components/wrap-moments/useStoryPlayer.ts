import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'

const HOLD_MS = 220
const SWIPE_PX = 48

/**
 * Tap, swipe, hold and arrow keys for a deck of cards.
 * `timing` gives a card's length in ms, or null for a card that waits for the person.
 */
export function useStoryPlayer({ count, start = 0, timing }: { count: number, start?: number, timing: (index: number) => number | null }) {
  const [index, setIndex] = useState(start)
  const [paused, setPaused] = useState(false)
  const [progress, setProgress] = useState(0)
  /** How far into the card we are, so letting go of a hold carries on instead of starting over. */
  const elapsedRef = useRef(0)
  const holdRef = useRef<{ x: number, y: number, at: number, held: boolean } | null>(null)
  const length = timing(index)

  const go = useCallback((next: number) => {
    setIndex(Math.max(0, Math.min(count - 1, next)))
    setProgress(0)
  }, [count])

  useEffect(() => { elapsedRef.current = 0 }, [index])

  useEffect(() => {
    if (paused || length == null) return
    let frame = 0
    const started = performance.now() - elapsedRef.current
    const tick = (now: number) => {
      elapsedRef.current = now - started
      const t = Math.min(1, elapsedRef.current / length)
      setProgress(t)
      if (t >= 1) {
        setIndex((current) => Math.min(count - 1, current + 1))
        setProgress(0)
        return
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [index, count, length, paused])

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
    holdRef.current = { x: event.clientX, y: event.clientY, at: performance.now(), held: false }
    window.setTimeout(() => {
      const hold = holdRef.current
      if (hold && performance.now() - hold.at >= HOLD_MS) {
        hold.held = true
        setPaused(true)
      }
    }, HOLD_MS)
  }

  function onPointerUp(event: ReactPointerEvent) {
    const hold = holdRef.current
    holdRef.current = null
    if (!hold) return
    if (hold.held) {
      setPaused(false)
      return
    }
    const target = event.target as HTMLElement
    if (target.closest('button:not(.year-hit), a')) return
    const dx = event.clientX - hold.x
    if (Math.abs(dx) > SWIPE_PX) {
      go(index + (dx < 0 ? 1 : -1))
      return
    }
    if (target.closest('.year-hit')) {
      go(index + (target.closest('.year-hit-back') ? -1 : 1))
      return
    }
    const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect()
    go(index + (event.clientX - bounds.left < bounds.width * 0.32 ? -1 : 1))
  }

  /** The tap zones. A real tap is handled on the stage, so a hold or a swipe can start on them too; this is for the keyboard. */
  const hit = (step: 1 | -1) => ({ onClick: (event: { detail: number }) => { if (event.detail === 0) go(index + step) } })

  const stage = { onPointerDown, onPointerUp, onPointerCancel: () => { holdRef.current = null; setPaused(false) } }
  return { index, setIndex, go, paused, setPaused, progress, stage, hit }
}
