<script lang="ts">
  // The shop wall's controls at the top of the journey screen (design brief, "Journey view",
  // item 1): the app bar (menu, journey/baskets, add), the readout in the middle (the season
  // line and how long ago it is, or the baskets' title and count) and group by. It has no box
  // of its own: it sits on the wall. Everything is placed in rows of fixed height and the text
  // is centred, so the season line changing while the wall scrolls never moves the controls.
  import {
    BASKETS_GROUPINGS,
    type BasketsGrouping,
    JOURNEY_GROUPINGS,
    type JourneyGrouping,
    VIEW_CHOICES,
    type WallView,
  } from './group-choices.ts'
  import { readoutLines } from './readout-lines.ts'
  import SegmentedControl from './segmented-control.svelte'

  interface Props {
    view: WallView
    /** Each view keeps its own grouping. */
    journeyGrouping: JourneyGrouping
    basketsGrouping: BasketsGrouping
    /** The date in the middle of the screen, as a decimal year. */
    middleYear: number
    /** Today, as a decimal year. */
    today: number
    /** All the mochi, for the baskets' readout. */
    mochiCount: number
    onmenu?: () => void
    onadd?: () => void
  }

  let {
    view = $bindable(),
    journeyGrouping = $bindable(),
    basketsGrouping = $bindable(),
    middleYear,
    today,
    mochiCount,
    onmenu,
    onadd,
  }: Props = $props()

  const lines = $derived(readoutLines({ view, middleYear, today, mochiCount }))
</script>

<div class="wall-controls">
  <div class="bar">
    <!-- Drawn icons, not text: a glyph sits where its font puts it, never quite in the middle. -->
    <button type="button" class="round" aria-label="Menu" onclick={() => onmenu?.()}>
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h14" /></svg>
    </button>
    <div class="view">
      <SegmentedControl label="View" options={VIEW_CHOICES} value={view} onpick={(next) => (view = next)} />
    </div>
    <button type="button" class="round add" aria-label="Add a mochi" onclick={() => onadd?.()}>
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5v17M3.5 12h17" /></svg>
    </button>
  </div>

  <div class="readout">
    <p class="title">{lines.title}</p>
    <p class="detail">{lines.detail}</p>
  </div>

  <div class="grouping">
    {#if view === 'journey'}
      <SegmentedControl
        label="Group the shelves by"
        options={JOURNEY_GROUPINGS}
        value={journeyGrouping}
        onpick={(next) => (journeyGrouping = next)}
      />
    {:else}
      <SegmentedControl
        label="Group the baskets by"
        options={BASKETS_GROUPINGS}
        value={basketsGrouping}
        onpick={(next) => (basketsGrouping = next)}
      />
    {/if}
  </div>
</div>

<style>
  .wall-controls {
    display: grid;
    gap: var(--wall-gap);
    padding: calc(var(--wall-pad-top) + env(safe-area-inset-top, 0px))
      calc(var(--wall-pad-side) + env(safe-area-inset-right, 0px)) var(--wall-pad-bottom)
      calc(var(--wall-pad-side) + env(safe-area-inset-left, 0px));
    color: var(--wall-ink);
    font-family: var(--wall-font-body);
  }

  .bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-2);
  }

  .view {
    --wall-seg-font-size: var(--wall-view-font-size);
    --wall-seg-padding: var(--wall-view-padding);
  }

  .round {
    display: grid;
    place-items: center;
    flex: none;
    width: var(--wall-button-size);
    height: var(--wall-button-size);
    padding: 0;
    border: 1px solid var(--wall-button-edge);
    border-radius: 50%;
    background: var(--wall-button-bg);
    color: var(--wall-button-ink);
    box-shadow: var(--wall-button-shadow);
    cursor: pointer;
  }

  .add {
    border-color: var(--wall-add-edge);
    background: var(--wall-add-bg);
    color: var(--wall-add-ink);
  }

  .icon {
    width: var(--wall-icon-size);
    height: var(--wall-icon-size);
    fill: none;
    stroke: currentColor;
    stroke-width: var(--wall-icon-stroke);
    stroke-linecap: round;
  }

  .round:focus-visible {
    outline: 2px solid var(--wall-focus);
    outline-offset: 2px;
  }

  /* Two lines of fixed height, centred and never wrapped: a new season line can be wider or
     narrower than the last without moving anything. */
  .readout {
    text-align: center;
  }

  .readout p {
    margin: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .title {
    height: var(--wall-title-height);
    font-family: var(--wall-font-season);
    font-size: var(--wall-title-size);
    line-height: var(--wall-title-height);
  }

  .detail {
    height: var(--wall-detail-height);
    color: var(--wall-ink-soft);
    font-size: var(--wall-detail-size);
    line-height: var(--wall-detail-height);
  }

  /* No "group by" label: the choices say it (Jasper, 2026-11-29). */
  .grouping {
    display: flex;
    justify-content: center;
    margin-top: var(--wall-grouping-space);
    --wall-seg-font-size: var(--wall-group-font-size);
    --wall-seg-padding: var(--wall-group-padding);
  }
</style>
