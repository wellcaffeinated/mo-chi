<script lang="ts">
  // The basket wall on its own (docs/component-workbench.md, component 9): every group of the
  // demo life in a basket, on lacquer shelves up a phone-sized wall that scrolls.
  import { prefersReducedMotion } from 'svelte/motion'
  import { type GroupKind, groupMoments } from '../../../lib/groups.ts'
  import { createIdleScheduler } from '../../../lib/idle-scheduler.ts'
  import type { ScreenProps } from '../../../lib/screens.ts'
  import BenchGroup from '../../../workbench/controls/bench-group.svelte'
  import BenchLayout from '../../../workbench/controls/bench-layout.svelte'
  import RangeField from '../../../workbench/controls/range-field.svelte'
  import SelectField from '../../../workbench/controls/select-field.svelte'
  import ToggleField from '../../../workbench/controls/toggle-field.svelte'
  import { DEFAULT_BASKET_WIDTH, DEFAULT_HEAP } from '../../basket/basket.svelte'
  import { DEMO_MOMENTS, type DemoMoment } from '../../display-case/bench/demo-moments.ts'
  import BasketWall, { DEFAULT_WALL_LAYOUT, type WallBasket } from '../basket-wall.svelte'

  // Screens are given the api and the route's params; the workbench needs neither.
  let _screen: Partial<ScreenProps> = $props()

  const KIND_OPTIONS = [
    { value: 'moods', label: 'moods' },
    { value: 'tags', label: 'tags' },
    { value: 'people', label: 'people' },
    { value: 'places', label: 'places' },
  ] as const satisfies readonly { value: GroupKind; label: string }[]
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
  const LONG_NAME_TAIL = ' and the long walk home along the water afterwards'
  // "Many groups" repeats the demo life's groups this many times at most.
  const MOST_COPIES = 4
  const MILLISECONDS_PER_SECOND = 1000

  // Start with the demo life's own groups, no repeats.
  const DEMO_TAG_GROUPS = groupMoments('tags', DEMO_MOMENTS).filter((group) => !group.isNone).length

  const DEFAULTS = {
    kind: 'tags' as GroupKind,
    groupCount: DEMO_TAG_GROUPS,
    includeNone: true,
    longNames: false,
    perShelf: DEFAULT_WALL_LAYOUT.perShelf,
    shelfGap: DEFAULT_WALL_LAYOUT.shelfGap,
    endRoom: DEFAULT_WALL_LAYOUT.endRoom,
    basketWidth: DEFAULT_BASKET_WIDTH,
    mochiSize: DEFAULT_HEAP.mochiSize,
    smallestJolt: 0.5,
    randomIdle: true,
    idleSeconds: 2,
  }

  let kind = $state(DEFAULTS.kind)
  // A new kind starts with its own groups, no repeats.
  function changeKind(next: GroupKind) {
    kind = next
    groupCount = groupMoments(next, DEMO_MOMENTS).filter((group) => !group.isNone).length
  }
  let groupCount = $state(DEFAULTS.groupCount)
  let includeNone = $state(DEFAULTS.includeNone)
  let longNames = $state(DEFAULTS.longNames)
  let perShelf = $state(DEFAULTS.perShelf)
  let shelfGap = $state(DEFAULTS.shelfGap)
  let endRoom = $state(DEFAULTS.endRoom)
  let basketWidth = $state(DEFAULTS.basketWidth)
  let mochiSize = $state(DEFAULTS.mochiSize)
  let smallestJolt = $state(DEFAULTS.smallestJolt)
  let randomIdle = $state(DEFAULTS.randomIdle)
  let idleSeconds = $state(DEFAULTS.idleSeconds)
  let sceneWidth: SceneWidth = $state('phone')
  let motionPreference: MotionPreference = $state('system')
  let selectedId: string | null = $state(null)
  let lastJolt = $state(0)
  let copied = $state(false)

  const reduceMotion = $derived(motionPreference === 'system' ? prefersReducedMotion.current : motionPreference === 'reduced')
  const groups = $derived(groupMoments(kind, DEMO_MOMENTS))
  const named = $derived(groups.filter((group) => !group.isNone))
  const none = $derived(groups.filter((group) => group.isNone))
  // More groups than the demo life has: its groups again, so a long wall can be tried.
  const mostGroups = $derived(named.length * MOST_COPIES)
  const baskets: WallBasket[] = $derived([
    ...Array.from({ length: Math.min(groupCount, mostGroups) }, (_basket, index) => {
      const group = named[index % named.length]
      const copy = Math.floor(index / Math.max(1, named.length))
      const label = `${group?.label ?? ''}${copy > 0 ? ` ${copy + 1}` : ''}`
      return {
        key: `${group?.key ?? ''}#${copy}`,
        label: longNames ? `${label}${LONG_NAME_TAIL}` : label,
        mochi: oldestFirst(group?.moments ?? []),
      }
    }),
    ...(includeNone ? none.map((group) => ({ key: '#none', label: group.label, mochi: oldestFirst(group.moments) })) : []),
  ])
  const selected = $derived(DEMO_MOMENTS.find((moment) => moment.id === selectedId))

  const scheduler = $derived(createIdleScheduler({ meanIntervalMs: idleSeconds * MILLISECONDS_PER_SECOND, random: Math.random }))
  $effect(() => scheduler.stop)

  function oldestFirst(moments: readonly DemoMoment[]) {
    return moments
      .toSorted((left, right) => left.date.localeCompare(right.date))
      .map((moment) => ({ id: moment.id, moods: moment.moods, label: `a mochi: ${moment.title}` }))
  }

  async function copySettings() {
    const now = {
      kind,
      groupCount,
      includeNone,
      longNames,
      perShelf,
      shelfGap,
      endRoom,
      basketWidth,
      mochiSize,
      smallestJolt,
      randomIdle,
      idleSeconds,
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
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Yomogi&display=swap" />
</svelte:head>

<BenchLayout title="Basket wall">
  {#snippet controls()}
    <BenchGroup title="The baskets">
      <SelectField label="grouped by" bind:value={() => kind, changeKind} options={KIND_OPTIONS} />
      <RangeField label="groups" bind:value={() => Math.min(groupCount, mostGroups), (value) => (groupCount = value)} min={1} max={Math.max(1, mostGroups)} />
      <p class="reading">The demo life has {named.length} groups of {kind}; past that, its groups come round again.</p>
      <ToggleField label="the none group, last" bind:checked={includeNone} />
      <ToggleField label="long group names" bind:checked={longNames} />
    </BenchGroup>

    <BenchGroup title="The shelves">
      <RangeField label="baskets to a shelf" bind:value={perShelf} min={1} max={3} />
      <RangeField label="room above each shelf's heaps" bind:value={shelfGap} min={0} max={160} unit="px" />
      <RangeField label="room at the top and bottom" bind:value={endRoom} min={0} max={240} unit="px" />
      <RangeField label="basket width" bind:value={basketWidth} min={80} max={220} unit="px" />
      <RangeField label="mochi size" bind:value={mochiSize} min={16} max={48} unit="px" />
    </BenchGroup>

    <BenchGroup title="The wiggle">
      <p class="reading">The wiggle itself is tuned on the basket's page. Only baskets on screen are jolted.</p>
      <RangeField label="smallest jolt felt" bind:value={smallestJolt} min={0} max={5} step={0.1} unit=" px/frame" />
      <p class="reading">Last jolt: {lastJolt.toFixed(1)} px/frame.</p>
    </BenchGroup>

    <BenchGroup title="Mochi">
      <ToggleField label="idle motions at random times" bind:checked={randomIdle} />
      <RangeField label="one mochi every" bind:value={idleSeconds} min={0.3} max={10} step={0.1} unit="s" />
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
    <h2>The basket wall</h2>
    <p>Scroll the wall: the mochi in the baskets on screen wiggle. Tap a mochi.</p>
    <div class="scene" style:width={SCENE_WIDTHS[sceneWidth]}>
      <BasketWall
        {baskets}
        layout={{ perShelf, shelfGap, endRoom }}
        {basketWidth}
        heap={{ ...DEFAULT_HEAP, mochiSize }}
        {smallestJolt}
        {reduceMotion}
        idle={randomIdle ? scheduler : null}
        {selectedId}
        onselect={(id) => (selectedId = id)}
        onjolt={(amount) => (lastJolt = amount)}
      />
    </div>
    <p class="reading">
      {baskets.length} baskets, {baskets.reduce((sum, basket) => sum + basket.mochi.length, 0)} mochi.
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
    justify-self: start;
    padding: 4px 10px;
    border: 1px solid var(--color-line);
    border-radius: var(--radius-pill);
    background: var(--color-surface);
    cursor: pointer;
  }

  /* A phone-sized window onto the wall. */
  .scene {
    --scene-height: 720px;
    max-width: 100%;
    height: var(--scene-height);
    margin: 0 auto;
    overflow: hidden;
    border-radius: 28px;
    box-shadow: 0 0 0 8px var(--color-ink), var(--shadow-soft);
  }
</style>
