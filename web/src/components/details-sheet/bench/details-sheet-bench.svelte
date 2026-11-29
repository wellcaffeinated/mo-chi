<script lang="ts">
  // The moment details sheet on its own (docs/component-workbench.md, component 10): the shop
  // front and the display case with the demo life, or the basket wall, and the sheet over the
  // sky. Tap a mochi to open it; from the baskets, "See it on the journey" glides the case there.
  import { prefersReducedMotion } from 'svelte/motion'
  import { tick } from 'svelte'
  import { groupMoments } from '../../../lib/groups.ts'
  import { createIdleScheduler } from '../../../lib/idle-scheduler.ts'
  import type { ScreenProps } from '../../../lib/screens.ts'
  import { createTimeTrack, decimalYear, decimalYearOf } from '../../../lib/time-track.ts'
  import BenchGroup from '../../../workbench/controls/bench-group.svelte'
  import BenchLayout from '../../../workbench/controls/bench-layout.svelte'
  import RangeField from '../../../workbench/controls/range-field.svelte'
  import SelectField from '../../../workbench/controls/select-field.svelte'
  import ToggleField from '../../../workbench/controls/toggle-field.svelte'
  import BasketWall, { DEFAULT_WALL_LAYOUT } from '../../basket-wall/basket-wall.svelte'
  import { DEFAULT_BASKET_WIDTH, DEFAULT_HEAP } from '../../basket/basket.svelte'
  import { DEMO_MOMENTS } from '../../display-case/bench/demo-moments.ts'
  import type { CaseShelfData } from '../../display-case/case-shelf.svelte'
  import DisplayCase, { CORNICE_HEIGHT, LOWERED_CORNICE_HEIGHT } from '../../display-case/display-case.svelte'
  import { placeAlongShelf } from '../../display-case/shelf-spots.ts'
  import ShopFront from '../../shop-front/shop-front.svelte'
  import { slotWidthOf } from '../../shop-front/shop-windows.ts'
  import DetailsSheet from '../details-sheet.svelte'
  import { NO_VARIATION, PRESETS, type Variation, varied } from './details-presets.ts'

  // Screens are given the api and the route's params; the workbench needs neither.
  let _screen: Partial<ScreenProps> = $props()

  type Tab = 'case' | 'baskets'
  type SceneWidth = 'phone' | 'small-phone'
  const SCENE_OPTIONS = [
    { value: 'phone', label: 'phone (390 px)' },
    { value: 'small-phone', label: 'small phone (320 px)' },
  ] as const satisfies readonly { value: SceneWidth; label: string }[]
  const SCENE_WIDTHS = { phone: '390px', 'small-phone': '320px' } as const satisfies Record<SceneWidth, string>
  type MotionPreference = 'system' | 'full' | 'reduced'
  const MOTION_PREFERENCE_OPTIONS = [
    { value: 'system', label: 'as the system says' },
    { value: 'full', label: 'full motion' },
    { value: 'reduced', label: 'reduced motion' },
  ] as const satisfies readonly { value: MotionPreference; label: string }[]
  const MOMENT_OPTIONS = DEMO_MOMENTS.map((moment) => ({
    value: moment.id,
    label: `${moment.date} ${moment.title}`,
  }))

  // The scene and the case as the other benches have them.
  const SCENE_HEIGHT = 720
  const CASE = { plinth: 52, visibleShelves: 4, shelfHeight: 70, mochiSize: 38, yearWidth: 1800 }
  const LEAD_IN = 170
  const STILL_TO_COME = 360
  const TODAY_FROM_LEFT = 160
  const NUDGE = { within: 26, by: 24 }
  const WINDOWS = { perYear: 6, wallBetween: 10, top: 112, aboveLoweredCounter: 20, groundShowing: 40 }
  const IDLE_EVERY_MS = 1500
  const GLIDE_TO_JOURNEY_MS = 900
  // The wall controls the sheet sits under, stood in for here.
  const WALL_CONTROLS_HEIGHT = 44
  // Long enough for the closing sheet to be gone before it falls again.
  const REPLAY_PAUSE_MS = 300

  // The sheet hangs over the sky and never covers the case: it ends this far above the
  // cornice. Its pin sits just under the wall controls, its paper a thread's height lower.
  const SHEET_GAP_ABOVE_CASE = 12
  const SHEET_PIN_TOP = 48
  const SHEET_THREAD_HEIGHT = 24
  const CASE_TOP = SCENE_HEIGHT - CASE.plinth - CORNICE_HEIGHT - CASE.visibleShelves * CASE.shelfHeight

  const DEFAULTS = {
    top: SHEET_PIN_TOP,
    threadHeight: SHEET_THREAD_HEIGHT,
    inset: 12,
    maxHeight: CASE_TOP - SHEET_PIN_TOP - SHEET_THREAD_HEIGHT - SHEET_GAP_ABOVE_CASE,
    radius: 6,
    fallTilt: 80,
    bumpSwing: 2.5,
  }

  let tab = $state<Tab>('case')
  let pickedId = $state(DEMO_MOMENTS[0]?.id ?? '')
  let selectedId: string | null = $state(null)
  let isOpen = $state(false)
  let forceFromBaskets = $state(false)
  let variation: Variation = $state({ ...NO_VARIATION })
  let top = $state(DEFAULTS.top)
  let inset = $state(DEFAULTS.inset)
  let maxHeight = $state(DEFAULTS.maxHeight)
  let radius = $state(DEFAULTS.radius)
  let threadHeight = $state(DEFAULTS.threadHeight)
  let fallTilt = $state(DEFAULTS.fallTilt)
  let bumpSwing = $state(DEFAULTS.bumpSwing)
  let sceneWidth: SceneWidth = $state('phone')
  let motionPreference: MotionPreference = $state('system')
  let copied = $state(false)

  const reduceMotion = $derived(motionPreference === 'system' ? prefersReducedMotion.current : motionPreference === 'reduced')
  const momentById = new Map(DEMO_MOMENTS.map((moment) => [moment.id, moment]))
  const base = $derived(momentById.get(pickedId) ?? null)
  const shown = $derived(isOpen && base ? varied(base, variation) : null)
  const fromBaskets = $derived(tab === 'baskets' || forceFromBaskets)

  const firstYear = Math.floor(Math.min(...DEMO_MOMENTS.map((moment) => decimalYear(moment.date))))
  const track = createTimeTrack({ firstYear, today: decimalYearOf(new Date()), yearWidth: CASE.yearWidth, leadIn: LEAD_IN, stillToCome: STILL_TO_COME })
  const shelvedCaseTop = CASE_TOP
  const loweredCaseTop = SCENE_HEIGHT - CASE.plinth - LOWERED_CORNICE_HEIGHT
  const windows = {
    perYear: WINDOWS.perYear,
    top: WINDOWS.top,
    bottom: loweredCaseTop - WINDOWS.aboveLoweredCounter,
    width: Math.max(0, slotWidthOf(track, WINDOWS.perYear) - WINDOWS.wallBetween),
  }
  const horizon = shelvedCaseTop - WINDOWS.groundShowing
  const xOf = (id: string) => track.xOf(decimalYear(momentById.get(id)?.date ?? '2000'))

  const tagGroups = groupMoments('tags', DEMO_MOMENTS)
  const shelves: CaseShelfData[] = tagGroups.map((group) => ({
    key: group.key,
    label: group.label,
    count: group.moments.length,
    isNone: group.isNone,
    spots: placeAlongShelf(
      group.moments.map((moment) => ({ id: moment.id, moods: moment.moods, label: `a mochi: ${moment.title}` })),
      { xOf: (item) => xOf(item.id), nudgeWithin: NUDGE.within, nudgeBy: NUDGE.by },
    ),
  }))
  const baskets = tagGroups.map((group) => ({
    key: group.key,
    label: group.label,
    mochi: group.moments
      .toSorted((left, right) => left.date.localeCompare(right.date))
      .map((moment) => ({ id: moment.id, moods: moment.moods, label: `a mochi: ${moment.title}` })),
  }))

  const scheduler = createIdleScheduler({ meanIntervalMs: IDLE_EVERY_MS, random: Math.random })
  $effect(() => scheduler.stop)

  let offset = $state(Math.max(0, track.todayX - TODAY_FROM_LEFT))
  let roll = $state(0)
  let sceneClientWidth = $state(390)
  let displayCase: ReturnType<typeof DisplayCase> | undefined = $state()

  // The demo life stops before today, so the bench starts at its latest moment, with its shelf
  // rolled into view, where there are mochi to tap.
  const latestMoment = DEMO_MOMENTS.toSorted((left, right) => right.date.localeCompare(left.date))[0]
  let startedAtLatest = false
  $effect(() => {
    if (!displayCase || startedAtLatest || !latestMoment) return
    startedAtLatest = true
    bringIntoView(latestMoment.id, { instantly: true })
  })

  function open(id: string) {
    pickedId = id
    selectedId = id
    isOpen = true
  }

  function close() {
    isOpen = false
    selectedId = null
  }

  // Closes the sheet and opens it again once it is gone, to watch the fall.
  async function replayFall() {
    const id = pickedId
    close()
    await tick()
    await new Promise((resolve) => setTimeout(resolve, REPLAY_PAUSE_MS))
    open(id)
  }

  // Opens the demo life's next moment in the open sheet, to watch the bump.
  function bumpToNext() {
    const index = DEMO_MOMENTS.findIndex((moment) => moment.id === pickedId)
    const next = DEMO_MOMENTS[(index + 1) % DEMO_MOMENTS.length]
    if (!next) return
    if (tab === 'case') bringIntoView(next.id)
    open(next.id)
  }

  function applyPreset(change: Partial<Variation>) {
    variation = { ...variation, ...change }
    isOpen = true
  }

  // Back to the case, rolled to the shelf and glided to the date of the moment.
  async function seeOnJourney(id: string) {
    tab = 'case'
    forceFromBaskets = false
    await tick()
    bringIntoView(id)
  }

  // The picker's moment may be anywhere in the demo life: bring its mochi on screen, then open it.
  function openPicked() {
    if (tab === 'case') bringIntoView(pickedId)
    open(pickedId)
  }

  function bringIntoView(id: string, options: { instantly?: boolean } = {}) {
    const shelf = shelves.findIndex((candidate) => candidate.spots.some((spot) => spot.item.id === id))
    if (shelf >= 0) displayCase?.rollToShelf(shelf)
    const target = Math.min(Math.max(0, xOf(id) - sceneClientWidth / 2), Math.max(0, track.width - sceneClientWidth))
    displayCase?.glideTo(target, reduceMotion || options.instantly ? 0 : GLIDE_TO_JOURNEY_MS)
  }

  async function copySettings() {
    const now = { top, threadHeight, inset, maxHeight, radius, fallTilt, bumpSwing, forceFromBaskets, variation }
    const changed = Object.fromEntries(
      Object.entries(now).filter(([name, value]) => {
        if (name === 'variation') return JSON.stringify(value) !== JSON.stringify(NO_VARIATION)
        if (name === 'forceFromBaskets') return value !== false
        return DEFAULTS[name as keyof typeof DEFAULTS] !== value
      }),
    )
    await navigator.clipboard.writeText(JSON.stringify({ ...changed, moment: pickedId }, null, 2))
    copied = true
  }
