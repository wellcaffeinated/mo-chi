<script lang="ts" module>
  export type MochiPose = 'resting' | 'dimmed' | 'floating' | 'selected'

  /** How often open eyes blink, give or take half, unless a parent says otherwise. */
  export const DEFAULT_BLINK_SECONDS = 5

  /** How often a happy, open-eyed mochi glances, give or take half, unless told otherwise. */
  export const DEFAULT_GLANCE_SECONDS = 6
</script>

<script lang="ts">
  // One moment as a mochi: its moods' valences set the face, shape, colour and temperament
  // (design brief, "The mochi"). Parents trigger motions through `play` and `playIdle`.
  import { untrack } from 'svelte'
  import { prefersReducedMotion } from 'svelte/motion'
  import { type FeltMood, readFeeling } from '../../lib/feeling.ts'
  import { createIdleScheduler, type IdleScheduler } from '../../lib/idle-scheduler.ts'
  import { colourFill, moodColours, valenceColour } from '../../lib/mood-colours.ts'
  import { faceLabel } from '../../lib/moods.ts'
  import { quirksFor, squatFor } from './body-shape.ts'
  import { faceShape } from './face-shape.ts'
  import MochiFace from './mochi-face.svelte'
  import {
    behaviourFor,
    type Direction,
    glanceToward,
    type MotionName,
    type MotionPart,
    type MotionTuning,
    motionFrames,
  } from './motions.ts'

  interface Props {
    moods: readonly FeltMood[]
    /** The moment's id: it seeds the quirks, so a mochi always looks the same. */
    seed?: string
    /** Width in pixels. */
    size?: number
    pose?: MochiPose
    /** How far apart in valence moods must be to count as mixed. */
    mixedSpread?: number
    /** 0 for identical mochi, 1 for the usual quirks. */
    quirkAmount?: number
    tuning?: MotionTuning
    /** Overrides the system's reduced-motion setting. */
    reduceMotion?: boolean
    /** Joins this mochi to a scheduler that plays its idle motion now and then. */
    idle?: IdleScheduler | null
    /** Open eyes blink once about this often, give or take half; 0 never blinks. */
    blinkSeconds?: number
    /** A happy mochi with open eyes glances about this often, give or take half; 0 never. */
    glanceSeconds?: number
    label?: string
    onselect?: () => void
    /** What a tap plays: its tap motion (the default) or its idle motion. */
    tapPlays?: 'tap' | 'idle'
    /** Told when this mochi glances at a neighbour, so the neighbour can glance back. */
    onglance?: (direction: Direction) => void
    /**
     * How long after its pose changes (a highlight picked or let go) this mochi follows, so
     * a change can ripple along a shelf. Taken when the pose changes; a tap is never late.
     */
    poseDelayMs?: number
  }

  let {
    moods,
    seed = '',
    size = 56,
    pose = 'resting',
    mixedSpread,
    quirkAmount = 1,
    tuning = {},
    reduceMotion,
    idle = null,
    blinkSeconds = DEFAULT_BLINK_SECONDS,
    glanceSeconds = DEFAULT_GLANCE_SECONDS,
    label,
    onselect,
    tapPlays = 'tap',
    onglance,
    poseDelayMs = 0,
  }: Props = $props()

  const FLOAT_SETTLE_MS = 280
  const MILLISECONDS_PER_SECOND = 1000

  const feeling = $derived(readFeeling(moods, { mixedSpread }))
  const colours = $derived(moodColours(moods))
  const fill = $derived(colourFill(colours))
  // The shine is a light tint of the mochi's own colour: its one colour, or for a mixed
  // moment the colour of its average.
  const tint = $derived(colours.length === 1 ? colours[0] : valenceColour(feeling.average))
  const quirks = $derived(quirksFor(seed, { amount: quirkAmount }))
  const face = $derived(
    faceShape({
      valence: feeling.average,
      blend: feeling.blend,
      eyeSpacing: quirks.eyeSpacing,
      blushShift: quirks.blushShift,
    }),
  )
  const behaviour = $derived(behaviourFor(feeling))
  const reduced = $derived(reduceMotion ?? prefersReducedMotion.current)

  let motionElement: HTMLElement | undefined = $state()
  let floatElement: HTMLElement | undefined = $state()
  let faceFeatures: SVGGElement | undefined = $state()
  let eyes: SVGGElement | undefined = $state()
  const running = new Map<MotionPart, Animation>()

  export function play(name: MotionName): Animation | null {
    if (reduced) return null
    const { part, keyframes, options: timing } = motionFrames(name, {
      tuning,
      size,
      valence: feeling.average,
    })
    const targets = { body: motionElement, face: faceFeatures, eyes }
    const target = targets[part]
    if (!target) return null
    running.get(part)?.cancel()
    const animation = target.animate(keyframes, timing)
    running.set(part, animation)
    return animation
  }

  /** Its idle motion, unless it is floating: a highlighted mochi hovers calmly. */
  export function playIdle() {
    if (pose === 'floating') return null
    return playIdleMotion()
  }

  function playIdleMotion() {
    const choice = behaviour.idles[Math.floor(Math.random() * behaviour.idles.length)] ?? 'blink'
    return play(choice)
  }

  /** Glance to one side, and tell the parent so a neighbour there can glance back. */
  export function glance(direction: Direction) {
    const animation = play(glanceToward(direction))
    if (animation) onglance?.(direction)
    return animation
  }

  /** Glance back at a neighbour, if this mochi is one that glances. It never starts a chain. */
  export function acknowledge(direction: Direction) {
    if (!canGlance) return null
    return play(glanceToward(direction))
  }

  // A floating mochi leaves the shared idle clock, so its turn goes to one that is resting.
  $effect(() => {
    if (pose === 'floating') return
    return idle?.add(playIdle)
  })

  // Eyes drawn as open dots blink once now and then, each mochi on its own random clock.
  const hasOpenEyes = $derived(face.eyes.kind === 'dot')
  $effect(() => everyNowAndThen({ seconds: hasOpenEyes ? blinkSeconds : 0, act: blinkUnlessContent }))

  // Eyes closed in contentment have nothing to blink.
  function blinkUnlessContent() {
    if (!contentEyes) play('blink-once')
  }

  // A happy mochi with open eyes glances at a neighbour now and then, on its own clock too.
  const canGlance = $derived(hasOpenEyes && behaviour.glances)
  $effect(() =>
    everyNowAndThen({
      seconds: canGlance ? glanceSeconds : 0,
      act: () => glance(Math.random() < 0.5 ? -1 : 1),
    }),
  )

  // Runs `act` at random times about `seconds` apart; returns the stop function. 0 never runs.
  function everyNowAndThen({ seconds, act }: { seconds: number; act: () => void }) {
    if (reduced || seconds <= 0) return
    const clock = createIdleScheduler({ meanIntervalMs: seconds * MILLISECONDS_PER_SECOND, random: Math.random })
    clock.add(act)
    return clock.stop
  }

  // Letting go of a float: settle back down, then land with a squash. Rising, settling and
  // dimming all wait `poseDelay`, taken when the pose changes.
  let previousPose: MochiPose = 'resting'
  let poseDelay = $state(0)
  $effect(() => {
    const wasFloating = previousPose === 'floating'
    if (previousPose !== pose) poseDelay = pose === 'selected' || reduced ? 0 : untrack(() => poseDelayMs)
    previousPose = pose
    if (!wasFloating || pose === 'floating' || reduced || !floatElement) return
    const height = getComputedStyle(floatElement).getPropertyValue('--mochi-float-height')
    const settle = floatElement.animate([{ translate: `0 calc(-1 * ${height})` }, { translate: '0 0' }], {
      duration: FLOAT_SETTLE_MS,
      delay: untrack(() => poseDelay),
      easing: 'ease-in',
      fill: 'backwards',
    })
    settle.onfinish = () => play('land')
  })

  // A tap plays the same motion as the mochi's idle: its valence animation.
  // While a happy mochi's tap motions play, its eyes close in contentment.
  let contentEyes = $state(false)
  let tapCount = 0
  const shownFace = $derived(
    contentEyes ? { ...face, eyes: { ...face.eyes, kind: 'happy-arc' as const } } : face,
  )

  /** The temperament's tap motions, played together, or its idle motion if it has none. */
  export function playTap() {
    if (!behaviour.tap) return playIdleMotion()
    const animations = behaviour.tap.flatMap((name) => play(name) ?? [])
    if (!behaviour.closesEyesOnTap || animations.length === 0) return
    tapCount += 1
    const thisTap = tapCount
    contentEyes = true
    // A cancelled animation rejects `finished`; either way the eyes open again, unless a
    // newer tap has closed them since.
    Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
      if (thisTap === tapCount) contentEyes = false
    })
  }

  function select() {
    if (tapPlays === 'idle') {
      playIdleMotion()
    } else {
      playTap()
    }
    onselect?.()
  }
