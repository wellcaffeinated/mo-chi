<script lang="ts">
  // The display case and its shelves on their own (docs/component-workbench.md, component 4),
  // filled with the demo life, with every setting within reach.
  import type { ScreenProps } from '../../../lib/screens.ts'
  import BenchGroup from '../../../workbench/controls/bench-group.svelte'
  import BenchLayout from '../../../workbench/controls/bench-layout.svelte'
  import ColourField from '../../../workbench/controls/colour-field.svelte'
  import RangeField from '../../../workbench/controls/range-field.svelte'
  import SelectField from '../../../workbench/controls/select-field.svelte'
  import ToggleField from '../../../workbench/controls/toggle-field.svelte'
  import { prefersReducedMotion } from 'svelte/motion'
  import { type GroupKind, groupMoments } from '../../../lib/groups.ts'
  import { createIdleScheduler } from '../../../lib/idle-scheduler.ts'
  import { createTimeTrack, decimalYear, decimalYearOf } from '../../../lib/time-track.ts'
  import Mochi from '../../mochi/mochi.svelte'
  import type { CaseShelfData } from '../case-shelf.svelte'
  import DisplayCase, { DEFAULT_SNAP } from '../display-case.svelte'
  import { maxRoll } from '../shelf-roll.ts'
  import { placeAlongShelf } from '../shelf-spots.ts'
  import { DEMO_MOMENTS, type DemoMoment } from './demo-moments.ts'
  import CorniceHighlight from '../../cornice-highlight/cornice-highlight.svelte'
  import { type Highlight, highlightMatches } from '../../cornice-highlight/highlight.ts'
  import PlinthRuler, { type RulerMochi } from '../../plinth-ruler/plinth-ruler.svelte'
  import { moodColour, NO_VALENCE_COLOUR } from '../../../lib/mood-colours.ts'

  // Screens are given the api and the route's params; the workbench needs neither.
  let _screen: Partial<ScreenProps> = $props()

  type Grouping = 'all' | GroupKind
  const GROUPING_OPTIONS = [
    { value: 'all', label: 'all (case lowered)' },
    { value: 'tags', label: 'tags' },
    { value: 'people', label: 'people' },
    { value: 'places', label: 'places' },
  ] as const satisfies readonly { value: Grouping; label: string }[]
  // The case's finish: its body and its metal fittings, as overrides of the design tokens.
  type Finish = 'ivory-steel' | 'ivory-gold' | 'lacquer-gold' | 'lacquer-steel'
  const FINISH_OPTIONS = [
    { value: 'ivory-steel', label: 'ivory and steel' },
    { value: 'ivory-gold', label: 'ivory and gold' },
    { value: 'lacquer-gold', label: 'black lacquer and gold (the sketch)' },
    { value: 'lacquer-steel', label: 'black lacquer and steel' },
  ] as const satisfies readonly { value: Finish; label: string }[]
  const IVORY = {
    '--case-body': 'var(--ivory)',
    '--case-body-light': 'var(--ivory-light)',
    '--case-ink': 'var(--ivory-ink)',
    '--case-pattern': '#fdaaca',
    '--case-pattern-strength': '40%',
  }
  const LACQUER = {
    '--case-body': 'var(--lacquer)',
    '--case-body-light': 'var(--lacquer-light)',
    '--case-ink': 'var(--gold-ink)',
    '--case-pattern': 'var(--gold)',
    '--case-pattern-strength': '20%',
  }
  const STEEL = { '--metal': 'var(--steel)', '--metal-light': 'var(--steel-light)', '--metal-dark': 'var(--steel-dark)' }
  const GOLD = {
    '--metal': 'var(--gold)',
    '--metal-light': 'var(--gold-light)',
    '--metal-dark': 'var(--gold-dark)',
    '--case-trim': 'var(--gold)',
    '--case-trim-dark': 'var(--gold-dark)',
  }
  const FINISHES = {
    'ivory-steel': { ...IVORY, ...STEEL },
    'ivory-gold': { ...IVORY, ...GOLD },
    'lacquer-gold': { ...LACQUER, ...GOLD },
    'lacquer-steel': { ...LACQUER, ...STEEL },
  } as const satisfies Record<Finish, Record<string, string>>
  type SceneWidth = 'phone' | 'small-phone' | 'wide'
  const SCENE_OPTIONS = [
    { value: 'phone', label: 'phone (390 px)' },
    { value: 'small-phone', label: 'small phone (320 px)' },
    { value: 'wide', label: 'as wide as the page' },
  ] as const satisfies readonly { value: SceneWidth; label: string }[]
  const SCENE_WIDTHS = { phone: '390px', 'small-phone': '320px', wide: '100%' } as const satisfies Record<SceneWidth, string>
  type MotionPreference = 'system' | 'full' | 'reduced'
  const MOTION_PREFERENCE_OPTIONS = [
    { value: 'system', label: 'as the system says' },
    { value: 'full', label: 'full motion' },
    { value: 'reduced', label: 'reduced motion' },
  ] as const satisfies readonly { value: MotionPreference; label: string }[]
  const LONG_NAME_TAIL = ' and the long walk home along the water afterwards'
  const LEAD_IN = 170
  const STILL_TO_COME = 360
  // Today starts this far from the left of the screen, so the curtain shows beside it.
  const TODAY_FROM_LEFT = 160
  const NUDGE = { within: 26, by: 24 }
  const COUNTER_MOCHI_SIZE = 42
  const MILLISECONDS_PER_SECOND = 1000

  const DEFAULTS = {
    grouping: 'tags' as Grouping,
    shelfCount: 99,
    includeNone: true,
    longNames: false,
    visibleShelves: 4,
    shelfHeight: 70,
    mochiSize: 38,
    // A month (between two shelf supports) holds three mochi comfortably (Jasper, 2026-11-28).
    yearWidth: 1800,
    snapEnabled: DEFAULT_SNAP.enabled,
    flick: DEFAULT_SNAP.flick,
    snapMs: DEFAULT_SNAP.durationMs,
    perspective: 560,
    pulleyDepth: 100,
    idleSeconds: 1.5,
    randomIdle: true,
    wakeAtMiddle: true,
    // Mochi on the case are small, so their glances look further than the mochi's own
    // default, or they are hard to notice. How often: Jasper's choice, 2026-11-28.
    glanceSeconds: 7,
    glanceAmount: 2.5,
    curtain: '#c7ebe8',
  }

  let grouping = $state(DEFAULTS.grouping)
  let shelfCount = $state(DEFAULTS.shelfCount)
  let includeNone = $state(DEFAULTS.includeNone)
  let longNames = $state(DEFAULTS.longNames)
  let visibleShelves = $state(DEFAULTS.visibleShelves)
  let shelfHeight = $state(DEFAULTS.shelfHeight)
  let mochiSize = $state(DEFAULTS.mochiSize)
  let yearWidth = $state(DEFAULTS.yearWidth)
  let snapEnabled = $state(DEFAULTS.snapEnabled)
  let flick = $state(DEFAULTS.flick)
  let snapMs = $state(DEFAULTS.snapMs)
  let perspective = $state(DEFAULTS.perspective)
  let pulleyDepth = $state(DEFAULTS.pulleyDepth)
  let idleSeconds = $state(DEFAULTS.idleSeconds)
  let randomIdle = $state(DEFAULTS.randomIdle)
  let wakeAtMiddle = $state(DEFAULTS.wakeAtMiddle)
  let glanceSeconds = $state(DEFAULTS.glanceSeconds)
  let glanceAmount = $state(DEFAULTS.glanceAmount)
  let curtain = $state(DEFAULTS.curtain)
  const glanceTuning = $derived({
    'glance-left': { speed: 1, amount: glanceAmount },
    'glance-right': { speed: 1, amount: glanceAmount },
  })
  let highlight: Highlight = $state({ kind: 'moods', key: null })
  let sceneWidth: SceneWidth = $state('phone')
  let finish: Finish = $state('ivory-steel')
  const finishStyle = $derived(
    Object.entries(FINISHES[finish])
      .map(([variable, value]) => `${variable}: ${value}`)
      .join('; '),
  )
  let motionPreference: MotionPreference = $state('system')
  let selectedId: string | null = $state(null)
  let copied = $state(false)

  const reduceMotion = $derived(motionPreference === 'system' ? prefersReducedMotion.current : motionPreference === 'reduced')
  const firstYear = Math.floor(Math.min(...DEMO_MOMENTS.map((moment) => decimalYear(moment.date))))
  const today = decimalYearOf(new Date())
  const track = $derived(createTimeTrack({ firstYear, today, yearWidth, leadIn: LEAD_IN, stillToCome: STILL_TO_COME }))
  const momentById = new Map(DEMO_MOMENTS.map((moment) => [moment.id, moment]))

  const groups = $derived(grouping === 'all' ? [] : groupMoments(grouping, DEMO_MOMENTS))
  const namedGroupCount = $derived(groups.filter((group) => !group.isNone).length)
  const shelves: CaseShelfData[] = $derived.by(() => {
    const named = groups.filter((group) => !group.isNone).slice(0, shelfCount)
    const none = includeNone ? groups.filter((group) => group.isNone) : []
    return [...named, ...none].map((group) => ({
      key: group.key,
      label: longNames ? `${group.label}${LONG_NAME_TAIL}` : group.label,
      count: group.moments.length,
      isNone: group.isNone,
      spots: placeAlongShelf(group.moments.map(toCaseMochi), {
        xOf: (item) => track.xOf(decimalYear(momentById.get(item.id)?.date ?? '2000')),
        nudgeWithin: NUDGE.within,
        nudgeBy: NUDGE.by,
      }),
    }))
  })
  const counterSpots = $derived(
    grouping === 'all'
      ? placeAlongShelf(DEMO_MOMENTS.map(toCaseMochi), {
          xOf: (item) => track.xOf(decimalYear(momentById.get(item.id)?.date ?? '2000')),
          nudgeWithin: NUDGE.within,
          nudgeBy: NUDGE.by,
        })
      : [],
  )
  const floating = $derived(highlightMatches(highlight, DEMO_MOMENTS))
  const rulerMochi: RulerMochi[] = DEMO_MOMENTS.map((moment) => ({
    id: moment.id,
    year: decimalYear(moment.date),
    colour: moment.moods[0] ? moodColour(moment.moods[0]) : NO_VALENCE_COLOUR,
  }))

  // One scheduler for the case, as there will be one for the whole shop.
  const scheduler = $derived(
    createIdleScheduler({ meanIntervalMs: idleSeconds * MILLISECONDS_PER_SECOND, random: Math.random }),
  )
  $effect(() => scheduler.stop)

  let offset = $state(0)
  let roll = $state(0)
  let displayCase: ReturnType<typeof DisplayCase> | undefined = $state()
  let sceneElement: HTMLElement | undefined = $state()
  let sceneClientWidth = $state(390)
  const middleYear = $derived(track.yearAt(offset + sceneClientWidth / 2))
  const selected = $derived(selectedId ? momentById.get(selectedId) : undefined)
  const furthestRoll = $derived(maxRoll(shelves.length, { visibleShelves, shelfHeight, depth: pulleyDepth }))
  const maxOffset = $derived(Math.max(0, track.width - sceneClientWidth))

  // Start at today, as the journey does.
  let placed = false
  $effect(() => {
    if (placed || !sceneElement) return
    placed = true
    offset = Math.max(0, track.todayX - TODAY_FROM_LEFT)
  })

  const RULER_GLIDE_MS = 700

  function rollToMochi(id: string) {
    const shelf = shelves.findIndex((candidate) => candidate.spots.some((spot) => spot.item.id === id))
    const top = Math.round(roll)
    const inView = shelf >= top && shelf < top + visibleShelves
    if (shelf >= 0 && !inView) displayCase?.rollToShelf(shelf)
  }

  function toCaseMochi(moment: DemoMoment) {
    return { id: moment.id, moods: moment.moods, label: `a mochi: ${moment.title}` }
  }

  function describeYear(year: number) {
    const whole = Math.floor(year)
    const month = Math.floor((year - whole) * 12) + 1
    return `${whole}, month ${month}`
  }

  async function copySettings() {
    const now = {
      grouping,
      shelfCount,
      includeNone,
      longNames,
      visibleShelves,
      shelfHeight,
      mochiSize,
      yearWidth,
      snapEnabled,
      flick,
      snapMs,
      perspective,
      pulleyDepth,
      idleSeconds,
      randomIdle,
      wakeAtMiddle,
      glanceSeconds,
      glanceAmount,
      curtain,
    }
    const changed = Object.fromEntries(
      Object.entries(now).filter(([name, value]) => DEFAULTS[name as keyof typeof DEFAULTS] !== value),
    )
    await navigator.clipboard.writeText(JSON.stringify(changed, null, 2))
    copied = true
  }
