// EXPERIMENT (Jasper, 2026-11-28): the whole scene outside follows the date in the middle of
// the screen, instead of the ground and trees keeping their own dates. Tried on its own page
// (/workbench/shop-front/scroll-seasons) in case we don't keep it. To drop it, delete this
// file, seasonal-tree.svelte and bench/scroll-seasons-bench.svelte, its route, and the
// `seasons === 'scroll'` branches in shop-front.svelte and the shop front bench.
//
// Each season has one look that holds for the whole season, then the scene changes
// straight to the next season's look over a short crossfade (Jasper, 2026-11-28: no
// in-between states). A season runs from halfway after the previous season's peak to
// halfway before the next one's (the peaks are SEASON_KEYS).
//
// A tree is one drawing whose parts come and go: snow on bare branches in winter, buds in
// spring (green, or on a few trees pink blossoms on the bare branches, like cherry trees),
// a green crown in summer, and its own autumn colour in autumn.
import { SEASON_KEYS, type SeasonName, seasonColour } from '../../lib/seasons.ts'
import { hashSeed } from '../../lib/seeded-random.ts'

/** The season at a point in the year and, near its end, how far it has changed into the next. */
export interface SeasonStep {
  from: SeasonName
  to: SeasonName
  /** 0: fully `from`; 1: fully `to`. Only between 0 and 1 during a change. */
  amount: number
}

/** Where each season starts in the year: halfway between its peak and the previous one. */
function seasonStarts(): { name: SeasonName; start: number }[] {
  return SEASON_KEYS.map((key, index) => {
    const previous = SEASON_KEYS[(index + SEASON_KEYS.length - 1) % SEASON_KEYS.length]
    if (!previous) throw new Error('SEASON_KEYS is empty')
    const gap = (key.at - previous.at + 1) % 1
    return { name: key.name, start: (previous.at + gap / 2) % 1 }
  })
}
const SEASON_STARTS = seasonStarts()
const SEASONS_BY_START = SEASON_STARTS.toSorted((one, two) => one.start - two.start)
const DAYS_PER_YEAR = 365

/** Eases a change in and out, so it never jerks at its ends. */
const smoothStep = (x: number) => x * x * (3 - 2 * x)

/** The season at a point in the year, changing to the next over `changeYears` centred on the boundary. */
export function seasonStepAt(fraction: number, options: { changeYears: number }): SeasonStep {
  const within = fraction - Math.floor(fraction)
  const half = options.changeYears / 2
  for (const [index, season] of SEASON_STARTS.entries()) {
    const previous = SEASON_STARTS[(index + SEASON_STARTS.length - 1) % SEASON_STARTS.length]
    if (!previous) continue
    // How far past this season's start, wrapping round the year, between -0.5 and 0.5.
    const past = ((within - season.start + 1.5) % 1) - 0.5
    if (Math.abs(past) < half) {
      return {
        from: previous.name,
        to: season.name,
        amount: smoothStep((past + half) / (2 * half)),
      }
    }
  }
  // Before the first start in the year it is still the last season (winter) from the year before.
  const current =
    SEASONS_BY_START.findLast((season) => season.start <= within) ?? SEASONS_BY_START.at(-1)
  if (!current) throw new Error('SEASON_KEYS is empty')
  return { from: current.name, to: current.name, amount: 0 }
}

/** The scene's colours (sky, far, hill, ground) for a season step. */
export function stepColours(step: SeasonStep) {
  const percent = Math.round((1 - step.amount) * 100)
  const mix = (part: 'sky-top' | 'sky-bottom' | 'far' | 'hill' | 'ground') =>
    step.amount === 0
      ? seasonColour(step.from, part)
      : `color-mix(in oklab, ${seasonColour(step.from, part)} ${percent}%, ${seasonColour(step.to, part)})`
  return {
    'sky-top': mix('sky-top'),
    'sky-bottom': mix('sky-bottom'),
    far: mix('far'),
    hill: mix('hill'),
    ground: mix('ground'),
  }
}

/** How much of the scene is winter: frost on the windows, ice on the river, snow on the path. */
export function stepFrost(step: SeasonStep): number {
  const fromWinter = step.from === 'winter' ? 1 - step.amount : 0
  const toWinter = step.to === 'winter' ? step.amount : 0
  return fromWinter + toWinter
}

export interface SeasonalTreeLook {
  /** How much of the crown is there, from 0 (bare) to 1 (full). */
  leaves: number
  buds: number
  /** Its buds are pink blossoms on bare branches, like a cherry tree's. */
  blossomBuds: boolean
  snow: number
  /** The crown's colour, as CSS. */
  colour: string
}

/** What makes one tree its own: whether it blossoms in spring, and its autumn colour. */
export interface TreeNature {
  blossoms: boolean
  autumnColour: string
}

const AUTUMN_COLOURS = ['var(--leaf-turning)', 'var(--leaf-autumn)', 'var(--leaf-rust)'] as const

/** A tree's nature from where it stands, the same every time. */
export function treeNature(treeX: number, options: { blossomShare: number }): TreeNature {
  const hash = hashSeed(`nature ${Math.round(treeX)}`)
  const blossoms = hash / 2 ** 32 < options.blossomShare
  const autumnColour = AUTUMN_COLOURS[hash % AUTUMN_COLOURS.length] ?? 'var(--leaf-autumn)'
  return { blossoms, autumnColour }
}

function seasonLook(season: SeasonName, nature: TreeNature): SeasonalTreeLook {
  const looks = {
    winter: { leaves: 0, buds: 0, snow: 1, colour: 'var(--leaf-summer)' },
    spring: { leaves: 0, buds: 1, snow: 0, colour: 'var(--leaf-summer)' },
    summer: { leaves: 1, buds: 0, snow: 0, colour: 'var(--leaf-summer)' },
    autumn: { leaves: 1, buds: 0, snow: 0, colour: nature.autumnColour },
  } as const satisfies Record<SeasonName, Omit<SeasonalTreeLook, 'blossomBuds'>>
  return { ...looks[season], blossomBuds: nature.blossoms }
}

/** A tree's look in a season step, changing straight from one season's look to the next. */
export function seasonalTreeLook(step: SeasonStep, nature: TreeNature): SeasonalTreeLook {
  const from = seasonLook(step.from, nature)
  const to = seasonLook(step.to, nature)
  const { amount } = step
  const blend = (start: number, end: number) => start + (end - start) * amount
  return {
    leaves: blend(from.leaves, to.leaves),
    buds: blend(from.buds, to.buds),
    blossomBuds: nature.blossoms,
    snow: blend(from.snow, to.snow),
    colour: crownColour(from, to, amount),
  }
}

// A crown that is growing in or falling keeps the colour of the season that has one.
function crownColour(from: SeasonalTreeLook, to: SeasonalTreeLook, amount: number): string {
  if (from.leaves === 0) return to.colour
  if (to.leaves === 0 || amount === 0 || from.colour === to.colour) return from.colour
  return `color-mix(in oklab, ${from.colour} ${Math.round((1 - amount) * 100)}%, ${to.colour})`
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
