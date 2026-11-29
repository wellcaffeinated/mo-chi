// Where things stand outside: trees along the land, at their own spots, the same every time.
// What they look like comes from the season (tree-seasons.ts).
//
// The land is further away than the shop's windows, so it moves more slowly (Jasper,
// 2026-11-28). A slower layer is the track drawn smaller: a point x along the track sits at
// speed × x on the layer, and the layer slides so the middle of the screen shows the same
// date on every layer.
import { createSeededRandom } from '../../lib/seeded-random.ts'
import type { TimeTrack } from '../../lib/time-track.ts'

// The tree drawing's own proportions (viewBox 0 0 60 80).
const TREE_ASPECT = 80 / 60
const TREE_SPREAD = { width: [60, 94], jitterX: 30, sinkY: 8 } as const

/** How far to slide a layer moving at `speed` (1 moves with the counter) for a time position. */
export function layerShift(options: { offset: number; viewWidth: number; speed: number }): number {
  const { offset, viewWidth, speed } = options
  const middle = viewWidth / 2
  return middle - speed * (offset + middle)
}

export interface Tree {
  /** The middle of its trunk along its layer. */
  x: number
  width: number
  height: number
  /** How far below the horizon its foot stands, so the row isn't ruler-straight. */
  sink: number
}

/**
 * Trees about every `step` pixels of their layer (some skipped) from the first year to today,
 * the same every time, on a layer moving at `speed`.
 */
export function plantTrees(options: {
  track: TimeTrack
  step: number
  skipChance: number
  seed: number
  scale: number
  speed: number
}): Tree[] {
  const { track, skipChance, seed, scale, speed } = options
  const step = options.step / speed
  const random = createSeededRandom(seed)
  const start = track.xOf(track.firstYear) - step
  const count = Math.max(0, Math.floor((track.todayX - start) / step))
  return Array.from({ length: count }, (_tree, index) => {
    // Draw every number even for skipped trees, so the rest stay put when the chance changes.
    const skip = random() < skipChance
    const x = start + index * step + (random() - 0.5) * TREE_SPREAD.jitterX
    const [smallest, largest] = TREE_SPREAD.width
    const width = (smallest + random() * (largest - smallest)) * scale
    const sink = random() * TREE_SPREAD.sinkY
    if (skip) return null
    return { x: speed * x, width, height: width * TREE_ASPECT, sink }
  }).filter((tree) => tree !== null)
}
