// Turns a scrolling wall into jolts for the baskets: each animation frame while it scrolls,
// the change in scroll speed (px/frame). Starting, stopping and every bump of a wheel jolt
// the mochi; a steady glide does not, as a jar carried at a steady pace doesn't.

export interface ScrollJoltOptions {
  /** Reads the scroll position in px. */
  read: () => number
  onjolt: (jolt: number) => void
  /** Jolts smaller than this many px/frame are ignored. */
  smallest?: number
  requestFrame?: (frame: () => void) => number
  cancelFrame?: (handle: number) => void
}

// Frames without movement before the tracker stops watching.
const STILL_FRAMES_TO_STOP = 3

/** Call `wake` on every scroll event; frames run only while the wall moves. */
export function createScrollJolts(options: ScrollJoltOptions) {
  const { read, onjolt, smallest = 0.5 } = options
  const requestFrame = options.requestFrame ?? requestAnimationFrame
  const cancelFrame = options.cancelFrame ?? cancelAnimationFrame
  let handle: number | null = null
  // Where the wall was when last seen, kept between scrolls so a single jump still jolts.
  let position: number | null = null
  let speed = 0
  let stillFrames = 0

  function wake() {
    if (handle !== null) return
    position ??= read()
    speed = 0
    stillFrames = 0
    handle = requestFrame(frame)
  }

  function frame() {
    const next = read()
    const nextSpeed = next - (position ?? next)
    const jolt = nextSpeed - speed
    position = next
    speed = nextSpeed
    if (Math.abs(jolt) >= smallest) onjolt(jolt)
    stillFrames = nextSpeed === 0 ? stillFrames + 1 : 0
    handle = stillFrames >= STILL_FRAMES_TO_STOP ? null : requestFrame(frame)
  }

  function stop() {
    if (handle !== null) cancelFrame(handle)
    handle = null
  }

  return { wake, stop }
}
