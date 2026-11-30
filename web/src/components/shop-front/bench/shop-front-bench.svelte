<script lang="ts">
  // The shop front and scenery (docs/component-workbench.md, component 3): the wall with its
  // row of windows, the landscape behind at its own speeds, and the display case in front,
  // so the whole scene can be judged together.
  import { prefersReducedMotion } from 'svelte/motion'
  import { groupMoments } from '../../../lib/groups.ts'
  import { createIdleScheduler } from '../../../lib/idle-scheduler.ts'
  import { glide } from '../../../lib/glide.ts'
  import type { ScreenProps } from '../../../lib/screens.ts'
  import { SEASON_KEYS, seasonLine } from '../../../lib/seasons.ts'
  import { createTimeTrack, decimalYear, decimalYearOf } from '../../../lib/time-track.ts'
  import BenchGroup from '../../../workbench/controls/bench-group.svelte'
  import BenchLayout from '../../../workbench/controls/bench-layout.svelte'
  import ColourField from '../../../workbench/controls/colour-field.svelte'
  import RangeField from '../../../workbench/controls/range-field.svelte'
  import SelectField from '../../../workbench/controls/select-field.svelte'
  import ToggleField from '../../../workbench/controls/toggle-field.svelte'
  import { DEMO_MOMENTS } from '../../../lib/demo-life.ts'
  import type { CaseShelfData } from '../../display-case/case-shelf.svelte'
  import DisplayCase, { CORNICE_HEIGHT, LOWERED_CORNICE_HEIGHT } from '../../display-case/display-case.svelte'
  import { placeAlongShelf } from '../../display-case/shelf-spots.ts'
  import ShopFront, {
    DEFAULT_BREEZE,
    DEFAULT_FOREGROUND,
    DEFAULT_PARALLAX,
    DEFAULT_SEASONS,
    DEFAULT_TREES,
    DEFAULT_WEATHER,
    type ShopLayer,
  } from '../shop-front.svelte'
  import type { Transom } from '../shop-window.svelte'
  import { slotWidthOf } from '../shop-windows.ts'

  // Screens are given the api and the route's params; the workbench needs neither.
  // Screens are given the api and the route's params; the workbench needs neither.
  let _screen: Partial<ScreenProps> = $props()

  type Panes = 'one' | 'two'
  const PANES_OPTIONS = [
    { value: 'two', label: 'two sliding panes' },
    { value: 'one', label: 'one pane' },
  ] as const satisfies readonly { value: Panes; label: string }[]
  const PANE_COUNT = { one: 1, two: 2 } as const satisfies Record<Panes, 1 | 2>
  const TRANSOM_OPTIONS = [
    { value: 'bar', label: 'a plain bar' },
    { value: 'lattice', label: 'a bar with a sparse lattice above' },
    { value: 'none', label: 'none' },
  ] as const satisfies readonly { value: Transom; label: string }[]
  const LAYER_LABELS = {
    sky: 'sky',
    mountains: 'far mountains',
    hills: 'hills',
    land: 'ground and trees',
    water: 'river',
    path: 'path',
    weather: 'weather',
    wall: 'shop wall',
    frames: 'window frames',
    noren: 'noren',
    frost: 'frost in winter',
    reflections: 'reflections',
  } as const satisfies Record<ShopLayer, string>
  const LAYER_NAMES: readonly ShopLayer[] = [
    'sky',
    'mountains',
    'hills',
    'land',
    'water',
    'path',
    'weather',
    'wall',
    'frames',
    'noren',
    'frost',
    'reflections',
  ]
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

  // The scene and the case as the display case bench has them (Jasper's tuning, 2026-11-28).
  const SCENE_HEIGHT = 720
  const CASE = { plinth: 52, visibleShelves: 4, shelfHeight: 70, mochiSize: 38, yearWidth: 1800 }
  const LEAD_IN = 170
  const STILL_TO_COME = 360
  const TODAY_FROM_LEFT = 160
  const NUDGE = { within: 26, by: 24 }
  const SEASON_GLIDE_MS = 1400
  const IDLE_EVERY_MS = 1500

  const DEFAULTS = {
    // Six windows a year, each two months wide, so window edges meet every other shelf support.
    windowsPerYear: 6,
    // Wide windows with only a little wall between them, for as much scenery as possible
    // (Jasper, 2026-11-28).
    wallBetween: 10,
    windowTop: 112,
    // The windows end well above the counter when the case is lowered for "all", so they
    // stay the same in both modes (Jasper, 2026-11-29: about 50px higher than before).
    aboveLoweredCounter: 70,
    panes: 'two' as Panes,
    transom: 'bar' as Transom,
    frameWidth: 4,
    sillWidth: 7,
    muntinWidth: 2,
    radius: 2,
    latticeGap: 22,
    transomHeight: 38,
    wood: '#5b4437',
    wall: '#e3e7e1',
    groundShowing: 40,
    mountainsSpeed: DEFAULT_PARALLAX.mountains,
    hillsSpeed: DEFAULT_PARALLAX.hills,
    landSpeed: DEFAULT_PARALLAX.land,
    waterSpeed: DEFAULT_PARALLAX.water,
    pathSpeed: DEFAULT_PARALLAX.path,
    riverBelow: DEFAULT_FOREGROUND.riverBelow,
    pathBelow: DEFAULT_FOREGROUND.pathBelow,
    treeScale: DEFAULT_TREES.scale,
    treeSpacing: DEFAULT_TREES.spacing,
    treeGaps: DEFAULT_TREES.gaps,
    catchUpSeconds: DEFAULT_SEASONS.catchUpSeconds,
    changeDays: DEFAULT_SEASONS.changeDays,
    blossomShare: DEFAULT_SEASONS.blossomShare,
    weatherAmount: DEFAULT_WEATHER.amount,
    weatherPace: DEFAULT_WEATHER.pace,
    breezeEvery: DEFAULT_BREEZE.everySeconds,
    breezeDegrees: DEFAULT_BREEZE.degrees,
  }

  let windowsPerYear = $state(DEFAULTS.windowsPerYear)
  let wallBetween = $state(DEFAULTS.wallBetween)
  let windowTop = $state(DEFAULTS.windowTop)
  let aboveLoweredCounter = $state(DEFAULTS.aboveLoweredCounter)
  let panes = $state(DEFAULTS.panes)
  let transom = $state(DEFAULTS.transom)
  let frameWidth = $state(DEFAULTS.frameWidth)
  let sillWidth = $state(DEFAULTS.sillWidth)
  let muntinWidth = $state(DEFAULTS.muntinWidth)
  let radius = $state(DEFAULTS.radius)
  let latticeGap = $state(DEFAULTS.latticeGap)
  let transomHeight = $state(DEFAULTS.transomHeight)
  let wood = $state(DEFAULTS.wood)
  let wall = $state(DEFAULTS.wall)
  let groundShowing = $state(DEFAULTS.groundShowing)
  let mountainsSpeed = $state(DEFAULTS.mountainsSpeed)
  let hillsSpeed = $state(DEFAULTS.hillsSpeed)
  let landSpeed = $state(DEFAULTS.landSpeed)
  let waterSpeed = $state(DEFAULTS.waterSpeed)
  let pathSpeed = $state(DEFAULTS.pathSpeed)
  let riverBelow = $state(DEFAULTS.riverBelow)
  let pathBelow = $state(DEFAULTS.pathBelow)
  let treeScale = $state(DEFAULTS.treeScale)
  let treeSpacing = $state(DEFAULTS.treeSpacing)
  let treeGaps = $state(DEFAULTS.treeGaps)
  let breezeEvery = $state(DEFAULTS.breezeEvery)
  let breezeDegrees = $state(DEFAULTS.breezeDegrees)
  let shopFront: ReturnType<typeof ShopFront> | undefined = $state()
  let weatherAmount = $state(DEFAULTS.weatherAmount)
  let weatherPace = $state(DEFAULTS.weatherPace)
  let catchUpSeconds = $state(DEFAULTS.catchUpSeconds)
  let changeDays = $state(DEFAULTS.changeDays)
  let blossomShare = $state(DEFAULTS.blossomShare)
  let layers: Record<ShopLayer, boolean> = $state({
    sky: true,
    mountains: true,
    hills: true,
    land: true,
    water: true,
    path: true,
    weather: true,
    wall: true,
    frames: true,
    noren: true,
    frost: true,
    reflections: true,
  })
  let showCase = $state(true)
  let lowered = $state(false)
  let sceneWidth: SceneWidth = $state('phone')
  let motionPreference: MotionPreference = $state('system')
  let copied = $state(false)

  const reduceMotion = $derived(motionPreference === 'system' ? prefersReducedMotion.current : motionPreference === 'reduced')
  const firstYear = Math.floor(Math.min(...DEMO_MOMENTS.map((moment) => decimalYear(moment.date))))
  const today = decimalYearOf(new Date())
  const track = createTimeTrack({ firstYear, today, yearWidth: CASE.yearWidth, leadIn: LEAD_IN, stillToCome: STILL_TO_COME })
  const momentById = new Map(DEMO_MOMENTS.map((moment) => [moment.id, moment]))

  // The windows end a little above the lowered counter, so with the shelves up the case
  // hides their lower part. The horizon sits just above the case with its shelves up.
  const shelvedCaseTop = SCENE_HEIGHT - CASE.plinth - CORNICE_HEIGHT - CASE.visibleShelves * CASE.shelfHeight
  const loweredCaseTop = SCENE_HEIGHT - CASE.plinth - LOWERED_CORNICE_HEIGHT
  const windows = $derived({
    perYear: windowsPerYear,
    top: windowTop,
    bottom: loweredCaseTop - aboveLoweredCounter,
    width: Math.max(0, slotWidthOf(track, windowsPerYear) - wallBetween),
  })
  const horizon = $derived(shelvedCaseTop - groundShowing)
  const lookStyle = $derived(
    [
      `--window-frame-width: ${frameWidth}px`,
      `--window-sill-width: ${sillWidth}px`,
      `--window-muntin-width: ${muntinWidth}px`,
      `--window-radius: ${radius}px`,
      `--window-lattice-gap: ${latticeGap}px`,
      `--window-transom-height: ${transomHeight}px`,
      `--window-wood: ${wood}`,
      `--shop-wall: ${wall}`,
    ].join('; '),
  )

  const shelves: CaseShelfData[] = groupMoments('tags', DEMO_MOMENTS).map((group) => ({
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
  }))
  const scheduler = createIdleScheduler({ meanIntervalMs: IDLE_EVERY_MS, random: Math.random })
  $effect(() => scheduler.stop)

  let offset = $state(Math.max(0, track.todayX - TODAY_FROM_LEFT))
  let roll = $state(0)
  let selectedId: string | null = $state(null)
  let sceneClientWidth = $state(390)
  const maxOffset = $derived(Math.max(0, track.width - sceneClientWidth))
  const middleYear = $derived(Math.min(today, Math.max(firstYear, track.yearAt(offset + sceneClientWidth / 2))))

  let stopGlide: () => void = () => {}
  function glideToMiddle(year: number) {
    stopGlide()
    const target = Math.min(maxOffset, Math.max(0, track.xOf(year) - sceneClientWidth / 2))
    stopGlide = glide({ from: offset, to: target, durationMs: reduceMotion ? 0 : SEASON_GLIDE_MS, apply: (value) => (offset = value) })
  }

  async function copySettings() {
    const now = {
      windowsPerYear,
      wallBetween,
      windowTop,
      aboveLoweredCounter,
      panes,
      transom,
      frameWidth,
      sillWidth,
      muntinWidth,
      radius,
      latticeGap,
      transomHeight,
      wood,
      wall,
      groundShowing,
      mountainsSpeed,
      hillsSpeed,
      landSpeed,
      waterSpeed,
      pathSpeed,
      riverBelow,
      pathBelow,
      treeScale,
      treeSpacing,
      treeGaps,
      catchUpSeconds,
      changeDays,
      blossomShare,
      weatherAmount,
      weatherPace,
      breezeEvery,
      breezeDegrees,
    }
    const changed = Object.fromEntries(
      Object.entries(now).filter(([name, value]) => DEFAULTS[name as keyof typeof DEFAULTS] !== value),
    )
    const hidden = LAYER_NAMES.filter((layer) => !layers[layer])
    await navigator.clipboard.writeText(JSON.stringify(hidden.length > 0 ? { ...changed, hidden } : changed, null, 2))
    copied = true
  }
