// Where mochi sit on the counter in "all" mode: moments close in time pile up (design brief,
// "the counter in all mode"). The rules are sketch X's (docs/sketches/x-shop-windows.html,
// buildCounter): walking time, a mochi whose x is within stackWithinPx of the one before piles
// on top of it — leaning alternately one way and the other — until the pile is stackMost tall;
// a mochi that would make the pile taller sits beside it instead, nudged along. Each piled
// mochi's feet rise stackOverlap of the mochi below's height, so squatting mochi pile lower.

export interface PileSettings {
  /** How close in time (px along the counter) a mochi must be to the one before to pile up. */
  stackWithinPx: number
  /** The tallest a pile grows before the next mochi sits beside it. */
  stackMost: number
  /** How far up a piled mochi sits above the one below, as a share of its height. */
  stackOverlap: number
  /** How far each piled mochi leans off the one below, alternating sides, px. */
  leanPx: number
  /** How far a mochi that cannot pile sits to the right of the pile, px. */
  nudgePx: number
  /** A mochi's width; its height is size / squat, so the pile's rise matches its look. */
  mochiSize: number
}

export interface PileSpot<Item> {
  item: Item
  /** The mochi's centre along the counter, px. */
  x: number
  /** How far the mochi's bottom sits above the counter top; 0 = on the counter, px. */
  bottom: number
  /** 1 = on the counter, 2 = sitting on it, and so on; also the draw order. */
  stack: number
}

interface Placed {
  x: number
  bottom: number
  stack: number
  /** The mochi's height, which sets how far the next one up rises. */
  height: number
}

export function pileSpots<Item>(
  items: readonly Item[],
  options: {
    xOf: (item: Item) => number
    /** How much a mochi squats, from its feeling; its height is mochiSize / squat. */
    squatOf: (item: Item) => number
  } & PileSettings,
): PileSpot<Item>[] {
  const { xOf, squatOf, mochiSize } = options
  const byTime = items.toSorted((a, b) => xOf(a) - xOf(b))
  const spots: PileSpot<Item>[] = []
  let before: Placed | null = null
  for (const item of byTime) {
    const placed = placeAfter(before, {
      x: xOf(item),
      height: mochiSize / squatOf(item),
      settings: options,
    })
    spots.push({ item, x: placed.x, bottom: placed.bottom, stack: placed.stack })
    before = placed
  }
  return spots
}

// Where the next mochi in time goes, given the one placed just before it.
function placeAfter(
  before: Placed | null,
  next: { x: number; height: number; settings: PileSettings },
): Placed {
  const { x, height, settings } = next
  const onTheCounter = { x, bottom: 0, stack: 1, height }
  if (before === null) return onTheCounter
  if (x - before.x >= settings.stackWithinPx) return onTheCounter
  if (before.stack >= settings.stackMost) {
    return { x: before.x + settings.nudgePx, bottom: 0, stack: 1, height }
  }
  const leansRight = before.stack % 2 === 1
  return {
    x: before.x + (leansRight ? settings.leanPx : -settings.leanPx),
    bottom: before.bottom + before.height * settings.stackOverlap,
    stack: before.stack + 1,
    height,
  }
}

/** The pile as sketch X tuned it: a week of time close together heaps into a small pile. */
export const DEFAULT_PILE: PileSettings = {
  stackWithinPx: 26,
  stackMost: 3,
  stackOverlap: 0.72,
  leanPx: 5,
  nudgePx: 24,
  mochiSize: 42,
}
