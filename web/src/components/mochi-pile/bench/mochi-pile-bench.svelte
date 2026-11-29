<script lang="ts">
  // The counter pile on its own (docs/component-workbench.md, component 2): every mochi on
  // the counter, piled where moments are close in time. The piling rules are sketch X's,
  // tuned against the demo life on a counter that scrolls (docs/sketches/x-shop-windows.html).
  import { tick } from 'svelte'
  import { prefersReducedMotion } from 'svelte/motion'
  import type { ScreenProps } from '../../../lib/screens.ts'
  import { createSeededRandom, hashSeed } from '../../../lib/seeded-random.ts'
  import { createTimeTrack, decimalYear, decimalYearOf } from '../../../lib/time-track.ts'
  import BenchGroup from '../../../workbench/controls/bench-group.svelte'
  import BenchLayout from '../../../workbench/controls/bench-layout.svelte'
  import RangeField from '../../../workbench/controls/range-field.svelte'
  import SelectField from '../../../workbench/controls/select-field.svelte'
  import { DEMO_MOMENTS, type DemoMoment } from '../../display-case/bench/demo-moments.ts'
  import MochiPile, { type PileMochi } from '../mochi-pile.svelte'
  import { DEFAULT_PILE, type PileSettings } from '../pile-spots.ts'

  // Screens are given the api and the route's params; the workbench needs neither.
  let _screen: Partial<ScreenProps> = $props()

  type MotionPreference = 'system' | 'full' | 'reduced'
  const MOTION_PREFERENCE_OPTIONS = [
    { value: 'system', label: 'as the system says' },
    { value: 'full', label: 'full motion' },
    { value: 'reduced', label: 'reduced motion' },
  ] as const satisfies readonly { value: MotionPreference; label: string }[]

  // Blank counter before the first year and after today, as in the display case.
  const LEAD_IN = 170
  const STILL_TO_COME = 360
  const DAYS_PER_YEAR = 365.25
  // A busier life than the demo: extra moments a few days either side of real ones.
  const BUSIER_LIFE_TIMES = 4
  const EXTRA_MOMENT_DAYS_AWAY = 6

  const DEFAULTS = {
    ...DEFAULT_PILE,
    count: DEMO_MOMENTS.length,
    yearWidth: 1800,
  }

  let count = $state(DEFAULTS.count)
  let yearWidth = $state(DEFAULTS.yearWidth)
  let stackWithinPx = $state(DEFAULTS.stackWithinPx)
  let stackMost = $state(DEFAULTS.stackMost)
  let stackOverlap = $state(DEFAULTS.stackOverlap)
  let leanPx = $state(DEFAULTS.leanPx)
  let nudgePx = $state(DEFAULTS.nudgePx)
  let mochiSize = $state(DEFAULTS.mochiSize)
  let motionPreference: MotionPreference = $state('system')
  let selectedId: string | null = $state(null)
  let copied = $state(false)
  let counterElement: HTMLElement | undefined = $state()

  const reduceMotion = $derived(
    motionPreference === 'system' ? prefersReducedMotion.current : motionPreference === 'reduced',
  )

  const firstYear = Math.floor(Math.min(...DEMO_MOMENTS.map((moment) => decimalYear(moment.date))))
  const today = decimalYearOf(new Date())
  const track = $derived(createTimeTrack({ firstYear, today, yearWidth, leadIn: LEAD_IN, stillToCome: STILL_TO_COME }))

  interface BenchMochi extends PileMochi {
    /** When the moment happened, as a decimal year. */
    year: number
    title: string
    date: string
  }

  const realMochi = DEMO_MOMENTS.map((moment) => toBenchMochi(moment, 0))
  // Round by round, so the first extras are spread across the whole life.
  const extraMochi = Array.from({ length: BUSIER_LIFE_TIMES - 1 }, (_round, round) =>
    DEMO_MOMENTS.map((moment) => extraNear(moment, round)),
  ).flat()
  const pileMoments = $derived(momentsFor(count))
  const pile: PileSettings = $derived({ mochiSize, stackWithinPx, stackMost, stackOverlap, leanPx, nudgePx })
  const selected = $derived(pileMoments.find((moment) => moment.id === selectedId))

  // How close in time the stack window is, at this year's width.
  const stackWithinDays = $derived((stackWithinPx / yearWidth) * DAYS_PER_YEAR)

  function toBenchMochi(moment: DemoMoment, daysAway: number): BenchMochi {
    return {
      id: moment.id,
      moods: moment.moods,
      label: `a mochi: ${moment.title}`,
      year: decimalYear(moment.date) + daysAway / DAYS_PER_YEAR,
      title: moment.title,
      date: moment.date,
    }
  }

  // An extra moment a few days from a real one, with its feelings, so busy weeks pile up.
  function extraNear(moment: DemoMoment, round: number): BenchMochi {
    const id = `${moment.id}-extra-${round}`
    const random = createSeededRandom(hashSeed(id))
    const daysAway = (random() * 2 - 1) * EXTRA_MOMENT_DAYS_AWAY
    const near = toBenchMochi(moment, daysAway)
    return { ...near, id, title: `${moment.title} (an extra, ${daysAway.toFixed(1)} days away)` }
  }

  // Fewer than the demo life: spread across all its years, so every stretch thins out alike.
  // More: the demo life plus extras.
  function momentsFor(wanted: number): BenchMochi[] {
    if (wanted >= realMochi.length) return [...realMochi, ...extraMochi.slice(0, wanted - realMochi.length)]
    const share = wanted / realMochi.length
    // Keep a moment each time the running share passes a whole number.
    return realMochi.filter((_moment, index) => Math.floor((index + 1) * share) > Math.floor(index * share))
  }

  // Open on today, where the case opens.
  function startAtToday(element: HTMLElement) {
    element.scrollLeft = element.scrollWidth
  }

  // Keep the date in the middle of the counter in place while the year's width changes.
  async function setYearWidth(width: number) {
    const element = counterElement
    const middleYear = element ? track.yearAt(element.scrollLeft + element.clientWidth / 2) : null
    yearWidth = width
    if (!element || middleYear === null) return
    await tick()
    element.scrollLeft = track.xOf(middleYear) - element.clientWidth / 2
  }

  async function copySettings() {
    const now = { count, yearWidth, ...pile }
    const changed = Object.fromEntries(
      Object.entries(now).filter(([name, value]) => DEFAULTS[name as keyof typeof DEFAULTS] !== value),
    )
    await navigator.clipboard.writeText(JSON.stringify(changed, null, 2))
    copied = true
  }
