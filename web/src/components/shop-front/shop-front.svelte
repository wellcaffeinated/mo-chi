<script lang="ts" module>
  export type ShopLayer =
    | 'sky'
    | 'mountains'
    | 'hills'
    | 'land'
    | 'water'
    | 'path'
    | 'wall'
    | 'frames'
    | 'noren'
    | 'frost'
    | 'reflections'

  export interface WindowRow {
    perYear: number
    /** The windows' top and bottom, in pixels from the top of the shop front. */
    top: number
    bottom: number
    width: number
  }

  /** How fast each layer of the land moves, as a share of the counter's speed. */
  export const DEFAULT_PARALLAX = { mountains: 0.15, hills: 0.4, land: 0.65, water: 0.8, path: 0.95 }
  /** How far below the horizon the river and the path run: nearer is lower and faster. */
  export const DEFAULT_FOREGROUND = { riverBelow: 80, pathBelow: 190 }
  /** Trees about every `spacing` pixels on screen, with this share left out at random. */
  export const DEFAULT_TREES = { spacing: 44, gaps: 0.15, scale: 0.8 }
  // Every tree changes season with the rest of the scene (treeDays 0): trees changing early
  // or late left orange and wintery trees side by side, an in-between state (Jasper, 2026-11-28).
  export const DEFAULT_SCROLL_SEASONS = { catchUpSeconds: 0.5, treeDays: 0, changeDays: 14, blossomShare: 0.2 }
  export const DEFAULT_BREEZE = { everySeconds: 9, degrees: 7 }
</script>

