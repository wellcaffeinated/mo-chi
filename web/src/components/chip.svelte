<script lang="ts">
  import type { Snippet } from 'svelte'

  let { href, children }: { href?: string; children: Snippet } = $props()
</script>

{#if href}
  <a class="chip" {href}>{@render children()}</a>
{:else}
  <span class="chip">{@render children()}</span>
{/if}

<style>
  .chip {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    padding: 2px 10px;
    border-radius: var(--radius-pill);
    background: var(--color-matcha);
    color: var(--color-matcha-deep);
    font-size: 13px;
    text-decoration: none;
    white-space: nowrap;
  }
</style>
