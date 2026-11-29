<script lang="ts" module>
  /** How the shelves come to rest after a drag. */
  export interface SnapSettings {
    /** Off: the shelves stop wherever they are let go, halfway round a pulley included. */
    enabled: boolean
    /** Shelves a flick of one pixel per millisecond carries on. */
    flick: number
    durationMs: number
  }

  export const DEFAULT_SNAP: SnapSettings = { enabled: true, flick: 4, durationMs: 260 }

  /** The cornice holds the highlight controls, px. */
  export const CORNICE_HEIGHT = 64
  /**
   * Lowered for "all", nothing is highlighted, so the cornice is a slim rail with no controls
   * and the mochi on the counter sit lower (Jasper, 2026-11-29), px.
   */
  export const LOWERED_CORNICE_HEIGHT = 16

  export function corniceHeight(options: { lowered: boolean }): number {
    return options.lowered ? LOWERED_CORNICE_HEIGHT : CORNICE_HEIGHT
  }
</script>

<script lang="ts">
  // The glass display case of the journey (design brief, "Journey view"): a cornice, glass
  // shelves that roll on a pulley, metal year posts, a plinth flush with
  // the bottom, and past today a curtain is drawn across what is still to come. In "all" mode the
  // case lowers onto its base, its cornice slims to a rail without the highlight controls, and
  // the mochi sit on the counter above it.
  //
  // Sideways drags move through time (`offset`), up and down drags on the glass roll the
  // shelves (`roll`); a drag picks one axis after a few pixels.
  import type { Snippet } from 'svelte'
  import { coast, glide } from '../../lib/glide.ts'
  import { monthMarksBetween, type TimeTrack } from '../../lib/time-track.ts'
  import HangingSign from '../hanging-sign.svelte'
  import CaseShelf, { type CaseMochiSettings, type CaseShelfData } from './case-shelf.svelte'
  import { dragRoll, isInGlass, maxRoll, shelfPose, snapTarget } from './shelf-roll.ts'

  interface Props {
    shelves: readonly CaseShelfData[]
    track: TimeTrack
    /** The track x at the left edge of the case. */
    offset: number
    /** Shelves rolled past: 0 has the first shelf at the top. */
    roll: number
    /** "All" mode: the case lowers onto its base and the shelves go. */
    lowered?: boolean
    visibleShelves?: number
    shelfHeight?: number
    /** How far back a shelf goes as it rounds the pulley at the top or bottom, in pixels. */
    pulleyDepth?: number
    snap?: SnapSettings
    mochi: CaseMochiSettings
    /** Play idle motions as mochi pass the middle of the screen. */
    wakeAtMiddle?: boolean
    reduceMotion?: boolean
    /** What sits in the cornice: the highlight controls. Not drawn while lowered. */
    cornice?: Snippet
    /** What sits in the plinth: the year ruler, later. */
    plinth?: Snippet
    /** What sits on the counter top above the case, moving with time. */
    counter?: Snippet
  }

  let {
    shelves,
    track,
    offset = $bindable(),
    roll = $bindable(),
    lowered = false,
    visibleShelves = 4,
    shelfHeight = 70,
    pulleyDepth = 100,
    snap = DEFAULT_SNAP,
    mochi,
    wakeAtMiddle = true,
    reduceMotion = false,
    cornice,
    plinth,
    counter,
  }: Props = $props()

  const AXIS_LOCK_PX = 7
  const OVERSCROLL_SHELVES = 0.35
  const TIME_DECAY_PER_FRAME = 0.94
  // A drag let go after resting this long is a placement, not a flick.
  const FLICK_STALE_MS = 90
  const SHORTEST_SAMPLE_MS = 8
  const WHEEL_SHELF_SHARE = 0.5
  const WHEEL_SNAP_AFTER_MS = 140
  const KEY_STEP_YEARS = 0.25
  const KEY_GLIDE_MS = 300
  // A year post's label fades out as it reaches the shelves' name tags at the left.
  const POST_LABEL_FADE = { from: 24, to: 150 }
  const POST_DRAW_MARGIN_PX = 60
  // The curtain past today hangs a little after today's last mochi.
  const CURTAIN_GAP_PX = 16
  // Moving through time is wind on the curtain: it leans with the movement, then settles.
  const CURTAIN_SWAY = { degreesPerPx: 0.08, mostDegrees: 6, settlePerFrame: 0.88, stillBelow: 0.05 }
  // Signs (the curtain's, the shelves' name tags) hang from one pin, so they swing against
  // the curtain's lean and a little further, like a pendulum. Shelf tags differ a little so
  // they don't swing in step.
  const SIGN_SWING_PER_SWAY = 1.6
  const TAG_SWING_SPREAD = 0.18

  let viewWidth = $state(390)
  const shape = $derived({ visibleShelves, shelfHeight, depth: pulleyDepth })
  const maxOffset = $derived(Math.max(0, track.width - viewWidth))
  const glassHeight = $derived(lowered ? 0 : visibleShelves * shelfHeight)
  const leadIn = $derived(track.xOf(track.firstYear))
  // The shelves' supports mark the start of every month (Jasper, 2026-11-28).
  const MONTHS_PER_YEAR = 12
  const monthWidth = $derived((track.xOf(track.firstYear + 1) - leadIn) / MONTHS_PER_YEAR)
  const stillToCome = $derived(track.width - track.todayX)

  const rolled = $derived(
    shelves.flatMap((shelf, index) => {
      const position = index - roll
      if (!isInGlass(position, shape)) return []
      return [{ shelf, index, pose: shelfPose(position, shape), position }]
    }),
  )

  const posts = $derived(
    track.yearPosts
      .filter((post) => post.x > offset - POST_DRAW_MARGIN_PX && post.x < offset + viewWidth + POST_DRAW_MARGIN_PX)
      .map((post) => ({ ...post, labelOpacity: labelOpacityAt(post.x - offset) })),
  )

  // Tiny month names along the front of the counter, each between two shelf supports.
  const months = $derived(
    monthMarksBetween(track, { from: offset - POST_DRAW_MARGIN_PX, to: offset + viewWidth + POST_DRAW_MARGIN_PX }),
  )

  const shelfInstances: Record<string, ReturnType<typeof CaseShelf> | undefined> = $state({})

  function labelOpacityAt(screenX: number) {
    const { from, to } = POST_LABEL_FADE
    return Math.min(1, Math.max(0, (screenX - from) / (to - from)))
  }

  // ---- moving through time ----

  let stopMotion: () => void = () => {}

  /** Sets the time position; returns false when it hit an end. */
  function moveTimeTo(target: number) {
    const clamped = Math.min(maxOffset, Math.max(0, target))
    const before = offset
    offset = clamped
    wakePassed(before, clamped)
    blowCurtain(clamped - before)
    return clamped === target
  }

  function wakePassed(before: number, after: number) {
    if (!wakeAtMiddle || lowered || before === after) return
    const middle = viewWidth / 2
    for (const { shelf } of rolled) {
      shelfInstances[shelf.key]?.wakeCrossed({ from: before + middle, to: after + middle })
    }
  }

  let sway = $state(0)
  let swayFrame = 0
  const signSwing = $derived(-sway * SIGN_SWING_PER_SWAY)
  $effect(() => () => cancelAnimationFrame(swayFrame))

  function blowCurtain(moved: number) {
    if (reduceMotion || moved === 0) return
    const { degreesPerPx, mostDegrees } = CURTAIN_SWAY
    sway = Math.max(-mostDegrees, Math.min(mostDegrees, sway - moved * degreesPerPx))
    if (!swayFrame) swayFrame = requestAnimationFrame(settleCurtain)
  }

  function settleCurtain() {
    sway *= CURTAIN_SWAY.settlePerFrame
    if (Math.abs(sway) < CURTAIN_SWAY.stillBelow) {
      sway = 0
      swayFrame = 0
      return
    }
    swayFrame = requestAnimationFrame(settleCurtain)
  }

  /** Glides to a time position. */
  export function glideTo(target: number, durationMs = 900) {
    stopMotion()
    stopMotion = glide({ from: offset, to: Math.min(maxOffset, Math.max(0, target)), durationMs: reduceMotion ? 0 : durationMs, apply: moveTimeTo })
  }

  // ---- rolling the shelves ----

  let stopRoll: () => void = () => {}

  function rollTo(target: number) {
    stopRoll()
    stopRoll = glide({ from: roll, to: target, durationMs: reduceMotion ? 0 : snap.durationMs, apply: (value) => (roll = value) })
  }

  /** Rolls so this shelf is in the glass, near the top. */
  export function rollToShelf(index: number) {
    rollTo(Math.min(maxRoll(shelves.length, shape), Math.max(0, index - 1)))
  }

  function settleShelves(speed: number) {
    const within = Math.min(maxRoll(shelves.length, shape), Math.max(0, roll))
    if (!snap.enabled) {
      rollTo(within)
      return
    }
    rollTo(snapTarget({ roll, speed, flick: snap.flick, shelfCount: shelves.length, shape }))
  }

  function dragShelvesBy(pixels: number) {
    roll = dragRoll(roll - pixels / shelfHeight, { shelfCount: shelves.length, shape, overscroll: OVERSCROLL_SHELVES })
  }

  // Regrouping can leave the roll past the new last shelf.
  $effect(() => {
    const furthest = maxRoll(shelves.length, shape)
    if (roll > furthest) roll = furthest
  })

  // ---- gestures ----

  interface Drag {
    pointerId: number
    startX: number
    startY: number
    lastX: number
    lastY: number
    time: number
    onGlass: boolean
    axis: 'time' | 'shelves' | null
    speed: number
  }

  let drag: Drag | null = null
  let glassElement: HTMLElement | undefined = $state()

  const isControl = (target: EventTarget | null) => target instanceof Element && target.closest('.cornice, .plinth') !== null

  function isOverGlass(clientY: number) {
    if (!glassElement || lowered || shelves.length === 0) return false
    const box = glassElement.getBoundingClientRect()
    return clientY >= box.top && clientY <= box.bottom
  }

  function onpointerdown(event: PointerEvent) {
    if (event.button !== 0 || isControl(event.target)) return
    stopMotion()
    stopRoll()
    drag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      time: performance.now(),
      onGlass: isOverGlass(event.clientY),
      axis: null,
      speed: 0,
    }
  }

  function onpointermove(event: PointerEvent & { currentTarget: HTMLElement }) {
    if (!drag || event.pointerId !== drag.pointerId) return
    if (!drag.axis) {
      const totalX = Math.abs(event.clientX - drag.startX)
      const totalY = Math.abs(event.clientY - drag.startY)
      if (Math.max(totalX, totalY) < AXIS_LOCK_PX) return
      drag.axis = totalY > totalX && drag.onGlass ? 'shelves' : 'time'
      // Captured only once it is a drag, so a plain tap still reaches the mochi under it,
      // while the click that ends a drag goes to the case, not to a mochi.
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    const now = performance.now()
    const elapsed = Math.max(SHORTEST_SAMPLE_MS, now - drag.time)
    if (drag.axis === 'time') {
      const dx = event.clientX - drag.lastX
      moveTimeTo(offset - dx)
      drag.speed = -dx / elapsed
    } else {
      const dy = event.clientY - drag.lastY
      dragShelvesBy(dy)
      drag.speed = -dy / elapsed / shelfHeight
    }
    drag.lastX = event.clientX
    drag.lastY = event.clientY
    drag.time = now
  }

  function onpointerup(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.pointerId) return
    const { axis, speed } = drag
    const flicked = performance.now() - drag.time < FLICK_STALE_MS
    drag = null
    if (axis === 'time' && flicked && !reduceMotion) {
      stopMotion = coast({ speed, decayPerFrame: TIME_DECAY_PER_FRAME, move: (distance) => moveTimeTo(offset + distance) })
    }
    if (axis === 'shelves') settleShelves(flicked ? speed : 0)
  }

  let wheelTimer: ReturnType<typeof setTimeout> | undefined
  function onwheel(event: WheelEvent) {
    if (isControl(event.target)) return
    event.preventDefault()
    stopMotion()
    const vertical = Math.abs(event.deltaY) > Math.abs(event.deltaX)
    if (vertical && isOverGlass(event.clientY)) {
      stopRoll()
      dragShelvesBy(-event.deltaY * WHEEL_SHELF_SHARE)
      clearTimeout(wheelTimer)
      wheelTimer = setTimeout(() => settleShelves(0), WHEEL_SNAP_AFTER_MS)
      return
    }
    moveTimeTo(offset + (vertical ? event.deltaY : event.deltaX))
  }

  // The keyboard path: arrows move through time and roll the shelves a whole shelf at a time.
  const KEY_ACTIONS: Record<string, () => void> = {
    ArrowLeft: () => glideTo(offset - KEY_STEP_YEARS * yearWidth(), KEY_GLIDE_MS),
    ArrowRight: () => glideTo(offset + KEY_STEP_YEARS * yearWidth(), KEY_GLIDE_MS),
    ArrowUp: () => rollTo(Math.max(0, Math.round(roll) - 1)),
    ArrowDown: () => rollTo(Math.min(maxRoll(shelves.length, shape), Math.round(roll) + 1)),
    Home: () => glideTo(0),
    End: () => glideTo(maxOffset),
  }

  function yearWidth() {
    return track.xOf(track.firstYear + 1) - track.xOf(track.firstYear)
  }

  function onkeydown(event: KeyboardEvent) {
    const action = KEY_ACTIONS[event.key]
    if (!action) return
    event.preventDefault()
    action()
  }

  // Wheel events must be listened to as non-passive to stop the page scrolling.
  let caseElement: HTMLElement | undefined = $state()
  $effect(() => {
    if (!caseElement) return
    caseElement.addEventListener('wheel', onwheel, { passive: false })
    return () => caseElement?.removeEventListener('wheel', onwheel)
  })
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  class="display-case"
  bind:this={caseElement}
  bind:clientWidth={viewWidth}
  data-lowered={lowered || undefined}
  data-reduced={reduceMotion || undefined}
  style:--case-offset={`${offset}px`}
  style:--case-shelf-height={`${shelfHeight}px`}
  style:--case-glass-height={`${glassHeight}px`}
  style:--case-cornice-height={`${corniceHeight({ lowered })}px`}
  style:--case-month-width={`${monthWidth}px`}
  style:--case-months-start={`${leadIn}px`}
  {onpointerdown}
  {onpointermove}
  {onpointerup}
  onpointercancel={() => (drag = null)}
