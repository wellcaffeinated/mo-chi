// Where each mochi sits in a basket: heaped on top of the rim (never inside it, where they
// would be hidden), oldest at the bottom, rounding off to a mound at the top. The mochi
// start in place; nothing falls in (Jasper, 2026-11-28).
import { createSeededRandom, hashSeed } from '../../lib/seeded-random.ts'

export interface HeapOptions {
  /** The rim's width in px: the bottom row fits inside it. */
  width: number
  /** A mochi's width in px. */
  mochiSize: number
  /** Gap between neighbours' centres, as a share of a mochi's width: below 1 they press together. */
  spacing: number
  /** How far each row sits above the one below, as a share of a mochi's width. */
  rowRise: number
  /** Px each mochi may be nudged from its spot, so the heap doesn't look like a grid. */
  jitter: number
  /** Seeds the nudges, so a basket always looks the same. */
  seed: string
}

export interface HeapSpot {
  /** Px from the rim's left edge to the mochi's centre. */
  x: number
  /** Px from the rim up to the mochi's bottom. */
  lift: number
  /** 0 for the row on the rim. */
  row: number
}

/** How many mochi fit side by side on the rim. */
export function mochiPerRow({
  width,
  mochiSize,
  spacing,
}: Pick<HeapOptions, 'width' | 'mochiSize' | 'spacing'>): number {
  const step = mochiSize * spacing
  return Math.max(1, Math.floor((width - mochiSize) / step) + 1)
}

/**
 * Row sizes from the rim up. Read from the top down a heap is 1, 2, 3 ... up to a full row,
 * then full rows; the rows not needed are taken off the top, so the bottom is always full.
 */
export function heapRows(count: number, perRow: number): number[] {
  const topDown = topDownRowsHolding(count, perRow)
  const surplus = topDown.reduce((sum, size) => sum + size, 0) - count
  return takeFromTheTop(topDown, surplus).toReversed()
}

function topDownRowsHolding(count: number, perRow: number): number[] {
  const rows: number[] = []
  let held = 0
  while (held < count) {
    const size = Math.min(rows.length + 1, perRow)
    rows.push(size)
    held += size
  }
  return rows
}

function takeFromTheTop(topDown: readonly number[], surplus: number): number[] {
  let left = surplus
  const trimmed = topDown.map((size) => {
    const taken = Math.min(left, size)
    left -= taken
    return size - taken
  })
  return trimmed.filter((size) => size > 0)
}

/** A spot for each of `count` mochi, rim row first, each row left to right. */
export function heapOnRim(count: number, options: HeapOptions): HeapSpot[] {
  const { width, mochiSize, spacing, rowRise, jitter } = options
  const step = mochiSize * spacing
  const random = createSeededRandom(hashSeed(options.seed))
  const nudge = () => (random() * 2 - 1) * jitter
  const rows = heapRows(count, mochiPerRow(options))
  const lowest = mochiSize / 2
  const highest = Math.max(lowest, width - mochiSize / 2)
  return rows.flatMap((size, row) => {
    const rowWidth = (size - 1) * step
    // A row as long as the one below can't nestle into its gaps, so it leans half a gap
    // to one side, alternating, as soft mochi would.
    const sameAsBelow = row > 0 && rows[row - 1] === size
    const lean = sameAsBelow ? (row % 2 === 0 ? -1 : 1) * (step / 4) : 0
    const left = (width - rowWidth) / 2 + lean
    return Array.from({ length: size }, (_unused, index) => ({
      x: clamp(left + index * step + nudge(), lowest, highest),
      lift: Math.max(0, row * mochiSize * rowRise + nudge() / 2),
      row,
    }))
  })
}

const clamp = (value: number, lowest: number, highest: number) =>
  Math.min(highest, Math.max(lowest, value))
