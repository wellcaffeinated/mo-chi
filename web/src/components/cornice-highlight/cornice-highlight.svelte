<script lang="ts">
  // The highlight controls in the case's cornice (design brief, "Cornice"): two rows, what
  // to highlight by (moods, people, places, tags, never the shelves' own kind), then which
  // one, each with its count. "none" lets the mochi settle back down. The values scroll
  // sideways when they don't fit; a new kind's values slide in.
  import { cubicOut } from 'svelte/easing'
  import { prefersReducedMotion } from 'svelte/motion'
  import type { Attachment } from 'svelte/attachments'
  import { fly } from 'svelte/transition'
  import type { GroupKind, Groupable } from '../../lib/groups.ts'
  import { type Highlight, highlightKinds, highlightValues, settleHighlight } from './highlight.ts'

  interface Props {
    moments: readonly Groupable[]
    /** What the shelves are grouped by; "all" when the case is lowered and has none. */
    shelvesBy: GroupKind | 'all'
    highlight: Highlight
    /** A colour swatch beside a value, such as a mood's colour; null for none. */
    swatchOf?: (kind: GroupKind, key: string) => string | null
    /** Overrides the system's reduced-motion setting. */
    reduceMotion?: boolean
  }

  let { moments, shelvesBy, highlight = $bindable(), swatchOf = () => null, reduceMotion }: Props = $props()

  const VALUES_SLIDE = { x: 16, durationMs: 260 }
  const reduced = $derived(reduceMotion ?? prefersReducedMotion.current)

  const kinds = $derived(highlightKinds(shelvesBy))
  const values = $derived(highlightValues(highlight.kind, moments))

  // When the shelves take over the highlighted kind, the highlight starts again on another;
  // when its value is gone, it is let go.
  $effect(() => {
    const settled = settleHighlight(highlight, { kinds, values })
    if (settled !== highlight) highlight = settled
  })

  function pickKind(kind: GroupKind) {
    if (kind === highlight.kind) return
    highlight = { kind, key: null }
  }

  function pickValue(key: string | null) {
    highlight = { ...highlight, key }
  }

  // The values row scrolls sideways; a mouse wheel scrolls it too, instead of moving the
  // case through time. The listener can't be passive, so it is added here.
  const scrollSideways: Attachment<HTMLElement> = (row) => {
    function onwheel(event: WheelEvent) {
      const sideways = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
      const canScroll = row.scrollWidth > row.clientWidth
      if (!canScroll) return
      event.preventDefault()
      event.stopPropagation()
      row.scrollLeft += sideways
    }
    row.addEventListener('wheel', onwheel, { passive: false })
    return () => row.removeEventListener('wheel', onwheel)
  }

  // The picked value scrolls into view, as after picking a kind the row starts at "none".
  const showWhenPicked: Attachment<HTMLElement> = (button) => {
    button.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
</script>

<div class="cornice-highlight" data-reduced={reduced || undefined}>
  <div class="kinds" role="group" aria-label="Highlight by">
    {#each kinds as kind (kind)}
      <button type="button" aria-pressed={kind === highlight.kind} onclick={() => pickKind(kind)}>{kind}</button>
    {/each}
  </div>
  <div class="values" role="group" aria-label={`Highlight one of the ${highlight.kind}`} {@attach scrollSideways}>
    {#key highlight.kind}
      <div class="value-list" in:fly={{ x: VALUES_SLIDE.x, duration: reduced ? 0 : VALUES_SLIDE.durationMs, easing: cubicOut }}>
        <button
          type="button"
          class="plaque"
          aria-pressed={highlight.key === null}
          onclick={() => pickValue(null)}
          {@attach highlight.key === null ? showWhenPicked : undefined}
        >
          <span class="label">none</span>
        </button>
        {#each values as value (value.key)}
          {@const swatch = swatchOf(highlight.kind, value.key)}
          {@const picked = value.key === highlight.key}
          <button type="button" class="plaque" aria-pressed={picked} onclick={() => pickValue(value.key)} {@attach picked ? showWhenPicked : undefined}>
            {#if swatch}<span class="swatch" style:background={swatch}></span>{/if}
            <span class="label">{value.label}</span>
            <small>{value.count}</small>
          </button>
        {/each}
      </div>
    {/key}
  </div>
</div>

<style>
  .cornice-highlight {
    --highlight-ink: var(--case-ink);
    --highlight-halo: var(--case-body-light);
    --highlight-plaque: var(--case-body-light);
    --highlight-plaque-edge: var(--metal);
    --highlight-picked: color-mix(in srgb, var(--case-trim) 30%, var(--case-body-light));
    --highlight-picked-edge: var(--case-trim-dark);
    --highlight-label-most: 11em;
    --highlight-row-inset: 12px;
    /* How far right of the plaques' left border the kinds start, words and underlines
       together, set by eye (Jasper, 2026-11-29). */
    --highlight-kind-nudge: 1px;
    --highlight-plaque-height: 20px;
    /* The serif sits low in its line, so the plaques' words (not their swatches or counts)
       are lifted to look centred. */
    --highlight-plaque-lift: 1.5px;
    --highlight-plaque-padding: 9px;
    --highlight-plaque-border: 1px;
    /* The two rows, centred in the cornice. */
    display: grid;
    grid-template-rows: auto auto;
    align-content: center;
    row-gap: 2px;
    height: 100%;
    font-family: var(--font-plaque);
    color: var(--highlight-ink);
  }

  .kinds {
    display: flex;
    align-items: baseline;
    gap: 14px;
    /* The kinds, words and underlines, start a little in from the first plaque's border. */
    padding: 0 var(--highlight-row-inset) 0 calc(var(--highlight-row-inset) + var(--highlight-kind-nudge));
    text-shadow: 0 0 3px var(--highlight-halo), 0 0 2px var(--highlight-halo);
  }

  .kinds button {
    padding: 0 0 1px;
    border: none;
    border-bottom: 1.5px solid transparent;
    background: none;
    font: inherit;
    font-size: 11.5px;
    font-weight: 500;
    color: inherit;
    opacity: 0.7;
    cursor: pointer;
    transition:
      opacity 0.25s,
      border-bottom-color 0.25s;
  }

  .kinds button[aria-pressed='true'] {
    opacity: 1;
    border-bottom-color: var(--highlight-picked-edge);
  }

  .values {
    display: flex;
    align-items: center;
    /* Room above and below for a picked plaque's glow, which the scrolling row would clip. */
    padding: 4px var(--highlight-row-inset);
    overflow-x: auto;
    scrollbar-width: none;
    touch-action: pan-x;
    overscroll-behavior-x: contain;
  }

  .value-list {
    display: flex;
    align-items: center;
    gap: 7px;
  }

  .plaque {
    flex: none;
    display: flex;
    align-items: center;
    gap: 5px;
    height: var(--highlight-plaque-height);
    padding: 0 var(--highlight-plaque-padding);
    border: var(--highlight-plaque-border) solid var(--highlight-plaque-edge);
    border-radius: 4px;
    background: var(--highlight-plaque);
    font: inherit;
    font-size: 12px;
    font-weight: 500;
    color: inherit;
    cursor: pointer;
    box-shadow: 0 1px 2px rgb(40 40 50 / 12%);
    transition:
      background-color 0.25s,
      border-color 0.25s,
      box-shadow 0.25s;
  }

  [data-reduced] .plaque,
  [data-reduced] .kinds button {
    transition: none;
  }

  .plaque[aria-pressed='true'] {
    border-color: var(--highlight-picked-edge);
    background: var(--highlight-picked);
    box-shadow:
      inset 0 0 0 1px var(--highlight-picked-edge),
      0 0 8px color-mix(in srgb, var(--case-trim) 45%, transparent);
  }

  .plaque:focus-visible,
  .kinds button:focus-visible {
    outline: 2px solid var(--metal-dark);
    outline-offset: 1px;
  }

  .label {
    translate: 0 calc(-1 * var(--highlight-plaque-lift));
    max-width: var(--highlight-label-most);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .plaque small {
    font-size: 10.5px;
    opacity: 0.65;
  }

  .swatch {
    flex: none;
    width: 9px;
    height: 9px;
    border-radius: 50%;
    box-shadow: inset 0 0 0 0.5px rgb(0 0 0 / 15%);
  }
</style>