</script>

<svelte:head>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@500;700&family=Yomogi&family=Zen+Maru+Gothic&display=swap" />
</svelte:head>

<BenchLayout title="Moment details sheet">
  {#snippet controls()}
    <BenchGroup title="The moment">
      <SelectField label="moment" bind:value={pickedId} options={MOMENT_OPTIONS} />
      <div class="buttons">
        <button type="button" onclick={openPicked}>open</button>
        <button type="button" onclick={close}>close</button>
      </div>
      <ToggleField label="from the baskets (offers See it on the journey)" bind:checked={forceFromBaskets} />
    </BenchGroup>

    <BenchGroup title="Presets">
      <div class="buttons">
        {#each PRESETS as preset (preset.name)}
          <button type="button" onclick={() => applyPreset(preset.change)}>{preset.name}</button>
        {/each}
        <button type="button" onclick={() => (variation = { ...NO_VARIATION })}>the moment as it is</button>
      </div>
      <p class="reading">Presets combine; each is a modified copy of the picked moment.</p>
    </BenchGroup>

    <BenchGroup title="The sheet">
      <RangeField label="pin height" bind:value={top} min={0} max={200} unit="px" />
      <RangeField label="thread length" bind:value={threadHeight} min={6} max={60} unit="px" />
      <RangeField label="side inset" bind:value={inset} min={0} max={60} unit="px" />
      <RangeField label="max height" bind:value={maxHeight} min={120} max={560} unit="px" />
      <RangeField label="corner radius" bind:value={radius} min={0} max={32} unit="px" />
    </BenchGroup>

    <BenchGroup title="The swing">
      <RangeField label="bottom out from the wall as it falls" bind:value={fallTilt} min={0} max={89} step={1} unit="°" />
      <RangeField label="swing when bumped" bind:value={bumpSwing} min={0} max={10} step={0.5} unit="°" />
      <div class="buttons">
        <button type="button" onclick={replayFall}>drop it again</button>
        <button type="button" onclick={bumpToNext}>open the next mochi</button>
      </div>
      <SelectField label="motion" bind:value={motionPreference} options={MOTION_PREFERENCE_OPTIONS} />
    </BenchGroup>

    <BenchGroup title="Scene">
      <SelectField label="width" bind:value={sceneWidth} options={SCENE_OPTIONS} />
    </BenchGroup>

    <BenchGroup title="Feedback">
      <button type="button" onclick={copySettings}>copy changed settings</button>
      {#if copied}<p class="reading">Copied as JSON. Paste it into the chat.</p>{/if}
    </BenchGroup>
  {/snippet}

  <section>
    <h2>The details sheet</h2>
    <div class="tabs" role="group" aria-label="What is behind the sheet">
      <button type="button" aria-pressed={tab === 'case'} onclick={() => (tab = 'case')}>the case</button>
      <button type="button" aria-pressed={tab === 'baskets'} onclick={() => (tab = 'baskets')}>the baskets</button>
    </div>
    <p>Tap a mochi to open its sheet. Tap another and the sheet swaps. Escape or × closes it.</p>
    <div class="scene" bind:clientWidth={sceneClientWidth} style:width={SCENE_WIDTHS[sceneWidth]}>
      {#if tab === 'case'}
        <ShopFront {track} bind:offset {windows} seenTo={shelvedCaseTop} {horizon} {reduceMotion} />
        <div class="case-holder">
          <DisplayCase
            bind:this={displayCase}
            bind:offset
            bind:roll
            {shelves}
            {track}
            visibleShelves={CASE.visibleShelves}
            shelfHeight={CASE.shelfHeight}
            {reduceMotion}
            mochi={{
              size: CASE.mochiSize,
              reduceMotion,
              idle: scheduler,
              floating: null,
              selectedId,
              onselect: open,
            }}
          />
        </div>
      {:else}
        <div class="wall">
          <BasketWall
            {baskets}
            layout={DEFAULT_WALL_LAYOUT}
            basketWidth={DEFAULT_BASKET_WIDTH}
            heap={DEFAULT_HEAP}
            smallestJolt={0.5}
            {reduceMotion}
            idle={null}
            {selectedId}
            onselect={open}
          />
        </div>
      {/if}
      <div class="wall-controls" style:height={`${WALL_CONTROLS_HEIGHT}px`}>wall controls</div>
      <DetailsSheet
        moment={shown}
        {fromBaskets}
        onclose={close}
        onjourney={seeOnJourney}
        {reduceMotion}
        placement={{ top, threadHeight, inset, maxHeight, radius }}
        swing={{ fallTilt, bumpSwing }}
      />
    </div>
    <p class="reading">
      {#if shown}Open: {shown.title} ({shown.date}).{:else}Closed.{/if}
    </p>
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

  .buttons,
  .tabs {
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

  button[aria-pressed='true'] {
    background: var(--color-kinako);
  }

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

  .case-holder {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
  }

  .wall {
    position: absolute;
    inset: 0;
  }

  /* A stand-in for the wall controls (component 7), which the sheet sits just under. */
  .wall-controls {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    display: grid;
    place-items: center;
    font-size: 11px;
    color: var(--color-ink-soft);
    pointer-events: none;
  }
</style>
