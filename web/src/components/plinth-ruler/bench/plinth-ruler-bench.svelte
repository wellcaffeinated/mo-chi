<script lang="ts">
  // The year ruler in the case's plinth on its own (docs/component-workbench.md, component 6),
  // in the display case filled with the demo life, so dragging it moves the real case.
  import { prefersReducedMotion } from 'svelte/motion'
  import { groupMoments } from '../../../lib/groups.ts'
  import { moodColour, NO_VALENCE_COLOUR } from '../../../lib/mood-colours.ts'
  import type { ScreenProps } from '../../../lib/screens.ts'
  import { seasonLine } from '../../../lib/seasons.ts'
  import { createTimeTrack, decimalYear, decimalYearOf } from '../../../lib/time-track.ts'
  import BenchGroup from '../../../workbench/controls/bench-group.svelte'
  import BenchLayout from '../../../workbench/controls/bench-layout.svelte'
  import RangeField from '../../../workbench/controls/range-field.svelte'
  import SelectField from '../../../workbench/controls/select-field.svelte'
  import ToggleField from '../../../workbench/controls/toggle-field.svelte'
  import { DEMO_MOMENTS, type DemoMoment } from '../../display-case/bench/demo-moments.ts'
  import type { CaseShelfData } from '../../display-case/case-shelf.svelte'
  import DisplayCase from '../../display-case/display-case.svelte'
  import { placeAlongShelf } from '../../display-case/shelf-spots.ts'
  import PlinthRuler, { DEFAULT_RULER_LOOK, type RulerMochi } from '../plinth-ruler.svelte'

  // Screens are given the api and the route's params; the workbench needs neither.
  let _screen: Partial<ScreenProps> = $props()

  // Stand-ins for the cornice's highlight controls (component 5).
  type Highlight = 'none' | 'person' | 'tag' | 'sad' | 'happy' | 'nothing-matches'
  const HIGHLIGHT_OPTIONS = [
    { value: 'none', label: 'nothing' },
    { value: 'person', label: 'Sam Rivera' },
    { value: 'tag', label: '#family' },
    { value: 'sad', label: 'sad days (valence below 0)' },
    { value: 'happy', label: 'happy days (valence 3 or more)' },
    { value: 'nothing-matches', label: 'something with no matches' },
  ] as const satisfies readonly { value: Highlight; label: string }[]
  const HIGHLIGHT_MATCHES = {
    none: () => false,
    person: (moment: DemoMoment) => moment.people.includes('Sam Rivera'),
    tag: (moment: DemoMoment) => moment.tags.includes('family'),
    sad: (moment: DemoMoment) => moment.moods.some((mood) => mood.valence !== null && mood.valence < 0),
    happy: (moment: DemoMoment) => moment.moods.some((mood) => mood.valence !== null && mood.valence >= 3),
    'nothing-matches': () => false,
  } as const satisfies Record<Highlight, (moment: DemoMoment) => boolean>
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
  const CASE = { yearWidth: 1800, visibleShelves: 4, shelfHeight: 70, mochiSize: 38 }
  const LEAD_IN = 170
  const STILL_TO_COME = 360
  const TODAY_FROM_LEFT = 160
  const NUDGE = { within: 26, by: 24 }
  const STEP_GLIDE_MS = 700

  const today = decimalYearOf(new Date())
  const demoFirstYear = Math.floor(Math.min(...DEMO_MOMENTS.map((moment) => decimalYear(moment.date))))
  const demoYears = Math.floor(today) - demoFirstYear + 1

  const DEFAULTS = {
    years: demoYears,
    minLabelGap: DEFAULT_RULER_LOOK.minLabelGap,
    padding: DEFAULT_RULER_LOOK.padding,
    minFrameWidth: DEFAULT_RULER_LOOK.minFrameWidth,
    showDots: DEFAULT_RULER_LOOK.showDots,
    colourDots: DEFAULT_RULER_LOOK.colourDots,
  }

  let years = $state(DEFAULTS.years)
  let minLabelGap = $state(DEFAULTS.minLabelGap)
  let padding = $state(DEFAULTS.padding)
  let minFrameWidth = $state(DEFAULTS.minFrameWidth)
  let showDots = $state(DEFAULTS.showDots)
  let colourDots = $state(DEFAULTS.colourDots)
  let highlight: Highlight = $state('none')
  let sceneWidth: SceneWidth = $state('phone')
  let motionPreference: MotionPreference = $state('system')
  let lastStep = $state('')
  let copied = $state(false)

  const reduceMotion = $derived(motionPreference === 'system' ? prefersReducedMotion.current : motionPreference === 'reduced')
  // Fewer years: the demo life cut to its last few, as if the journal were newer.
  const firstYear = $derived(Math.floor(today) - years + 1)
  const moments = $derived(DEMO_MOMENTS.filter((moment) => decimalYear(moment.date) >= firstYear))
  const momentById = $derived(new Map(moments.map((moment) => [moment.id, moment])))
  const track = $derived(createTimeTrack({ firstYear, today, yearWidth: CASE.yearWidth, leadIn: LEAD_IN, stillToCome: STILL_TO_COME }))

  const shelves: CaseShelfData[] = $derived(
    groupMoments('tags', moments).map((group) => ({
      key: group.key,
      label: group.label,
      count: group.moments.length,
      isNone: group.isNone,
      spots: placeAlongShelf(
        group.moments.map((moment) => ({ id: moment.id, moods: moment.moods, label: `a mochi: ${moment.title}` })),
        {
          xOf: (item) => track.xOf(decimalYear(momentById.get(item.id)?.date ?? '2000')),
          nudgeWithin: NUDGE.within,
          nudgeBy: NUDGE.by,
        },
      ),
    })),
  )
  const rulerMochi: RulerMochi[] = $derived(
    moments.map((moment) => ({
      id: moment.id,
      year: decimalYear(moment.date),
      // A mochi's colour is its feeling: its first mood.
      colour: moment.moods[0] ? moodColour(moment.moods[0]) : NO_VALENCE_COLOUR,
    })),
  )
  const matches = $derived(
    highlight === 'none' ? null : new Set(moments.filter(HIGHLIGHT_MATCHES[highlight]).map((moment) => moment.id)),
  )

  let offset = $state(0)
  let roll = $state(0)
  let displayCase: ReturnType<typeof DisplayCase> | undefined = $state()
  let sceneClientWidth = $state(390)
  const middleYear = $derived(Math.min(today, Math.max(firstYear, track.yearAt(offset + sceneClientWidth / 2))))

  // Start at today, as the journey does, and again whenever the years change.
  $effect(() => {
    offset = Math.max(0, track.todayX - TODAY_FROM_LEFT)
  })

  function rollToMochi(id: string) {
    const shelf = shelves.findIndex((candidate) => candidate.spots.some((spot) => spot.item.id === id))
    if (shelf >= 0 && !isShelfInView(shelf)) displayCase?.rollToShelf(shelf)
    const moment = momentById.get(id)
    lastStep = moment ? `${moment.title} (${moment.date})` : ''
  }

  function isShelfInView(shelf: number) {
    const top = Math.round(roll)
    return shelf >= top && shelf < top + CASE.visibleShelves
  }

  async function copySettings() {
    const now = { years, minLabelGap, padding, minFrameWidth, showDots, colourDots }
    const changed = Object.fromEntries(
      Object.entries(now).filter(([name, value]) => DEFAULTS[name as keyof typeof DEFAULTS] !== value),
    )
    await navigator.clipboard.writeText(JSON.stringify(changed, null, 2))
    copied = true
  }
