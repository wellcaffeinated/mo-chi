// The details sheet hangs on the wall like the shelves' name tags (Jasper, 2026-11-29). When it
// opens it falls onto its pin, knocks against the wall and settles: its bottom swings out
// towards you and back once, a turn about its top edge. When another mochi is tapped while it
// is open, the sign is bumped and swings side to side about its pin.

export interface SignFall {
  /** How far above its place the sign starts, in px. */
  dropPx: number
  /** How far its bottom swings out from the wall after it lands, in degrees. */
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

// The fall is quick and speeds up; the sign lands at LANDED_AT of the way through.
const LANDED_AT = 0.32
const SWUNG_OUT_AT = 0.58
// Gravity brings it back against the wall, where it stops.
const FALL_EASING = {
  falling: 'cubic-bezier(0.5, 0, 1, 0.6)',
  swingingOut: 'ease-out',
  fallingBack: 'ease-in',
}

// The bump dies away: each turn goes back this far, as a share of the first swing.
const BUMP_SWINGS = [
  { at: 0.22, share: 1 },
  { at: 0.5, share: -0.5 },
  { at: 0.76, share: 0.18 },
] as const

/** The sign falling onto its pin and settling against the wall, as Web Animations keyframes. */
export function fallKeyframes(fall: SignFall): Keyframe[] {
  const at = (dropPx: number, tiltDegrees: number) =>
    `perspective(${fall.perspectivePx}px) translateY(${dropPx.toFixed(1)}px) rotateX(${tiltDegrees.toFixed(2)}deg)`
  return [
    { offset: 0, opacity: 0, transform: at(-fall.dropPx, 0), easing: FALL_EASING.falling },
    { offset: LANDED_AT, opacity: 1, transform: at(0, 0), easing: FALL_EASING.swingingOut },
    {
      offset: SWUNG_OUT_AT,
      opacity: 1,
      transform: at(0, fall.tiltDegrees),
      easing: FALL_EASING.fallingBack,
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
