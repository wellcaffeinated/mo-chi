// The details sheet hangs on the wall like the shelves' name tags (Jasper, 2026-11-29). Every
// swing is a turn about its pin at the top edge, seen in perspective:
// - Opening, it falls onto its pin and knocks against the wall: its bottom swings out towards
//   you and back once.
// - Tapping another mochi while it is open knocks it the other way: its bottom is pushed back,
//   from the front to the back, in one sharp bump, and returns.
// - Closing, it retracts like a roller blind: pulled down a little, then let go, so it shoots
//   up and rolls away into its pin.

export interface SignFall {
  /** How far above its place the sign starts, in px. */
  dropPx: number
  /** How far its bottom swings out from the wall after it lands, in degrees. */
  tiltDegrees: number
  /** How deep the swing looks: the perspective it is seen in, in px. */
  perspectivePx: number
}

export interface SignBump {
  /** How far its bottom is pushed back, in degrees. */
  tiltDegrees: number
  perspectivePx: number
}

export interface SignRetract {
  /** How far it is pulled down before it is let go, in px. */
  pullPx: number
  /** How far it rises as it rolls up, in px. */
  risePx: number
  perspectivePx: number
}

// The fall is quick and speeds up; the sign lands at LANDED_AT of the way through.
const LANDED_AT = 0.32
const SWUNG_OUT_AT = 0.58
// Gravity brings it back against the wall, where it stops.
const FALL_EASING = {
  falling: 'cubic-bezier(0.5, 0, 1, 0.6)',
  swingingOut: 'ease-out',
  fallingBack: 'ease-in',
}

// The bump peaks early, a sharp knock, and takes the rest of the time to come back.
const BUMP = { peakAt: 0.22, samples: 16 }

// The blind is pulled down for the first part, then let go.
const RETRACT = { releaseAt: 0.32, stretch: 0.025, rolledScale: 0.04, fadeFrom: 0.55 }

/*
 * The single bump is intween's "flash" easing (one rise and one fall back to 0) with the peak
 * moved early, and intween's quadOut and quadIn on either side of it.
 * https://github.com/wellcaffeinated/intween/blob/master/src/easing/factories.js
 * license: https://opensource.org/licenses/MIT
 */
const quadIn = (t: number) => t * t
const quadOut = (t: number) => t * (2 - t)

/** 0 at the start and the end, 1 at `peakAt`: a fast knock out, then a fall back that lands. */
export function singleBump(t: number, peakAt: number) {
  if (t <= peakAt) return quadOut(t / peakAt)
  return 1 - quadIn((t - peakAt) / (1 - peakAt))
}

const pose = (options: {
  perspectivePx: number
  yPx?: number
  tiltDegrees?: number
  scaleY?: number
}) => {
  const { perspectivePx, yPx = 0, tiltDegrees = 0, scaleY = 1 } = options
  return `perspective(${perspectivePx}px) translateY(${yPx.toFixed(1)}px) rotateX(${tiltDegrees.toFixed(2)}deg) scaleY(${scaleY.toFixed(3)})`
}

/** The sign falling onto its pin and settling against the wall, as Web Animations keyframes. */
export function fallKeyframes(fall: SignFall): Keyframe[] {
  const { perspectivePx, dropPx, tiltDegrees } = fall
  return [
    {
      offset: 0,
      opacity: 0,
      transform: pose({ perspectivePx, yPx: -dropPx }),
      easing: FALL_EASING.falling,
    },
    {
      offset: LANDED_AT,
      opacity: 1,
      transform: pose({ perspectivePx }),
      easing: FALL_EASING.swingingOut,
    },
    {
      offset: SWUNG_OUT_AT,
      opacity: 1,
      transform: pose({ perspectivePx, tiltDegrees }),
      easing: FALL_EASING.fallingBack,
    },
    { offset: 1, opacity: 1, transform: pose({ perspectivePx }) },
  ]
}

/** The sign's bottom knocked back once and returning, as Web Animations keyframes. */
export function bumpKeyframes(bump: SignBump): Keyframe[] {
  return Array.from({ length: BUMP.samples + 1 }, (_, index) => {
    const offset = index / BUMP.samples
    const tiltDegrees = -bump.tiltDegrees * singleBump(offset, BUMP.peakAt)
    return { offset, transform: pose({ perspectivePx: bump.perspectivePx, tiltDegrees }) }
  })
}

/** The sign's look `progress` of the way through closing (0 open, 1 gone), as CSS. */
export function retractStyle(progress: number, retract: SignRetract) {
  const { perspectivePx, pullPx, risePx } = retract
  if (progress <= RETRACT.releaseAt) {
    const pulled = quadOut(progress / RETRACT.releaseAt)
    return `transform: ${pose({ perspectivePx, yPx: pullPx * pulled, scaleY: 1 + RETRACT.stretch * pulled })}`
  }
  const released = (progress - RETRACT.releaseAt) / (1 - RETRACT.releaseAt)
  const rolled = quadIn(released)
  const yPx = pullPx + (-risePx - pullPx) * rolled
  const scaleY = 1 + RETRACT.stretch + (RETRACT.rolledScale - 1 - RETRACT.stretch) * rolled
  const opacity = 1 - Math.max(0, (released - RETRACT.fadeFrom) / (1 - RETRACT.fadeFrom))
  return `transform: ${pose({ perspectivePx, yPx, scaleY })}; opacity: ${opacity.toFixed(3)}`
}
