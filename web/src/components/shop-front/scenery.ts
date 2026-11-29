// What grows outside: trees along the track, each dressed for the month at its own spot, so
// a scroll shows the seasons laid out along the years (design brief, "Two kinds of seasonal
// colour"). The leaf colours are CSS variables in styles/tokens.css.
//
// The land is further away than the shop's windows, so it moves more slowly (Jasper,
// 2026-11-28). A slower layer is the track drawn smaller: a point x along the track sits at
// speed × x on the layer, and the layer slides so the middle of the screen shows the same
// date on every layer.

import { fractionOfYear, SEASON_KEYS, seasonColour } from '../../lib/seasons.ts'
import { createSeededRandom } from '../../lib/seeded-random.ts'
import type { TimeTrack } from '../../lib/time-track.ts'

export type TreeShape = 'leafy' | 'bare'

interface TreeLook {
  shape: TreeShape
  leaf?: string
  /** Snow on the branches, from 0 to 1. */
  snowy?: number
}

// A tree's look by month, January first.
const TREE_FOR_MONTH: readonly TreeLook[] = [
  { shape: 'bare', snowy: 1 },
  { shape: 'bare', snowy: 1 },
  { shape: 'bare' },
  { shape: 'leafy', leaf: 'var(--leaf-blossom)' },
  { shape: 'leafy', leaf: 'var(--leaf-fresh)' },
  { shape: 'leafy', leaf: 'var(--leaf-summer)' },
  { shape: 'leafy', leaf: 'var(--leaf-deep)' },
  { shape: 'leafy', leaf: 'var(--leaf-deep)' },
  { shape: 'leafy', leaf: 'var(--leaf-turning)' },
  { shape: 'leafy', leaf: 'var(--leaf-autumn)' },
  { shape: 'leafy', leaf: 'var(--leaf-rust)' },
  { shape: 'bare', snowy: 1 },
]

const MONTHS_PER_YEAR = 12
// The tree drawing's own proportions (viewBox 0 0 60 80).
const TREE_ASPECT = 80 / 60
const TREE_SPREAD = { width: [60, 94], jitterX: 30, sinkY: 8 } as const

/** How far to slide a layer moving at `speed` (1 moves with the counter) for a time position. */
export function layerShift(options: { offset: number; viewWidth: number; speed: number }): number {
  const { offset, viewWidth, speed } = options
  const middle = viewWidth / 2
  return middle - speed * (offset + middle)
}

export interface Tree extends TreeLook {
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
    const month = Math.min(
      MONTHS_PER_YEAR - 1,
      Math.floor(fractionOfYear(track.yearAt(x)) * MONTHS_PER_YEAR),
    )
    const look = TREE_FOR_MONTH[month] ?? { shape: 'bare' }
    return { ...look, x: speed * x, width, height: width * TREE_ASPECT, sink }
  }).filter((tree) => tree !== null)
}

/**
 * A CSS gradient for the ground along a layer moving at `speed`, each stretch coloured by its
 * own season, for an element starting `pad` pixels before the layer does.
 */
export function groundGradient(track: TimeTrack, options: { speed: number; pad: number }): string {
  const { speed, pad } = options
  const lastYear = Math.floor(track.yearAt(track.width))
  const years = Array.from(
    { length: lastYear - track.firstYear + 3 },
    (_year, index) => track.firstYear - 1 + index,
  )
  const stops = years.flatMap((year) =>
    SEASON_KEYS.map(
      (key) =>
        `${seasonColour(key.name, 'ground')} ${Math.round(pad + speed * track.xOf(year + key.at))}px`,
    ),
  )
  return `linear-gradient(90deg, ${stops.join(', ')})`
}
