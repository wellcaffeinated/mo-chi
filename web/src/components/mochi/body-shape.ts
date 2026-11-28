// The mochi's body: how squat it sits, and the small quirks that make each one its own.
import { createSeededRandom, hashSeed } from '../../lib/seeded-random.ts'

// Width over height. A heavier day sits low and flat, a bright one stands up round.
const SQUAT_AT_MOST_NEGATIVE = 1.38
const SQUAT_AT_MOST_POSITIVE = 0.99
const SQUAT_WITH_NO_VALENCE = 1.12
const VALENCE_RANGE = { lowest: -5, highest: 5 }

export function squatFor(valence: number | null): number {
  if (valence === null) return SQUAT_WITH_NO_VALENCE
  const clamped = Math.min(VALENCE_RANGE.highest, Math.max(VALENCE_RANGE.lowest, valence))
  const share = (clamped - VALENCE_RANGE.lowest) / (VALENCE_RANGE.highest - VALENCE_RANGE.lowest)
  return SQUAT_AT_MOST_NEGATIVE + (SQUAT_AT_MOST_POSITIVE - SQUAT_AT_MOST_NEGATIVE) * share
}

// Dark mochi are matte: the shine fades out as the valence falls between these two.
const FULL_SHINE_FROM = -1.5
const MATTE_AT_OR_BELOW = -4

/** How shiny the mochi is, from 1 (glossy) down to 0 (matte) on the heaviest days. */
export function shineFor(valence: number | null): number {
  if (valence === null) return 1
  const share = (valence - MATTE_AT_OR_BELOW) / (FULL_SHINE_FROM - MATTE_AT_OR_BELOW)
  return Math.min(1, Math.max(0, share))
}

/** Small differences seeded from the moment's id. They carry no meaning. */
export interface Quirks {
  /** Degrees the whole mochi leans. */
  tilt: number
  /** Face units (of 40) added to the gap between the eyes. */
  eyeSpacing: number
  /** Face units the blush sits lower (positive) or higher. */
  blushShift: number
  /** Face units the face sits lower (positive) or higher. */
  faceShift: number
  /** Percentage points one shoulder is rounder than the other. */
  lopsided: number
  /** Pixels the starch dusting is offset, so the dots never line up between mochi. */
  starchX: number
  starchY: number
}

// The largest quirk of each kind, at quirk amount 1.
const QUIRK_LIMITS = {
  tilt: 4,
  eyeSpacing: 1.2,
  blushShift: 1,
  faceShift: 0.8,
  lopsided: 5,
  starch: 5,
}

export const NO_QUIRKS: Quirks = {
  tilt: 0,
  eyeSpacing: 0,
  blushShift: 0,
  faceShift: 0,
  lopsided: 0,
  starchX: 0,
  starchY: 0,
}

/** Quirks for a seed, scaled by `amount` (0 for none, 1 for the usual). */
export function quirksFor(seed: string, options: { amount?: number } = {}): Quirks {
  const amount = options.amount ?? 1
  const random = createSeededRandom(hashSeed(seed))
  const signed = (limit: number) => (random() * 2 - 1) * limit * amount
  return {
    tilt: signed(QUIRK_LIMITS.tilt),
    eyeSpacing: signed(QUIRK_LIMITS.eyeSpacing),
    blushShift: signed(QUIRK_LIMITS.blushShift),
    faceShift: signed(QUIRK_LIMITS.faceShift),
    lopsided: signed(QUIRK_LIMITS.lopsided),
    starchX: random() * QUIRK_LIMITS.starch,
    starchY: random() * QUIRK_LIMITS.starch,
  }
}
