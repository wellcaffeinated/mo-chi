// How a moment felt, read from its moods' valences (-5 to +5) and never from their names:
// people make their own moods, so a name says nothing the app can rely on.
import { type MoodFace, moodFace } from './moods.ts'

/** The part of a mood a feeling is read from. `colour` is for a colour the user picks, later. */
export interface FeltMood {
  valence: number | null
  colour?: string | null
}

/** How a mochi behaves. `plain` is a moment whose moods have no valence. */
export type Temperament =
  | 'very-negative'
  | 'negative'
  | 'neutral'
  | 'positive'
  | 'very-positive'
  | 'plain'

/** A combined face for a moment whose moods pull in opposite directions. */
export type Blend = 'happy-tear' | 'sad-nod'

export interface Feeling {
  /** Average valence of the moods that have one, or null when none does. */
  average: number | null
  /** Gap between the lowest and highest valence; 0 with fewer than two. */
  spread: number
  face: MoodFace | null
  temperament: Temperament
  blend: Blend | null
}

/** Moods at least this far apart in valence make a mixed moment. */
export const DEFAULT_MIXED_SPREAD = 5

// The temperament bands are the face bands, so a mochi never acts happier than it looks.
const TEMPERAMENT_FOR_FACE = {
  1: 'very-negative',
  2: 'negative',
  3: 'neutral',
  4: 'positive',
  5: 'very-positive',
} as const satisfies Record<MoodFace, Temperament>

export function readFeeling(
  moods: readonly FeltMood[],
  options: { mixedSpread?: number } = {},
): Feeling {
  const valences = moods.flatMap((mood) => (mood.valence === null ? [] : [mood.valence]))
  const face = moodFace(moods)
  if (valences.length === 0 || face === null) {
    return { average: null, spread: 0, face: null, temperament: 'plain', blend: null }
  }
  const average = valences.reduce((sum, valence) => sum + valence, 0) / valences.length
  const spread = Math.max(...valences) - Math.min(...valences)
  const isMixed = spread >= (options.mixedSpread ?? DEFAULT_MIXED_SPREAD)
  const blend = isMixed ? blendFor(average) : null
  return { average, spread, face, temperament: TEMPERAMENT_FOR_FACE[face], blend }
}

function blendFor(average: number): Blend {
  return average >= 0 ? 'happy-tear' : 'sad-nod'
}
