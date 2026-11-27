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

export { type MoodFace, moodFace } from '../../../src/services/mood-face.ts'