</script>

<button
  type="button"
  class="mochi"
  data-pose={pose}
  data-reduced={reduced || undefined}
  aria-label={label ?? `a mochi: ${faceLabel(feeling.face)}`}
  aria-pressed={pose === 'selected'}
  style:--mochi-pose-delay={`${poseDelay}ms`}
  style:--size={`${size}px`}
  style:--squat={squatFor(feeling.average)}
  style:--tint={tint}
  style:--fill={fill}
  style:--tilt={`${quirks.tilt}deg`}
  style:--lopsided={`${quirks.lopsided}%`}
  style:--face-shift={`${(quirks.faceShift / 40) * 100}%`}
  onclick={select}
>
  <span class="shade"></span>
  <span class="float" bind:this={floatElement}>
    <span class="motion" bind:this={motionElement}>
      <span class="body">
        <MochiFace shape={shownFace} bind:features={faceFeatures} bind:eyes />
      </span>
    </span>
  </span>
</button>

<style>
  .mochi {
    position: relative;
    display: block;
    width: var(--size);
    height: calc(var(--size) / var(--squat));
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
    transition:
      opacity 0.4s var(--mochi-pose-delay, 0s),
      filter 0.4s var(--mochi-pose-delay, 0s);
    -webkit-tap-highlight-color: transparent;
  }

  .mochi:focus-visible {
    outline: 2px solid var(--mochi-chosen);
    outline-offset: 4px;
    border-radius: 40%;
  }

  .float,
  .motion,
  .body {
    position: absolute;
    inset: 0;
  }

  .float,
  .motion {
    transform-origin: 50% 100%;
  }

  /* A soft dome, flat underneath, with a shine and a shadow. */
  .body {
    rotate: var(--tilt);
    transform-origin: 50% 100%;
    border-radius:
      calc(50% + var(--lopsided)) calc(50% - var(--lopsided)) 47% 47% /
      64% 64% 36% 36%;
    background:
      radial-gradient(circle at 50% 28%, transparent 55%, var(--mochi-edge) 100%),
      var(--fill);
    box-shadow:
      inset 0 calc(var(--size) * -0.05) calc(var(--size) * 0.09) var(--mochi-shade),
      0 calc(var(--size) * 0.05) calc(var(--size) * 0.07) calc(var(--size) * -0.02) var(--mochi-shadow);
  }

  /* The shine: a very light colour of the mochi's own hue, never pure white. */
  .body::before {
    --shine: color-mix(in oklch, var(--tint), white var(--mochi-shine-lightness));
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    pointer-events: none;
    background:
      radial-gradient(
        ellipse 30% 20% at 34% 24%,
        color-mix(in oklch, var(--shine) var(--mochi-shine-strength), transparent),
        transparent 75%
      ),
      radial-gradient(
        circle at 50% 28%,
        color-mix(in oklch, var(--shine) var(--mochi-highlight-strength), transparent),
        transparent 55%
      );
  }

  .body :global(.face) {
    position: absolute;
    left: 50%;
    top: calc(50% + var(--face-shift));
    width: 84%;
    aspect-ratio: 1;
    translate: -50% -50%;
  }

  .shade {
    position: absolute;
    left: 15%;
    right: 15%;
    bottom: -4px;
    height: 6px;
    border-radius: 50%;
    background: radial-gradient(closest-side, var(--mochi-shadow), transparent);
    opacity: 0;
    transition: opacity 0.4s var(--mochi-pose-delay, 0s);
  }

  [data-pose='dimmed'] {
    opacity: var(--mochi-dimmed-opacity);
    filter: saturate(var(--mochi-dimmed-saturation));
  }

  [data-pose='selected'] .float {
    filter: drop-shadow(0 0 calc(var(--mochi-chosen-glow-size) / 2) var(--mochi-chosen-glow))
      drop-shadow(0 0 var(--mochi-chosen-glow-size) var(--mochi-chosen-glow));
  }

  [data-pose='floating'] {
    z-index: 3;
  }

  [data-pose='floating'] .float {
    filter: drop-shadow(0 0 5px var(--mochi-float-glow));
    animation:
      rise 0.5s ease-out var(--mochi-pose-delay, 0s) both,
      levitate 2.6s ease-in-out calc(0.5s + var(--mochi-pose-delay, 0s)) infinite;
  }

  [data-pose='floating'] .shade {
    opacity: 1;
    animation: shade-breathe 2.6s ease-in-out calc(0.5s + var(--mochi-pose-delay, 0s)) infinite;
  }

  [data-pose='floating'][data-reduced] .float,
  [data-pose='floating'][data-reduced] .shade {
    animation: none;
    translate: 0 calc(-1 * var(--mochi-float-height));
  }

  [data-pose='floating'][data-reduced] .shade {
    translate: none;
  }

  @keyframes rise {
    from {
      translate: 0 0;
    }
    to {
      translate: 0 calc(-1 * var(--mochi-float-height));
    }
  }

  @keyframes levitate {
    0%,
    100% {
      translate: 0 calc(-1 * var(--mochi-float-height));
    }
    50% {
      translate: 0 calc(-1 * var(--mochi-float-height) - 5px);
    }
  }

  @keyframes shade-breathe {
    50% {
      scale: 0.8 1;
      opacity: 0.7;
    }
  }
</style>
