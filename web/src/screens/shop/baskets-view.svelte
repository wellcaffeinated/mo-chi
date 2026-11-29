<script lang="ts">
  // The shop's baskets view (design brief, "Baskets view"): one woven basket per group on ivory
  // shelves, scrolled up and down, filling the area the shop gives it below the wall controls.
  //
  // STUB: this file fixes the contract between the shop (shop.svelte) and the baskets view.
  // The shop renders it and calls `arrive`; the view itself is being built separately.
  import type { BasketsGrouping } from '../../components/wall-controls/group-choices.ts'
  import type { IdleScheduler } from '../../lib/idle-scheduler.ts'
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

  /**
   * A mochi was just added (it is already in `moments`): bring its basket into view and show it
   * arriving on the heap. Resolves once it has landed; the shop then selects it.
   */
  export async function arrive(moment: ShopMoment): Promise<void> {
    void moment
  }
</script>

<div class="baskets-view" data-grouping={grouping} data-reduced={reduceMotion || undefined} data-idle={idle ? '' : undefined}>
  <p>The baskets come here: {moments.length} mochi.</p>
  {#if selectedId}<button type="button" onclick={() => onopen(selectedId ?? '')}>{selectedId}</button>{/if}
</div>

<style>
  .baskets-view {
    display: grid;
    place-items: center;
    height: 100%;
    color: var(--color-ink-soft);
  }
</style>
