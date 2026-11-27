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
  .top-bar {
    position: sticky;
    top: 0;
    z-index: 10;
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    height: calc(var(--bar-height) + env(safe-area-inset-top));
    padding: env(safe-area-inset-top) var(--space-4) 0;
    background: var(--color-rice);
  }
  h1 {
    font-size: 20px;
  }
  .side {
    display: flex;
    gap: var(--space-2);
  }
  .right {
    justify-content: flex-end;
  }
  .top-bar :global(.round-button) {
    display: inline-grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    border: none;
    background: var(--color-surface);
    box-shadow: var(--shadow-soft);
    text-decoration: none;
    font-size: 20px;
    cursor: pointer;
  }
  .top-bar :global(.round-button.primary) {
    background: var(--color-sakura-deep);
    color: var(--color-surface);
  }
</style>
