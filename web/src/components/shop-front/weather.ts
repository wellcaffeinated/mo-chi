// The weather outside the windows (design brief, "One season at a time"): understated, and
// only behind the glass (Jasper, 2026-11-28). Winter has a light snowfall, spring a fine
// sunshower, summer soft sunbeams (drawn by the shop front, not here), and autumn a few
// leaves fluttering slowly down. It follows the scene's season, so during a change of
// season new flakes come more and more often as the next season's kind.
import type { SeasonName, SeasonStep } from '../../lib/seasons.ts'

export type WeatherKind = 'snow' | 'rain' | 'leaf'

interface KindSettings {
  /** How many are in the air at once, on a phone-sized window. */
  count: number
  /** Pixels per frame (at 60 frames a second), lowest and highest. */
  fall: readonly [number, number]
  /** How far it sways from side to side, in pixels per frame. */
  sway: number
  /** Radius for snow and leaves, streak length for rain: lowest and highest. */
  size: readonly [number, number]
}

export const WEATHER_KINDS = {
  snow: { count: 34, fall: [0.25, 0.55], sway: 0.25, size: [1.2, 2.4] },
  rain: { count: 30, fall: [3.2, 4.2], sway: 0, size: [6, 10] },
  leaf: { count: 9, fall: [0.28, 0.5], sway: 0.6, size: [3, 4.4] },
} as const satisfies Record<WeatherKind, KindSettings>

const WEATHER_OF_SEASON = {
  winter: 'snow',
  spring: 'rain',
  summer: null,
  autumn: 'leaf',
} as const satisfies Record<SeasonName, WeatherKind | null>

/** One snowflake, raindrop or leaf. */
export interface Flake {
  kind: WeatherKind
  x: number
  y: number
  fall: number
  size: number
  /** Where it is in its sway (and a leaf in its flutter), in radians. */
  phase: number
  angle: number
  spin: number
  /** Which of the leaf colours, for a leaf. */
  tint: number
  /** From 0 to 1: flakes fade in when they appear and fade out when their season has gone. */
  opacity: number
}

// A leaf flutters: it turns over as it sways, so it seems to flip.
const SWAY_PER_FRAME = 0.02
const LEAF_TINT_COUNT = 3
const OFF_SCREEN_PX = 20
// How much a flake fades in or out each frame: about a second either way.
const FADE_PER_FRAME = 1 / 50

/** What new weather should be now: the season's kind, or the next one's more often as it comes. */
export function weatherKindAt(step: SeasonStep, random: () => number): WeatherKind | null {
  const season = random() < step.amount ? step.to : step.from
  return WEATHER_OF_SEASON[season]
}

/** The kinds of weather of the seasons in a step (one, or two during a change). */
export function weatherKindsOf(step: SeasonStep): ReadonlySet<WeatherKind> {
  const kinds = [WEATHER_OF_SEASON[step.from], WEATHER_OF_SEASON[step.to]]
  return new Set(kinds.filter((kind) => kind !== null))
}

/** How many flakes should be in the air for a season step, times `amount`. */
export function flakeCountAt(step: SeasonStep, options: { amount: number }): number {
  const countOf = (season: SeasonName) => {
    const kind = WEATHER_OF_SEASON[season]
    return kind ? WEATHER_KINDS[kind].count : 0
  }
  const blended = countOf(step.from) * (1 - step.amount) + countOf(step.to) * step.amount
  return Math.round(blended * options.amount)
}

/** How much of the scene is summer, for the sunbeams. */
export function sunbeamShare(step: SeasonStep): number {
  const fromSummer = step.from === 'summer' ? 1 - step.amount : 0
  const toSummer = step.to === 'summer' ? step.amount : 0
  return fromSummer + toSummer
}

/** A new flake: anywhere in the window (when the weather starts), or somewhere above it. */
export function spawnFlake(
  kind: WeatherKind,
  options: { width: number; height: number; random: () => number; anywhere: boolean },
): Flake {
  const { width, height, random, anywhere } = options
  const settings = WEATHER_KINDS[kind]
  const between = ([low, high]: readonly [number, number]) => low + (high - low) * random()
  return {
    kind,
    x: random() * width,
    // Arrivals start somewhere above the window, so they come in a steady trickle, not a clump.
    y: anywhere ? random() * height : -OFF_SCREEN_PX - random() * height,
    fall: between(settings.fall),
    size: between(settings.size),
    phase: random() * Math.PI * 2,
    angle: random() * Math.PI,
    spin: (random() - 0.5) * 0.05,
    tint: Math.floor(random() * LEAF_TINT_COUNT),
    // Scattered flakes start barely there and fade in; arrivals from the top start whole.
    opacity: anywhere ? FADE_PER_FRAME : 1,
  }
}

// hot path: every flake, every frame, moved in place
/** Moves a flake on by `frames` (1 at 60 frames a second), and sideways by `shift` pixels. */
export function moveFlakeSelf(flake: Flake, options: { frames: number; shift: number }): Flake {
  const { frames, shift } = options
  const settings = WEATHER_KINDS[flake.kind]
  flake.phase += SWAY_PER_FRAME * frames
  flake.angle += flake.spin * frames
  flake.x += Math.sin(flake.phase) * settings.sway * frames + shift
  flake.y += flake.fall * frames
  return flake
}

// hot path: every flake, every frame, faded in place
/**
 * Fades a flake in while its season lasts, and out once it has gone, so no flake from a past
 * season lingers (Jasper, 2026-11-28: no in-between states).
 */
export function fadeFlakeSelf(
  flake: Flake,
  options: { frames: number; kinds: ReadonlySet<WeatherKind> },
): Flake {
  const change = FADE_PER_FRAME * options.frames
  const staying = options.kinds.has(flake.kind)
  flake.opacity = Math.max(0, Math.min(1, flake.opacity + (staying ? change : -change)))
  return flake
}

/** Whether a flake has left the window or faded away (it is then replaced). */
export function isGone(flake: Flake, options: { width: number; height: number }): boolean {
  const { width, height } = options
  return (
    flake.opacity === 0 ||
    flake.y > height + OFF_SCREEN_PX ||
    flake.x < -OFF_SCREEN_PX * 2 ||
    flake.x > width + OFF_SCREEN_PX * 2
  )
}
