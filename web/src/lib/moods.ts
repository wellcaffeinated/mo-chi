// The word for each mochi face (1 rough to 5 wonderful), shared by the face and the detail page.
import type { MoodFace } from '../../../src/services/mood-face.ts'

const FACE_LABELS = {
  1: 'rough',
  2: 'low',
  3: 'okay',
  4: 'good',
  5: 'wonderful',
} as const satisfies Record<MoodFace, string>

const NO_FACE_LABEL = 'no mood'

export function faceLabel(face: MoodFace | null): string {
  return face === null ? NO_FACE_LABEL : FACE_LABELS[face]
}

// A form shows this many moods as one-tap chips; the rest are found in its feelings field.
const MOOD_CHIP_COUNT = 6

/** The moods to show as chips: the first few of `moods`, which come most used first. */
export function chipMoods<Mood>(moods: readonly Mood[]): Mood[] {
  return moods.slice(0, MOOD_CHIP_COUNT)
}

export { type MoodFace, moodFace } from '../../../src/services/mood-face.ts'
