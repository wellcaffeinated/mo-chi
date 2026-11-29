// The bench's "sweep": the middle date glides from a start back a few years and returns, so
// the wording under the season line can be watched changing while scrolling.

/** The year `progress` (0 to 1) through a sweep: out and back, resting at both ends. */
export function sweepYear(options: { from: number; yearsBack: number; progress: number }): number {
  const { from, yearsBack, progress } = options
  const clamped = Math.min(1, Math.max(0, progress))
  const outAndBack = Math.sin(Math.PI * clamped) ** 2
  return from - yearsBack * outAndBack
}
