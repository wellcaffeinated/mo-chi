<script lang="ts">
  import type { Snippet } from 'svelte'

  let { title, left, right }: { title: string; left?: Snippet; right?: Snippet } = $props()
</script>

<header class="top-bar">
  <div class="side">{@render left?.()}</div>
  <h1>{title}</h1>
  <div class="side right">{@render right?.()}</div>
</header>

<style>
  /* A rail of sign paper over whatever page it heads: on the wall pages it reads as one more
     paper on the wall, on the paper pages it melts into the page, and either way a steel
     hairline closes its bottom edge. */
  .top-bar {
    position: sticky;
    top: 0;
    z-index: 10;
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    height: calc(var(--bar-height) + env(safe-area-inset-top));
    padding: env(safe-area-inset-top) var(--space-4) 0;
    background: var(--sign-paper);
    box-shadow: inset 0 -1px 0 var(--metal);
  }
  h1 {
    font-family: var(--font-plaque);
    font-size: 20px;
    color: var(--ivory-ink);
  }
  .side {
    display: flex;
    gap: var(--space-2);
  }
  .right {
    justify-content: flex-end;
  }
  /* The wall controls' ivory discs. */
  .top-bar :global(.round-button) {
    display: inline-grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    border: none;
    background: var(--ivory-light);
    color: var(--ivory-ink);
    box-shadow: var(--shadow-soft);
    text-decoration: none;
    font-size: 20px;
    cursor: pointer;
  }
  /* A primary disc wears the case's pink, like the slip's own buttons. */
  .top-bar :global(.round-button.primary) {
    border: 1px solid var(--case-trim-dark);
    background: var(--case-trim);
    box-shadow: 0 2px 0 var(--case-trim-dark);
  }
</style>
