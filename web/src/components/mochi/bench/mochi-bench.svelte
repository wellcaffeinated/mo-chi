<script lang="ts">
  // The mochi on its own, with every setting, pose and motion within reach
  // (docs/component-workbench.md, component 1).
  import { onMount } from 'svelte'
  import type { ScreenProps } from '../../../lib/screens.ts'
  import BenchGroup from '../../../workbench/controls/bench-group.svelte'
  import BenchLayout from '../../../workbench/controls/bench-layout.svelte'
  import ColourField from '../../../workbench/controls/colour-field.svelte'
  import RangeField from '../../../workbench/controls/range-field.svelte'
  import SelectField from '../../../workbench/controls/select-field.svelte'
  import ToggleField from '../../../workbench/controls/toggle-field.svelte'
  import { DEFAULT_MIXED_SPREAD, type FeltMood, readFeeling } from '../../../lib/feeling.ts'
  import { createIdleScheduler } from '../../../lib/idle-scheduler.ts'
  import { createSeededRandom } from '../../../lib/seeded-random.ts'
  import Mochi, { DEFAULT_BLINK_SECONDS, DEFAULT_GLANCE_SECONDS, type MochiPose } from '../mochi.svelte'
  import { behaviourFor, MOTION_NAMES, type MotionName, type MotionTune } from '../motions.ts'
  import CounterStrip, { type IdleTrigger, type IdleTriggers } from './counter-strip.svelte'
  import MoodListEditor from './mood-list-editor.svelte'

  // Screens are given the api and the route's params; the workbench needs neither.
  let _screen: Partial<ScreenProps> = $props()

  const SCALE = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, null] as const
  const MIXED_EXAMPLES: { name: string; moods: FeltMood[] }[] = [
    { name: 'happy and sad', moods: [{ valence: 4 }, { valence: -3 }] },
    { name: 'proud but tired', moods: [{ valence: 3 }, { valence: -2 }] },
    { name: 'sad, a little relieved', moods: [{ valence: -4 }, { valence: 1 }] },
    { name: 'joy and grief', moods: [{ valence: 5 }, { valence: -5 }] },
    { name: 'calm and content', moods: [{ valence: 1 }, { valence: 2 }] },
    { name: 'three moods', moods: [{ valence: -3 }, { valence: 0 }, { valence: 4 }] },
  ]
  const COLOUR_STOPS = [
    { variable: '--valence-colour-minus-5', label: '-5 charcoal' },
    { variable: '--valence-colour-minus-2-5', label: '-2.5 blue' },
    { variable: '--valence-colour-0', label: '0 white' },
    { variable: '--valence-colour-plus-2-5', label: '+2.5 light red' },
    { variable: '--valence-colour-plus-5', label: '+5 yellow' },
  ] as const
  const POSE_OPTIONS = [
    { value: 'resting', label: 'resting' },
    { value: 'dimmed', label: 'dimmed (not highlighted)' },
    { value: 'floating', label: 'floating (highlighted)' },
    { value: 'selected', label: 'selected' },
  ] as const satisfies readonly { value: MochiPose; label: string }[]
  const TRIGGER_LABELS = {
    random: 'at random times',
    'passing-middle': 'passing the middle',
    'at-rest': 'when scrolling stops',
  } as const satisfies Record<IdleTrigger, string>
  const TRIGGER_NAMES = ['random', 'passing-middle', 'at-rest'] as const satisfies readonly IdleTrigger[]
  type MotionPreference = 'system' | 'full' | 'reduced'
  const MOTION_PREFERENCE_OPTIONS = [
    { value: 'system', label: 'as the system says' },
    { value: 'full', label: 'full motion' },
    { value: 'reduced', label: 'reduced motion' },
  ] as const satisfies readonly { value: MotionPreference; label: string }[]
  const COUNTER_MOMENTS = 30
  const COUNTER_SEED = 11
  const MILLISECONDS_PER_SECOND = 1000
  const UNTUNED: MotionTune = { speed: 1, amount: 1 }

  let moods: FeltMood[] = $state([{ valence: 3 }])
  let seed = $state('moment-1')
  let size = $state(160)
  let pose: MochiPose = $state('resting')
  let quirkAmount = $state(1)
  let mixedSpread = $state(DEFAULT_MIXED_SPREAD)
  // By default idle motions play as mochi pass the middle, and at random times as well.
  let triggers: IdleTriggers = $state({ random: true, 'passing-middle': true, 'at-rest': false })
  let idleSeconds = $state(1.5)
  let blinkSeconds = $state(DEFAULT_BLINK_SECONDS)
  let glanceSeconds = $state(DEFAULT_GLANCE_SECONDS)
  let motionPreference: MotionPreference = $state('system')
  let colours: Record<string, string> = $state({})
  let defaultColours: Record<string, string> = {}
  let tuning = $state(Object.fromEntries(MOTION_NAMES.map((name) => [name, { ...UNTUNED }])) as Record<MotionName, MotionTune>)
  let copied = $state(false)

  let mochi: ReturnType<typeof Mochi> | undefined = $state()
  const feeling = $derived(readFeeling(moods, { mixedSpread }))
  const reduceMotion = $derived(motionPreference === 'system' ? undefined : motionPreference === 'reduced')
  const stageStyle = $derived(
    Object.entries(colours)
      .map(([variable, value]) => `${variable}: ${value}`)
      .join('; '),
  )

  // One scheduler for the whole page, as there would be one for the whole shop.
  const scheduler = $derived(
    createIdleScheduler({ meanIntervalMs: idleSeconds * MILLISECONDS_PER_SECOND, random: Math.random }),
  )
  $effect(() => scheduler.stop)

  const counterMoments = createCounterMoments()
  const HAPPY_NEIGHBOURS = [1, 2, 1.5, 2.5, 1].map((valence, index) => ({
    id: `neighbour-${index}`,
    moods: [{ valence }],
  }))

  onMount(() => {
    const rootStyle = getComputedStyle(document.documentElement)
    defaultColours = Object.fromEntries(
      COLOUR_STOPS.map(({ variable }) => [variable, rootStyle.getPropertyValue(variable).trim()]),
    )
    colours = { ...defaultColours }
  })

  function createCounterMoments() {
    const random = createSeededRandom(COUNTER_SEED)
    const randomValence = () => Math.round(random() * 10 - 5)
    return Array.from({ length: COUNTER_MOMENTS }, (_slot, index) => {
      const kind = random()
      const moodsForKind: FeltMood[] =
        kind < 0.1 ? [{ valence: null }] : kind < 0.75 ? [{ valence: randomValence() }] : [{ valence: randomValence() }, { valence: randomValence() }]
      return { id: `counter-${index}`, moods: moodsForKind }
    })
  }

  function describeFeeling() {
    const { idles, tap, glances } = behaviourFor(feeling)
    const tapped = tap ? tap.join(' with ') : 'its idle'
    const motions = `idle: ${idles.join(' or ')}, tap: ${tapped}${glances ? ', glances' : ''}`
    if (feeling.average === null) return `no valence: plain face. ${motions}`
    const blend = feeling.blend ? `, blend: ${feeling.blend}` : ''
    return `average ${feeling.average.toFixed(1)}, spread ${feeling.spread}, ${feeling.temperament}${blend}. ${motions}`
  }

  function isTuned(name: MotionName) {
    return tuning[name].speed !== UNTUNED.speed || tuning[name].amount !== UNTUNED.amount
  }

  async function copySettings() {
    const changedColours = Object.fromEntries(Object.entries(colours).filter(([variable, value]) => defaultColours[variable] !== value))
    const changedTuning = Object.fromEntries(MOTION_NAMES.filter(isTuned).map((name) => [name, tuning[name]]))
    const settings = { colours: changedColours, tuning: changedTuning, quirkAmount, mixedSpread, idleSeconds, triggers, blinkSeconds, glanceSeconds }
    await navigator.clipboard.writeText(JSON.stringify(settings, null, 2))
    copied = true
  }
