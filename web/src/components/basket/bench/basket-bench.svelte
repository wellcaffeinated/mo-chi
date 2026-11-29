<script lang="ts">
  // One basket on its own (docs/component-workbench.md, component 8), filled with a group
  // from the demo life, on a short piece of shop wall that scrolls so the wiggle can be tried.
  import { prefersReducedMotion } from 'svelte/motion'
  import { type GroupKind, groupMoments } from '../../../lib/groups.ts'
  import { createIdleScheduler } from '../../../lib/idle-scheduler.ts'
  import type { ScreenProps } from '../../../lib/screens.ts'
  import BenchGroup from '../../../workbench/controls/bench-group.svelte'
  import BenchLayout from '../../../workbench/controls/bench-layout.svelte'
  import RangeField from '../../../workbench/controls/range-field.svelte'
  import SelectField from '../../../workbench/controls/select-field.svelte'
  import ToggleField from '../../../workbench/controls/toggle-field.svelte'
  import { DEMO_MOMENTS, type DemoMoment } from '../../display-case/bench/demo-moments.ts'
  import Basket, { type BasketMochi, DEFAULT_BASKET_WIDTH, DEFAULT_HEAP } from '../basket.svelte'
  import { DEFAULT_WIGGLE } from '../basket-wiggle.ts'
  import { createScrollJolts } from '../scroll-jolts.ts'

  // Screens are given the api and the route's params; the workbench needs neither.
  let _screen: Partial<ScreenProps> = $props()

  const KIND_OPTIONS = [
    { value: 'tags', label: 'tags' },
    { value: 'people', label: 'people' },
    { value: 'places', label: 'places' },
  ] as const satisfies readonly { value: GroupKind; label: string }[]
  type MotionPreference = 'system' | 'full' | 'reduced'
  const MOTION_PREFERENCE_OPTIONS = [
    { value: 'system', label: 'as the system says' },
    { value: 'full', label: 'full motion' },
    { value: 'reduced', label: 'reduced motion' },
  ] as const satisfies readonly { value: MotionPreference; label: string }[]
  const LONG_NAME_TAIL = ' and the long walk home along the water afterwards'
  const SHAKE_JOLT = 30
  const MILLISECONDS_PER_SECOND = 1000

  const DEFAULTS = {
    kind: 'tags' as GroupKind,
    count: 99,
    longName: false,
    neighbour: true,
    width: DEFAULT_BASKET_WIDTH,
    ...DEFAULT_HEAP,
    ...DEFAULT_WIGGLE,
    smallestJolt: 0.5,
    randomIdle: true,
    idleSeconds: 2,
  }

  let kind = $state(DEFAULTS.kind)
  // null until a group is picked: the none group's key is ''.
  let groupKey: string | null = $state(null)
  let count = $state(DEFAULTS.count)
  let longName = $state(DEFAULTS.longName)
  let neighbour = $state(DEFAULTS.neighbour)
  let width = $state(DEFAULTS.width)
  let mochiSize = $state(DEFAULTS.mochiSize)
  let spacing = $state(DEFAULTS.spacing)
  let rowRise = $state(DEFAULTS.rowRise)
  let jitter = $state(DEFAULTS.jitter)
  let squashKick = $state(DEFAULTS.squashKick)
  let swayKick = $state(DEFAULTS.swayKick)
  let mostJolt = $state(DEFAULTS.mostJolt)
  let stiffness = $state(DEFAULTS.stiffness)
  let damping = $state(DEFAULTS.damping)
  let mostSquash = $state(DEFAULTS.mostSquash)
  let mostSway = $state(DEFAULTS.mostSway)
  let perRow = $state(DEFAULTS.perRow)
  let springSpread = $state(DEFAULTS.springSpread)
  let mostLag = $state(DEFAULTS.mostLag)
  let smallestJolt = $state(DEFAULTS.smallestJolt)
  let randomIdle = $state(DEFAULTS.randomIdle)
  let idleSeconds = $state(DEFAULTS.idleSeconds)
  let motionPreference: MotionPreference = $state('system')
  let selectedId: string | null = $state(null)
  let copied = $state(false)

  const reduceMotion = $derived(
    motionPreference === 'system' ? prefersReducedMotion.current : motionPreference === 'reduced',
  )
  const groups = $derived(groupMoments(kind, DEMO_MOMENTS))
  const groupOptions = $derived(
    groups.map((group) => ({ value: group.key, label: `${group.label} (${group.moments.length})` })),
  )
  const groupIndex = $derived(Math.max(0, groups.findIndex((group) => group.key === groupKey)))
  const group = $derived(groups[groupIndex])
  const neighbourGroup = $derived(groups[(groupIndex + 1) % groups.length])
  const heap = $derived({ mochiSize, spacing, rowRise, jitter })
  const wiggle = $derived({ squashKick, swayKick, mostJolt, stiffness, damping, mostSquash, mostSway, perRow, springSpread, mostLag })
  const basketMochi = $derived(oldestFirst(group?.moments ?? []).slice(0, count))
  const neighbourMochi = $derived(oldestFirst(neighbourGroup?.moments ?? []))
  const selected = $derived(DEMO_MOMENTS.find((moment) => moment.id === selectedId))

  // A new kind starts on its biggest group.
  $effect(() => {
    if (!groups.some((candidate) => candidate.key === groupKey)) groupKey = groups[0]?.key ?? null
  })

  const scheduler = $derived(
    createIdleScheduler({ meanIntervalMs: idleSeconds * MILLISECONDS_PER_SECOND, random: Math.random }),
  )
  $effect(() => scheduler.stop)

  let wall: HTMLElement | undefined = $state()
  let basket: ReturnType<typeof Basket> | undefined = $state()
  let neighbourBasket: ReturnType<typeof Basket> | undefined = $state()
  let lastJolt = $state(0)

  function joltBaskets(amount: number) {
    lastJolt = amount
    basket?.jolt(amount)
    neighbourBasket?.jolt(amount)
  }

  const jolts = $derived(
    createScrollJolts({ read: () => wall?.scrollTop ?? 0, onjolt: joltBaskets, smallest: smallestJolt }),
  )
  $effect(() => jolts.stop)

  // Start with the shelf in the middle of the wall, so it can be scrolled either way.
  let placed = false
  $effect(() => {
    if (placed || !wall) return
    placed = true
    wall.scrollTop = (wall.scrollHeight - wall.clientHeight) / 2
  })

  function oldestFirst(moments: readonly DemoMoment[]): BasketMochi[] {
    return moments
      .toSorted((left, right) => left.date.localeCompare(right.date))
      .map((moment) => ({ id: moment.id, moods: moment.moods, label: `a mochi: ${moment.title}` }))
  }

  async function copySettings() {
    const now = {
      kind,
      count,
      longName,
      neighbour,
      width,
      mochiSize,
      spacing,
      rowRise,
      jitter,
      squashKick,
      swayKick,
      mostJolt,
      stiffness,
      damping,
      mostSquash,
      mostSway,
      perRow,
      springSpread,
      mostLag,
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

<BenchLayout title="Basket">
  {#snippet controls()}
    <BenchGroup title="The group">
      <SelectField label="grouped by" bind:value={kind} options={KIND_OPTIONS} />
      <SelectField label="group" bind:value={() => group?.key ?? '', (value) => (groupKey = value)} options={groupOptions} />
      <RangeField label="mochi in it" bind:value={() => Math.min(count, group?.moments.length ?? 0), (value) => (count = value)} min={0} max={group?.moments.length ?? 0} />
      <ToggleField label="long group name" bind:checked={longName} />
      <ToggleField label="a neighbour basket (the next group)" bind:checked={neighbour} />
    </BenchGroup>

    <BenchGroup title="The heap">
      <RangeField label="rim width" bind:value={width} min={80} max={220} unit="px" />
      <RangeField label="mochi size" bind:value={mochiSize} min={16} max={48} unit="px" />
      <RangeField label="gap between neighbours (× width)" bind:value={spacing} min={0.6} max={1.2} step={0.01} />
      <RangeField label="each row higher by (× width)" bind:value={rowRise} min={0.3} max={1} step={0.01} />
      <RangeField label="nudge each mochi up to" bind:value={jitter} min={0} max={8} step={0.5} unit="px" />
      <p class="reading">Oldest on the rim, newest on top. Rows taper to a mound; a big group stacks full rows under the mound.</p>
    </BenchGroup>

    <BenchGroup title="The wiggle">
      <button type="button" onclick={() => joltBaskets(SHAKE_JOLT)}>give it a shake</button>
      <RangeField label="squash per jolt" bind:value={squashKick} min={0} max={0.02} step={0.0005} />
      <RangeField label="sway per jolt" bind:value={swayKick} min={0} max={1} step={0.01} unit="°" />
      <RangeField label="biggest jolt felt" bind:value={mostJolt} min={1} max={100} unit=" px/frame" />
      <RangeField label="spring stiffness" bind:value={stiffness} min={0.02} max={0.4} step={0.01} />
      <RangeField label="damping" bind:value={damping} min={0.02} max={0.5} step={0.01} />
      <RangeField label="most squash" bind:value={mostSquash} min={0} max={0.4} step={0.01} />
      <RangeField label="most sway" bind:value={mostSway} min={0} max={20} step={0.5} unit="°" />
      <RangeField label="more per row up the heap" bind:value={perRow} min={0} max={0.6} step={0.01} />
      <RangeField label="springs differ by up to (×)" bind:value={springSpread} min={0} max={0.8} step={0.05} />
      <RangeField label="slowest to feel a jolt" bind:value={mostLag} min={1} max={30} unit=" frames" />
      <p class="reading">Each mochi has its own spring speed and its own delay in feeling a jolt, so they don't wiggle in step.</p>
      <RangeField label="ignore jolts under" bind:value={smallestJolt} min={0} max={10} step={0.5} unit=" px/frame" />
      <p class="reading">A jolt is a change in scroll speed: starting, stopping, each bump of a wheel. A steady glide doesn't jolt. Last jolt: {lastJolt.toFixed(1)} px/frame.</p>
    </BenchGroup>

    <BenchGroup title="Mochi">
      <ToggleField label="idle motions at random times" bind:checked={randomIdle} />
      <RangeField label="one mochi every" bind:value={idleSeconds} min={0.3} max={10} step={0.1} unit="s" />
      <SelectField label="motion" bind:value={motionPreference} options={MOTION_PREFERENCE_OPTIONS} />
    </BenchGroup>

    <BenchGroup title="Feedback">
      <button type="button" onclick={copySettings}>copy changed settings</button>
      {#if copied}<p class="reading">Copied as JSON. Paste it into the chat.</p>{/if}
    </BenchGroup>
  {/snippet}

  <section>
    <h2>The basket</h2>
    <p>Scroll the wall up and down: the mochi wiggle a little. Tap a mochi.</p>
    <div class="wall" bind:this={wall} onscroll={jolts.wake}>
      <div class="shelf">
        {#if group}
          <Basket
            bind:this={basket}
            label={longName ? `${group.label}${LONG_NAME_TAIL}` : group.label}
            mochi={basketMochi}
            {width}
            {heap}
            {wiggle}
            {reduceMotion}
            idle={randomIdle ? scheduler : null}
            {selectedId}
            onselect={(id) => (selectedId = id)}
          />
        {/if}
        {#if neighbour && neighbourGroup && neighbourGroup !== group}
          <Basket
            bind:this={neighbourBasket}
            label={neighbourGroup.label}
            mochi={neighbourMochi}
            {width}
            {heap}
            {wiggle}
            {reduceMotion}
            idle={randomIdle ? scheduler : null}
            {selectedId}
            onselect={(id) => (selectedId = id)}
          />
        {/if}
      </div>
    </div>
    <p class="reading">
      {basketMochi.length} mochi in the basket.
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

  /* A piece of the shop wall, phone sized, much taller than it shows so it can scroll. */
  .wall {
    --wall-height: 640px;
    --wall-room: 520px;
    width: min(390px, 100%);
    height: var(--wall-height);
    margin: 0 auto;
    overflow-y: auto;
    overscroll-behavior: contain;
    border-radius: 28px;
    background:
      repeating-linear-gradient(83deg, transparent 0 7px, var(--basket-wall-fibre) 7px 8px, transparent 8px 19px),
      var(--basket-wall);
    box-shadow: 0 0 0 8px var(--color-ink), var(--shadow-soft);
  }

  /* An ivory shelf with a steel edge, like the display case, two baskets to a shelf. */
  .shelf {
    position: relative;
    display: flex;
    justify-content: space-around;
    align-items: flex-end;
    margin: var(--wall-room) 0;
    padding: 0 8px;
  }

  .shelf::after {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    bottom: -14px;
    height: 14px;
    border-top: 2px solid var(--metal);
    background: linear-gradient(var(--case-body-light), var(--case-body) 40%);
    box-shadow: 0 6px 10px var(--basket-shadow);
  }
</style>
