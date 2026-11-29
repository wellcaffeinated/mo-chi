<script lang="ts" module>
  import type { FeltMood } from '../../lib/feeling.ts'

  // A moment as the counter pile knows it (mochi-pile).
  export interface PileMochi {
    id: string
    moods: readonly FeltMood[]
    label?: string
  }
</script>

<script lang="ts" generics="Moment extends PileMochi">
  // The counter in "all" mode (docs/component-workbench.md, component 2): every mochi on the
  // counter, piled where moments are close in time. The piling rules are sketch X's
  // (docs/sketches/x-shop-windows.html, buildCounter) via pile-spots.ts. Sits inside the
  // counter strip next to the month labels; the strip's own time translation moves it.
  import { readFeeling } from '../../lib/feeling.ts'
  import { squatFor } from '../mochi/body-shape.ts'
  import Mochi from '../mochi/mochi.svelte'
  import { DEFAULT_PILE, pileSpots, type PileSettings } from './pile-spots.ts'

  interface Props {
    moments: readonly Moment[]
    /** Where a moment's time sits along the counter strip, px. */
    xOf: (moment: Moment) => number
    pile?: PileSettings
    reduceMotion?: boolean
    /** The highlighted mochi float; the rest dim. null: nothing highlighted. */
    floating?: ReadonlySet<string> | null
    selectedId?: string | null
    onselect?: (id: string) => void
  }

  let {
    moments,
    xOf,
    pile = DEFAULT_PILE,
    reduceMotion = false,
    floating = null,
    selectedId = null,
    onselect,
  }: Props = $props()

  const spots = $derived(
    pileSpots(moments, {
      ...pile,
      xOf,
      squatOf: (moment) => squatFor(readFeeling(moment.moods).average),
    }),
  )
</script>

<div class="piles">
  {#each spots as spot (spot.item.id)}
    <div
      class="pile-spot"
      style:left={`${spot.x}px`}
      style:bottom={`${spot.bottom}px`}
      style:z-index={spot.stack}
    >
      <Mochi
        moods={spot.item.moods}
        seed={spot.item.id}
        label={spot.item.label}
        size={pile.mochiSize}
        {reduceMotion}
        pose={spot.item.id === selectedId ? 'selected' : floating === null ? 'resting' : floating.has(spot.item.id) ? 'floating' : 'dimmed'}
        onselect={onselect ? () => onselect(spot.item.id) : undefined}
      />
    </div>
  {/each}
</div>

<style>
  /* Covers the whole counter, so only the mochi catch taps; the rest reaches what is behind. */
  .piles {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }

  .pile-spot {
    position: absolute;
    translate: -50% 0;
    pointer-events: auto;
  }
</style>