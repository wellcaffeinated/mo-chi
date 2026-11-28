// A mood's colour comes from one place: its own colour if the user picked one (a later
// feature), else its valence on the scale below. The shades themselves are CSS variables
// in styles/tokens.css, so they can be retuned without touching this file.
import type { FeltMood } from './feeling.ts'

interface ColourStop {
  valence: number
  colour: string
}

// charcoal, blue, white, light red, yellow (design brief, "The mochi")
export const VALENCE_COLOUR_STOPS: readonly ColourStop[] = [
  { valence: -5, colour: 'var(--valence-colour-minus-5)' },
  { valence: -2.5, colour: 'var(--valence-colour-minus-2-5)' },
  { valence: 0, colour: 'var(--valence-colour-0)' },
  { valence: 2.5, colour: 'var(--valence-colour-plus-2-5)' },
  { valence: 5, colour: 'var(--valence-colour-plus-5)' },
]

export const NO_VALENCE_COLOUR = 'var(--valence-colour-none)'

/** The CSS colour for a valence, blended between the two nearest stops. */
export function valenceColour(valence: number | null): string {
  if (valence === null) return NO_VALENCE_COLOUR
  const exact = VALENCE_COLOUR_STOPS.find((stop) => stop.valence === valence)
  if (exact) return exact.colour
  const upperIndex = VALENCE_COLOUR_STOPS.findIndex((stop) => stop.valence > valence)
  const first = VALENCE_COLOUR_STOPS[0]
  const last = VALENCE_COLOUR_STOPS.at(-1)
  if (!first || !last) throw new Error('VALENCE_COLOUR_STOPS is empty')
  if (upperIndex === 0) return first.colour
  if (upperIndex === -1) return last.colour
  const lower = VALENCE_COLOUR_STOPS[upperIndex - 1]
  const upper = VALENCE_COLOUR_STOPS[upperIndex]
  if (!lower || !upper) throw new Error('unreachable: stops bracket the valence')
  const upperShare = (valence - lower.valence) / (upper.valence - lower.valence)
  return mixColours(lower.colour, upper.colour, upperShare)
}

function mixColours(lower: string, upper: string, upperShare: number): string {
  const lowerPercent = Math.round((1 - upperShare) * 100)
  return `color-mix(in oklch, ${lower} ${lowerPercent}%, ${upper})`
}

export function moodColour(mood: FeltMood): string {
  return mood.colour ?? valenceColour(mood.valence)
}

/** One colour per mood, lowest valence first; moods without a valence go last. */
export function moodColours(moods: readonly FeltMood[]): string[] {
  const ordered = moods.toSorted(byValence)
  const colours = ordered.map(moodColour)
  return colours.length === 0 ? [NO_VALENCE_COLOUR] : colours
}

function byValence(left: FeltMood, right: FeltMood): number {
  return (left.valence ?? Number.POSITIVE_INFINITY) - (right.valence ?? Number.POSITIVE_INFINITY)
}

// Each colour holds a band of its own and blends into the next over this share of a band,
// so far-apart moods (charcoal and yellow) both stay visible instead of averaging to mud.
const BLEND_SHARE_OF_BAND = 0.6
const DEFAULT_FILL_ANGLE = 105

/**
 * A CSS background image through the colours, left to right. One colour gives a solid
 * fill; moods close in valence give an almost solid one.
 */
export function colourFill(colours: readonly string[], options: { angle?: number } = {}): string {
  const angle = options.angle ?? DEFAULT_FILL_ANGLE
  const band = 100 / colours.length
  const blend = (band * BLEND_SHARE_OF_BAND) / 2
  const stops = colours.map((colour, index) => {
    const start = index === 0 ? 0 : index * band + blend
    const end = index === colours.length - 1 ? 100 : (index + 1) * band - blend
    return `${colour} ${round(start)}% ${round(end)}%`
  })
  return `linear-gradient(in oklab ${angle}deg, ${stops.join(', ')})`
}

const round = (percent: number) => Math.round(percent * 10) / 10