>
  <div class="counter">
    <div class="counter-strip" style:width={`${track.width}px`}>
      <div class="months" aria-hidden="true">
        {#each months as month (month.key)}
          <span style:left={`${month.x}px`}>{month.label}</span>
        {/each}
      </div>
      {@render counter?.()}
    </div>
  </div>

  <div class="cornice">
    {#if !lowered}
      {@render cornice?.()}
    {/if}
  </div>

  <!-- The glass takes focus so the arrow keys can move through time and roll the shelves. -->
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
  <div
    class="glass"
    bind:this={glassElement}
    tabindex={lowered ? -1 : 0}
    role="group"
    aria-label="Display case. Left and right arrows move through time, up and down roll the shelves."
    {onkeydown}
  >
    {#each rolled as { shelf, pose, index } (shelf.key)}
      <div
        class="shelf-pose"
        data-behind={pose.depth > 0 || undefined}
        style:transform={`translate3d(0, ${pose.y.toFixed(1)}px, ${(-pose.depth).toFixed(1)}px)`}
        style:opacity={pose.opacity.toFixed(3)}
        style:--behind={pulleyDepth > 0 ? pose.depth / pulleyDepth : 0}
      >
        <CaseShelf
          bind:this={shelfInstances[shelf.key]}
          {shelf}
          {offset}
          {viewWidth}
          trackWidth={track.width}
          {mochi}
          tagSwing={signSwing * (1 - (index % 3) * TAG_SWING_SPREAD)}
        />
      </div>
    {/each}
    <div class="posts" style:width={`${track.width}px`}>
      {#each posts as post (post.year)}
        <span class="post" style:left={`${post.x}px`}>
          <b style:opacity={post.labelOpacity}>{post.year}</b>
        </span>
      {/each}
    </div>
    <div class="curtain-strip" style:width={`${track.width}px`}>
      <div
        class="curtain"
        style:left={`${track.todayX + CURTAIN_GAP_PX}px`}
        style:width={`${stillToCome}px`}
        style:--curtain-sway={`${sway.toFixed(2)}deg`}
      >
        <div class="curtain-sign">
          <HangingSign swing={signSwing}><span class="sign">still to come</span></HangingSign>
        </div>
      </div>
    </div>
    <div class="front-glass" style:width={`${track.width}px`}></div>
  </div>

  <div class="plinth">
    {@render plinth?.()}
  </div>
</div>

<style>
  .display-case {
    --case-plinth-height: 52px;
    --case-counter-height: 150px;
    --case-month-label-size: 9px;
    --case-month-label-lift: 3px;
    --case-post-width: 3px;
    position: relative;
    overflow: visible;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
  }

  .counter {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 100%;
    height: var(--case-counter-height);
    overflow: hidden;
    /* Taps pass through to what is behind; what sits on the counter turns them back on for itself. */
    pointer-events: none;
  }

  .counter-strip {
    position: absolute;
    inset: 0 auto 0 0;
    translate: calc(-1 * var(--case-offset)) 0;
  }


  .months span {
    position: absolute;
    bottom: var(--case-month-label-lift);
    translate: -50% 0;
    font-family: var(--font-plaque);
    font-size: var(--case-month-label-size);
    font-weight: 500;
    letter-spacing: 0.04em;
    color: var(--case-month-label);
    text-shadow: 0 0 3px var(--case-month-label-halo);
    white-space: nowrap;
  }

  /* The cornice: the case's body with a wave pattern, and trim (mouldings and a scalloped
     fringe) that can differ from the other metal. */
  .cornice {
    position: relative;
    z-index: 2;
    height: var(--case-cornice-height);
    transition: height var(--case-move);
    border-top: 2px solid var(--case-trim);
    background:
      radial-gradient(
          circle at 50% 100%,
          transparent 5px,
          color-mix(in srgb, var(--case-pattern) var(--case-pattern-strength), transparent) 5.5px 6.5px,
          transparent 7px 9px,
          color-mix(in srgb, var(--case-pattern) calc(var(--case-pattern-strength) * 0.75), transparent)
            9.5px 10.5px,
          transparent 11px
        )
        calc(-1 * var(--case-offset)) 0 / 22px 11px,
      linear-gradient(var(--case-body-light), var(--case-body));
    box-shadow:
      inset 0 3px 0 -1px var(--case-trim-dark),
      inset 0 -2px 0 var(--case-trim-dark),
      0 3px 0 -1px var(--case-trim);
  }

  .cornice::after {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    top: 100%;
    height: 7px;
    pointer-events: none;
    background: radial-gradient(circle at 50% 0, var(--case-trim) 0 4px, var(--case-trim-dark) 4.5px 5px, transparent 5.5px)
      calc(-1 * var(--case-offset)) 0 / 14px 7px;
  }

  .glass {
    position: relative;
    height: var(--case-glass-height);
    overflow: hidden;
    perspective: var(--case-perspective, 560px);
    perspective-origin: var(--case-perspective-origin, 50% 30%);
    /* The case has a solid back, so the shop's windows don't show through behind the
       shelves (Jasper, 2026-11-28); the glass's tint lies over it. */
    background:
      linear-gradient(var(--glass) 0 0),
      linear-gradient(var(--case-back-shade), transparent 35%),
      var(--wallpaper-fibres) calc(-1 * var(--case-offset)) 0 / var(--wallpaper-tile),
      var(--case-back);
    transition: height var(--case-move);
    outline: none;
  }

  .glass:focus-visible {
    box-shadow: inset 0 0 0 2px var(--metal-dark);
  }

  [data-reduced] .glass,
  [data-reduced] .cornice {
    transition: none;
  }

  .shelf-pose {
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    height: var(--case-shelf-height);
    z-index: 1;
  }

  /* Shelves at the front are drawn over the ones going round the back, and only they can
     be tapped. */
  .shelf-pose[data-behind] {
    z-index: 0;
    pointer-events: none;
  }

  .shelf-pose[data-behind] :global(*) {
    pointer-events: none;
  }

  /* A shelf going round the back moves into the shade of the case. */
  .shelf-pose::after {
    content: '';
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: var(--glass-back-shade);
    opacity: var(--behind);
  }

  .posts {
    position: absolute;
    z-index: 2;
    inset: 0 auto 0 0;
    translate: calc(-1 * var(--case-offset)) 0;
    pointer-events: none;
  }

  .post {
    position: absolute;
    top: 0;
    bottom: 0;
    width: var(--case-post-width);
    translate: -50% 0;
    background: linear-gradient(90deg, var(--metal-light), var(--metal) 50%, var(--metal-dark));
  }

  .post b {
    position: absolute;
    top: 4px;
    left: 6px;
    font-family: var(--font-plaque);
    font-weight: 700;
    font-size: 11px;
    color: var(--metal-dark);
    text-shadow: 0 1px 0 rgb(255 255 255 / 60%);
  }

  /* Reflections on the front glass, which pass by with the case as you walk along it. */
  .front-glass {
    position: absolute;
    z-index: 5;
    inset: 0 auto 0 0;
    translate: calc(-1 * var(--case-offset)) 0;
    pointer-events: none;
    background: repeating-linear-gradient(
      110deg,
      transparent 0 140px,
      var(--glass-shine) 140px 172px,
      transparent 172px 260px,
      var(--glass-shine) 260px 272px,
      transparent 272px 430px
    );
  }

  /* The plinth: flush with the bottom, the case's body with a metal edge. */
  .plinth {
    position: relative;
    z-index: 6;
    height: var(--case-plinth-height);
    padding: 8px 10px;
    display: flex;
    gap: 6px;
    align-items: stretch;
    border-top: 2px solid var(--metal);
    background: linear-gradient(var(--case-body-light), var(--case-body) 40%);
    box-shadow: inset 0 3px 0 -1px var(--metal-dark);
  }

  /* Past today a curtain hangs inside the glass, from under the cornice to the plinth,
     behind the front glass's reflections. */
  .curtain-strip {
    position: absolute;
    z-index: 3;
    inset: 0 auto 0 0;
    translate: calc(-1 * var(--case-offset)) 0;
    pointer-events: none;
  }

  /* Cloth in soft vertical folds, leaning with the wind. The folds are the curtain's
     colour darkened and lightened, so one colour retunes it. */
  .curtain {
    --curtain-dark: color-mix(in srgb, var(--curtain), black var(--curtain-fold-shade));
    --curtain-light: color-mix(in srgb, var(--curtain), white var(--curtain-fold-light));
    position: absolute;
    top: 0;
    bottom: 0;
    transform-origin: 50% 0;
    transform: skewX(var(--curtain-sway, 0deg));
    background:
      linear-gradient(rgb(0 0 0 / 28%), transparent 18px),
      repeating-linear-gradient(
        90deg,
        var(--curtain-dark) 0,
        var(--curtain) 10px,
        var(--curtain-light) 17px,
        var(--curtain) 24px,
        var(--curtain-dark) 34px
      );
    box-shadow:
      -10px 0 16px -4px rgb(20 14 18 / 35%),
      inset 6px 0 8px -4px rgb(0 0 0 / 35%);
  }

  /* A paper sign hung on the curtain. */
  .curtain-sign {
    position: absolute;
    top: 14px;
    left: 30px;
  }

  .sign {
    padding: 5px 14px 6px;
    border-radius: 3px;
    background: var(--sign-paper);
    color: var(--ivory-ink);
    font-family: var(--font-hand);
    font-size: 16px;
    white-space: nowrap;
    box-shadow:
      0 3px 6px rgb(10 14 30 / 40%),
      inset 0 0 0 1px rgb(0 0 0 / 6%);
  }
</style>
