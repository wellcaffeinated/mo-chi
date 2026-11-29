// The details sheet hangs on the wall like the shelves' name tags (Jasper, 2026-11-29):
// - Opening, it flashes into sight and falls onto its pin lying nearly flat, its bottom far
//   out from the wall; once it lands, the bottom swings down and back and knocks against the
//   wall, then settles. That swing is a turn about its top edge, seen in perspective.
// - Tapping another mochi while it is open bumps it: it swings side to side about its pin.
// - Closing, it retracts straight up like a roller blind: pulled down a little, then let go.

export interface SignFall {
  /** How far above its place the sign starts, in px. */
  dropPx: number
  /** How far out from the wall its bottom is as it falls, in degrees. */
  tiltDegrees: number
  /** How deep the swing looks: the perspective it is seen in, in px. */
  perspectivePx: number
}

export interface SignBump {
  /** How far it swings at first, in degrees. */
  degrees: number
  /** Which way it is knocked first. */
  direction: 1 | -1
}

export interface SignRetract {
  /** How far it is pulled down before it is let go, in px. */
  pullPx: number
  /** How far above its place it is when it is gone, in px. */
  risePx: number
}

// The sign is fully in sight almost at once. The fall is quick and speeds up. Once the sign
// lands on its pin, its bottom keeps falling back towards the wall, faster and faster, hits
// it, bounces off a little and comes to rest.
const FALL = {
  seenAt: 0.06,
  landedAt: 0.2,
  hitWallAt: 0.58,
  bouncedAt: 0.74,
  bounceShare: 0.12,
  easing: {
    falling: 'cubic-bezier(0.5, 0, 1, 0.6)',
    swingingBack: 'ease-in',
    bouncingOff: 'ease-out',
    settling: 'ease-in',
  },
} as const

// The bump dies away: each turn goes back this far, as a share of the first swing.
const BUMP_SWINGS = [
  { at: 0.22, share: 1 },
  { at: 0.5, share: -0.5 },
  { at: 0.76, share: 0.18 },
] as const

// The blind is pulled down for the first part, then let go; it fades as it goes.
const RETRACT = { releaseAt: 0.3, fadeFrom: 0.5 }

const quadIn = (t: number) => t * t
const quadOut = (t: number) => t * (2 - t)

/** The sign falling onto its pin and knocking against the wall, as Web Animations keyframes. */
export function fallKeyframes(fall: SignFall): Keyframe[] {
  const at = (dropPx: number, tiltDegrees: number) =>
    `perspective(${fall.perspectivePx}px) translateY(${dropPx.toFixed(1)}px) rotateX(${tiltDegrees.toFixed(2)}deg)`
  const out = fall.tiltDegrees
  return [
    { offset: 0, opacity: 0, transform: at(-fall.dropPx, out), easing: FALL.easing.falling },
    { offset: FALL.seenAt, opacity: 1 },
    { offset: FALL.landedAt, opacity: 1, transform: at(0, out), easing: FALL.easing.swingingBack },
    { offset: FALL.hitWallAt, opacity: 1, transform: at(0, 0), easing: FALL.easing.bouncingOff },
    {
      offset: FALL.bouncedAt,
      opacity: 1,
      transform: at(0, out * FALL.bounceShare),
      easing: FALL.easing.settling,
    },
    { offset: 1, opacity: 1, transform: at(0, 0) },
  ]
}

/** The sign knocked side to side about its pin, as Web Animations keyframes. */
export function bumpKeyframes(bump: SignBump): Keyframe[] {
  const turn = (share: number) => `rotate(${(bump.direction * bump.degrees * share).toFixed(2)}deg)`
  return [
    { offset: 0, transform: turn(0) },
    ...BUMP_SWINGS.map(({ at, share }) => ({ offset: at, transform: turn(share) })),
    { offset: 1, transform: turn(0) },
  ]
}

/** The sign's look `progress` of the way through closing (0 open, 1 gone), as CSS. */
export function retractStyle(progress: number, retract: SignRetract) {
  const { pullPx, risePx } = retract
  if (progress <= RETRACT.releaseAt) {
    return `transform: translateY(${(pullPx * quadOut(progress / RETRACT.releaseAt)).toFixed(1)}px)`
  }
  const released = (progress - RETRACT.releaseAt) / (1 - RETRACT.releaseAt)
  const yPx = pullPx + (-risePx - pullPx) * quadIn(released)
  const opacity = 1 - Math.max(0, (released - RETRACT.fadeFrom) / (1 - RETRACT.fadeFrom))
  return `transform: translateY(${yPx.toFixed(1)}px); opacity: ${opacity.toFixed(3)}`
}
