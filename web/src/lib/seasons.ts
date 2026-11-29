// The seasons outside the shop (design brief, "One season at a time"). The whole scene
// outside follows the date in the middle of the screen: each season holds one look for its
// whole length, then the scene changes straight to the next season over a short crossfade,
// with no in-between states (Jasper, 2026-11-28). A season runs from halfway after the
// previous season's peak to halfway before the next one's (the peaks are SEASON_KEYS). The
// shades are CSS variables in styles/tokens.css (`--season-<season>-<part>`).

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

/** How far into its year a decimal year is, from 0 to 1. */
export function fractionOfYear(year: number): number {
  return year - Math.floor(year)
}

/**
 * The same time of year as `from`, moved by whole years to less than a year from `to`, on the
 * same side. The scenery shows only the time of year, so a jump of many years skips straight
 * to the last one instead of passing through every season on the way.
 */
export function sameTimeOfYearNear(from: number, to: number): number {
  return from + Math.trunc(to - from)
}

export function seasonColour(season: SeasonName, part: ScenePart): string {
  return `var(--season-${season}-${part})`
}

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
export function sceneColours(step: SeasonStep): Record<ScenePart, string> {
  const percent = Math.round((1 - step.amount) * 100)
  const mix = (part: ScenePart) =>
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
export function winterShare(step: SeasonStep): number {
  const fromWinter = step.from === 'winter' ? 1 - step.amount : 0
  const toWinter = step.to === 'winter' ? step.amount : 0
  return fromWinter + toWinter
}

/** "Late autumn, 2026" for a decimal year. */
export function seasonLine(year: number): string {
  const month = Math.min(MONTHS_PER_YEAR - 1, Math.floor(fractionOfYear(year) * MONTHS_PER_YEAR))
  return `${SEASON_OF_MONTH[month]}, ${Math.floor(year)}`
}
