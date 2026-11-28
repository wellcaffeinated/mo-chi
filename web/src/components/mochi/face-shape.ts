// The face, drawn from the valence itself rather than picked from five drawings, so every
// step on the scale looks a little different. Coordinates are in a 40 by 40 box centred
// on (20, 20).
import type { Blend } from '../../lib/feeling.ts'

export type EyeKind = 'dot' | 'happy-arc' | 'squeeze' | 'calm-arc'

export interface FaceShape {
  eyes: { kind: EyeKind; leftX: number; rightX: number; y: number }
  mouth: { path: string; filled: boolean }
  /** Opacity 0 hides the blush. */
  blush: { opacity: number; radius: number; leftX: number; rightX: number; y: number }
  /** Worried brows on a heavy day, as one path, or null. */
  brows: string | null
  /** A single tear under the right eye, or null. */
  tear: { x: number; y: number } | null
}

const CENTRE_X = 20
const EYE_Y = 19.5
const MOUTH_Y = 24
const HALF_EYE_GAP = 4.5
const HALF_BLUSH_GAP = 8
const BLUSH_Y = 22.5

// Valence thresholds for the face's features, on the -5 to +5 scale.
const HAPPY_EYES_FROM = 3.5
const OPEN_MOUTH_FROM = 4
const SQUEEZED_EYES_TO = -3.5
const BROWS_TO = -2
// How far sad eyes look down, in face units, on the saddest day.
const MOST_DOWNCAST = 0.9

export function faceShape(options: {
  valence: number | null
  blend?: Blend | null
  eyeSpacing?: number
  blushShift?: number
}): FaceShape {
  const { valence, blend = null } = options
  const halfGap = HALF_EYE_GAP + (options.eyeSpacing ?? 0) / 2
  const blushY = BLUSH_Y + (options.blushShift ?? 0)
  if (valence === null) return plainFace({ halfGap, blushY })
  const lean = Math.max(-1, Math.min(1, valence / 5))
  const eyesY = EYE_Y + (lean < 0 ? -lean * MOST_DOWNCAST : 0)
  const eyes = {
    kind: eyeKindFor(valence, blend),
    leftX: CENTRE_X - halfGap,
    rightX: CENTRE_X + halfGap,
    y: eyesY,
  }
  return {
    eyes,
    mouth: mouthFor(valence, lean, blend),
    blush: blushFor(lean, blushY),
    brows: blend === null && valence <= BROWS_TO ? browsFor(lean, eyes) : null,
    tear: blend === 'happy-tear' ? { x: eyes.rightX + 1.2, y: eyes.y + 2.6 } : null,
  }
}

function plainFace({ halfGap, blushY }: { halfGap: number; blushY: number }): FaceShape {
  return {
    eyes: { kind: 'dot', leftX: CENTRE_X - halfGap, rightX: CENTRE_X + halfGap, y: EYE_Y },
    mouth: { path: `M18 ${MOUTH_Y} L22 ${MOUTH_Y}`, filled: false },
    blush: {
      opacity: 0,
      radius: 2,
      leftX: CENTRE_X - HALF_BLUSH_GAP,
      rightX: CENTRE_X + HALF_BLUSH_GAP,
      y: blushY,
    },
    brows: null,
    tear: null,
  }
}

function eyeKindFor(valence: number, blend: Blend | null): EyeKind {
  if (blend === 'sad-nod') return 'calm-arc'
  if (valence >= HAPPY_EYES_FROM) return 'happy-arc'
  if (blend === null && valence <= SQUEEZED_EYES_TO) return 'squeeze'
  return 'dot'
}

// A curve whose middle dips for a smile and rises for a frown; wider the stronger it is.
function mouthFor(valence: number, lean: number, blend: Blend | null): FaceShape['mouth'] {
  // A sad nod keeps a small, accepting curve; a happy tear never opens its mouth.
  const curve = blend === 'sad-nod' ? Math.min(lean, -0.2) * 0.6 : lean
  const halfWidth = 2.2 + 1.6 * Math.abs(curve)
  const left = CENTRE_X - halfWidth
  const right = CENTRE_X + halfWidth
  if (blend === null && valence >= OPEN_MOUTH_FROM) {
    const top = MOUTH_Y - 2
    return {
      path: `M${left} ${top} Q${CENTRE_X} ${top + 7 * curve} ${right} ${top} Z`,
      filled: true,
    }
  }
  const middle = MOUTH_Y + 3.4 * curve
  const ends = MOUTH_Y - 0.6 * curve
  return { path: `M${left} ${ends} Q${CENTRE_X} ${middle} ${right} ${ends}`, filled: false }
}

// Blush shows from about neutral upward and deepens with the valence.
function blushFor(lean: number, y: number): FaceShape['blush'] {
  const opacity = Math.max(0, Math.min(1, (lean + 0.3) / 1.3))
  return {
    opacity,
    radius: 2 + 0.5 * Math.max(0, lean),
    leftX: CENTRE_X - HALF_BLUSH_GAP - Math.max(0, lean) * 0.5,
    rightX: CENTRE_X + HALF_BLUSH_GAP + Math.max(0, lean) * 0.5,
    y,
  }
}

// Inner ends lift as the day gets heavier.
function browsFor(lean: number, eyes: FaceShape['eyes']): string {
  const lift = -lean * 1.6
  const top = eyes.y - 3.6
  return [
    `M${eyes.leftX - 2} ${top} L${eyes.leftX + 1.6} ${top - lift}`,
    `M${eyes.rightX + 2} ${top} L${eyes.rightX - 1.6} ${top - lift}`,
  ].join(' ')
}
