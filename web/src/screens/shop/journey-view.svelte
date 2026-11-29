<script lang="ts">
  // The shop's journey view (design brief, "Journey view, top to bottom"): the shop front and
  // its scenery filling the screen, the display case at the bottom with its plinth flush with
  // the screen's bottom, and in "all" mode the case lowered with the mochi piled on its counter.
  // The wall controls are drawn over the top by the shop; this view only leaves room for them.
  //
  // Everything is sized from the screen it is given (journey-layout.ts), not from a fixed scene.
  import { tick, untrack } from 'svelte'
  import CorniceHighlight from '../../components/cornice-highlight/cornice-highlight.svelte'
  import { type Highlight, highlightMatches } from '../../components/cornice-highlight/highlight.ts'
  import { type ArrivalActions, DEFAULT_ARRIVAL_TIMES, planArrival, runArrival, shelfIndexOf } from '../../components/add-mochi/arrival.ts'
  import type { CaseShelfData } from '../../components/display-case/case-shelf.svelte'
  import DisplayCase, {
    CORNICE_HEIGHT,
    DEFAULT_SNAP,
    LOWERED_CORNICE_HEIGHT,
  } from '../../components/display-case/display-case.svelte'
  import { placeAlongShelf } from '../../components/display-case/shelf-spots.ts'
  import Mochi from '../../components/mochi/mochi.svelte'
  import MochiPile from '../../components/mochi-pile/mochi-pile.svelte'
  import { DEFAULT_PILE } from '../../components/mochi-pile/pile-spots.ts'
  import PlinthRuler, { type RulerMochi } from '../../components/plinth-ruler/plinth-ruler.svelte'
  import ShopFront from '../../components/shop-front/shop-front.svelte'
  import { slotWidthOf } from '../../components/shop-front/shop-windows.ts'
  import type { JourneyGrouping } from '../../components/wall-controls/group-choices.ts'
  import { groupMoments } from '../../lib/groups.ts'
  import type { IdleScheduler } from '../../lib/idle-scheduler.ts'
  import { moodColour, NO_VALENCE_COLOUR } from '../../lib/mood-colours.ts'
  import { createTimeTrack, decimalYear, decimalYearOf } from '../../lib/time-track.ts'
  import { centringOffset, journeyLayout, openingOffset, TODAY_FROM_LEFT } from './journey-layout.ts'
  import type { ShopMoment } from './shop-moment.ts'

  interface Props {
    /** Every moment in the shop, including any just added. */
    moments: readonly ShopMoment[]
    /** What the shelves are grouped by; "all" lowers the case. */
    grouping: JourneyGrouping
    reduceMotion: boolean
    /** The shop's shared scheduler for idle motions, or null for none. */
    idle?: IdleScheduler | null
    /** The mochi shown selected. */
    selectedId?: string | null
    /** What the wall controls cover at the top, px. */
    controlsHeight: number
    /** A mochi was tapped: the shop opens its details sheet. */
    onopen: (id: string) => void
    /** Out: the date in the middle of the screen, as a decimal year, for the season line. */
    middleYear?: number
    /** Out: where the case starts, px from the top of the view; the details sheet stops above it. */
    caseTop?: number
  }

  let {
    moments,
    grouping,
    reduceMotion,
    idle = null,
    selectedId = null,
    controlsHeight,
    onopen,
    middleYear = $bindable(0),
    caseTop = $bindable(0),
  }: Props = $props()

  // The case and the scenery as Jasper tuned them on the benches (2026-11-28).
  const MOCHI_SIZE = 38
  const YEAR_WIDTH = 1800
  const LEAD_IN = 170
  const STILL_TO_COME = 360
  const NUDGE = { within: 26, by: 24 }
  const WINDOWS_PER_YEAR = 6
  const WALL_BETWEEN_WINDOWS = 10
  const RULER_GLIDE_MS = 700
  const GO_TO_GLIDE_MS = 900
  // Before the screen has been measured, a phone's size.
  const PHONE = { width: 390, height: 844 }
  // How a mochi that is about to drop in is named in the case, so it can be found and kept out
  // of sight while its stand-in falls.
  const NEW_LABEL_PREFIX = 'a new mochi: '

  let root: HTMLElement | undefined = $state()
  let viewWidth = $state(PHONE.width)
  let viewHeight = $state(PHONE.height)

  const todayYear = decimalYearOf(new Date())
  const lowered = $derived(grouping === 'all')

  // The track starts at the first year of any moment, so a mochi added before the oldest one
  // still has a place; the view is shifted by the years gained so it does not jump.
  const firstYear = $derived(
    Math.floor(Math.min(todayYear, ...moments.map((moment) => decimalYear(moment.date)))),
  )
  const track = $derived(
    createTimeTrack({
      firstYear,
      today: todayYear,
      yearWidth: YEAR_WIDTH,
      leadIn: LEAD_IN,
      stillToCome: STILL_TO_COME,
    }),
  )
  const maxOffset = $derived(Math.max(0, track.width - viewWidth))
  const momentX = (moment: ShopMoment) => track.xOf(decimalYear(moment.date))

  let offset = $state(0)
  let roll = $state(0)
  let displayCase: ReturnType<typeof DisplayCase> | undefined = $state()
  let highlight: Highlight = $state({ kind: 'moods', key: null })
  // The new mochi's id while it is arriving.
  let arrivingId: string | null = $state(null)

  // ---- placements from the real screen ----

  const layout = $derived(
    journeyLayout({
      height: viewHeight,
      controlsHeight,
      corniceHeight: CORNICE_HEIGHT,
      loweredCorniceHeight: LOWERED_CORNICE_HEIGHT,
    }),
  )
  const windows = $derived({
    perYear: WINDOWS_PER_YEAR,
    top: layout.windows.top,
    bottom: layout.windows.bottom,
    width: Math.max(0, slotWidthOf(track, WINDOWS_PER_YEAR) - WALL_BETWEEN_WINDOWS),
  })

  // ---- what is on the shelves and on the counter ----

  const shelves: CaseShelfData[] = $derived.by(() => {
    if (grouping === 'all') return []
    return groupMoments(grouping, moments).map((group) => ({
      key: group.key,
      label: group.label,
      count: group.moments.length,
      isNone: group.isNone,
      spots: placeAlongShelf(group.moments.map(toCaseMochi), {
        xOf: (item) => item.x,
        nudgeWithin: NUDGE.within,
        nudgeBy: NUDGE.by,
      }),
    }))
  })
  const counterMochi = $derived(lowered ? moments.map(toCaseMochi) : [])

  function toCaseMochi(moment: ShopMoment) {
    const label = moment.id === arrivingId ? NEW_LABEL_PREFIX : 'a mochi: '
    return { id: moment.id, moods: moment.moods, x: momentX(moment), label: `${label}${moment.title}` }
  }

  // Nothing is highlighted in "all" mode: the case leaves the controls out when lowered.
  const floating = $derived(lowered ? null : highlightMatches(highlight, moments))
  const rulerMochi: RulerMochi[] = $derived(
    moments.map((moment) => ({
      id: moment.id,
      year: decimalYear(moment.date),
      colour: moment.moods[0] ? moodColour(moment.moods[0]) : NO_VALENCE_COLOUR,
    })),
  )

  // ---- what the shop reads from here ----

  $effect(() => {
    caseTop = lowered ? layout.loweredCaseTop : layout.shelvedCaseTop
  })
  // The journey opens with today left of the middle so the curtain shows; past today the season
  // line stays on today, as the add-a-mochi bench has it, rather than naming a season to come.
  $effect(() => {
    middleYear = Math.min(todayYear, Math.max(firstYear, track.yearAt(offset + viewWidth / 2)))
  })

  // ---- the start on today, and the track growing backwards ----

  // Once the real width is known, the first view opens on today.
  let placed = false
  $effect(() => {
    if (placed || !root) return
    placed = true
    untrack(() => {
      offset = openingOffset({ todayX: track.todayX, maxOffset })
    })
  })

  // A new first year adds years before the old ones: shift the view by their width, before the
  // frame is drawn, so the case stays on the same date.
  let shownFirstYear = untrack(() => firstYear)
  $effect.pre(() => {
    const next = firstYear
    untrack(() => {
      if (next === shownFirstYear) return
      offset += (shownFirstYear - next) * YEAR_WIDTH
      shownFirstYear = next
    })
  })

  // ---- moving about the case ----

  function shelfOf(id: string) {
    return shelves.findIndex((candidate) => candidate.spots.some((spot) => spot.item.id === id))
  }

  /** From the ruler's ‹ ›: roll the match's shelf into view if it is not. */
  function rollToMochi(id: string) {
    const shelf = shelfOf(id)
    const top = Math.round(roll)
    const inView = shelf >= top && shelf < top + layout.visibleShelves
    if (shelf >= 0 && !inView) displayCase?.rollToShelf(shelf)
  }

  const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

  /** Glides to a mochi's date and rolls its shelf into view. Resolves once they are done. */
  export async function goTo(id: string): Promise<void> {
    await tick()
    const moment = moments.find((candidate) => candidate.id === id)
    if (!moment) return
    const shelf = shelfOf(id)
    if (shelf >= 0) displayCase?.rollToShelf(shelf)
    const target = centringOffset({ x: momentX(moment), viewWidth, maxOffset })
    const glideMs = reduceMotion ? 0 : GO_TO_GLIDE_MS
    displayCase?.glideTo(target, glideMs)
    await wait(glideMs)
  }

  // ---- the arrival ----

  // The new mochi falls as a stand-in over the case (the glass would clip it), while the real
  // one waits, hidden, in its place; then they swap.
  interface Faller {
    moment: ShopMoment
    left: number
    top: number
  }
  let faller: Faller | null = $state(null)
  let fallerElement: HTMLElement | undefined = $state()
  let fallerMochi: ReturnType<typeof Mochi> | undefined = $state()
  let dropping = $state(false)
  let arrivals = 0

  const tickPaint = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
  async function settled(animation: Animation) {
    await animation.finished.catch(() => {})
  }

  function newMochiRect(): DOMRect | null {
    const view = root?.getBoundingClientRect()
    if (!view) return null
    const candidates = root?.querySelectorAll(`button[aria-label^="${NEW_LABEL_PREFIX}"]`) ?? []
    for (const candidate of candidates) {
      const rect = candidate.getBoundingClientRect()
      const isShown =
        rect.width > 0 &&
        rect.right > view.left &&
        rect.left < view.right &&
        rect.bottom > view.top &&
        rect.top < view.bottom
      if (isShown) return rect
    }
    return null
  }

  async function dropFromAbove(
    moment: ShopMoment,
    fall: { height: number; fallMs: number; landMs: number },
    stillWanted: () => boolean,
  ) {
    await tick()
    const rect = newMochiRect()
    const view = root?.getBoundingClientRect()
    if (!rect || !view) return
    faller = { moment, left: rect.left - view.left, top: rect.top - view.top }
    await tickPaint()
    if (!stillWanted() || !fallerElement) return
    const falling = fallerElement.animate(
      [
        { translate: `0 ${-fall.height}px`, scale: '0.9 1.12', opacity: 0 },
        { opacity: 1, offset: 0.12 },
        { translate: '0 0', scale: '0.95 1.06', opacity: 1 },
      ],
      { duration: fall.fallMs, easing: 'cubic-bezier(.5, 0, .6, 1)', fill: 'both' },
    )
    await settled(falling)
    if (!stillWanted()) return
    const squash = fallerMochi?.play('land')
    if (squash) await settled(squash)
  }

  function endArrival() {
    dropping = false
    faller = null
    arrivingId = null
  }

  /**
   * A mochi was just added (it is already in `moments`): the case glides to its date, rolls its
   * shelf into view and the mochi drops in and lands. With reduced motion it just appears.
   * Resolves once it has landed; the shop then selects it.
   */
  export async function arrive(moment: ShopMoment): Promise<void> {
    arrivals += 1
    const mine = arrivals
    const stillWanted = () => mine === arrivals
    arrivingId = moment.id
    // Hidden from the start, so a mochi never shows in its place before it drops.
    dropping = !reduceMotion
    await tick()
    if (!stillWanted()) return
    const plan = planArrival({
      momentX: momentX(moment),
      todayX: track.todayX,
      todayFromLeft: TODAY_FROM_LEFT,
      offset,
      viewWidth,
      maxOffset,
      shelfIndex: shelfIndexOf(
        grouping,
        shelves.map((shelf) => shelf.key),
        moment,
      ),
      rollMs: DEFAULT_SNAP.durationMs,
      times: DEFAULT_ARRIVAL_TIMES,
      reduceMotion,
    })
    const actions: ArrivalActions = {
      // The shop puts the slip away itself.
      closeForm: () => {},
      glideTo: (target, durationMs) => displayCase?.glideTo(target, durationMs),
      rollToShelf: (index) => displayCase?.rollToShelf(index),
      drop: (fall) => dropFromAbove(moment, fall, stillWanted),
      appear: () => {},
      select: () => {},
    }
    const result = await runArrival({ plan, actions, wait, isCancelled: () => !stillWanted() })
    if (result === 'done' && stillWanted()) endArrival()
  }

  $effect(() => () => {
    arrivals += 1
  })