</script>

<BenchLayout title="Mochi pile">
  {#snippet controls()}
    <BenchGroup title="The pile">
      <RangeField
        label="how many moments"
        bind:value={count}
        min={10}
        max={DEMO_MOMENTS.length * BUSIER_LIFE_TIMES}
        step={10}
      />
      <p class="reading">
        {#if count > DEMO_MOMENTS.length}
          The demo life's {DEMO_MOMENTS.length} moments, plus {count - DEMO_MOMENTS.length} extras a few days from real
          ones.
        {:else}
          {count} of the demo life's {DEMO_MOMENTS.length} moments, spread across its years.
        {/if}
      </p>
      <RangeField label="how close in time" bind:value={stackWithinPx} min={0} max={120} unit="px" />
      <p class="reading">
        A mochi within {stackWithinPx}px of the one before piles on it: about {stackWithinDays.toFixed(1)} days at this
        year's width.
      </p>
      <RangeField label="how high they pile" bind:value={stackMost} min={1} max={9} />
      <RangeField label="each step rises" bind:value={stackOverlap} min={0.3} max={1} step={0.01} />
      <RangeField label="lean from the one below" bind:value={leanPx} min={0} max={30} unit="px" />
      <RangeField label="nudge past a full pile" bind:value={nudgePx} min={0} max={160} unit="px" />
      <RangeField label="mochi size" bind:value={mochiSize} min={24} max={64} unit="px" />
    </BenchGroup>

    <BenchGroup title="Time">
      <RangeField
        label="width of a year"
        bind:value={() => yearWidth, setYearWidth}
        min={600}
        max={3600}
        step={100}
        unit="px"
      />
      <SelectField label="motion" bind:value={motionPreference} options={MOTION_PREFERENCE_OPTIONS} />
    </BenchGroup>

    <BenchGroup title="Feedback">
      <button type="button" onclick={copySettings}>copy changed settings</button>
      {#if copied}<p class="reading">Copied as JSON. Paste it into the chat.</p>{/if}
    </BenchGroup>
  {/snippet}

  <section>
    <h2>The counter in "all" mode</h2>
    <p>
      Scroll the counter sideways, from today back to the first year: moments close in time pile up, the rest stand
      alone. Tap a mochi. The counter has the case's 150 px of room above it, so a pile taller than that is cut off
      there too.
    </p>
    <div class="counter" bind:this={counterElement} {@attach startAtToday}>
      <div class="strip" style:width={`${track.width}px`}>
        <MochiPile
          moments={pileMoments}
          xOf={(moment) => track.xOf(moment.year)}
          {pile}
          {reduceMotion}
          {selectedId}
          onselect={(id) => (selectedId = id)}
        />
      </div>
    </div>
    <p class="reading">
      {pileMoments.length} moments on the counter.
      {#if selected}Tapped: {selected.title} ({selected.date}).{/if}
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

  button {
    padding: 4px 10px;
    border: 1px solid var(--color-line);
    border-radius: var(--radius-pill);
    background: var(--color-surface);
    cursor: pointer;
  }

  /* The mochi's feet rest halfway back on the counter's top, above its front edge. */
  .counter {
    --counter-top: var(--color-kinako);
    --counter-front: color-mix(in oklch, var(--color-kinako), var(--color-ink) 25%);
    --counter-top-depth: 12px;
    --counter-front-height: 18px;
    --counter-room: 150px;
    overflow: auto hidden;
    overscroll-behavior-x: contain;
    padding-bottom: calc(var(--counter-front-height) + var(--counter-top-depth) / 2);
    border-radius: var(--radius-card);
    background: linear-gradient(
      to bottom,
      transparent calc(100% - var(--counter-front-height) - var(--counter-top-depth)),
      var(--counter-top) 0 calc(100% - var(--counter-front-height)),
      var(--counter-front) 0
    );
  }

  .strip {
    position: relative;
    height: var(--counter-room);
  }
</style>
