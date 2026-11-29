// Small animation loops on requestAnimationFrame, for values that are also set directly by a
// drag (a scroll position, the shelves' roll), so a CSS transition can't drive them.

/** Fast at first, settling gently. */
export function easeOutCubic(progress: number) {
  return 1 - (1 - progress) ** 3
}

/** Moves a value from `from` to `to` over `durationMs`. Returns a function that stops it. */
export function glide(options: {
  from: number
  to: number
  durationMs: number
  apply: (value: number) => void
}): () => void {
  const { from, to, durationMs, apply } = options
  if (durationMs <= 0 || from === to) {
    apply(to)
    return () => {}
  }
  const start = performance.now()
  let frame = requestAnimationFrame(step)
  function step(time: number) {
    const progress = Math.min(1, (time - start) / durationMs)
    apply(from + (to - from) * easeOutCubic(progress))
    if (progress < 1) frame = requestAnimationFrame(step)
  }
  return () => cancelAnimationFrame(frame)
}

// Frames are measured against this, so the slowing is the same at any frame rate.
const FRAME_MS = 1000 / 60
const LONGEST_FRAME_MS = 48
const STOPPED_SPEED = 0.01

/**
 * Carries on a flick: `move` is given each frame's distance, starting at `speed` (pixels per
 * millisecond) and slowing by `decayPerFrame`. It stops when `move` returns false (an end was
 * reached) or the speed fades. Returns a function that stops it.
 */
export function coast(options: {
  speed: number
  decayPerFrame: number
  move: (distance: number) => boolean
}): () => void {
  let speed = options.speed
  let last = performance.now()
  let frame = requestAnimationFrame(step)
  function step(time: number) {
    const elapsed = Math.min(LONGEST_FRAME_MS, time - last)
    last = time
    const moving = options.move(speed * elapsed)
    speed *= options.decayPerFrame ** (elapsed / FRAME_MS)
    if (moving && Math.abs(speed) > STOPPED_SPEED) frame = requestAnimationFrame(step)
  }
  return () => cancelAnimationFrame(frame)
}

/**
 * One frame of a value following a moving target a moment behind (the scenery's date
 * following the scroll): it closes most of the gap in about `seconds`, at any frame rate.
 */
export function catchUp(options: {
  from: number
  to: number
  elapsedMs: number
  seconds: number
}): number {
  const { from, to, elapsedMs, seconds } = options
  if (seconds <= 0) return to
  const kept = Math.exp(-elapsedMs / (seconds * 1000))
  return to + (from - to) * kept
}
