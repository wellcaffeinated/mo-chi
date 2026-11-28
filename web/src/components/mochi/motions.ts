// Every mochi motion as data, played with the Web Animations API. `amount` scales how far a
// motion goes (and so how springy it feels); `speed` scales how fast it plays. Both are 1 by
// default, and the workbench tunes them.
import type { Blend, Temperament } from '../../lib/feeling.ts'

export type MotionName =
  | 'squish'
  | 'squish-heavy'
  | 'squish-soft'
  | 'squish-wobble'
  | 'squish-bounce'
  | 'shiver'
  | 'sigh'
  | 'sigh-heavy'
  | 'blink'
  | 'blink-once'
  | 'glance-left'
  | 'glance-right'
  | 'sway'
  | 'hop'
  | 'leap'
  | 'nod'
  | 'drop'
  | 'pop'
  | 'land'
  | 'jiggle'
  | 'face-lift'
  | 'wobble'
  | 'squish-shiver'

/** Which part of the mochi a motion moves. */
/** `face` moves every feature together; `eyes` only the eyes. */
export type MotionPart = 'body' | 'face' | 'eyes'

export interface MotionDefinition {
  part: MotionPart
  durationMs: number
  /** Scales `durationMs` for this mochi, for motions whose length depends on the feeling. */
  durationScale?: (mochi: MotionContext) => number
  easing: string
  keyframes: (amount: number, mochi: MotionContext) => Keyframe[]
}

/** What a motion may depend on besides its tuning. */
export interface MotionContext {
  /** The mochi's width in pixels, for motions that travel relative to it. */
  size: number
  /** The moment's average valence, for motions that grow with the feeling. */
  valence: number | null
}

/** A side: -1 left, 1 right. */
export type Direction = -1 | 1

export function oppositeOf(direction: Direction): Direction {
  return direction === 1 ? -1 : 1
}

export interface MotionTune {
  speed: number
  amount: number
}

export type MotionTuning = Partial<Record<MotionName, MotionTune>>

const SPRINGY = 'cubic-bezier(.3, 1.6, .5, 1)'
const SOFT = 'cubic-bezier(.4, 0, .4, 1)'

// A squash: wider and lower by `depth`, then a rebound of `rebound` the other way.
const squash = (depth: number, rebound: number): Keyframe[] => [
  { scale: '1 1' },
  { scale: `${1 + depth} ${1 - depth}`, offset: 0.25 },
  { scale: `${1 - rebound * 0.6} ${1 + rebound}`, offset: 0.55 },
  { scale: '1 1' },
]

// How high a very happy mochi leaps, in multiples of its own width at amount 1: higher the
// happier, so +3 and +4 stay well below +5.
const LEAP_HEIGHTS = [
  { valence: 3, heightPerSize: 0.4 },
  { valence: 5, heightPerSize: 0.9 },
] as const
const LEAP_WIGGLE_DEGREES = 7

export function leapHeightPerSize(valence: number | null): number {
  const [lowest, highest] = LEAP_HEIGHTS
  if (valence === null) return highest.heightPerSize
  const share = (valence - lowest.valence) / (highest.valence - lowest.valence)
  const clamped = Math.min(1, Math.max(0, share))
  return lowest.heightPerSize + (highest.heightPerSize - lowest.heightPerSize) * clamped
}

// Time in the air grows with the square root of the height, so a lower leap is over sooner.
function leapDurationScale(mochi: MotionContext): number {
  const highest = LEAP_HEIGHTS[LEAP_HEIGHTS.length - 1]?.heightPerSize ?? 1
  return Math.sqrt(leapHeightPerSize(mochi.valence) / highest)
}

