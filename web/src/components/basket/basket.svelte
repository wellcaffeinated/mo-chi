<script lang="ts" module>
  import type { FeltMood } from '../../lib/feeling.ts'

  export interface BasketMochi {
    id: string
    moods: readonly FeltMood[]
    label: string
  }

  export interface HeapSettings {
    mochiSize: number
    spacing: number
    rowRise: number
    jitter: number
  }

  // Tuned with Jasper, 2026-11-28.
  export const DEFAULT_HEAP: HeapSettings = { mochiSize: 30, spacing: 0.9, rowRise: 0.67, jitter: 3.5 }
  export const DEFAULT_BASKET_WIDTH = 140
</script>

<script lang="ts">
  // One basket: a woven bamboo basket with a paper price tag naming its group, and the
  // group's mochi heaped on its rim, oldest at the bottom (design brief, "Baskets view").
  // The mochi start in place and wiggle a little when the wall scrolls: the parent passes
  // each change in scroll speed to `jolt`.
  import { prefersReducedMotion } from 'svelte/motion'
  import type { IdleScheduler } from '../../lib/idle-scheduler.ts'
  import Mochi from '../mochi/mochi.svelte'
  import { heapOnRim } from './basket-heap.ts'
  import { createWobbles, DEFAULT_WIGGLE, joltWobbles, stepWobbles, type WigglePhysics, wobbleTransform } from './basket-wiggle.ts'

  interface Props {
    /** The group's name, on the price tag. */
    label: string
    /** Oldest first: the oldest sit on the rim, the newest on top. */
    mochi: readonly BasketMochi[]
    /** The rim's width in px. */
    width?: number
    heap?: HeapSettings
    wiggle?: WigglePhysics
    reduceMotion?: boolean
    idle?: IdleScheduler | null
    selectedId?: string | null
    onselect?: (id: string) => void
  }

  let {
    label,
    mochi,
    width = DEFAULT_BASKET_WIDTH,
    heap = DEFAULT_HEAP,
    wiggle = DEFAULT_WIGGLE,
    reduceMotion,
    idle = null,
    selectedId = null,
    onselect,
  }: Props = $props()

  // The tallest mochi (a bright one) is about as tall as it is wide.
  const TALLEST_SHARE = 1.02

  const reduced = $derived(reduceMotion ?? prefersReducedMotion.current)
  const spots = $derived(heapOnRim(mochi.length, { width, ...heap, seed: label }))
  const rowCount = $derived((spots.at(-1)?.row ?? -1) + 1)
  const heapHeight = $derived(Math.max(...spots.map((spot) => spot.lift), 0) + heap.mochiSize * TALLEST_SHARE)
  const wobbles = $derived(createWobbles(mochi.map((item, index) => ({ seed: item.id, row: spots[index]?.row ?? 0 })), wiggle))
  const wiggleElements: HTMLElement[] = $state([])
  let frame: number | null = null

  /** A change in the wall's scroll speed, in px/frame. */
  export function jolt(amount: number) {
    if (reduced) return
    joltWobbles(wobbles, amount, wiggle)
    frame ??= requestAnimationFrame(animate)
  }

  function animate() {
    const moving = stepWobbles(wobbles, wiggle)
    for (const [index, wobble] of wobbles.entries()) {
      const element = wiggleElements[index]
      if (element) element.style.transform = wobbleTransform(wobble)
    }
    frame = moving ? requestAnimationFrame(animate) : null
  }

  $effect(() => () => {
    if (frame !== null) cancelAnimationFrame(frame)
  })
</script>

<div class="basket" style:--basket-width={`${width}px`}>
  <div class="heap" style:height={`${heapHeight}px`}>
    {#each mochi as item, index (item.id)}
      {@const spot = spots[index]}
      {#if spot}
        <div class="spot" style:left={`${spot.x}px`} style:bottom={`${spot.lift}px`} style:z-index={rowCount - spot.row}>
          <span class="wiggle" bind:this={wiggleElements[index]}>
            <Mochi
              moods={item.moods}
              seed={item.id}
              size={heap.mochiSize}
              label={item.label}
              reduceMotion={reduced}
              {idle}
              pose={item.id === selectedId ? 'selected' : 'resting'}
              onselect={() => onselect?.(item.id)}
            />
          </span>
        </div>
      {/if}
    {/each}
  </div>
  <span class="weave"></span>
  <span class="price-tag">{label}<small>{mochi.length} mochi</small></span>
</div>

<style>
  .basket {
    --basket-weave-height: 34px;
    /* How far the bottom row sits down behind the rim, so the mochi look nestled. */
    --basket-sink: 4px;
    position: relative;
    width: var(--basket-width);
  }

  .heap {
    position: relative;
    margin-bottom: calc(-1 * var(--basket-sink));
  }

  .spot {
    position: absolute;
    translate: -50% 0;
  }

  .wiggle {
    display: block;
    transform-origin: 50% 100%;
    will-change: transform;
  }

  .weave {
    position: relative;
    z-index: 100;
    display: block;
    height: var(--basket-weave-height);
    pointer-events: none;
    border-radius: 6px 6px 46% 46% / 6px 6px 70% 70%;
    background:
      repeating-linear-gradient(60deg, transparent 0 5px, var(--basket-weave-shadow) 5px 6px),
      repeating-linear-gradient(-60deg, transparent 0 5px, var(--basket-weave-light) 5px 6px),
      linear-gradient(var(--basket-bamboo), var(--basket-bamboo-dark));
    box-shadow:
      inset 0 -6px 10px var(--basket-shade),
      0 3px 4px var(--basket-shadow);
  }

  /* The rim, a little wider than the basket, in front of the bottom row. */
  .weave::before {
    content: '';
    position: absolute;
    left: -3px;
    right: -3px;
    top: -4px;
    height: 8px;
    border-radius: 6px;
    background: linear-gradient(var(--basket-bamboo), var(--basket-rim));
    box-shadow: 0 1px 1px var(--basket-shadow);
  }

  .price-tag {
    position: absolute;
    z-index: 101;
    /* Hung on the front of the basket, so it never sticks out past the shelf. */
    left: 22%;
    bottom: -2px;
    width: max-content;
    max-width: min(9em, calc(var(--basket-width) * 0.78));
    rotate: 8deg;
    transform-origin: 0 50%;
    padding: 3px 9px 4px 14px;
    background: var(--price-tag-paper);
    clip-path: polygon(8px 0, 100% 0, 100% 100%, 8px 100%, 0 50%);
    font-family: var(--font-hand);
    font-size: 12.5px;
    line-height: 1.15;
    overflow-wrap: break-word;
    box-shadow: 0 1px 2px var(--basket-shadow);
  }

  .price-tag small {
    display: block;
    font-family: var(--font-body);
    font-size: 9.5px;
    color: var(--details-ink-soft);
  }

  /* The hole the string goes through. */
  .price-tag::before {
    content: '';
    position: absolute;
    left: 4px;
    top: 50%;
    width: 4px;
    height: 4px;
    translate: 0 -50%;
    border-radius: 50%;
    background: var(--basket-wall);
    box-shadow: inset 0 0 0 1px var(--price-tag-string);
  }
</style>
