// The word for each mood (1 rough to 5 wonderful), shared by the mochi face and the detail page.
export const MOOD_LABELS = ['no mood', 'rough', 'low', 'okay', 'good', 'wonderful'] as const

export function moodLabel(mood: number | null): string {
  return MOOD_LABELS[mood ?? 0] ?? MOOD_LABELS[0]
}