// Crouch, spring up, wiggle at the top, fall and land with a squash. Each keyframe's easing
// shapes the stretch after it: slowing on the way up, speeding up on the way down.
function leapFrames(amount: number, mochi: MotionContext, crouchUntil: number): Keyframe[] {
  const height = leapHeightPerSize(mochi.valence) * mochi.size * amount
  const wiggle = LEAP_WIGGLE_DEGREES * amount
  const stretch = (by: number) => `${1 - by * 0.6 * amount} ${1 + by * amount}`
  const squat = (by: number) => `${1 + by * amount} ${1 - by * amount}`
  const airborne = 1 - crouchUntil
  const at = (share: number) => crouchUntil + airborne * share
  return [
    { offset: 0, translate: '0 0', scale: '1 1', rotate: '0deg', easing: 'ease-in' },
    {
      offset: crouchUntil,
      translate: '0 0',
      scale: squat(0.2),
      rotate: '0deg',
      easing: 'ease-out',
    },
    {
      offset: at(0.34),
      translate: `0 ${-height}px`,
      scale: stretch(0.08),
      rotate: `${wiggle}deg`,
      easing: 'ease-in-out',
    },
    {
      offset: at(0.43),
      translate: `0 ${-height * 0.98}px`,
      scale: '1 1',
      rotate: `${-wiggle}deg`,
      easing: 'ease-in-out',
    },
    {
      offset: at(0.52),
      translate: `0 ${-height * 0.92}px`,
      scale: '1 1',
      rotate: `${wiggle * 0.5}deg`,
      easing: 'ease-in',
    },
    { offset: at(0.76), translate: '0 0', scale: stretch(0.1), rotate: '0deg', easing: 'ease-out' },
    { offset: at(0.86), translate: '0 0', scale: squat(0.22), rotate: '0deg' },
    { offset: at(0.94), translate: '0 0', scale: stretch(0.04), rotate: '0deg' },
    { offset: 1, translate: '0 0', scale: '1 1', rotate: '0deg' },
  ]
}

// A deep sigh: a fairly quick breath in that stretches it upward, a short hold, then a
// long exhale that eases it back to its usual shape, never squashing past it.
// `breathInUntil` and `holdUntil` are shares of the whole sigh: a long exhale is a heavy
// sigh, a short one only a little disappointment.
function sighFrames(options: { depth: number; breathInUntil: number; holdUntil: number }) {
  const { depth, breathInUntil, holdUntil } = options
  return [
    { offset: 0, scale: '1 1', easing: 'ease-out' },
    {
      offset: breathInUntil,
      scale: `${1 - 0.06 * depth} ${1 + 0.13 * depth}`,
      easing: 'ease-in-out',
    },
    {
      offset: holdUntil,
      scale: `${1 - 0.065 * depth} ${1 + 0.14 * depth}`,
      easing: 'cubic-bezier(.4, 0, .3, 1)',
    },
    { offset: 1, scale: '1 1' },
  ]
}

// A mildly sad mochi sighs quickly and a little shallower; the darkest sigh deep and slow.
const LIGHT_SIGH = { durationMs: 1600, depth: 0.85, breathInUntil: 0.28, holdUntil: 0.36 }
const HEAVY_SIGH = { durationMs: 3600, depth: 1.4, breathInUntil: 0.18, holdUntil: 0.26 }

// A mildly happy mochi hops this many times its own width, at amount 1.
const HOP_HEIGHT_PER_SIZE = 0.15
// How far a tapped happy mochi lifts its face (face units), and how far a squished sad
// mochi shivers (pixels).
const FACE_LIFT = 2
const SHIVER_PX = 1.3
// The squish and shiver's timeline, in milliseconds: squash down, shiver while squished,
// a short hold, then a quick return to the usual shape.
const SQUISH_SHIVER_MS = {
  squished: 270,
  shiverFrom: 270,
  shiverUntil: 960,
  releaseFrom: 1080,
  total: 1280,
}
// How far the face dips in a nod, in face units (the face is 40 across).
const NOD_DIP = 1.8
// How far a glancing face slides sideways (face units) and how far it tilts.
const GLANCE_SHIFT = 2.4
const GLANCE_TILT_DEGREES = 6
const facingAhead = { translate: '0 0', rotate: '0deg' }

function glanceMotion(direction: Direction): MotionDefinition {
  return {
    part: 'face',
    durationMs: 2600,
    easing: 'linear',
    keyframes: (amount) => [
      { offset: 0, ...facingAhead, easing: 'ease-in-out' },
      { offset: 0.15, ...lookingToward(direction, amount) },
      { offset: 0.82, ...lookingToward(direction, amount), easing: 'ease-in-out' },
      { offset: 1, ...facingAhead },
    ],
  }
}

const GLANCES = { left: 'glance-left', right: 'glance-right' } as const satisfies Record<
  string,
  MotionName
>

export function glanceToward(direction: Direction): MotionName {
  return direction === -1 ? GLANCES.left : GLANCES.right
}

