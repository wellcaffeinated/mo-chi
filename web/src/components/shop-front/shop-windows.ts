// The row of windows in the shop wall (design brief, "Windows and the landscape"). Every year
// is split into the same number of slots, so each year begins with a window. A slot is a
// piece of wall with one window in the middle of it; the slots tile the wall from the first
// year to the end of this one, and only those near the screen are drawn.
import type { TimeTrack } from '../../lib/time-track.ts'

export interface WindowSlot {
  /** The slot's left edge along the track. */
  x: number
  year: number
  /** The first window of a year, which has the year's noren. */
  isFirstOfYear: boolean
}

/** How wide one slot of wall is, with its window. */
export function slotWidthOf(track: TimeTrack, windowsPerYear: number): number {
  const yearWidth = track.xOf(track.firstYear + 1) - track.xOf(track.firstYear)
  return yearWidth / windowsPerYear
}

/** The slots that overlap the stretch of track from `from` to `to`. */
export function slotsBetween(options: {
  track: TimeTrack
  windowsPerYear: number
  from: number
  to: number
}): WindowSlot[] {
  const { track, windowsPerYear, from, to } = options
  const slotWidth = slotWidthOf(track, windowsPerYear)
  const firstX = track.xOf(track.firstYear)
  const lastYear = Math.floor(track.yearAt(track.todayX))
  const slotCount = (lastYear - track.firstYear + 1) * windowsPerYear
  const firstVisible = Math.max(0, Math.floor((from - firstX) / slotWidth))
  const lastVisible = Math.min(slotCount - 1, Math.floor((to - firstX) / slotWidth))
  const count = Math.max(0, lastVisible - firstVisible + 1)
  return Array.from({ length: count }, (_slot, offset) => {
    const index = firstVisible + offset
    return {
      x: firstX + index * slotWidth,
      year: track.firstYear + Math.floor(index / windowsPerYear),
      isFirstOfYear: index % windowsPerYear === 0,
    }
  })
}

/** Where the wall of windows starts and ends along the track. */
export function windowedStretch(track: TimeTrack): { start: number; end: number } {
  const lastYear = Math.floor(track.yearAt(track.todayX))
  return { start: track.xOf(track.firstYear), end: track.xOf(lastYear + 1) }
}

/**
 * A window's width: its height times its shape (width over height, so 1 is square), but
 * always leaving at least `leastWall` of wall between neighbours.
 */
export function windowWidth(options: {
  height: number
  shape: number
  slotWidth: number
  leastWall: number
}): number {
  const { height, shape, slotWidth, leastWall } = options
  return Math.max(0, Math.min(height * shape, slotWidth - leastWall))
}