</script>

<svelte:head>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@500;700&family=Yomogi&display=swap" />
</svelte:head>

<BenchLayout title="Shop front and scenery">
  {#snippet controls()}
    <BenchGroup title="Windows">
      <RangeField label="windows a year" bind:value={windowsPerYear} min={1} max={8} />
      <RangeField label="wall between windows" bind:value={wallBetween} min={0} max={200} unit="px" />
      <RangeField label="top" bind:value={windowTop} min={60} max={220} unit="px" />
      <RangeField label="bottom, above the lowered counter" bind:value={aboveLoweredCounter} min={-20} max={200} unit="px" />
      <p class="reading">{Math.round(windows.width)} × {windows.bottom - windows.top} px, {Math.round(slotWidthOf(track, windowsPerYear))} px apart.</p>
    </BenchGroup>

    <BenchGroup title="Frame">
      <SelectField label="panes" bind:value={panes} options={PANES_OPTIONS} />
      <SelectField label="transom" bind:value={transom} options={TRANSOM_OPTIONS} />
      <RangeField label="frame" bind:value={frameWidth} min={0} max={14} unit="px" />
      <RangeField label="sill (bottom rail)" bind:value={sillWidth} min={0} max={20} unit="px" />
      <RangeField label="bars and stiles" bind:value={muntinWidth} min={1} max={6} unit="px" />
      <RangeField label="transom height" bind:value={transomHeight} min={12} max={90} unit="px" disabled={transom === 'none'} />
      <RangeField label="lattice spacing" bind:value={latticeGap} min={8} max={60} unit="px" disabled={transom !== 'lattice'} />
      <RangeField label="corner radius" bind:value={radius} min={0} max={16} unit="px" />
      <ColourField label="wood" bind:value={wood} />
      <ColourField label="wall" bind:value={wall} />
    </BenchGroup>

    <BenchGroup title="Scenery">
      <RangeField label="ground showing above the case" bind:value={groundShowing} min={0} max={180} unit="px" />
      <RangeField label="far mountains speed" bind:value={mountainsSpeed} min={0} max={1} step={0.05} unit="×" />
      <RangeField label="hills speed" bind:value={hillsSpeed} min={0} max={1} step={0.05} unit="×" />
      <RangeField label="ground and trees speed" bind:value={landSpeed} min={0.1} max={1} step={0.05} unit="×" />
      <RangeField label="river below the horizon" bind:value={riverBelow} min={0} max={300} unit="px" />
      <RangeField label="river speed" bind:value={waterSpeed} min={0.1} max={1.2} step={0.05} unit="×" />
      <RangeField label="path below the horizon" bind:value={pathBelow} min={0} max={300} unit="px" />
      <RangeField label="path speed" bind:value={pathSpeed} min={0.1} max={1.2} step={0.05} unit="×" />
      <p class="reading">The river and path show mostly with the case lowered.</p>
      <RangeField label="tree size" bind:value={treeScale} min={0.3} max={1.5} step={0.05} unit="×" />
      <RangeField label="trees about every" bind:value={treeSpacing} min={20} max={160} unit="px" />
      <RangeField label="gaps between trees" bind:value={treeGaps} min={0} max={0.8} step={0.05} />
    </BenchGroup>

    <BenchGroup title="Breeze on the noren">
      <RangeField label="a breeze about every (0: never)" bind:value={breezeEvery} min={0} max={30} unit="s" />
      <RangeField label="how far it swings them" bind:value={breezeDegrees} min={1} max={20} unit="°" />
      <button type="button" onclick={() => shopFront?.letBreezeIn()}>let a breeze in now</button>
    </BenchGroup>

    <BenchGroup title="Time and seasons">
      <RangeField label="position" bind:value={() => Math.round(offset), (value) => (offset = value)} min={0} max={Math.round(maxOffset)} unit="px" />
      <p class="reading">Middle of the screen: {seasonLine(middleYear)}. The whole scene outside shows its season; each season holds one look, then changes straight to the next.</p>
      <RangeField label="scenery catches up over (0: at once)" bind:value={catchUpSeconds} min={0} max={3} step={0.1} unit="s" />
      <RangeField label="a change of season takes" bind:value={changeDays} min={0} max={60} unit=" days" />
      <RangeField label="trees that blossom pink in spring" bind:value={blossomShare} min={0} max={1} step={0.05} />
    </BenchGroup>

    <BenchGroup title="Weather">
      <p class="reading">Light snow in winter, a fine sunshower in spring, soft sunbeams in summer, a few leaves in autumn. Off with reduced motion (the sunbeams stay, still).</p>
      <RangeField label="how much" bind:value={weatherAmount} min={0} max={3} step={0.1} unit="×" />
      <RangeField label="how fast it falls" bind:value={weatherPace} min={0.2} max={3} step={0.1} unit="×" />
      <div class="buttons">
        {#each SEASON_KEYS as key (key.name)}
          <button type="button" onclick={() => glideToMiddle(Math.floor(middleYear) + key.at)}>{key.name}</button>
        {/each}
        <button type="button" onclick={() => glideToMiddle(middleYear - 1)}>a year back</button>
        <button type="button" onclick={() => glideToMiddle(today)}>today</button>
      </div>
    </BenchGroup>

    <BenchGroup title="Layers">
      {#each LAYER_NAMES as layer (layer)}
        <ToggleField label={LAYER_LABELS[layer]} bind:checked={layers[layer]} />
      {/each}
      <ToggleField label="the display case" bind:checked={showCase} />
      <ToggleField label='case lowered ("all")' bind:checked={lowered} />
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
    <h2>The shop front</h2>
    <p>Drag sideways or scroll anywhere to walk along the counter. The windows pass by with the case; the land outside lags behind, the further away the slower.</p>
    <div class="scene" bind:clientWidth={sceneClientWidth} style:width={SCENE_WIDTHS[sceneWidth]} style={lookStyle}>
      <ShopFront
        bind:this={shopFront}
        {track}
        bind:offset
        {windows}
        seenTo={showCase ? (lowered ? loweredCaseTop : shelvedCaseTop) : undefined}
        panes={PANE_COUNT[panes]}
        {transom}
        {horizon}
        parallax={{ mountains: mountainsSpeed, hills: hillsSpeed, land: landSpeed, water: waterSpeed, path: pathSpeed }}
        foreground={{ riverBelow, pathBelow }}
        trees={{ spacing: treeSpacing, gaps: treeGaps, scale: treeScale }}
        breeze={{ everySeconds: breezeEvery, degrees: breezeDegrees }}
        {layers}
        {reduceMotion}
        seasons={{ catchUpSeconds, changeDays, blossomShare }}
        weather={{ amount: weatherAmount, pace: weatherPace }}
      />
      <p class="season-line">{seasonLine(middleYear)}</p>
      {#if showCase}
        <div class="case-holder">
          <DisplayCase
            bind:offset
            bind:roll
            {shelves}
            {track}
            {lowered}
            visibleShelves={CASE.visibleShelves}
            shelfHeight={CASE.shelfHeight}
            {reduceMotion}
            mochi={{
              size: CASE.mochiSize,
              reduceMotion,
              idle: scheduler,
              floating: null,
              selectedId,
              onselect: (id) => (selectedId = id),
            }}
          />
        </div>
      {/if}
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

  /* A stand-in for the wall controls (component 7). */
  .season-line {
    position: absolute;
    top: 64px;
    left: 18px;
    font-family: var(--font-hand);
    font-size: 18px;
    color: var(--color-ink);
    pointer-events: none;
  }

  .case-holder {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
  }
</style>