/** The side a glance looks to, or null for any other motion. */
export function sideOfGlance(name: MotionName): Direction | null {
  if (name === GLANCES.left) return -1
  if (name === GLANCES.right) return 1
  return null
}

function lookingToward(direction: Direction, amount: number) {
  const side = direction * amount
  return {
    translate: `${GLANCE_SHIFT * side}px ${-0.3 * amount}px`,
    rotate: `${GLANCE_TILT_DEGREES * side}deg`,
  }
}

export const MOTIONS: Record<MotionName, MotionDefinition> = {
  // A neutral mochi's tap: an unhurried squash and rebound.
  squish: {
    part: 'body',
    durationMs: 800,
    easing: SPRINGY,
    keyframes: (amount) => squash(0.18 * amount, 0.08 * amount),
  },
  'squish-heavy': {
    part: 'body',
    durationMs: 1100,
    easing: SOFT,
    keyframes: (amount) => [
      { scale: '1 1' },
      { scale: `${1 + 0.24 * amount} ${1 - 0.26 * amount}`, offset: 0.3 },
      { scale: `${1 + 0.1 * amount} ${1 - 0.1 * amount}`, offset: 0.7 },
      { scale: '1 1' },
    ],
  },
  'squish-soft': {
    part: 'body',
    durationMs: 750,
    easing: SOFT,
    keyframes: (amount) => squash(0.12 * amount, 0.02 * amount),
  },
  'squish-wobble': {
    part: 'body',
    durationMs: 900,
    easing: 'ease-out',
    keyframes: (amount) => [
      { scale: '1 1', rotate: '0deg' },
      { scale: `${1 + 0.16 * amount} ${1 - 0.16 * amount}`, rotate: '0deg', offset: 0.2 },
      { scale: '1 1', rotate: `${5 * amount}deg`, offset: 0.45 },
      { rotate: `${-3.5 * amount}deg`, offset: 0.65 },
      { rotate: `${1.5 * amount}deg`, offset: 0.82 },
      { scale: '1 1', rotate: '0deg' },
    ],
  },
  // Tapped, a very happy mochi squashes deep and then leaps.
  'squish-bounce': {
    part: 'body',
    durationMs: 1600,
    durationScale: leapDurationScale,
    easing: 'linear',
    keyframes: (amount, mochi) => leapFrames(amount, mochi, 0.22),
  },
  shiver: {
    part: 'body',
    durationMs: 700,
    easing: 'linear',
    keyframes: (amount) => [
      ...[1, -1, 1, -1, 0.7, -0.7, 0.4, -0.4].map((side) => ({
        translate: `${side * 1.4 * amount}px 0`,
      })),
      { translate: '0 0' },
    ],
  },
  sigh: {
    part: 'body',
    durationMs: LIGHT_SIGH.durationMs,
    easing: 'linear',
    keyframes: (amount) => sighFrames({ ...LIGHT_SIGH, depth: LIGHT_SIGH.depth * amount }),
  },
  'sigh-heavy': {
    part: 'body',
    durationMs: HEAVY_SIGH.durationMs,
    easing: 'linear',
    keyframes: (amount) => sighFrames({ ...HEAVY_SIGH, depth: HEAVY_SIGH.depth * amount }),
  },
  // "blink blink blink"
  blink: {
    part: 'eyes',
    durationMs: 900,
    easing: 'ease-in-out',
    keyframes: () => [
      { scale: '1 1' },
      ...[0.12, 0.42, 0.72].flatMap((at) => [
        { scale: '1 0.1', offset: at },
        { scale: '1 1', offset: at + 0.12 },
      ]),
      { scale: '1 1' },
    ],
  },
  // The everyday blink of a mochi whose eyes are open, now and then.
  'blink-once': {
    part: 'eyes',
    durationMs: 220,
    easing: 'ease-in-out',
    keyframes: () => [{ scale: '1 1' }, { scale: '1 0.1', offset: 0.45 }, { scale: '1 1' }],
  },
  // A happy mochi acknowledging a neighbour: the face slides a little to one side and tilts
  // toward it, holds the look for most of the motion, and comes back.
  'glance-left': glanceMotion(-1),
  'glance-right': glanceMotion(1),
  sway: {
    part: 'body',
    durationMs: 1500,
    easing: 'ease-in-out',
    keyframes: (amount) => [
      { rotate: '0deg' },
      { rotate: `${4 * amount}deg`, offset: 0.25 },
      { rotate: `${-4 * amount}deg`, offset: 0.65 },
      { rotate: '0deg' },
    ],
  },
  // A very happy mochi's idle: a high jump with a little wiggle in the air.
  leap: {
    part: 'body',
    durationMs: 1400,
    durationScale: leapDurationScale,
    easing: 'linear',
    keyframes: (amount, mochi) => leapFrames(amount, mochi, 0.12),
  },
  // A mildly happy mochi's idle: a tiny jump that is over quickly.
  hop: {
    part: 'body',
    durationMs: 450,
    easing: 'linear',
    keyframes: (amount, mochi) => {
      const height = HOP_HEIGHT_PER_SIZE * mochi.size * amount
      return [
        { offset: 0, translate: '0 0', scale: '1 1', easing: 'ease-out' },
        {
          offset: 0.12,
          translate: '0 0',
          scale: `${1 + 0.08 * amount} ${1 - 0.08 * amount}`,
          easing: 'ease-out',
        },
        {
          offset: 0.42,
          translate: `0 ${-height}px`,
          scale: `${1 - 0.03 * amount} ${1 + 0.05 * amount}`,
          easing: 'ease-in',
        },
        {
          offset: 0.72,
          translate: '0 0',
          scale: `${1 + 0.07 * amount} ${1 - 0.07 * amount}`,
          easing: 'ease-out',
        },
        { offset: 1, translate: '0 0', scale: '1 1' },
      ]
    },
  },
  // Two slow nods of the face alone; the body stays still. Distances are face units (of 40).
  nod: {
    part: 'face',
    durationMs: 1300,
    easing: 'ease-in-out',
    keyframes: (amount) => [
      { translate: '0 0', scale: '1 1' },
      { translate: `0 ${NOD_DIP * amount}px`, scale: `1 ${1 - 0.05 * amount}`, offset: 0.25 },
      { translate: '0 0', scale: '1 1', offset: 0.5 },
      { translate: `0 ${NOD_DIP * amount}px`, scale: `1 ${1 - 0.05 * amount}`, offset: 0.75 },
      { translate: '0 0', scale: '1 1' },
    ],
  },
  drop: {
    part: 'body',
    durationMs: 800,
    easing: 'cubic-bezier(.5, 0, .6, 1)',
    keyframes: (amount) => [
      { translate: '0 -260px', scale: '0.9 1.12' },
      { translate: '0 0', scale: '0.95 1.06', offset: 0.65 },
      { scale: `${1 + 0.3 * amount} ${1 - 0.28 * amount}`, offset: 0.78 },
      { scale: `${1 - 0.06 * amount} ${1 + 0.06 * amount}`, offset: 0.9 },
      { translate: '0 0', scale: '1 1' },
    ],
  },
  pop: {
    part: 'body',
    durationMs: 600,
    easing: 'cubic-bezier(.3, 1.5, .5, 1)',
    keyframes: () => [
      { translate: '0 30px', scale: '0.3 0.2', opacity: 0 },
      { opacity: 1, offset: 0.3 },
      { translate: '0 0', scale: '1 1', opacity: 1 },
    ],
  },
  land: {
    part: 'body',
    durationMs: 450,
    easing: 'cubic-bezier(.3, 1.4, .5, 1)',
    keyframes: (amount) => [
      { scale: '1 1' },
      { scale: `${1 + 0.15 * amount} ${1 - 0.15 * amount}`, offset: 0.4 },
      { scale: '1 1' },
    ],
  },
  // Tapped, a happy mochi lifts its face a little (played together with a wobble).
  'face-lift': {
    part: 'face',
    durationMs: 1100,
    easing: 'linear',
    keyframes: (amount) => [
      { offset: 0, translate: '0 0', easing: 'ease-out' },
      { offset: 0.2, translate: `0 ${-FACE_LIFT * amount}px` },
      { offset: 0.7, translate: `0 ${-FACE_LIFT * amount}px`, easing: 'ease-in-out' },
      { offset: 1, translate: '0 0' },
    ],
  },
  // A small side-to-side wobble about the base that dies away.
  wobble: {
    part: 'body',
    durationMs: 1000,
    easing: 'ease-out',
    keyframes: (amount) => [
      ...[0, 5, -4, 2.5, -1.2, 0].map((degrees) => ({ rotate: `${degrees * amount}deg` })),
    ],
  },
  // Tapped, a sad mochi squishes down, shivers while squished, then slowly comes back up.
  'squish-shiver': {
    part: 'body',
    durationMs: SQUISH_SHIVER_MS.total,
    easing: 'linear',
    keyframes: (amount) => {
      const at = (ms: number) => ms / SQUISH_SHIVER_MS.total
      const { squished: squishedBy, shiverFrom, shiverUntil, releaseFrom } = SQUISH_SHIVER_MS
      const squished = `${1 + 0.12 * amount} ${1 - 0.14 * amount}`
      const sides = [1, -1, 1, -1, 1, -1, 0.6, -0.6]
      const step = (shiverUntil - shiverFrom) / sides.length
      const shiver = sides.map((side, index) => ({
        offset: at(shiverFrom + step * (index + 1)),
        scale: squished,
        translate: `${side * SHIVER_PX * amount}px 0`,
      }))
      return [
        { offset: 0, scale: '1 1', translate: '0 0', easing: 'ease-out' },
        { offset: at(squishedBy), scale: squished, translate: '0 0' },
        ...shiver,
        { offset: at(releaseFrom), scale: squished, translate: '0 0', easing: 'ease-out' },
        { offset: 1, scale: '1 1', translate: '0 0' },
      ]
    },
  },
  jiggle: {
    part: 'body',
    durationMs: 420,
    easing: 'ease-out',
    keyframes: (amount) => [
      { scale: '1 1' },
      { scale: `${1 + 0.06 * amount} ${1 - 0.05 * amount}`, offset: 0.3 },
      { scale: `${1 - 0.03 * amount} ${1 + 0.03 * amount}`, offset: 0.65 },
      { scale: '1 1' },
    ],
  },
}