</script>

<svelte:head>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@500;700&display=swap" />
</svelte:head>

<BenchLayout title="Plinth ruler">
  {#snippet controls()}
    <BenchGroup title="Years">
      <RangeField label="years of moments" bind:value={years} min={1} max={demoYears + 20} />
      <p class="reading">Fewer: the demo life cut to its last few years. More: empty years before it, as for an older journal.</p>
    </BenchGroup>

    <BenchGroup title="The ruler">
      <RangeField label="labels at least this far apart" bind:value={minLabelGap} min={14} max={120} unit="px" />
      <RangeField label="room at each end" bind:value={padding} min={0} max={40} unit="px" />
      <RangeField label="narrowest frame" bind:value={minFrameWidth} min={2} max={30} unit="px" />
      <ToggleField label="a dot for every mochi" bind:checked={showDots} />
      <ToggleField label="dots in their feeling's colour" bind:checked={colourDots} />
      <p class="reading">Drag along the ruler to jump through the years. Click it, then: ← → a month, Page Up and Down a year, Home and End the first year and today.</p>
    </BenchGroup>

    <BenchGroup title="Highlight">
      <SelectField label="highlight" bind:value={highlight} options={HIGHLIGHT_OPTIONS} />
      <p class="reading">A stand-in for the cornice controls (component 5). While something is highlighted the ruler shows only the matches, and ‹ › step to the one before or after the middle, rolling its shelf into view.</p>
      {#if matches}<p class="reading">{matches.size} match{matches.size === 1 ? '' : 'es'}.</p>{/if}
      {#if lastStep}<p class="reading">Stepped to: {lastStep}</p>{/if}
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
    <h2>The ruler in the plinth</h2>
    <p>Middle of the screen: {seasonLine(middleYear)}.</p>
    <div class="scene" bind:clientWidth={sceneClientWidth} style:width={SCENE_WIDTHS[sceneWidth]}>
      <div class="outside"></div>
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
          mochi={{ size: CASE.mochiSize, reduceMotion, idle: null, floating: matches, selectedId: null }}
        >
          {#snippet plinth()}
            <PlinthRuler
              {track}
              bind:offset
              viewWidth={sceneClientWidth}
              mochi={rulerMochi}
              {matches}
              look={{ minLabelGap, padding, minFrameWidth, showDots, colourDots }}
              glideTo={(target) => displayCase?.glideTo(target, STEP_GLIDE_MS)}
              onstep={rollToMochi}
            />
          {/snippet}
        </DisplayCase>
      </div>
    </div>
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

  /* A stand-in for the shop: a plain sky and wall above, the case flush with the bottom. */
  .scene {
    --scene-height: 640px;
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
</style>