<script lang="ts">
  // The shop front and the scenery behind it (design brief, "The world" and "Windows and the
  // landscape"): you walk along inside the shop, so the wall and its windows pass by with the
  // counter, while the land outside moves more slowly the further away it is. Back to front:
  // the sky, far mountains, hills, the ground and trees, a river, a path, then the wall with
  // its windows. The river and path are low enough to show mostly when the case is lowered
  // for "all" and the windows show more ground (Jasper, 2026-11-28).
  // Now and then a breeze swings the noren. The sky, mountains, hills and frost follow the season in the middle
  // of the screen; the ground and trees are coloured by their own date.
  import { untrack } from 'svelte'
  import { coast } from '../../lib/glide.ts'
  import { createIdleScheduler } from '../../lib/idle-scheduler.ts'
  import { fractionOfYear, frostAt, sceneColoursAt } from '../../lib/seasons.ts'
  import type { TimeTrack } from '../../lib/time-track.ts'
  import { type Breeze, nextBreeze } from './breeze.ts'
  import { groundGradient, layerShift, plantTrees } from './scenery.ts'
  import ShopWindow, { type Transom } from './shop-window.svelte'
  import { slotsBetween, slotWidthOf, windowedStretch } from './shop-windows.ts'
  import SeasonalTree from './seasonal-tree.svelte'
  import {
    catchUp,
    seasonalTreeLook,
    seasonStepAt,
    stepColours,
    stepFrost,
    treeLead,
    treeNature,
  } from './scroll-seasons.ts'

  interface Props {
    track: TimeTrack
    /** The track x at the left edge of the screen. */
    offset: number
    windows: WindowRow
    panes?: 1 | 2
    transom?: Transom
    /** Where the ground meets the sky, in pixels from the top. */
    horizon: number
    /** How fast each distant layer moves, as a share of the counter's speed. */
    parallax?: { mountains: number; hills: number; land: number; water: number; path: number }
    foreground?: { riverBelow: number; pathBelow: number }
    trees?: { spacing: number; gaps: number; scale: number }
    /** How often a breeze blows in, on average, and how far it swings the noren. */
    breeze?: { everySeconds: number; degrees: number }
    layers?: Partial<Record<ShopLayer, boolean>>
    reduceMotion?: boolean
    /**
     * EXPERIMENT (scroll-seasons.ts): 'scroll' makes the ground and trees follow the middle
     * of the screen too, instead of keeping their own dates.
     */
    seasons?: 'place' | 'scroll'
    /**
     * With seasons by scroll: how long the scenery takes to catch up, how many days trees
     * differ by, how many days a change of season takes, and the share of trees that blossom.
     */
    scrollSeasons?: { catchUpSeconds: number; treeDays: number; changeDays: number; blossomShare: number }
  }

  let {
    track,
    offset = $bindable(),
    windows,
    panes = 2,
    transom = 'bar',
    horizon,
    parallax = DEFAULT_PARALLAX,
    foreground = DEFAULT_FOREGROUND,
    trees: treeSettings = DEFAULT_TREES,
    breeze = DEFAULT_BREEZE,
    layers = {},
    reduceMotion = false,
    seasons = 'place',
    scrollSeasons = DEFAULT_SCROLL_SEASONS,
  }: Props = $props()

  const DRAW_MARGIN_PX = 120
  // Little green buds on a spring tree's bare branches: [x, y, radius] in the tree's drawing.
  const BUDS = [
    [12, 30, 1.8], [14, 34, 1.4], [20, 28, 1.8], [18, 33, 1.3], [47, 22, 1.8], [45, 27, 1.4],
    [50, 30, 1.6], [24, 18, 1.8], [26, 23, 1.3], [35, 14, 1.8], [33, 19, 1.3], [38, 37, 1.4],
    [22, 46, 1.4], [30, 30, 1.5],
  ] as const
  const TREE_SEED = 7
  const TIME_DECAY_PER_FRAME = 0.94
  const FLICK_STALE_MS = 90
  const MILLISECONDS_PER_SECOND = 1000
  // The far mountains' and hills' outlines, as tiles repeated along the horizon.
  const MOUNTAINS_TILE = {
    width: 520,
    height: 240,
    path: 'M0 240 L0 150 Q60 90 110 118 Q170 36 240 108 Q300 70 350 128 Q420 58 470 118 Q500 140 520 150 L520 240 Z',
  }
  // The river's and path's wavy banks, as tiles repeated along them.
  const RIVER_TILE = {
    width: 320,
    height: 44,
    path: 'M0 7 Q80 0 160 5 T320 7 L320 37 Q240 44 160 38 T0 37 Z',
  }
  const PATH_TILE = {
    width: 260,
    height: 22,
    path: 'M0 4 Q65 0 130 3 T260 4 L260 18 Q195 22 130 19 T0 18 Z',
  }
  const HILLS_TILE = { width: 380, height: 170, path: 'M0 170 L0 92 Q95 38 190 78 Q285 122 380 92 L380 170 Z' }

  let viewWidth = $state(390)
  const shows = (layer: ShopLayer) => layers[layer] ?? true
  const maxOffset = $derived(Math.max(0, track.width - viewWidth))
  const middleYear = $derived(
    Math.min(track.yearAt(track.todayX), Math.max(track.firstYear, track.yearAt(offset + viewWidth / 2))),
  )
  // The scenery's date: the middle of the screen, or with seasons by scroll, catching up
  // with it a moment later so a fast flick doesn't strobe through the seasons.
  let sceneYear = $state(untrack(() => middleYear))
  let catchUpFrame = 0
  let lastFrameTime = 0
  const SCENE_SETTLED_YEARS = 0.0005
  $effect(() => {
    const target = middleYear
    if (seasons !== 'scroll' || reduceMotion || scrollSeasons.catchUpSeconds <= 0) {
      sceneYear = target
      return
    }
    if (catchUpFrame) return
    lastFrameTime = performance.now()
    catchUpFrame = requestAnimationFrame(stepCatchUp)
  })
  $effect(() => () => cancelAnimationFrame(catchUpFrame))

  function stepCatchUp(time: number) {
    sceneYear = catchUp({ from: sceneYear, to: middleYear, elapsedMs: time - lastFrameTime, seconds: scrollSeasons.catchUpSeconds })
    lastFrameTime = time
    if (Math.abs(sceneYear - middleYear) < SCENE_SETTLED_YEARS) {
      sceneYear = middleYear
      catchUpFrame = 0
      return
    }
    catchUpFrame = requestAnimationFrame(stepCatchUp)
  }

  const DAYS_PER_YEAR = 365
  const changeYears = $derived(scrollSeasons.changeDays / DAYS_PER_YEAR)
  // With seasons by scroll, each season holds one look and changes straight to the next.
  const sceneStep = $derived(seasons === 'scroll' ? seasonStepAt(fractionOfYear(sceneYear), { changeYears }) : null)
  const colours = $derived(sceneStep ? stepColours(sceneStep) : sceneColoursAt(fractionOfYear(sceneYear)))
  const winterShare = $derived(sceneStep ? stepFrost(sceneStep) : frostAt(fractionOfYear(sceneYear)))
  const frost = $derived(shows('frost') ? winterShare : 0)
  // The land layer reaches a screen's width past either end, as it slides less than the track.
  const landPad = $derived(viewWidth)
  const landShift = $derived(layerShift({ offset, viewWidth, speed: parallax.land }))
  const ground = $derived(
    seasons === 'scroll' ? colours.ground : groundGradient(track, { speed: parallax.land, pad: landPad }),
  )
  const trees = $derived(
    plantTrees({
      track,
      step: treeSettings.spacing,
      skipChance: treeSettings.gaps,
      seed: TREE_SEED,
      scale: treeSettings.scale,
      speed: parallax.land,
    }),
  )
  const visibleTrees = $derived(
    trees.filter((tree) => tree.x > -landShift - DRAW_MARGIN_PX && tree.x < -landShift + viewWidth + DRAW_MARGIN_PX),
  )
  const slotWidth = $derived(slotWidthOf(track, windows.perYear))
  const stretch = $derived(windowedStretch(track))
  const slots = $derived(
    slotsBetween({ track, windowsPerYear: windows.perYear, from: offset - DRAW_MARGIN_PX, to: offset + viewWidth + DRAW_MARGIN_PX }),
  )
  const windowLook = $derived({
    panes,
    transom,
    wall: shows('wall'),
    frame: shows('frames'),
    reflections: shows('reflections'),
  })

  // ---- a breeze now and then, as if a door opened ----

  let currentBreeze: Breeze = $state({ count: 0, degrees: 0 })

  /** Lets a breeze in now. */
  export function letBreezeIn() {
    if (reduceMotion) return
    currentBreeze = nextBreeze(currentBreeze, { degrees: breeze.degrees, random: Math.random })
  }

  $effect(() => {
    if (reduceMotion || breeze.everySeconds <= 0) return
    const scheduler = createIdleScheduler({
      meanIntervalMs: breeze.everySeconds * MILLISECONDS_PER_SECOND,
      random: Math.random,
    })
    scheduler.add(letBreezeIn)
    return scheduler.stop
  })

  // ---- dragging through time on the scenery ----

  let drag: { x: number; time: number; speed: number } | null = null
  let stopCoast: () => void = () => {}

  function moveTimeTo(target: number) {
    offset = Math.min(maxOffset, Math.max(0, target))
    return offset === target
  }

  function onpointerdown(event: PointerEvent & { currentTarget: HTMLElement }) {
    stopCoast()
    drag = { x: event.clientX, time: event.timeStamp, speed: 0 }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function onpointermove(event: PointerEvent) {
    if (!drag) return
    const moved = event.clientX - drag.x
    const elapsed = Math.max(1, event.timeStamp - drag.time)
    drag = { x: event.clientX, time: event.timeStamp, speed: moved / elapsed }
    moveTimeTo(offset - moved)
  }

  function onpointerup(event: PointerEvent) {
    if (!drag) return
    const isFlick = event.timeStamp - drag.time < FLICK_STALE_MS
    const speed = isFlick && !reduceMotion ? -drag.speed : 0
    drag = null
    if (speed === 0) return
    stopCoast = coast({ speed, decayPerFrame: TIME_DECAY_PER_FRAME, move: (distance) => moveTimeTo(offset + distance) })
  }

  function onwheel(event: WheelEvent) {
    event.preventDefault()
    stopCoast()
    moveTimeTo(offset + (event.deltaX || event.deltaY))
  }

  function maskImage(tile: typeof MOUNTAINS_TILE) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${tile.width}" height="${tile.height}"><path d="${tile.path}"/></svg>`
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
  }

  let rootElement: HTMLElement | undefined = $state()
  $effect(() => {
    const element = rootElement
    if (!element) return
    element.addEventListener('wheel', onwheel, { passive: false })
    return () => element.removeEventListener('wheel', onwheel)
  })
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  class="shop-front"
  aria-hidden="true"
  bind:this={rootElement}
  bind:clientWidth={viewWidth}
  style:--horizon={`${horizon}px`}
  style:--sky-top={colours['sky-top']}
  style:--sky-bottom={colours['sky-bottom']}
  style:--far={colours.far}
  style:--hill={colours.hill}
  style:--frost={frost}
  {onpointerdown}
  {onpointermove}
  {onpointerup}
  onpointercancel={() => (drag = null)}
