<script lang="ts">
  // EXPERIMENT, see scroll-seasons.ts: one tree whose parts come and go with the season.
  // The crown sits over the bare branches and grows in from the middle; buds and snow fade.
  import type { SeasonalTreeLook } from './scroll-seasons.ts'

  let { look }: { look: SeasonalTreeLook } = $props()

  // Buds on the bare branches: [x, y, radius] in the tree's drawing (viewBox 0 0 60 80).
  const BUDS = [
    [12, 30, 1.8],
    [14, 34, 1.4],
    [20, 28, 1.8],
    [18, 33, 1.3],
    [47, 22, 1.8],
    [45, 27, 1.4],
    [50, 30, 1.6],
    [24, 18, 1.8],
    [26, 23, 1.3],
    [35, 14, 1.8],
    [33, 19, 1.3],
    [38, 37, 1.4],
    [22, 46, 1.4],
    [30, 30, 1.5],
  ] as const
  // Cherry blossoms are puffier than leaf buds.
  const BLOSSOM_SIZE = 1.8
  // The crown starts this small as it grows in, and shrinks back as it falls.
  const SMALLEST_CROWN = 0.35
</script>

<path
  d="M30 80 L30 30 M30 58 L17 40 L12 30 M17 40 L20 28 M30 48 L43 32 L47 22 M43 32 L50 30 M30 36 L24 18 M30 30 L35 14"
  class="trunk"
  stroke-width="2.2"
/>
{#if look.buds > 0}
  <g class="buds" data-blossom={look.blossomBuds || undefined} opacity={look.buds}>
    {#each BUDS as [x, y, r], index (index)}
      <circle cx={x} cy={y} r={look.blossomBuds ? r * BLOSSOM_SIZE : r} />
    {/each}
  </g>
{/if}
{#if look.leaves > 0}
  <g
    class="crown"
    opacity={Math.min(1, look.leaves * 1.5)}
    style:fill={look.colour}
    style:scale={SMALLEST_CROWN + (1 - SMALLEST_CROWN) * look.leaves}
  >
    <circle cx="21" cy="38" r="14" />
    <circle cx="39" cy="36" r="15" />
    <circle cx="30" cy="22" r="16" />
    <circle cx="25" cy="18" r="6" class="glint" />
  </g>
{/if}
{#if look.snow > 0}
  <g class="snow" opacity={look.snow}>
    <ellipse cx="15" cy="34" rx="5" ry="2" />
    <ellipse cx="45" cy="27" rx="5" ry="2" />
    <ellipse cx="25" cy="21" rx="4" ry="1.8" />
    <ellipse cx="34" cy="17" rx="3.5" ry="1.6" />
  </g>
{/if}

<style>
  .trunk {
    fill: none;
    stroke: var(--trunk);
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .buds {
    fill: var(--leaf-bud);
  }

  .buds[data-blossom] {
    fill: var(--leaf-blossom);
  }

  .crown {
    transform-box: fill-box;
    transform-origin: 50% 70%;
  }

  .glint {
    fill: rgb(255 255 255 / 22%);
  }

  .snow {
    fill: var(--snow);
  }
</style>
