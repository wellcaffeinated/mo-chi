<script lang="ts">
  // The cornice's highlight controls on their own (docs/component-workbench.md, component 5),
  // in the display case with the demo life and the ruler, so a pick floats the real mochi.
  import { prefersReducedMotion } from 'svelte/motion'
  import { type GroupKind, groupMoments } from '../../../lib/groups.ts'
  import { moodColour, NO_VALENCE_COLOUR, valenceColour } from '../../../lib/mood-colours.ts'
  import type { ScreenProps } from '../../../lib/screens.ts'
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
  import Mochi from '../../mochi/mochi.svelte'
  import PlinthRuler, { type RulerMochi } from '../../plinth-ruler/plinth-ruler.svelte'
  import CorniceHighlight from '../cornice-highlight.svelte'
  import { type Highlight, highlightMatches } from '../highlight.ts'

  // Screens are given the api and the route's params; the workbench needs neither.
  let _screen: Partial<ScreenProps> = $props()

  type Grouping = 'all' | Exclude<GroupKind, 'moods'>
  const GROUPING_OPTIONS = [
    { value: 'tags', label: 'tags' },
    { value: 'people', label: 'people' },
    { value: 'places', label: 'places' },
    { value: 'all', label: 'all (case lowered)' },
  ] as const satisfies readonly { value: Grouping; label: string }[]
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
  const LONG_NAME_TAIL = ' from the long summer by the lake'
  const CASE = { yearWidth: 1800, visibleShelves: 4, shelfHeight: 70, mochiSize: 38 }
  const COUNTER_MOCHI_SIZE = 42
  const LEAD_IN = 170
  const STILL_TO_COME = 360
  const TODAY_FROM_LEFT = 160
  const NUDGE = { within: 26, by: 24 }
  const STEP_GLIDE_MS = 700

  const today = decimalYearOf(new Date())
  const demoFirstYear = Math.floor(Math.min(...DEMO_MOMENTS.map((moment) => decimalYear(moment.date))))
  const demoYears = Math.floor(today) - demoFirstYear + 1
  // A mood's colour from its valence, for the swatches on the mood plaques.
  const VALENCE_OF_MOOD = new Map(DEMO_MOMENTS.flatMap((moment) => moment.moods.map((mood) => [mood.name, mood.valence] as const)))

  const DEFAULTS = { grouping: 'tags' as Grouping, years: demoYears, longNames: false, swatches: true }

  let grouping: Grouping = $state(DEFAULTS.grouping)
  let years = $state(DEFAULTS.years)
  let longNames = $state(DEFAULTS.longNames)
  let swatches = $state(DEFAULTS.swatches)
  let highlight: Highlight = $state({ kind: 'moods', key: null })
  let sceneWidth: SceneWidth = $state('phone')
  let motionPreference: MotionPreference = $state('system')
  let selectedId: string | null = $state(null)
  let copied = $state(false)

  const reduceMotion = $derived(motionPreference === 'system' ? prefersReducedMotion.current : motionPreference === 'reduced')
  // Fewer years: a newer journal, with fewer values to pick from.
  const firstYear = $derived(Math.floor(today) - years + 1)
  const moments: DemoMoment[] = $derived(
    DEMO_MOMENTS.filter((moment) => decimalYear(moment.date) >= firstYear).map((moment) => (longNames ? withLongNames(moment) : moment)),
  )
  const momentById = $derived(new Map(moments.map((moment) => [moment.id, moment])))
  const track = $derived(createTimeTrack({ firstYear, today, yearWidth: CASE.yearWidth, leadIn: LEAD_IN, stillToCome: STILL_TO_COME }))
  const xOfMochi = (item: { id: string }) => track.xOf(decimalYear(momentById.get(item.id)?.date ?? '2000'))
  const toCaseMochi = (moment: DemoMoment) => ({ id: moment.id, moods: moment.moods, label: `a mochi: ${moment.title}` })

  const shelves: CaseShelfData[] = $derived(
    grouping === 'all'
      ? []
      : groupMoments(grouping, moments).map((group) => ({
          key: group.key,
          label: group.label,
          count: group.moments.length,
          isNone: group.isNone,
          spots: placeAlongShelf(group.moments.map(toCaseMochi), { xOf: xOfMochi, nudgeWithin: NUDGE.within, nudgeBy: NUDGE.by }),
        })),
  )
  const counterSpots = $derived(
    grouping === 'all' ? placeAlongShelf(moments.map(toCaseMochi), { xOf: xOfMochi, nudgeWithin: NUDGE.within, nudgeBy: NUDGE.by }) : [],
  )
  const matches = $derived(highlightMatches(highlight, moments))
  const rulerMochi: RulerMochi[] = $derived(
    moments.map((moment) => ({
      id: moment.id,
      year: decimalYear(moment.date),
      colour: moment.moods[0] ? moodColour(moment.moods[0]) : NO_VALENCE_COLOUR,
    })),
  )

  let offset = $state(0)
  let roll = $state(0)
  let displayCase: ReturnType<typeof DisplayCase> | undefined = $state()
  let sceneClientWidth = $state(390)

  // Start at today, as the journey does, and again whenever the years change.
  $effect(() => {
    offset = Math.max(0, track.todayX - TODAY_FROM_LEFT)
  })

  function withLongNames(moment: DemoMoment): DemoMoment {
    const longer = (name: string) => `${name}${LONG_NAME_TAIL}`
    return {
      ...moment,
      moods: moment.moods.map((mood) => ({ ...mood, name: longer(mood.name) })),
      tags: moment.tags.map(longer),
      people: moment.people.map(longer),
      place: moment.place === null ? null : longer(moment.place),
    }
  }

  function swatchOf(kind: GroupKind, key: string) {
    if (!swatches || kind !== 'moods') return null
    const name = longNames ? key.replace(LONG_NAME_TAIL, '') : key
    return valenceColour(VALENCE_OF_MOOD.get(name) ?? null)
  }

  function rollToMochi(id: string) {
    const shelf = shelves.findIndex((candidate) => candidate.spots.some((spot) => spot.item.id === id))
    const top = Math.round(roll)
    const inView = shelf >= top && shelf < top + CASE.visibleShelves
    if (shelf >= 0 && !inView) displayCase?.rollToShelf(shelf)
  }

  async function copySettings() {
    const now = { grouping, years, longNames, swatches }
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

<BenchLayout title="Cornice highlight controls">
  {#snippet controls()}
    <BenchGroup title="The case">
      <SelectField label="shelves by" bind:value={grouping} options={GROUPING_OPTIONS} />
      <p class="reading">The cornice never offers the shelves' own kind. In "all" every kind is on offer.</p>
    </BenchGroup>

    <BenchGroup title="The values">
      <RangeField label="years of moments" bind:value={years} min={1} max={demoYears} />
      <p class="reading">Fewer years: a newer journal, with fewer values to pick from.</p>
      <ToggleField label="long names" bind:checked={longNames} />
      <ToggleField label="a colour swatch on each mood" bind:checked={swatches} />
    </BenchGroup>

    <BenchGroup title="Now">
      <p class="reading">
        Highlighting {highlight.kind}:
        {#if highlight.key === null}none.{:else}"{highlight.key}", {matches?.size ?? 0} mochi.{/if}
      </p>
      <button type="button" onclick={() => (highlight = { ...highlight, key: null })}>clear</button>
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
    <h2>The cornice</h2>
    <p>Pick a kind, then one of its values: the matching mochi float and the rest dim. The ruler's ‹ › step between them.</p>
    <div class="scene" bind:clientWidth={sceneClientWidth} style:width={SCENE_WIDTHS[sceneWidth]}>
      <div class="outside"></div>
      <div class="case-holder">
        <DisplayCase
          bind:this={displayCase}
          bind:offset
          bind:roll
          {shelves}
          {track}
          lowered={grouping === 'all'}
          visibleShelves={CASE.visibleShelves}
          shelfHeight={CASE.shelfHeight}
          {reduceMotion}
          mochi={{ size: CASE.mochiSize, reduceMotion, idle: null, floating: matches, selectedId, onselect: (id) => (selectedId = id) }}
        >
          {#snippet cornice()}
            <CorniceHighlight {moments} shelvesBy={grouping} bind:highlight {reduceMotion} {swatchOf} />
          {/snippet}
          {#snippet plinth()}
            <PlinthRuler
              {track}
              bind:offset
              viewWidth={sceneClientWidth}
              mochi={rulerMochi}
              {matches}
              glideTo={(target) => displayCase?.glideTo(target, STEP_GLIDE_MS)}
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
                  pose={spot.item.id === selectedId ? 'selected' : matches === null ? 'resting' : matches.has(spot.item.id) ? 'floating' : 'dimmed'}
                  onselect={() => (selectedId = spot.item.id)}
                />
              </div>
            {/each}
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
    justify-self: start;
    padding: 4px 10px;
    border: 1px solid var(--color-line);
    border-radius: var(--radius-pill);
    background: var(--color-surface);
    cursor: pointer;
  }

  /* A stand-in for the shop: a plain sky and wall above, the case flush with the bottom. */
  .scene {
    --scene-height: 680px;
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
