<script lang="ts" module>
  /** How the ruler is drawn. */
  export interface RulerLook {
    /** Labels on round years at least this far apart, in pixels. */
    minLabelGap: number
    /** Room at each end of the ruler, so the first and last ticks are not cut off. */
    padding: number
    /** The frame for what is on screen is never narrower than this, in pixels. */
    minFrameWidth: number
    /** A dot for every mochi, sitting on the ruler's line like mochi on the counter. */
    showDots: boolean
    /** Every dot in its feeling's colour; off: plain, with only highlighted matches coloured. */
    colourDots: boolean
  }

  export const DEFAULT_RULER_LOOK: RulerLook = {
    minLabelGap: 34,
    padding: 8,
    minFrameWidth: 6,
    showDots: true,
    colourDots: true,
  }

  /** A mochi as the ruler shows it: a dot on its date, in its feeling's colour. */
  export interface RulerMochi {
    id: string
    year: number
    colour: string
  }
</script>

<script lang="ts">
  // The year ruler in the case's plinth (design brief, "Plinth"): every year drawn straight on
  // the plinth with no box around it (Jasper, 2026-11-28), a frame for the stretch on screen,
  // and a dot for every mochi sitting on its line, with the years hanging below, so it reads
  // as an abstract counter top (Jasper, 2026-11-28). While something is highlighted it shows
  // only the matches, with ‹ › to
  // step from one to the next. Dragging along it jumps through the years; as a slider it
  // also works from the keyboard.
  import { prefersReducedMotion } from 'svelte/motion'
  import { seasonLine } from '../../lib/seasons.ts'
  import type { TimeTrack } from '../../lib/time-track.ts'
  import { createRulerScale, nextMark, offsetForYear, screenFrame, yearTicks } from './ruler-scale.ts'

  interface Props {
    track: TimeTrack
    /** The case's offset: the track x at the left edge of the screen. */
    offset: number
    /** The screen's width, for the frame and for putting a date in the middle. */
    viewWidth: number
    mochi: readonly RulerMochi[]
    /** Ids of the highlighted mochi. null: nothing highlighted, and no ‹ › buttons. */
    matches: ReadonlySet<string> | null
    look?: RulerLook
    /** Moves the case smoothly (the keys and the ‹ › buttons); a drag sets `offset` at once. */
    glideTo?: (offset: number) => void
    /** After ‹ or ›, with the mochi stepped to, so its shelf can be rolled into view. */
    onstep?: (id: string) => void
    /** Overrides the system's reduced-motion setting. */
    reduceMotion?: boolean
  }

  let {
    track,
    offset = $bindable(),
    viewWidth,
    mochi,
    matches,
    look = DEFAULT_RULER_LOOK,
    glideTo = (target) => (offset = target),
    onstep,
    reduceMotion,
  }: Props = $props()

  const reduced = $derived(reduceMotion ?? prefersReducedMotion.current)

  const MONTHS_PER_YEAR = 12
  // A step lands a mochi in the middle; this close counts as already there.
  const STEP_WITHIN_PX = 4

  let rulerWidth = $state(300)
  const today = $derived(track.yearAt(track.todayX))
  const scale = $derived(createRulerScale({ from: track.firstYear, to: today, width: rulerWidth, padding: look.padding }))
  const ticks = $derived(yearTicks(scale, { minLabelGap: look.minLabelGap }))
  const frame = $derived(screenFrame(scale, { track, offset, viewWidth, minWidth: look.minFrameWidth }))
  const middle = $derived(Math.min(today, Math.max(track.firstYear, track.yearAt(offset + viewWidth / 2))))
  const matching = $derived(matches === null ? [] : mochi.filter((item) => matches.has(item.id)))
  const yearWidth = $derived(track.xOf(track.firstYear + 1) - track.xOf(track.firstYear))
  const previous = $derived(nextMark(matching, { middle, direction: -1, within: STEP_WITHIN_PX / yearWidth }))
  const next = $derived(nextMark(matching, { middle, direction: 1, within: STEP_WITHIN_PX / yearWidth }))

  function middleOn(year: number) {
    return offsetForYear(track, { year, viewWidth })
  }

  function stepTo(target: RulerMochi | undefined) {
    if (!target) return
    glideTo(middleOn(target.year))
    onstep?.(target.id)
  }

  // ---- dragging along the ruler ----

  let rulerElement: HTMLElement | undefined = $state()

  function scrubTo(event: PointerEvent) {
    if (!rulerElement) return
    const box = rulerElement.getBoundingClientRect()
    offset = middleOn(scale.yearAt(event.clientX - box.left))
  }

  function onpointerdown(event: PointerEvent & { currentTarget: HTMLElement }) {
    if (event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    scrubTo(event)
  }

  function onpointermove(event: PointerEvent & { currentTarget: HTMLElement }) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
    scrubTo(event)
  }

  // ---- the keyboard: a month, a year, the ends ----

  const KEY_YEARS: Record<string, (year: number) => number> = {
    ArrowLeft: (year) => year - 1 / MONTHS_PER_YEAR,
    ArrowDown: (year) => year - 1 / MONTHS_PER_YEAR,
    ArrowRight: (year) => year + 1 / MONTHS_PER_YEAR,
    ArrowUp: (year) => year + 1 / MONTHS_PER_YEAR,
    PageDown: (year) => year - 1,
    PageUp: (year) => year + 1,
    Home: () => track.firstYear,
    End: () => today,
  }

  function onkeydown(event: KeyboardEvent) {
    const yearAfter = KEY_YEARS[event.key]
    if (!yearAfter) return
    // The case moves through time with the arrow keys too; the ruler's keys are its own.
    event.preventDefault()
    event.stopPropagation()
    glideTo(middleOn(yearAfter(middle)))
  }