>
  {#if shows('sky')}<div class="sky"></div>{/if}
  {#if shows('mountains')}
    <div class="mountains" style:mask-image={maskImage(MOUNTAINS_TILE)} style:mask-position={`${-offset * parallax.mountains}px 0`}></div>
  {/if}
  {#if shows('hills')}
    <div class="hills" style:mask-image={maskImage(HILLS_TILE)} style:mask-position={`${-offset * parallax.hills}px 0`}></div>
  {/if}

  {#snippet band(kind: 'water' | 'path', below: number, speed: number, tile: typeof RIVER_TILE)}
    <div
      class={kind}
      style:top={`calc(var(--horizon) + ${below}px)`}
      style:height={`${tile.height}px`}
      style:--shift={`${-offset * speed}px`}
      style:mask-image={maskImage(tile)}
      style:mask-size={`${tile.width}px ${tile.height}px`}
    ></div>
  {/snippet}

  {#if shows('land')}
    <div class="strip" style:translate={`${landShift}px 0`}>
      <div class="ground" style:left={`${-landPad}px`} style:width={`${parallax.land * track.width + 2 * landPad}px`} style:background={ground}></div>
      {#each visibleTrees as tree (tree.x)}
        <svg
          class="tree"
          viewBox="0 0 60 80"
          style:left={`${tree.x - tree.width / 2}px`}
          style:top={`calc(var(--horizon) + ${tree.sink - tree.height}px)`}
          style:width={`${tree.width}px`}
          style:height={`${tree.height}px`}
          style:--leaf={tree.leaf}
          style:--snowy={tree.snowy ?? 0}
        >
          {#if seasons === 'scroll'}
            {@const step = seasonStepAt(fractionOfYear(sceneYear + treeLead(tree.x, { mostDays: scrollSeasons.treeDays })), { changeYears })}
            <SeasonalTree look={seasonalTreeLook(step, treeNature(tree.x, { blossomShare: scrollSeasons.blossomShare }))} />
          {:else if tree.shape === 'leafy'}
            <path d="M30 80 L30 44 M30 56 L22 46 M30 52 L38 42" class="trunk" stroke-width="3" />
            <circle cx="21" cy="38" r="14" class="leaves" />
            <circle cx="39" cy="36" r="15" class="leaves" />
            <circle cx="30" cy="22" r="16" class="leaves" />
            <circle cx="25" cy="18" r="6" class="glint" />
          {:else if tree.shape === 'budding'}
            <path
              d="M30 80 L30 30 M30 58 L17 40 L12 30 M17 40 L20 28 M30 48 L43 32 L47 22 M43 32 L50 30 M30 36 L24 18 M30 30 L35 14"
              class="trunk"
              stroke-width="2.2"
            />
            <g class="buds">
              {#each BUDS as [x, y, r], index (index)}
                <circle cx={x} cy={y} {r} />
              {/each}
            </g>
          {:else}
            <path
              d="M30 80 L30 30 M30 58 L17 40 L12 30 M17 40 L20 28 M30 48 L43 32 L47 22 M43 32 L50 30 M30 36 L24 18 M30 30 L35 14"
              class="trunk"
              stroke-width="2.2"
            />
            <g class="snow">
              <ellipse cx="15" cy="34" rx="5" ry="2" />
              <ellipse cx="45" cy="27" rx="5" ry="2" />
              <ellipse cx="25" cy="21" rx="4" ry="1.8" />
              <ellipse cx="34" cy="17" rx="3.5" ry="1.6" />
            </g>
          {/if}
        </svg>
      {/each}
    </div>
  {/if}

  {#if shows('water')}{@render band('water', foreground.riverBelow, parallax.water, RIVER_TILE)}{/if}
  {#if shows('path')}{@render band('path', foreground.pathBelow, parallax.path, PATH_TILE)}{/if}

  <div class="strip wall-strip" style:width={`${track.width}px`} style:translate={`${-offset}px 0`}>
    {#if shows('wall')}
      <div class="plain-wall" style:left="0" style:width={`${stretch.start}px`}></div>
      <div class="plain-wall" style:left={`${stretch.end}px`} style:width={`${track.width - stretch.end}px`}></div>
    {/if}
    {#each slots as slot (slot.x)}
      <div class="slot" style:left={`${slot.x}px`} style:width={`${slotWidth + 1}px`}>
        <div class="slot-window" style:left={`${(slotWidth - windows.width) / 2}px`} style:top={`${windows.top}px`}>
          <ShopWindow
            width={windows.width}
            height={windows.bottom - windows.top}
            look={windowLook}
            norenYear={slot.isFirstOfYear && shows('noren') ? slot.year : null}
            breeze={currentBreeze}
          />
        </div>
      </div>
    {/each}
  </div>
  {#if shows('wall')}<div class="ceiling"></div>{/if}
</div>

<style>
  .shop-front {
    --mountains-rise: 150px;
    --hills-rise: 92px;
    position: absolute;
    inset: 0;
    overflow: hidden;
    touch-action: none;
    user-select: none;
  }

  .sky {
    position: absolute;
    inset: 0;
    background: linear-gradient(var(--sky-top), var(--sky-bottom) 70%);
  }

  .mountains,
  .hills {
    position: absolute;
    left: 0;
    right: 0;
    mask-repeat: repeat-x;
    pointer-events: none;
  }

  .mountains {
    mask-size: 520px 240px;
    top: calc(var(--horizon) - var(--mountains-rise));
    height: 240px;
    background: var(--far);
  }

  .hills {
    mask-size: 380px 170px;
    top: calc(var(--horizon) - var(--hills-rise));
    height: 170px;
    background: var(--hill);
  }

  .strip {
    position: absolute;
    left: 0;
    top: 0;
    height: 100%;
    will-change: translate;
  }

  .ground {
    position: absolute;
    top: var(--horizon);
    bottom: 0;
  }

  .tree {
    position: absolute;
    overflow: visible;
  }

  .tree .trunk {
    fill: none;
    stroke: var(--trunk);
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .tree .leaves {
    fill: var(--leaf);
  }

  .tree .glint {
    fill: rgb(255 255 255 / 22%);
  }

  .tree .buds {
    fill: var(--leaf-bud);
  }

  .tree .snow {
    fill: var(--snow);
    opacity: var(--snowy, 0);
  }

  /* A river nearer than the trees: it takes a little of the sky's colour, freezes over in
     winter, and catches a few glints that slide by with it. */
  .water,
  .path {
    position: absolute;
    left: 0;
    right: 0;
    mask-repeat: repeat-x;
    mask-position: var(--shift) 0;
    pointer-events: none;
  }

  .water {
    --open-water: color-mix(in oklab, var(--water) 70%, var(--sky-top));
    --glint: linear-gradient(90deg, transparent 12%, var(--water-glint) 12% 24%, transparent 24% 58%, var(--water-glint) 58% 63%, transparent 63%);
    background:
      var(--glint) var(--shift) 32% / 170px 2px repeat-x,
      var(--glint) calc(var(--shift) + 70px) 68% / 230px 2px repeat-x,
      color-mix(in oklab, var(--water-ice) calc(var(--frost) * 100%), var(--open-water));
  }

  /* A path nearer still, sandy, under snow in winter, with a few pebbles. */
  .path {
    background:
      radial-gradient(circle, var(--path-pebble) 0 1.4px, transparent 1.6px) var(--shift) 40% / 37px 9px repeat-x,
      radial-gradient(circle, var(--path-pebble) 0 1px, transparent 1.2px) calc(var(--shift) + 19px) 75% / 53px 8px repeat-x,
      color-mix(in oklab, var(--snow) calc(var(--frost) * 90%), var(--path));
  }

  .plain-wall {
    position: absolute;
    top: 0;
    bottom: 0;
    background: var(--shop-wall);
  }

  /* A slot is a piece of wall with one window in it; its window's wall shadow stops at its edges. */
  .slot {
    position: absolute;
    top: 0;
    bottom: 0;
    overflow: hidden;
  }

  .slot-window {
    position: absolute;
  }

  .ceiling {
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    height: 90px;
    background: linear-gradient(var(--shop-ceiling-shade), transparent);
    pointer-events: none;
  }
</style>
