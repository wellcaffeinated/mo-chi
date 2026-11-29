// EXPERIMENT (Jasper, 2026-11-28): the whole scene outside follows the date in the middle of
// the screen, instead of the ground and trees keeping their own dates. Tried on its own page
// (/workbench/shop-front/scroll-seasons) in case we don't keep it. To drop it, delete this
// file, seasonal-tree.svelte and bench/scroll-seasons-bench.svelte, its route, and the
// `seasons === 'scroll'` branches in shop-front.svelte and the shop front bench.
//
// A tree here is one drawing whose parts come and go through the year: snow on bare
// branches, then buds, then a crown that grows in as blossom, turns green, then autumn
// colours, and falls.
import { hashSeed } from '../../lib/seeded-random.ts'

export interface SeasonalTreeLook {
  /** How much of the crown is there, from 0 (bare) to 1 (full). */
  leaves: number
  buds: number
  snow: number
  /** The crown's colour, as CSS. */
  colour: string
}

interface TreeStop {
  at: number
  leaves: number
  buds: number
  snow: number
  colour: string
}

// Through the year, 0 is 1 January. Between two stops everything blends.
const TREE_STOPS: readonly TreeStop[] = [
  { at: 0, leaves: 0, buds: 0, snow: 1, colour: 'var(--leaf-blossom)' },
  { at: 0.12, leaves: 0, buds: 0, snow: 1, colour: 'var(--leaf-blossom)' },
  { at: 0.17, leaves: 0, buds: 0.6, snow: 0, colour: 'var(--leaf-blossom)' },
  { at: 0.24, leaves: 0, buds: 1, snow: 0, colour: 'var(--leaf-blossom)' },
  { at: 0.3, leaves: 1, buds: 0, snow: 0, colour: 'var(--leaf-blossom)' },
  { at: 0.36, leaves: 1, buds: 0, snow: 0, colour: 'var(--leaf-blossom)' },
  { at: 0.42, leaves: 1, buds: 0, snow: 0, colour: 'var(--leaf-fresh)' },
  { at: 0.52, leaves: 1, buds: 0, snow: 0, colour: 'var(--leaf-summer)' },
  { at: 0.62, leaves: 1, buds: 0, snow: 0, colour: 'var(--leaf-deep)' },
  { at: 0.71, leaves: 1, buds: 0, snow: 0, colour: 'var(--leaf-turning)' },
  { at: 0.79, leaves: 1, buds: 0, snow: 0, colour: 'var(--leaf-autumn)' },
  { at: 0.85, leaves: 1, buds: 0, snow: 0, colour: 'var(--leaf-rust)' },
  { at: 0.9, leaves: 0, buds: 0, snow: 0, colour: 'var(--leaf-rust)' },
  { at: 0.95, leaves: 0, buds: 0, snow: 1, colour: 'var(--leaf-rust)' },
  { at: 1, leaves: 0, buds: 0, snow: 1, colour: 'var(--leaf-blossom)' },
]

const DAYS_PER_YEAR = 365

/** A tree's look at a point in the year, from 0 to 1. */
export function seasonalTreeLook(fraction: number): SeasonalTreeLook {
  const within = fraction - Math.floor(fraction)
  const after = TREE_STOPS.findIndex((stop) => stop.at > within)
  const to = TREE_STOPS[after === -1 ? TREE_STOPS.length - 1 : after]
  const from = TREE_STOPS[after <= 0 ? 0 : after - 1]
  if (!from || !to) throw new Error('TREE_STOPS is empty')
  const span = to.at - from.at
  const amount = span === 0 ? 0 : (within - from.at) / span
  const blend = (start: number, end: number) => start + (end - start) * amount
  const colour =
    from.colour === to.colour || amount === 0
      ? from.colour
      : `color-mix(in oklab, ${from.colour} ${Math.round((1 - amount) * 100)}%, ${to.colour})`
  return {
    leaves: blend(from.leaves, to.leaves),
    buds: blend(from.buds, to.buds),
    snow: blend(from.snow, to.snow),
    colour,
  }
}

/**
 * How far ahead of (or behind) the scene a tree is, in years, so they don't all turn at
 * once. The same tree always gets the same lead.
 */
export function treeLead(treeX: number, options: { mostDays: number }): number {
  const share = hashSeed(String(Math.round(treeX))) / 2 ** 32
  return ((share * 2 - 1) * options.mostDays) / DAYS_PER_YEAR
}

/**
 * Moves the scene's date toward the scroll's, closing most of the gap in about
 * `seconds`. Frame-rate independent.
 */
export function catchUp(options: {
  from: number
  to: number
  elapsedMs: number
  seconds: number
}): number {
  const { from, to, elapsedMs, seconds } = options
  if (seconds <= 0) return to
  const kept = Math.exp(-elapsedMs / (seconds * 1000))
  return to + (from - to) * kept
}