</script>

<svelte:head>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@500;700&family=Yomogi&display=swap" />
</svelte:head>

<BenchLayout title="Display case and shelves">
  {#snippet controls()}
    <BenchGroup title="Shelves">
      <SelectField label="group by" bind:value={grouping} options={GROUPING_OPTIONS} />
      <RangeField label="named shelves" bind:value={shelfCount} min={0} max={Math.max(1, namedGroupCount)} disabled={grouping === 'all'} />
      <ToggleField label="the none group, last" bind:checked={includeNone} />
      <ToggleField label="long group names" bind:checked={longNames} />
      <RangeField label="shelves in the glass" bind:value={visibleShelves} min={1} max={5} />
      <RangeField label="shelf height" bind:value={shelfHeight} min={50} max={130} unit="px" />
      <RangeField label="mochi size" bind:value={mochiSize} min={20} max={60} unit="px" />
      <RangeField label="how far back round the pulley" bind:value={pulleyDepth} min={0} max={400} step={10} unit="px" />
      <RangeField label="perspective (smaller: deeper)" bind:value={perspective} min={200} max={2000} step={20} unit="px" />
    </BenchGroup>

    <BenchGroup title="The roll">
      <RangeField label="roll (shelves)" bind:value={roll} min={0} max={Math.max(0.01, furthestRoll)} step={0.01} />
      <p class="reading">Drag this to stop a shelf anywhere, halfway round a pulley included. With snapping off, the shelves also stay where a drag lets go.</p>
      <ToggleField label="snap to whole shelves" bind:checked={snapEnabled} />
      <RangeField label="flick carries (shelves per px/ms)" bind:value={flick} min={0} max={12} step={0.5} disabled={!snapEnabled} />
      <RangeField label="snap time" bind:value={snapMs} min={0} max={900} step={10} unit="ms" />
    </BenchGroup>

    <BenchGroup title="Time">
      <RangeField label="position" bind:value={() => Math.round(offset), (value) => (offset = value)} min={0} max={Math.round(maxOffset)} unit="px" />
      <p class="reading">Middle of the screen: {describeYear(middleYear)}</p>
      <RangeField label="width of a year" bind:value={yearWidth} min={300} max={1800} step={50} unit="px" />
      <div class="buttons">
        <button type="button" onclick={() => displayCase?.glideTo(0)}>to the first year</button>
        <button type="button" onclick={() => displayCase?.glideTo(track.todayX - TODAY_FROM_LEFT)}>to today</button>
        <button type="button" onclick={() => displayCase?.glideTo(track.width)}>to the end</button>
      </div>
    </BenchGroup>

    <BenchGroup title="Mochi">
      <p class="reading">Highlight in the case's cornice to see floating mochi on shelves going round the pulley.</p>
      <ToggleField label="idle motions at random times" bind:checked={randomIdle} />
      <RangeField label="one mochi every" bind:value={idleSeconds} min={0.3} max={10} step={0.1} unit="s" disabled={!randomIdle} />
      <ToggleField label="idle motion on passing the middle" bind:checked={wakeAtMiddle} />
      <RangeField label="happy mochi glance about every (0: never)" bind:value={glanceSeconds} min={0} max={15} step={0.5} unit="s" />
      <RangeField label="how far a glance looks" bind:value={glanceAmount} min={0.5} max={4} step={0.1} unit="×" />
      <p class="reading">Only mildly happy mochi (valence 1 to 3) with open eyes glance; a happy neighbour on the same shelf glances back.</p>
      <SelectField label="motion" bind:value={motionPreference} options={MOTION_PREFERENCE_OPTIONS} />
    </BenchGroup>

    <BenchGroup title="Scene">
      <SelectField label="width" bind:value={sceneWidth} options={SCENE_OPTIONS} />
      <SelectField label="case finish" bind:value={finish} options={FINISH_OPTIONS} />
      <ColourField label="curtain" bind:value={curtain} />
    </BenchGroup>

    <BenchGroup title="Feedback">
      <button type="button" onclick={copySettings}>copy changed settings</button>
      {#if copied}<p class="reading">Copied as JSON. Paste it into the chat.</p>{/if}
    </BenchGroup>
  {/snippet}

  <section>
    <h2>The case</h2>
    <p>
      Drag sideways (or scroll) to move through time. Drag up and down on the glass (or scroll
      over it) to roll the shelves. Click the glass, then use the arrow keys. Tap a mochi.
    </p>
    <div class="scene" bind:this={sceneElement} bind:clientWidth={sceneClientWidth} style:width={SCENE_WIDTHS[sceneWidth]}>
      <div class="outside"></div>
      <div
        class="case-holder"
        style={finishStyle}
        style:--case-perspective={`${perspective}px`}
        style:--curtain={curtain}
      >
        <DisplayCase
          bind:this={displayCase}
          bind:offset
          bind:roll
          {shelves}
          {track}
          lowered={grouping === 'all'}
          {visibleShelves}
          {shelfHeight}
          {pulleyDepth}
          snap={{ enabled: snapEnabled, flick, durationMs: snapMs }}
          {wakeAtMiddle}
          {reduceMotion}
          mochi={{
            size: mochiSize,
            reduceMotion,
            idle: randomIdle ? scheduler : null,
            floating,
            selectedId,
            onselect: (id) => (selectedId = id),
            glanceSeconds,
            tuning: glanceTuning,
          }}
        >
          {#snippet cornice()}
            <CorniceHighlight moments={DEMO_MOMENTS} shelvesBy={grouping} bind:highlight {reduceMotion} />
          {/snippet}
          {#snippet plinth()}
            <PlinthRuler
              {track}
              bind:offset
              viewWidth={sceneClientWidth}
              mochi={rulerMochi}
              matches={floating}
              glideTo={(target) => displayCase?.glideTo(target, RULER_GLIDE_MS)}
              onstep={rollToMochi}
              {reduceMotion}
            />
          {/snippet}
          {#snippet counter()}
            {#each counterSpots as spot (spot.item.id)}
              <div class="counter-spot" style:left={`${spot.x}px`}>
                <Mochi
                  moods={spot.item.moods}
                  seed={spot.item.id}
                  size={COUNTER_MOCHI_SIZE}
                  {reduceMotion}
                  pose={spot.item.id === selectedId ? 'selected' : floating === null ? 'resting' : floating.has(spot.item.id) ? 'floating' : 'dimmed'}
                  onselect={() => (selectedId = spot.item.id)}
                />
              </div>
            {/each}
          {/snippet}
        </DisplayCase>
      </div>
    </div>
    <p class="reading">
      Roll {roll.toFixed(2)} of {furthestRoll}, {shelves.length} shelves.
      {#if selected}Tapped: {selected.title} ({selected.date}).{/if}
    </p>
    {#if grouping === 'all'}
      <p class="reading">In "all" mode the counter mochi are a plain row for now; piling is component 2.</p>
    {/if}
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

  /* A stand-in for the shop: a plain sky and wall above, the case flush with the bottom. */
  .scene {
    --scene-height: 720px;
    position: relative;
    max-width: 100%;
    height: var(--scene-height);
    margin: 0 auto;
    overflow: hidden;
    border-radius: 28px;
    background: linear-gradient(#b9c6d6, #eef1f4 70%);
    box-shadow: 0 0 0 8px var(--color-ink), var(--shadow-soft);
  }

  .outside {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 55%;
    background: linear-gradient(#c7d0da, #dfe3d6);
  }

  .case-holder {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
  }

  .counter-spot {
    position: absolute;
    bottom: 0;
    translate: -50% 0;
  }
</style>