</script>

<BenchLayout title="Mochi">
  {#snippet controls()}
    <BenchGroup title="The big mochi">
      <MoodListEditor bind:moods />
      <p class="reading">{describeFeeling()}</p>
      <label class="text-field">
        seed (the moment's id)
        <input bind:value={seed} />
      </label>
      <button type="button" onclick={() => (seed = `moment-${Math.floor(Math.random() * 10000)}`)}>another seed</button>
      <RangeField label="size" bind:value={size} min={24} max={260} unit="px" />
      <SelectField label="pose" bind:value={pose} options={POSE_OPTIONS} />
    </BenchGroup>

    <BenchGroup title="Every mochi">
      <RangeField label="quirks" bind:value={quirkAmount} min={0} max={2} step={0.1} />
      <RangeField label="mixed from a valence gap of" bind:value={mixedSpread} min={1} max={10} step={0.5} />
      <SelectField label="motion" bind:value={motionPreference} options={MOTION_PREFERENCE_OPTIONS} />
    </BenchGroup>

    <BenchGroup title="Idle motions">
      <p class="reading">Fire idle motions (any combination):</p>
      {#each TRIGGER_NAMES as name (name)}
        <ToggleField label={TRIGGER_LABELS[name]} bind:checked={triggers[name]} />
      {/each}
      <RangeField label="one mochi every" bind:value={idleSeconds} min={0.3} max={10} step={0.1} unit="s" disabled={!triggers.random} />
      <RangeField label="open eyes blink about every (0: never)" bind:value={blinkSeconds} min={0} max={15} step={0.5} unit="s" />
      <RangeField label="happy mochi glance about every (0: never)" bind:value={glanceSeconds} min={0} max={20} step={0.5} unit="s" />
    </BenchGroup>

    <BenchGroup title="Colours">
      {#each COLOUR_STOPS as stop (stop.variable)}
        {#if colours[stop.variable] !== undefined}
          <ColourField
            label={stop.label}
            bind:value={() => colours[stop.variable] ?? '', (value) => (colours[stop.variable] = value)}
          />
        {/if}
      {/each}
      <button type="button" onclick={() => (colours = { ...defaultColours })}>reset colours</button>
    </BenchGroup>

    <BenchGroup title="Motion tuning" open={false}>
      {#each MOTION_NAMES as name (name)}
        <div class="tune">
          <button type="button" onclick={() => mochi?.play(name)}>{name}</button>
          <RangeField label="speed" bind:value={tuning[name].speed} min={0.25} max={3} step={0.05} unit="×" />
          <RangeField label="amount" bind:value={tuning[name].amount} min={0} max={3} step={0.05} unit="×" />
        </div>
      {/each}
    </BenchGroup>

    <BenchGroup title="Feedback">
      <button type="button" onclick={copySettings}>copy changed settings</button>
      {#if copied}<p class="reading">Copied as JSON. Paste it into the chat.</p>{/if}
    </BenchGroup>
  {/snippet}

  <div class="sections" style={stageStyle}>
    <section>
      <h2>The big mochi</h2>
      <p>Tap it for its tap motion. The buttons play every motion.</p>
      <div class="big">
        <Mochi
          bind:this={mochi}
          {moods}
          {seed}
          {size}
          {pose}
          {quirkAmount}
          {mixedSpread}
          {tuning}
          {reduceMotion}
          {blinkSeconds}
          {glanceSeconds}
          idle={triggers.random ? scheduler : null}
        />
      </div>
      <div class="motions">
        <button type="button" class="primary" onclick={() => mochi?.playIdle()}>its idle motion</button>
        <button type="button" class="primary" onclick={() => mochi?.playTap()}>its tap motion</button>
        {#each MOTION_NAMES as name (name)}
          <button type="button" onclick={() => mochi?.play(name)}>{name}</button>
        {/each}
      </div>
    </section>

    <section>
      <h2>Across the scale</h2>
      <p>Valence -5 to +5, then a moment with no valence. Tap one to see its idle motion.</p>
      <div class="row">
        {#each SCALE as valence (valence)}
          <figure>
            <Mochi
              moods={[{ valence }]}
              seed={`scale-${valence}`}
              size={64}
              tapPlays="idle"
              {quirkAmount}
              {mixedSpread}
              {tuning}
              {reduceMotion}
              {blinkSeconds}
              {glanceSeconds}
              idle={triggers.random ? scheduler : null}
            />
            <figcaption>{valence ?? 'none'}</figcaption>
          </figure>
        {/each}
      </div>
    </section>

    <section>
      <h2>Mixed moods</h2>
      <p>A gradient through each mood's colour. Far-apart moods get a combined face.</p>
      <div class="row">
        {#each MIXED_EXAMPLES as example (example.name)}
          <figure>
            <Mochi
              moods={example.moods}
              seed={example.name}
              size={72}
              {quirkAmount}
              {mixedSpread}
              {tuning}
              {reduceMotion}
              {blinkSeconds}
              {glanceSeconds}
              idle={triggers.random ? scheduler : null}
            />
            <figcaption>{example.name}<br /><small>{example.moods.map((mood) => mood.valence).join(' and ')}</small></figcaption>
          </figure>
        {/each}
      </div>
    </section>

    <section>
      <h2>Happy neighbours</h2>
      <p>
        Mildly happy mochi with open eyes glance to one side now and then, each on its own
        clock; a happy, open-eyed neighbour there glances back.
      </p>
      <CounterStrip moments={HAPPY_NEIGHBOURS} triggers={{ random: true, 'passing-middle': false, 'at-rest': false }} {scheduler} {tuning} {quirkAmount} {mixedSpread} {reduceMotion} {blinkSeconds} {glanceSeconds} />
    </section>

    <section>
      <h2>On the counter</h2>
      <p>Scroll sideways to compare when idle motions fire. The dashed line is the middle of the screen.</p>
      <CounterStrip moments={counterMoments} {triggers} {scheduler} {tuning} {quirkAmount} {mixedSpread} {reduceMotion} {blinkSeconds} {glanceSeconds} />
    </section>
  </div>
</BenchLayout>

<style>
  .sections {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-5);
  }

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

  .big {
    display: grid;
    place-items: center;
    min-height: 300px;
    background: radial-gradient(circle at 50% 70%, var(--color-rice), var(--color-surface) 70%);
    border-radius: var(--radius-card);
  }

  .row {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-4);
    align-items: end;
  }

  figure {
    display: grid;
    justify-items: center;
    gap: var(--space-2);
    margin: 0;
    padding-top: 24px;
  }

  figcaption {
    font-size: 12px;
    text-align: center;
    color: var(--color-ink-soft);
  }

  .motions {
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

  .primary {
    border-color: var(--mochi-chosen);
  }

  .reading {
    font-size: 12px;
  }

  .text-field {
    display: grid;
    gap: 2px;
  }

  .tune {
    display: grid;
    gap: var(--space-1);
    padding-bottom: var(--space-2);
    border-bottom: 1px dashed var(--color-line);
  }

  .tune button {
    justify-self: start;
  }
</style>
