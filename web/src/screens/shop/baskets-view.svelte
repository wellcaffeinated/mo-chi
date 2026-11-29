<script lang="ts">
  // The shop's baskets view (design brief, "Baskets view"): one woven basket per group on ivory
  // shelves, scrolled up and down, filling the area the shop gives it below the wall controls.
  // The shop renders it and calls `arrive` when a mochi is added.
  import { tick } from 'svelte'
  import BasketWall, { DEFAULT_WALL_LAYOUT } from '../../components/basket-wall/basket-wall.svelte'
  import { DEFAULT_BASKET_WIDTH, DEFAULT_HEAP } from '../../components/basket/basket.svelte'
  import { DEFAULT_WIGGLE } from '../../components/basket/basket-wiggle.ts'
  import Mochi from '../../components/mochi/mochi.svelte'
  import { fallDuration, DEFAULT_ARRIVAL_TIMES } from '../../components/add-mochi/arrival.ts'
  import type { BasketsGrouping } from '../../components/wall-controls/group-choices.ts'
  import type { IdleScheduler } from '../../lib/idle-scheduler.ts'
  import { basketKeyOf, basketsOf, scrollTopToReveal } from './baskets/basket-groups.ts'
  import type { ShopMoment } from './shop-moment.ts'

  interface Props {
    /** Every moment in the shop, including any just added. */
    moments: readonly ShopMoment[]
    grouping: BasketsGrouping
    reduceMotion: boolean
    /** The shop's shared scheduler for idle motions, or null for none. */
    idle?: IdleScheduler | null
    /** The mochi whose details are open, shown selected. */
    selectedId?: string | null
    /** A mochi was tapped: the shop opens its details sheet (from the baskets). */
    onopen: (id: string) => void
  }

  let { moments, grouping, reduceMotion, idle = null, selectedId = null, onopen }: Props = $props()

  // Room kept clear around an arriving mochi when the wall scrolls to it, so its basket shows too.
  const REVEAL_MARGIN_PX = 120
  // A smooth scroll that never reports its end (the wall is already there) must not hold the arrival.
  const SCROLL_GIVE_UP_MS = 1200

  let view: HTMLElement | undefined = $state()
  // The mochi on its way: its place in the heap waits, hidden, until its stand-in has landed.
  let arrivingId: string | null = $state(null)
  interface Faller {
    moment: ShopMoment
    left: number
    top: number
  }
  let faller: Faller | null = $state(null)
  let fallerElement: HTMLElement | undefined = $state()
  let fallerMochi: ReturnType<typeof Mochi> | undefined = $state()
  let generation = 0

  const baskets = $derived(basketsOf(moments, grouping, { arrivingId }))

  // The wall owns its scrolling element; the view reaches it for the arrival and the reset.
  const scroller = () => view?.querySelector<HTMLElement>('.basket-wall') ?? null

  // A new grouping is a new wall: start at the top.
  $effect(() => {
    void grouping
    scroller()?.scrollTo({ top: 0 })
  })

  $effect(() => () => {
    generation += 1
  })

  const tickPaint = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

  async function settled(animation: Animation) {
    await animation.finished.catch(() => {})
  }

  function scrollEnded(wall: HTMLElement): Promise<void> {
    return new Promise((resolve) => {
      const finish = () => {
        clearTimeout(giveUp)
        wall.removeEventListener('scrollend', finish)
        resolve()
      }
      const giveUp = setTimeout(finish, SCROLL_GIVE_UP_MS)
      wall.addEventListener('scrollend', finish)
    })
  }

  function newMochiButton(): HTMLElement | null {
    // The first in wall order is the one in the first basket the mochi belongs to.
    return view?.querySelector<HTMLElement>('button[aria-label^="a new mochi: "]') ?? null
  }

  async function bringIntoView(wall: HTMLElement, mochiElement: HTMLElement) {
    const rect = mochiElement.getBoundingClientRect()
    const top = scrollTopToReveal({
      scrollTop: wall.scrollTop,
      viewHeight: wall.clientHeight,
      top: rect.top - wall.getBoundingClientRect().top + wall.scrollTop,
      height: rect.height,
      margin: REVEAL_MARGIN_PX,
    })
    if (top === wall.scrollTop) return
    wall.scrollTo({ top, behavior: reduceMotion ? 'instant' : 'smooth' })
    if (!reduceMotion) await scrollEnded(wall)
  }

  async function dropFromAbove(moment: ShopMoment, mochiElement: HTMLElement, stillWanted: () => boolean) {
    const rect = mochiElement.getBoundingClientRect()
    const area = view?.getBoundingClientRect()
    if (!area) return
    faller = { moment, left: rect.left - area.left, top: rect.top - area.top }
    await tickPaint()
    if (!stillWanted() || !fallerElement) return
    const height = DEFAULT_ARRIVAL_TIMES.dropHeight
    const falling = fallerElement.animate(
      [
        { translate: `0 ${-height}px`, scale: '0.9 1.12', opacity: 0 },
        { opacity: 1, offset: 0.12 },
        { translate: '0 0', scale: '0.95 1.06', opacity: 1 },
      ],
      { duration: fallDuration(height, DEFAULT_ARRIVAL_TIMES.dropSpeed), easing: 'cubic-bezier(.5, 0, .6, 1)', fill: 'both' },
    )
    await settled(falling)
    if (!stillWanted()) return
    const squash = fallerMochi?.play('land')
    if (squash) await settled(squash)
  }

  /**
   * A mochi was just added (it is already in `moments`): bring its basket into view and show it
   * arriving on the heap. Resolves once it has landed; the shop then selects it.
   */
  export async function arrive(moment: ShopMoment): Promise<void> {
    generation += 1
    const mine = generation
    const stillWanted = () => mine === generation
    arrivingId = moment.id
    try {
      await tick()
      const wall = scroller()
      const mochiElement = newMochiButton()
      if (!wall || !mochiElement || basketKeyOf(baskets, moment.id) === null) return
      await bringIntoView(wall, mochiElement)
      if (!stillWanted() || reduceMotion) return
      await dropFromAbove(moment, mochiElement, stillWanted)
    } finally {
      // A newer arrival owns the state now; leave it alone.
      if (stillWanted()) {
        arrivingId = null
        faller = null
      }
    }
  }