</script>

<div
  class="journey-view"
  bind:this={root}
  bind:clientWidth={viewWidth}
  bind:clientHeight={viewHeight}
  data-dropping={dropping || undefined}
>
  <ShopFront
    {track}
    bind:offset
    {windows}
    seenTo={caseTop}
    horizon={layout.horizon}
    {reduceMotion}
  />

  <div class="case-holder">
    <DisplayCase
      bind:this={displayCase}
      bind:offset
      bind:roll
      {shelves}
      {track}
      {lowered}
      visibleShelves={layout.visibleShelves}
      shelfHeight={layout.shelfHeight}
      snap={DEFAULT_SNAP}
      {reduceMotion}
      mochi={{
        size: MOCHI_SIZE,
        reduceMotion,
        idle,
        floating,
        selectedId,
        onselect: onopen,
      }}
    >
      {#snippet cornice()}
        <CorniceHighlight {moments} shelvesBy={grouping} bind:highlight {reduceMotion} />
      {/snippet}
      {#snippet plinth()}
        <PlinthRuler
          {track}
          bind:offset
          {viewWidth}
          mochi={rulerMochi}
          matches={floating}
          glideTo={(target) => displayCase?.glideTo(target, RULER_GLIDE_MS)}
          onstep={rollToMochi}
          {reduceMotion}
        />
      {/snippet}
      {#snippet counter()}
        {#if lowered}
          <MochiPile
            moments={counterMochi}
            xOf={(item) => item.x}
            {reduceMotion}
            {floating}
            {selectedId}
            onselect={onopen}
          />
        {/if}
      {/snippet}
    </DisplayCase>
  </div>

  {#if faller}
    <div class="faller" bind:this={fallerElement} style:left={`${faller.left}px`} style:top={`${faller.top}px`}>
      <Mochi
        bind:this={fallerMochi}
        moods={faller.moment.moods}
        seed={faller.moment.id}
        size={lowered ? DEFAULT_PILE.mochiSize : MOCHI_SIZE}
        {reduceMotion}
        label="Falling into place"
      />
    </div>
  {/if}
</div>

<style>
  .journey-view {
    position: absolute;
    inset: 0;
    overflow: hidden;
    background: var(--shop-wall);
  }

  .case-holder {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
  }

  /* While its stand-in falls, the real new mochi waits in its place, out of sight. */
  .journey-view[data-dropping] :global(button[aria-label^='a new mochi: ']) {
    visibility: hidden;
  }

  .faller {
    position: absolute;
    z-index: 8;
    transform-origin: 50% 100%;
    pointer-events: none;
  }
</style>