export const MOTION_NAMES = Object.keys(MOTIONS) as MotionName[]

interface Behaviour {
  /** Idle motions to pick from at random. */
  idles: readonly MotionName[]
  /** Motions played together when tapped, or null to play an idle motion. */
  tap: readonly MotionName[] | null
  /** Closes its eyes in contentment (happy arcs) while its tap motions play. */
  closesEyesOnTap: boolean
  /** Glances at its neighbours now and then, on its own clock (if its eyes are open). */
  glances: boolean
}

// The bounce belongs to the happiest mochi only, so it means something.
const TEMPERAMENT_BEHAVIOURS = {
  'very-negative': {
    idles: ['sigh-heavy'],
    tap: ['squish-shiver'],
    closesEyesOnTap: false,
    glances: false,
  },
  negative: { idles: ['sigh'], tap: ['squish-shiver'], closesEyesOnTap: false, glances: false },
  neutral: { idles: ['blink'], tap: ['squish'], closesEyesOnTap: false, glances: false },
  plain: { idles: ['blink'], tap: ['squish'], closesEyesOnTap: false, glances: false },
  positive: { idles: ['hop'], tap: ['face-lift', 'wobble'], closesEyesOnTap: true, glances: true },
  'very-positive': {
    idles: ['leap'],
    tap: ['face-lift', 'wobble'],
    closesEyesOnTap: true,
    glances: false,
  },
} as const satisfies Record<Temperament, Behaviour>

const BLEND_BEHAVIOURS = {
  'happy-tear': { idles: ['blink'], tap: null, closesEyesOnTap: false, glances: false },
  'sad-nod': { idles: ['nod'], tap: null, closesEyesOnTap: false, glances: false },
} as const satisfies Record<Blend, Behaviour>

export function behaviourFor(feeling: {
  temperament: Temperament
  blend: Blend | null
}): Behaviour {
  return feeling.blend
    ? BLEND_BEHAVIOURS[feeling.blend]
    : TEMPERAMENT_BEHAVIOURS[feeling.temperament]
}

/** The keyframes and timing for a motion, with its tuning applied. */
export function motionFrames(
  name: MotionName,
  options: { tuning?: MotionTuning; size: number; valence?: number | null },
) {
  const { tuning = {}, size, valence = null } = options
  const motion = MOTIONS[name]
  const tune = tuning[name] ?? { speed: 1, amount: 1 }
  const mochi = { size, valence }
  const duration = (motion.durationMs * (motion.durationScale?.(mochi) ?? 1)) / tune.speed
  return {
    part: motion.part,
    keyframes: motion.keyframes(tune.amount, mochi),
    options: { duration, easing: motion.easing },
  }
}
