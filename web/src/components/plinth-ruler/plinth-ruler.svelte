<script lang="ts" module>
  /** How the ruler is drawn. */
  export interface RulerLook {
    /** Labels on round years at least this far apart, in pixels. */
    minLabelGap: number
    /** Room at each end of the ruler, so the first and last ticks are not cut off. */
    padding: number
    /** The frame for what is on screen is never narrower than this, in pixels. */
    minFrameWidth: number
    /** A dot for every mochi along the bottom of the ruler. */
    showDots: boolean
  }

  export const DEFAULT_RULER_LOOK: RulerLook = { minLabelGap: 34, padding: 12, minFrameWidth: 6, showDots: true }

  /** A mochi as the ruler shows it: a dot on its date, in its feeling's colour when it matches. */
  export interface RulerMochi {
    id: string
    year: number
    colour: string
  }
</script>

<script lang="ts">
  // The year ruler in the case's plinth (design brief, "Plinth"): every year drawn straight on
  // the plinth with no box around it (Jasper, 2026-11-28), a frame for the stretch on screen,
  // a dot for every mochi, and, while something is highlighted, only the matches, with ‹ › to
  // step from one to the next. Dragging along it jumps through the years; as a slider it
  // also works from the keyboard.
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
  }: Props = $props()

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

{#if matches !== null}
  <button type="button" class="step" aria-label="The one before" disabled={!previous} onclick={() => stepTo(previous)}>‹</button>
{/if}
<div
  class="ruler"
  class:highlighting={matches !== null}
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
  {#each ticks as tick (tick.year)}
    <span class="tick" class:labelled={tick.labelled} style:left={`${tick.x}px`}>
      {#if tick.labelled}<b>{tick.year}</b>{/if}
    </span>
  {/each}
  {#if look.showDots}
    {#each mochi as item (item.id)}
      {@const match = matches?.has(item.id) ?? false}
      <span class="dot" class:match style:left={`${scale.xOf(item.year)}px`} style:--dot-colour={match ? item.colour : null}></span>
    {/each}
  {/if}
  <span class="frame" style:left={`${frame.left}px`} style:width={`${frame.width}px`}></span>
</div>
{#if matches !== null}
  <button type="button" class="step" aria-label="The next one" disabled={!next} onclick={() => stepTo(next)}>›</button>
{/if}

<style>
  .ruler {
    --ruler-tick: var(--metal);
    --ruler-label: var(--case-ink);
    --ruler-label-size: 10px;
    --ruler-frame: var(--metal-dark);
    --ruler-frame-glow: color-mix(in srgb, var(--metal-light) 60%, transparent);
    --ruler-dot: var(--metal-dark);
    --ruler-dot-size: 3px;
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

  .tick {
    position: absolute;
    bottom: 10px;
    width: 1px;
    height: 6px;
    translate: -50% 0;
    background: var(--ruler-tick);
    opacity: 0.55;
  }

  .tick.labelled {
    height: 10px;
    opacity: 1;
  }

  .tick b {
    position: absolute;
    bottom: 13px;
    left: 0;
    translate: -50% 0;
    font-family: var(--font-plaque);
    font-size: var(--ruler-label-size);
    font-weight: 500;
    color: var(--ruler-label);
    white-space: nowrap;
  }

  .dot {
    position: absolute;
    bottom: 3px;
    width: var(--ruler-dot-size);
    height: var(--ruler-dot-size);
    border-radius: 50%;
    translate: -50% 50%;
    background: var(--ruler-dot);
    opacity: 0.35;
  }

  /* While something is highlighted the ruler shows only the matches, in their colours. */
  .highlighting .dot {
    opacity: 0.1;
  }

  .highlighting .dot.match {
    z-index: 1;
    width: var(--ruler-match-size);
    height: var(--ruler-match-size);
    background: var(--dot-colour, var(--ruler-dot));
    box-shadow: 0 0 0 1px var(--case-body-light);
    opacity: 1;
  }

  .frame {
    position: absolute;
    top: 2px;
    bottom: 0;
    border: 1.5px solid var(--ruler-frame);
    border-radius: 3px;
    box-shadow: 0 0 8px var(--ruler-frame-glow);
    pointer-events: none;
  }

  .step {
    flex: none;
    width: 30px;
    padding: 0;
    border: none;
    background: none;
    font-family: var(--font-plaque);
    font-size: 22px;
    line-height: 1;
    color: var(--case-ink);
    cursor: pointer;
  }

  .step:disabled {
    opacity: 0.25;
    cursor: default;
  }
</style>
