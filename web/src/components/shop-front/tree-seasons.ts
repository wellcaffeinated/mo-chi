// A tree through the seasons (design brief, "One season at a time"). A tree is one drawing
// whose parts come and go: snow on bare branches in winter, buds in spring (green, or on
// about one tree in five pink blossoms on the bare branches, like a cherry tree), a green
// crown in summer, and its own autumn colour in autumn. Every tree changes with the rest of
// the scene, never early or late, so trees in two seasons never stand side by side
// (Jasper, 2026-11-28). The colours are the `--leaf-*` tokens.
import type { SeasonName, SeasonStep } from '../../lib/seasons.ts'
import { hashSeed } from '../../lib/seeded-random.ts'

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
