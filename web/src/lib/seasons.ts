// The seasons outside the shop (design brief, "Two kinds of seasonal colour"). The sky, far
// mountains, hills and frost follow the date in the middle of the screen; the ground and the
// trees are coloured by their own date. The shades are CSS variables in styles/tokens.css
// (`--season-<season>-<part>`), so they can be retuned without touching this file.

export type SeasonName = 'winter' | 'spring' | 'summer' | 'autumn'
export type ScenePart = 'sky-top' | 'sky-bottom' | 'far' | 'hill' | 'ground'

interface SeasonKey {
  /** Where in the year the season is at its fullest, from 0 (1 January) to 1. */
  at: number
  name: SeasonName
}

export const SEASON_KEYS: readonly SeasonKey[] = [
  { at: 0.04, name: 'winter' },
  { at: 0.3, name: 'spring' },
  { at: 0.55, name: 'summer' },
  { at: 0.8, name: 'autumn' },
]

const MONTHS_PER_YEAR = 12
const SEASON_OF_MONTH = [
  'Midwinter',
  'Late winter',
  'Early spring',
  'Spring',
  'Late spring',
  'Early summer',
  'Midsummer',
  'Late summer',
  'Early autumn',
  'Autumn',
  'Late autumn',
  'Early winter',
] as const

// The windows frost most at the height of winter and not at all from spring to autumn.
const WINTER_PEAK = 0.04

/** How far into its year a decimal year is, from 0 to 1. */
export function fractionOfYear(year: number): number {
  return year - Math.floor(year)
}

export function seasonColour(season: SeasonName, part: ScenePart): string {
  return `var(--season-${season}-${part})`
}

/** The two season keys either side of a point in the year, and how far it is from the first to the second. */
export function seasonsAround(fraction: number): {
  from: SeasonKey
  to: SeasonKey
  amount: number
} {
  const after = SEASON_KEYS.findIndex((key) => key.at > fraction)
  const nextIndex = after === -1 ? 0 : after
  const previousIndex = (nextIndex + SEASON_KEYS.length - 1) % SEASON_KEYS.length
  const from = SEASON_KEYS[previousIndex]
  const to = SEASON_KEYS[nextIndex]
  if (!from || !to) throw new Error('SEASON_KEYS is empty')
  const span = (to.at - from.at + 1) % 1
  const into = (fraction - from.at + 1) % 1
  return { from, to, amount: into / span }
}

/** Each part of the scene's colour at a point in the year, blended between the seasons. */
export function sceneColoursAt(fraction: number): Record<ScenePart, string> {
  const { from, to, amount } = seasonsAround(fraction)
  const fromPercent = Math.round((1 - amount) * 100)
  const mix = (part: ScenePart) =>
    `color-mix(in oklab, ${seasonColour(from.name, part)} ${fromPercent}%, ${seasonColour(to.name, part)})`
  return {
    'sky-top': mix('sky-top'),
    'sky-bottom': mix('sky-bottom'),
    far: mix('far'),
    hill: mix('hill'),
    ground: mix('ground'),
  }
}

/** How frosted the windows are, from 0 to 1: full in midwinter, none from spring to autumn. */
export function frostAt(fraction: number): number {
  return Math.max(0, Math.cos(2 * Math.PI * (fraction - WINTER_PEAK))) ** 2
}

/** "Late autumn, 2026" for a decimal year. */
export function seasonLine(year: number): string {
  const month = Math.min(MONTHS_PER_YEAR - 1, Math.floor(fractionOfYear(year) * MONTHS_PER_YEAR))
  return `${SEASON_OF_MONTH[month]}, ${Math.floor(year)}`
}
