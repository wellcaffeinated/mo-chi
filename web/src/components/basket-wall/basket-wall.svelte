<script lang="ts" module>
  import type { BasketMochi } from '../basket/basket.svelte'

  /** One basket on the wall: a group and its mochi, oldest first. */
  export interface WallBasket {
    key: string
    label: string
    mochi: readonly BasketMochi[]
  }

  /** How the wall is laid out. */
  export interface WallLayout {
    perShelf: number
    /** Room between a shelf and the tallest heap on the shelf below it, in px. */
    shelfGap: number
    /** Room above the first shelf and below the last, in px. */
    endRoom: number
  }

  export const DEFAULT_WALL_LAYOUT: WallLayout = { perShelf: 2, shelfGap: 44, endRoom: 72 }
</script>

<script lang="ts">
  // The baskets view's wall (design brief, "Baskets view"): the shop wall with ivory
  // shelves, a basket per group, a few to a shelf, scrolled up and down. Every change in
  // the scroll speed jolts the mochi in the baskets on screen, so they wiggle; baskets off
  // screen are skipped, and their mochi have no idle motions.
  import type { Attachment } from 'svelte/attachments'
  import type { IdleScheduler } from '../../lib/idle-scheduler.ts'
  import Basket, { DEFAULT_BASKET_WIDTH, DEFAULT_HEAP, type HeapSettings } from '../basket/basket.svelte'
  import { DEFAULT_WIGGLE, type WigglePhysics } from '../basket/basket-wiggle.ts'
  import { createScrollJolts } from '../basket/scroll-jolts.ts'
  import { shelvesOf } from './wall-shelves.ts'

  interface Props {
    /** Biggest group first, the "none" group last. */
    baskets: readonly WallBasket[]
    layout?: WallLayout
    basketWidth?: number
    heap?: HeapSettings
    wiggle?: WigglePhysics
    /** Changes in scroll speed smaller than this (px/frame) don't jolt the mochi. */
    smallestJolt?: number
    reduceMotion?: boolean
    idle?: IdleScheduler | null
    selectedId?: string | null
    onselect?: (id: string) => void
    /** Each jolt, for the workbench's readout. */
    onjolt?: (amount: number) => void
  }

  let {
    baskets,
    layout = DEFAULT_WALL_LAYOUT,
    basketWidth = DEFAULT_BASKET_WIDTH,
    heap = DEFAULT_HEAP,
    wiggle = DEFAULT_WIGGLE,
    smallestJolt = 0.5,
    reduceMotion,
    idle = null,
    selectedId = null,
    onselect,
    onjolt,
  }: Props = $props()

  // Shelves this far outside the wall still count as on screen, so their mochi are already
  // wiggling as they scroll in.
  const ON_SCREEN_MARGIN = '120px 0px'

  const shelves = $derived(shelvesOf(baskets, { perShelf: layout.perShelf }))
  const basketRefs: Record<string, ReturnType<typeof Basket> | undefined> = $state({})
  let onScreen: ReadonlySet<number> = $state(new Set())
  let wall: HTMLElement | undefined = $state()

  function joltOnScreen(amount: number) {
    onjolt?.(amount)
    for (const index of onScreen) {
      for (const basket of shelves[index] ?? []) basketRefs[basket.key]?.jolt(amount)
    }
  }

  const jolts = $derived(
    createScrollJolts({ read: () => wall?.scrollTop ?? 0, onjolt: joltOnScreen, smallest: smallestJolt }),
  )
  $effect(() => jolts.stop)

  // One observer for the wall, telling which shelves are on screen.
  let observer: IntersectionObserver | undefined = $state()
  $effect(() => {
    if (!wall) return
    const watching = new IntersectionObserver(markOnScreen, { root: wall, rootMargin: ON_SCREEN_MARGIN })
    observer = watching
    return () => watching.disconnect()
  })

  function markOnScreen(entries: IntersectionObserverEntry[]) {
    const next = new Set(onScreen)
    for (const entry of entries) {
      const index = Number((entry.target as HTMLElement).dataset.shelf)
      if (entry.isIntersecting) next.add(index)
      else next.delete(index)
    }
    onScreen = next
  }

  const watchShelf: Attachment<HTMLElement> = (element) => {
    const watching = observer
    if (!watching) return
    watching.observe(element)
    return () => watching.unobserve(element)
  }
</script>

<div
  class="basket-wall"
  bind:this={wall}
  onscroll={jolts.wake}
  style:--wall-per-shelf={layout.perShelf}
  style:--wall-shelf-gap={`${layout.shelfGap}px`}
  style:--wall-end-room={`${layout.endRoom}px`}
>
  {#each shelves as shelf, index (shelf.map((basket) => basket.key).join('\n'))}
    <div class="shelf" data-shelf={index} {@attach watchShelf}>
      {#each shelf as basket (basket.key)}
        <div class="slot">
          <Basket
            bind:this={basketRefs[basket.key]}
            label={basket.label}
            mochi={basket.mochi}
            width={basketWidth}
            {heap}
            {wiggle}
            {reduceMotion}
            idle={onScreen.has(index) ? idle : null}
            {selectedId}
            {onselect}
          />
        </div>
      {/each}
    </div>
  {/each}
</div>

<style>
  .basket-wall {
    --wall-plank-height: 14px;
    /* The shelves match the display case: ivory with a steel edge (Jasper, 2026-11-28). */
    --wall-plank: var(--case-body);
    --wall-plank-light: var(--case-body-light);
    --wall-plank-edge: var(--metal);
    --wall-plank-edge-dark: var(--metal-dark);
    height: 100%;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: var(--wall-end-room) 8px;
    background:
      repeating-linear-gradient(83deg, transparent 0 7px, var(--basket-wall-fibre) 7px 8px, transparent 8px 19px),
      var(--basket-wall);
  }

  /* An ivory shelf with a steel edge, the baskets standing on it in columns, so a short
     last shelf keeps them where they would be. Nothing clips a shelf, so a mochi jumping
     off the top of its heap stays in sight. */
  .shelf {
    position: relative;
    display: grid;
    grid-template-columns: repeat(var(--wall-per-shelf), minmax(0, 1fr));
    align-items: end;
    justify-items: center;
    padding-bottom: var(--wall-plank-height);
  }

  .shelf + .shelf {
    margin-top: var(--wall-shelf-gap);
  }

  .shelf::after {
    content: '';
    position: absolute;
    left: -8px;
    right: -8px;
    bottom: 0;
    height: var(--wall-plank-height);
    border-top: 2px solid var(--wall-plank-edge);
    background: linear-gradient(var(--wall-plank-light), var(--wall-plank) 40%);
    box-shadow:
      inset 0 3px 0 -1px var(--wall-plank-edge-dark),
      0 6px 10px var(--basket-shadow);
  }

  .slot {
    position: relative;
    z-index: 1;
  }
</style>