</script>

<div
  class="baskets-view"
  bind:this={view}
  data-grouping={grouping}
>
  <BasketWall
    {baskets}
    layout={DEFAULT_WALL_LAYOUT}
    basketWidth={DEFAULT_BASKET_WIDTH}
    heap={DEFAULT_HEAP}
    wiggle={DEFAULT_WIGGLE}
    {reduceMotion}
    {idle}
    {selectedId}
    onselect={onopen}
  />
  {#if faller}
    <div class="faller" bind:this={fallerElement} style:left={`${faller.left}px`} style:top={`${faller.top}px`}>
      <Mochi
        bind:this={fallerMochi}
        moods={faller.moment.moods}
        seed={faller.moment.id}
        size={DEFAULT_HEAP.mochiSize}
        {reduceMotion}
        label="Falling into place"
      />
    </div>
  {/if}
</div>

<style>
  .baskets-view {
    position: relative;
    height: 100%;
    /* The drop comes in from above the wall, so it must not paint over the controls. */
    overflow: clip;
  }

  /* While its stand-in falls, the real new mochi waits in its place, out of sight. */
  .baskets-view :global(button[aria-label^='a new mochi: ']) {
    visibility: hidden;
  }

  /* The hidden mochi is revealed once the stand-in has landed, with no gap between. */
  .faller {
    position: absolute;
    z-index: 200;
    transform-origin: 50% 100%;
    pointer-events: none;
  }
</style>