</script>

<!-- The steps are always there, so the ruler eases to its new width as they grow in. -->
<button
  type="button"
  class="step before"
  class:shown={matches !== null}
  class:reduced
  inert={matches === null}
  aria-label="The one before"
  disabled={!previous}
  onclick={() => stepTo(previous)}>‹</button
>
<div
  class="ruler"
  class:highlighting={matches !== null}
  class:reduced
  class:coloured={look.colourDots}
  bind:this={rulerElement}
  bind:clientWidth={rulerWidth}
  role="slider"
  tabindex="0"
  aria-label="Year"
  aria-valuemin={track.firstYear}
  aria-valuemax={Math.round(today * 100) / 100}
  aria-valuenow={Math.round(middle * 100) / 100}
  aria-valuetext={seasonLine(middle)}
  {onpointerdown}
  {onpointermove}
  {onkeydown}
>
  <span class="line" style:left={`${scale.xOf(scale.from)}px`} style:width={`${scale.xOf(scale.to) - scale.xOf(scale.from)}px`}></span>
  {#each ticks as tick (tick.year)}
    <span class="tick" class:labelled={tick.labelled} style:left={`${tick.x}px`}>
      {#if tick.labelled}<b>{tick.year}</b>{/if}
    </span>
  {/each}
  {#if look.showDots}
    {#each mochi as item (item.id)}
      {@const match = matches?.has(item.id) ?? false}
      <span class="dot" class:match style:left={`${scale.xOf(item.year)}px`} style:--dot-colour={match || look.colourDots ? item.colour : null}></span>
    {/each}
  {/if}
  <span class="frame" style:left={`${frame.left}px`} style:width={`${frame.width}px`}></span>
</div>
<button
  type="button"
  class="step after"
  class:shown={matches !== null}
  class:reduced
  inert={matches === null}
  aria-label="The next one"
  disabled={!next}
  onclick={() => stepTo(next)}>›</button
>

<style>
  .ruler {
    --ruler-tick: var(--metal);
    --ruler-label: var(--case-ink);
    --ruler-label-size: 10px;
    --ruler-frame: var(--metal-dark);
    --ruler-frame-glow: color-mix(in srgb, var(--metal-light) 60%, transparent);
    --ruler-dot: var(--metal-dark);
    --ruler-dot-size: 4px;
    --ruler-line-top: 10px;
    --ruler-match-size: 6px;
    position: relative;
    flex: 1;
    min-width: 0;
    touch-action: none;
    cursor: ew-resize;
    outline: none;
  }

  .ruler:focus-visible {
    border-radius: 4px;
    box-shadow: 0 0 0 2px var(--metal-light);
  }

  /* The counter top: the dots sit on this line, and the years hang below it. */
  .line {
    position: absolute;
    top: var(--ruler-line-top);
    height: 1px;
    background: var(--ruler-tick);
  }

  .tick {
    position: absolute;
    top: var(--ruler-line-top);
    width: 1px;
    height: 5px;
    translate: -50% 0;
    background: var(--ruler-tick);
    opacity: 0.55;
  }

  .tick.labelled {
    height: 9px;
    opacity: 1;
  }

  /* The year labels sit above the frame, so the frame never hides them. */
  .tick b {
    position: absolute;
    z-index: 2;
    top: 11px;
    left: 0;
    translate: -50% 0;
    font-family: var(--font-plaque);
    font-size: var(--ruler-label-size);
    font-weight: 500;
    color: var(--ruler-label);
    text-shadow: 0 0 3px var(--case-body-light), 0 0 2px var(--case-body-light);
    white-space: nowrap;
  }

  .dot {
    position: absolute;
    top: var(--ruler-line-top);
    width: var(--ruler-dot-size);
    height: var(--ruler-dot-size);
    border-radius: 50%;
    translate: -50% -100%;
    background: var(--dot-colour, var(--ruler-dot));
    opacity: 0.35;
    transition:
      opacity 0.4s,
      width 0.3s,
      height 0.3s,
      background-color 0.4s,
      box-shadow 0.3s;
  }

  .reduced .dot {
    transition: none;
  }

  .coloured .dot {
    opacity: 0.9;
  }

  /* While something is highlighted the ruler shows only the matches. */
  .highlighting .dot {
    opacity: 0.12;
  }

  .highlighting .dot.match {
    z-index: 1;
    width: var(--ruler-match-size);
    height: var(--ruler-match-size);
    box-shadow: 0 0 0 1px var(--case-body-light);
    opacity: 1;
  }

  .frame {
    position: absolute;
    top: 0;
    bottom: 2px;
    border: 1.5px solid var(--ruler-frame);
    border-radius: 3px;
    box-shadow: 0 0 8px var(--ruler-frame-glow);
    pointer-events: none;
  }

  /* Hidden, a step takes no room, its margin cancelling the plinth's gap beside it. */
  .step {
    --ruler-step-width: 30px;
    --ruler-step-gap: 6px;
    flex: none;
    width: 0;
    overflow: hidden;
    opacity: 0;
    padding: 0;
    border: none;
    background: none;
    font-family: var(--font-plaque);
    font-size: 22px;
    line-height: 1;
    color: var(--case-ink);
    cursor: pointer;
    transition:
      width 0.3s,
      margin 0.3s,
      opacity 0.3s;
  }

  .step.before {
    margin-right: calc(-1 * var(--ruler-step-gap));
  }

  .step.after {
    margin-left: calc(-1 * var(--ruler-step-gap));
  }

  .step.shown {
    width: var(--ruler-step-width);
    margin: 0;
    opacity: 1;
  }

  .step.reduced {
    transition: none;
  }

  .step.shown:disabled {
    opacity: 0.25;
    cursor: default;
  }
</style>
