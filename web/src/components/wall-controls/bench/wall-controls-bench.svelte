<script lang="ts">
  // The wall controls on their own (docs/component-workbench.md, component 7): the app bar,
  // the season line with how long ago it is, and group by, at the top of a phone-sized piece of
  // the scene, over the shop front with the display case below (or the basket wall) and the
  // demo life. The group-by control regroups the case, and the journey/baskets switch swaps the
  // case for the basket wall. The date in the middle is the scene's own, so scrolling the case
  // changes the wording; the date slider and the sweep scroll it from here.
  import { untrack } from 'svelte'
  import { prefersReducedMotion } from 'svelte/motion'
  import { groupMoments } from '../../../lib/groups.ts'
  import { createIdleScheduler } from '../../../lib/idle-scheduler.ts'
  import type { ScreenProps } from '../../../lib/screens.ts'
  import { createTimeTrack, decimalYear, decimalYearOf } from '../../../lib/time-track.ts'
  import BenchGroup from '../../../workbench/controls/bench-group.svelte'
  import BenchLayout from '../../../workbench/controls/bench-layout.svelte'
  import RangeField from '../../../workbench/controls/range-field.svelte'
  import SelectField from '../../../workbench/controls/select-field.svelte'
  import BasketWall, { type WallBasket } from '../../basket-wall/basket-wall.svelte'
  import { DEMO_MOMENTS, type DemoMoment } from '../../display-case/bench/demo-moments.ts'
  import type { CaseShelfData } from '../../display-case/case-shelf.svelte'
  import DisplayCase, { CORNICE_HEIGHT, DEFAULT_SNAP, LOWERED_CORNICE_HEIGHT } from '../../display-case/display-case.svelte'
  import { placeAlongShelf } from '../../display-case/shelf-spots.ts'
  import MochiPile from '../../mochi-pile/mochi-pile.svelte'
  import ShopFront from '../../shop-front/shop-front.svelte'
  import { slotWidthOf } from '../../shop-front/shop-windows.ts'
  import type { BasketsGrouping, JourneyGrouping, WallView } from '../group-choices.ts'
  import WallControls from '../wall-controls.svelte'
  import { sweepYear } from './sweep.ts'

  // Screens are given the api and the route's params; the workbench needs neither.
  let _screen: Partial<ScreenProps> = $props()

  type MotionPreference = 'system' | 'full' | 'reduced'
  const MOTION_PREFERENCE_OPTIONS = [
    { value: 'system', label: 'as the system says' },
    { value: 'full', label: 'full motion' },
    { value: 'reduced', label: 'reduced motion' },
  ] as const satisfies readonly { value: MotionPreference; label: string }[]
  type SceneWidth = 'phone' | 'small-phone'
  const SCENE_OPTIONS = [
    { value: 'phone', label: 'phone (390 px)' },
    { value: 'small-phone', label: 'small phone (320 px)' },
  ] as const satisfies readonly { value: SceneWidth; label: string }[]
  const SCENE_WIDTHS = { phone: '390px', 'small-phone': '320px' } as const satisfies Record<SceneWidth, string>

  // The scene and the case as the add-a-mochi bench has them (Jasper's tuning, 2026-11-28).
  const SCENE_HEIGHT = 720
  const CASE = { plinth: 52, visibleShelves: 4, shelfHeight: 70, mochiSize: 38, yearWidth: 1800 }
  const LEAD_IN = 170
  const STILL_TO_COME = 360
  const NUDGE = { within: 26, by: 24 }
  const WINDOWS_PER_YEAR = 6
  const WALL_BETWEEN_WINDOWS = 10
  // The windows start this far below the controls.
  const WINDOWS_BELOW_CONTROLS = 6
  const ABOVE_LOWERED_COUNTER = 20
  const GROUND_SHOWING = 40
  const IDLE_EVERY_MS = 1500
  const MILLISECONDS_PER_SECOND = 1000

  const DEFAULTS = {
    journeyGrouping: 'tags' as JourneyGrouping,
    basketsGrouping: 'moods' as BasketsGrouping,
    todayOffsetYears: 0,
    mochiCount: DEMO_MOMENTS.length,
    sweepYearsBack: 3,
    sweepSeconds: 8,
  }

  let view: WallView = $state('journey')
  let journeyGrouping = $state(DEFAULTS.journeyGrouping)
  let basketsGrouping = $state(DEFAULTS.basketsGrouping)
  let todayOffsetYears = $state(DEFAULTS.todayOffsetYears)
  let mochiCount = $state(DEFAULTS.mochiCount)
  let sweepYearsBack = $state(DEFAULTS.sweepYearsBack)
  let sweepSeconds = $state(DEFAULTS.sweepSeconds)
  let sceneWidth: SceneWidth = $state('phone')
  let motionPreference: MotionPreference = $state('system')
  let copied = $state(false)
  let lastPress = $state('Nothing pressed yet.')
  let pressCount = 0

  const reduceMotion = $derived(
    motionPreference === 'system' ? prefersReducedMotion.current : motionPreference === 'reduced',
  )
  const realTodayYear = decimalYearOf(new Date())
  // "Today" can be pretended to be another date, to see "a year ago" and "still to come" move.
  const todayYear = $derived(realTodayYear + todayOffsetYears)

  // ---- the shop, as in the other benches ----

  const firstYear = Math.floor(Math.min(...DEMO_MOMENTS.map((moment) => decimalYear(moment.date))))
  const track = $derived(
    createTimeTrack({ firstYear, today: todayYear, yearWidth: CASE.yearWidth, leadIn: LEAD_IN, stillToCome: STILL_TO_COME }),
  )
  const momentX = (moment: DemoMoment) => track.xOf(decimalYear(moment.date))

  const lowered = $derived(view === 'journey' && journeyGrouping === 'all')
  const shelves: CaseShelfData[] = $derived.by(() => {
    if (journeyGrouping === 'all') return []
    return groupMoments(journeyGrouping, DEMO_MOMENTS).map((group) => ({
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
  const counterMochi = $derived(lowered ? DEMO_MOMENTS.map(toCaseMochi) : [])

  function toCaseMochi(moment: DemoMoment) {
    return { id: moment.id, moods: moment.moods, x: momentX(moment), label: `a mochi: ${moment.title}` }
  }

  const baskets: WallBasket[] = $derived(
    groupMoments(basketsGrouping, DEMO_MOMENTS).map((group) => ({
      key: group.key,
      label: group.label,
      mochi: group.moments
        .toSorted((left, right) => left.date.localeCompare(right.date))
        .map((moment) => ({ id: moment.id, moods: moment.moods, label: `a mochi: ${moment.title}` })),
    })),
  )

  const shelvedCaseTop = SCENE_HEIGHT - CASE.plinth - CORNICE_HEIGHT - CASE.visibleShelves * CASE.shelfHeight
  const loweredCaseTop = SCENE_HEIGHT - CASE.plinth - LOWERED_CORNICE_HEIGHT
  let controlsHeight = $state(130)
  const windows = $derived({
    perYear: WINDOWS_PER_YEAR,
    top: controlsHeight + WINDOWS_BELOW_CONTROLS,
    bottom: loweredCaseTop - ABOVE_LOWERED_COUNTER,
    width: Math.max(0, slotWidthOf(track, WINDOWS_PER_YEAR) - WALL_BETWEEN_WINDOWS),
  })
  const horizon = shelvedCaseTop - GROUND_SHOWING
  const scheduler = createIdleScheduler({ meanIntervalMs: IDLE_EVERY_MS, random: Math.random })
  $effect(() => scheduler.stop)

  let sceneClientWidth = $state(390)
  const maxOffset = $derived(Math.max(0, track.width - sceneClientWidth))
  const offsetFor = (year: number) => Math.min(maxOffset, Math.max(0, track.xOf(year) - sceneClientWidth / 2))
  let offset = $state(untrack(() => offsetFor(todayYear)))
  let roll = $state(0)
  let selectedId: string | null = $state(null)
  let sceneElement: HTMLElement | undefined = $state()
  // The date in the middle of the screen, which can be on the "still to come" stretch.
  const middleYear = $derived(Math.max(firstYear, track.yearAt(offset + sceneClientWidth / 2)))
  const sliderMax = $derived(Math.round(track.yearAt(maxOffset + sceneClientWidth / 2) * 100) / 100)

  // Once the scene's real width is known, the start on today is corrected by a few pixels.
  let placed = false
  $effect(() => {
    if (placed || !sceneElement) return
    placed = true
    untrack(() => {
      offset = offsetFor(todayYear)
    })
  })

  // ---- the date slider, the sweep and the pretend today ----

  function setMiddleYear(year: number) {
    stopSweep()
    offset = offsetFor(year)
  }

  function setTodayOffset(years: number) {
    stopSweep()
    const keep = middleYear
    todayOffsetYears = years
    offset = offsetFor(keep)
  }

  let sweeping = $state(false)
  let sweepFrame = 0
  function startSweep() {
    stopSweep()
    sweeping = true
    const from = todayYear
    const yearsBack = sweepYearsBack
    const durationMs = sweepSeconds * MILLISECONDS_PER_SECOND
    const started = performance.now()
    const step = (time: number) => {
      const progress = (time - started) / durationMs
      offset = offsetFor(sweepYear({ from, yearsBack, progress }))
      if (progress >= 1) {
        sweeping = false
        return
      }
      sweepFrame = requestAnimationFrame(step)
    }
    sweepFrame = requestAnimationFrame(step)
  }
  function stopSweep() {
    cancelAnimationFrame(sweepFrame)
    sweeping = false
  }
  $effect(() => stopSweep)

  // ---- the buttons ----

  function press(name: string) {
    pressCount += 1
    lastPress = `${name} pressed (${pressCount}).`
  }

  async function copySettings() {
    const now = { journeyGrouping, basketsGrouping, todayOffsetYears, mochiCount, sweepYearsBack, sweepSeconds }
    const defaults: Record<string, unknown> = DEFAULTS
    const changed = Object.fromEntries(Object.entries(now).filter(([name, value]) => defaults[name] !== value))
    await navigator.clipboard.writeText(JSON.stringify(changed, null, 2))
    copied = true
  }
</script>

<svelte:head>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link
    rel="stylesheet"
    href="https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@500;700&family=Yomogi&family=Zen+Maru+Gothic:wght@400;500;700&display=swap"
  />
</svelte:head>

<BenchLayout title="Wall controls">
  {#snippet controls()}
    <BenchGroup title="The date in the middle">
      <RangeField
        label="date"
        bind:value={() => Math.round(middleYear * 100) / 100, setMiddleYear}
        min={firstYear}
        max={sliderMax}
        step={0.01}
      />
      <RangeField label="sweep goes back" bind:value={sweepYearsBack} min={1} max={10} unit=" years" />
      <RangeField label="sweep takes" bind:value={sweepSeconds} min={2} max={30} unit=" s" />
      <div class="buttons">
        <button type="button" onclick={startSweep} disabled={sweeping}>sweep back and return</button>
        <button type="button" onclick={stopSweep} disabled={!sweeping}>stop</button>
      </div>
      <p class="reading">The date is the scene's own: scrolling the case moves it too. Past today is "still to come".</p>
    </BenchGroup>

    <BenchGroup title="Pretend">
      <RangeField
        label="today is"
        bind:value={() => todayOffsetYears, setTodayOffset}
        min={-5}
        max={1}
        step={0.05}
        unit=" years from now"
      />
      <RangeField label="mochi in all (baskets)" bind:value={mochiCount} min={0} max={999} />
    </BenchGroup>

    <BenchGroup title="Scene">
      <SelectField label="width" bind:value={sceneWidth} options={SCENE_OPTIONS} />
      <SelectField label="motion" bind:value={motionPreference} options={MOTION_PREFERENCE_OPTIONS} />
    </BenchGroup>

    <BenchGroup title="Feedback">
      <button type="button" onclick={copySettings}>copy changed settings</button>
      {#if copied}<p class="reading">Copied as JSON. Paste it into the chat.</p>{/if}
    </BenchGroup>
  {/snippet}

  <section>
    <h2>The wall's controls</h2>
    <p>
      Scroll the case, or use the date slider and the sweep, and watch the season line and "ago" wording.
      Switch the view and the group by; each view keeps its own choice.
    </p>
    <div class="scene" bind:this={sceneElement} bind:clientWidth={sceneClientWidth} style:width={SCENE_WIDTHS[sceneWidth]}>
      <ShopFront
        {track}
        bind:offset
        {windows}
        seenTo={lowered ? loweredCaseTop : shelvedCaseTop}
        {horizon}
        {reduceMotion}
      />

      {#if view === 'journey'}
        <div class="case-holder">
          <DisplayCase
            bind:offset
            bind:roll
            {shelves}
            {track}
            {lowered}
            visibleShelves={CASE.visibleShelves}
            shelfHeight={CASE.shelfHeight}
            snap={DEFAULT_SNAP}
            {reduceMotion}
            mochi={{
              size: CASE.mochiSize,
              reduceMotion,
              idle: scheduler,
              floating: null,
              selectedId,
              onselect: (id) => (selectedId = id),
            }}
          >
            {#snippet counter()}
              {#if lowered}
                <MochiPile
                  moments={counterMochi}
                  xOf={(item) => item.x}
                  {reduceMotion}
                  {selectedId}
                  onselect={(id) => (selectedId = id)}
                />
              {/if}
            {/snippet}
          </DisplayCase>
        </div>
      {:else}
        <div class="basket-holder" style:top={`${controlsHeight}px`}>
          <BasketWall {baskets} {reduceMotion} idle={scheduler} {selectedId} onselect={(id) => (selectedId = id)} />
        </div>
      {/if}

      <div class="controls-holder" bind:clientHeight={controlsHeight}>
        <WallControls
          bind:view
          bind:journeyGrouping
          bind:basketsGrouping
          {middleYear}
          today={todayYear}
          {mochiCount}
          onmenu={() => press('Menu')}
          onadd={() => press('Add a mochi')}
        />
      </div>
    </div>
    <p class="reading" role="status">{lastPress} The controls are {controlsHeight} px tall.</p>
  </section>
</BenchLayout>

<style>
  section {
    min-width: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-3);
    padding: var(--space-4);
    background: var(--color-surface);
    border-radius: var(--radius-card);
    box-shadow: var(--shadow-soft);
  }

  h2 {
    font-size: 18px;
  }

  p {
    margin: 0;
    color: var(--color-ink-soft);
  }

  .reading {
    font-size: 12px;
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  button {
    padding: 4px 10px;
    border: 1px solid var(--color-line);
    border-radius: var(--radius-pill);
    background: var(--color-surface);
    cursor: pointer;
  }

  button:disabled {
    opacity: 0.5;
    cursor: default;
  }

  /* A phone-sized piece of the scene. */
  .scene {
    position: relative;
    max-width: 100%;
    height: 720px;
    margin: 0 auto;
    overflow: hidden;
    border-radius: 28px;
    background: var(--shop-wall);
    box-shadow: 0 0 0 8px var(--color-ink), var(--shadow-soft);
  }

  .controls-holder {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    z-index: 10;
  }

  .case-holder {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
  }

  /* The basket wall scrolls under the controls, on the shop wall. */
  .basket-holder {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 5;
    background: var(--shop-wall);
  }
</style>
