// The year ruler in the case's plinth (design brief, "Plinth"): every year from the first
// to today squeezed into the ruler's width, unlike the case, where a year is 1800 px.
import type { TimeTrack } from '../../lib/time-track.ts'

export interface RulerScale {
  /** Where a decimal year sits on the ruler, in pixels from its left edge. */
  xOf: (year: number) => number
  /** The decimal year at a point on the ruler, kept between the first year and today. */
  yearAt: (x: number) => number
  from: number
  to: number
}

export function createRulerScale(options: {
  from: number
  to: number
  width: number
  /** Room left at each end, so the first and last ticks are not cut off. */
  padding: number
}): RulerScale {
  const { from, to, width, padding } = options
  const span = Math.max(to - from, Number.EPSILON)
  const inner = Math.max(width - padding * 2, 1)
  const xOf = (year: number) => padding + ((year - from) / span) * inner
  const yearAt = (x: number) => Math.min(to, Math.max(from, from + ((x - padding) / inner) * span))
  return { xOf, yearAt, from, to }
}

// Labels every 1, 2, 5, 10... years: the smallest step that keeps them apart.
const LABEL_STEPS = [1, 2, 5, 10, 20, 50, 100] as const

export interface RulerTick {
  year: number
  x: number
  labelled: boolean
}

/** A tick at the start of every year; labels on round years, at least `minLabelGap` apart. */
export function yearTicks(scale: RulerScale, options: { minLabelGap: number }): RulerTick[] {
  const pixelsPerYear = scale.xOf(scale.from + 1) - scale.xOf(scale.from)
  const step =
    LABEL_STEPS.find((years) => years * pixelsPerYear >= options.minLabelGap) ??
    LABEL_STEPS.at(-1) ??
    1
  const first = Math.ceil(scale.from)
  const count = Math.max(0, Math.floor(scale.to) - first + 1)
  return Array.from({ length: count }, (_tick, index) => {
    const year = first + index
    return { year, x: scale.xOf(year), labelled: year % step === 0 }
  })
}

/** The stretch of years on screen, as a frame on the ruler. */
export function screenFrame(
  scale: RulerScale,
  options: { track: TimeTrack; offset: number; viewWidth: number; minWidth: number },
): { left: number; width: number } {
  const { track, offset, viewWidth, minWidth } = options
  const left = scale.xOf(scale.yearAt(scale.xOf(track.yearAt(offset))))
  const right = scale.xOf(scale.yearAt(scale.xOf(track.yearAt(offset + viewWidth))))
  return { left, width: Math.max(minWidth, right - left) }
}

/** The case's offset that puts a year in the middle of the screen. */
export function offsetForYear(
  track: TimeTrack,
  options: { year: number; viewWidth: number },
): number {
  const { year, viewWidth } = options
  const maxOffset = Math.max(0, track.width - viewWidth)
  return Math.min(maxOffset, Math.max(0, track.xOf(year) - viewWidth / 2))
}

export interface RulerMark {
  id: string
  year: number
}

/**
 * The next mark after the middle of the screen (or the one before it), skipping any within
 * `within` years of the middle, which is where the last step left off.
 */
export function nextMark<Mark extends RulerMark>(
  marks: readonly Mark[],
  options: { middle: number; direction: 1 | -1; within: number },
): Mark | undefined {
  const { middle, direction, within } = options
  const inOrder = marks.toSorted((one, two) => one.year - two.year)
  if (direction === 1) return inOrder.find((mark) => mark.year > middle + within)
  return inOrder.findLast((mark) => mark.year < middle - within)
}
