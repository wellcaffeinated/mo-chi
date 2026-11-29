// Now and then a door opens somewhere in the shop and a gentle breeze blows in: the noren
// lift and swing a little, then settle (Jasper, 2026-11-28). They don't react to scrolling.

export interface Breeze {
  /** Counts up with every breeze, so a window can tell a new one from the last. */
  count: number
  /** How far it swings the cloth, in degrees; the sign is the direction it blows. */
  degrees: number
}

export const BREEZE_DURATION_MS = 3200
/** Each panel of a noren catches the breeze a moment after the one before it. */
export const BREEZE_PANEL_DELAY_MS = 120
// A breeze is never quite the same twice: this much of its full strength, at the least.
const WEAKEST_SHARE = 0.6
// The swing dies away: each turn goes back this far, as a share of the full swing.
const SWINGS = [
  { at: 0.25, swing: 1, lift: 0.06 },
  { at: 0.5, swing: -0.45, lift: 0.02 },
  { at: 0.72, swing: 0.2, lift: 0 },
  { at: 0.88, swing: -0.07, lift: 0 },
] as const

/** The next breeze: a random direction, and a strength between WEAKEST_SHARE and full. */
export function nextBreeze(
  previous: Breeze,
  options: { degrees: number; random: () => number },
): Breeze {
  const { degrees, random } = options
  const direction = random() < 0.5 ? -1 : 1
  const strength = WEAKEST_SHARE + (1 - WEAKEST_SHARE) * random()
  return { count: previous.count + 1, degrees: direction * strength * degrees }
}

/** One noren panel's swing in a breeze, as Web Animations keyframes. */
export function breezeKeyframes(degrees: number): Keyframe[] {
  return [
    { offset: 0, transform: 'skewX(0deg) scaleY(1)' },
    ...SWINGS.map(({ at, swing, lift }) => ({
      offset: at,
      transform: `skewX(${(degrees * swing).toFixed(2)}deg) scaleY(${(1 - lift).toFixed(3)})`,
    })),
    { offset: 1, transform: 'skewX(0deg) scaleY(1)' },
  ]
}
