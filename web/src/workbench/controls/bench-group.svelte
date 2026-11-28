<script lang="ts">
  import type { Snippet } from 'svelte'

  // A titled group of controls, folded away when `open` is false.
  let { title, open = true, children }: { title: string; open?: boolean; children: Snippet } = $props()
</script>

<details class="group" {open}>
  <summary>{title}</summary>
  <div class="fields">
    {@render children()}
  </div>
</details>

<style>
  .group {
    border-top: 1px solid var(--color-line);
    padding: var(--space-3) 0;
  }

  summary {
    font-family: var(--font-heading);
    font-weight: 700;
    cursor: pointer;
  }

  .fields {
    display: grid;
    gap: var(--space-3);
    padding-top: var(--space-3);
  }
</style>
