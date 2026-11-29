// The mochi in a basket wiggle a little when the wall scrolls: a change in scroll speed
// jolts each one, and a soft spring squashes and sways it back to rest. Mochi higher up
// the heap wiggle more, and each one a little differently.
import { createSeededRandom, hashSeed } from '../../lib/seeded-random.ts'

export interface WigglePhysics {
  /** Squash per px/frame of change in scroll speed. */
  squashKick: number
  /** Degrees of sway per px/frame of change in scroll speed. */
  swayKick: number
  /** Bigger jolts count as this many px/frame, so a fast flick still only wiggles a little. */
  mostJolt: number
  /** How hard the spring pulls back to rest, per frame. */
  stiffness: number
  /** How much of the motion each frame takes away. */
  damping: number
  /** The most a mochi squashes or stretches, as a share of its size. */
  mostSquash: number
  /** The most a mochi sways, in degrees. */
  mostSway: number
  /** How much more each row up the heap wiggles than the one below. */
  perRow: number
}

export const DEFAULT_WIGGLE: WigglePhysics = {
  squashKick: 0.002,
  swayKick: 0.12,
  mostJolt: 25,
  stiffness: 0.14,
  damping: 0.16,
  mostSquash: 0.1,
  mostSway: 4,
  perRow: 0.15,
}

export interface Wobble {
  squash: number
  squashSpeed: number
  sway: number
  swaySpeed: number
  /** How strongly this mochi answers a jolt: its row and a seeded share. */
  response: number
  /** Which way it sways when the wall speeds up. */
  swaySide: 1 | -1
}

const RESPONSE_SPREAD = 0.3
const AT_REST = 0.0005

/** A wobble at rest for each mochi, seeded by its id so it always answers the same way. */
export function createWobbles(
  mochi: readonly { seed: string; row: number }[],
  physics: Pick<WigglePhysics, 'perRow'>,
): Wobble[] {
  return mochi.map(({ seed, row }) => {
    const random = createSeededRandom(hashSeed(`wiggle:${seed}`))
    const share = 1 + (random() * 2 - 1) * RESPONSE_SPREAD
    return {
      squash: 0,
      squashSpeed: 0,
      sway: 0,
      swaySpeed: 0,
      response: share * (1 + row * physics.perRow),
      swaySide: random() < 0.5 ? -1 : 1,
    }
  })
}

// hot path: runs on every scroll frame, in place over the basket's wobbles
/** Jolt every mochi by a change in scroll speed (px/frame). */
export function joltWobbles(wobbles: Wobble[], jolt: number, physics: WigglePhysics) {
  const felt = clamp(jolt, physics.mostJolt)
  for (const wobble of wobbles) {
    wobble.squashSpeed += felt * physics.squashKick * wobble.response
    wobble.swaySpeed += Math.abs(felt) * physics.swayKick * wobble.response * wobble.swaySide
  }
}

// hot path: runs every frame while the basket wiggles, in place
/** One frame of the springs. Returns whether any mochi is still moving. */
export function stepWobbles(wobbles: Wobble[], physics: WigglePhysics): boolean {
  let moving = false
  for (const wobble of wobbles) {
    wobble.squashSpeed += -physics.stiffness * wobble.squash - physics.damping * wobble.squashSpeed
    wobble.squash = clamp(wobble.squash + wobble.squashSpeed, physics.mostSquash)
    wobble.swaySpeed += -physics.stiffness * wobble.sway - physics.damping * wobble.swaySpeed
    wobble.sway = clamp(wobble.sway + wobble.swaySpeed, physics.mostSway)
    moving ||= isMoving(wobble)
  }
  return moving
}

function isMoving(wobble: Wobble) {
  return [wobble.squash, wobble.squashSpeed, wobble.sway / 10, wobble.swaySpeed / 10].some(
    (value) => Math.abs(value) > AT_REST,
  )
}

/** The CSS transform for a wobble: squashed wider and lower, and leaning like jelly. */
export function wobbleTransform(wobble: Wobble): string {
  const wider = 1 + wobble.squash
  const lower = 1 - wobble.squash * 0.8
  return `skewX(${wobble.sway.toFixed(2)}deg) scale(${wider.toFixed(3)}, ${lower.toFixed(3)})`
}

const clamp = (value: number, most: number) => Math.min(most, Math.max(-most, value))
