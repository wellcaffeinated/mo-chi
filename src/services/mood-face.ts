import type { Mood } from '../model.ts'

/** The five mochi faces, 1 (rough) to 5 (wonderful). */
export type MoodFace = 1 | 2 | 3 | 4 | 5

// Average valence at or above each threshold gets that face; -5..5 splits into five bands.
const FACE_THRESHOLDS: [number, MoodFace][] = [
  [3, 5],
  [1, 4],
  [-1, 3],
  [-3, 2],
]
const LOWEST_FACE: MoodFace = 1

/** The face for a moment's moods, or null (the plain face) when none has a valence. */
export function moodFace(moods: Pick<Mood, 'valence'>[]): MoodFace | null {
  const valences = moods.flatMap((mood) => (mood.valence === null ? [] : [mood.valence]))
  if (valences.length === 0) return null
  const average = valences.reduce<number>((sum, valence) => sum + valence, 0) / valences.length
  const band = FACE_THRESHOLDS.find(([threshold]) => average >= threshold)
  return band?.[1] ?? LOWEST_FACE
}
