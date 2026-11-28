<script lang="ts">
  import type { ScreenProps } from '../lib/screens.ts'
  import { BENCHES } from './benches.ts'

  // Screens are given the api and the route's params; the workbench needs neither.
  let _screen: Partial<ScreenProps> = $props()
</script>

<main class="index">
  <h1>mo-chi workbench</h1>
  <p>Each element of the mochi shop on its own, with controls. See docs/component-workbench.md.</p>
  <ul>
    {#each BENCHES as bench (bench.path)}
      <li>
        <a href={bench.path}>{bench.name}</a>
        <span>{bench.summary}</span>
      </li>
    {/each}
  </ul>
</main>

<style>
  .index {
    max-width: 640px;
    margin: 0 auto;
    padding: var(--space-5) var(--space-4);
  }

  ul {
    padding: 0;
    list-style: none;
    display: grid;
    gap: var(--space-3);
  }

  li {
    display: grid;
    gap: var(--space-1);
    padding: var(--space-3) var(--space-4);
    background: var(--color-surface);
    border-radius: var(--radius-card);
    box-shadow: var(--shadow-soft);
  }

  a {
    font-family: var(--font-heading);
    font-weight: 700;
  }

  span {
    color: var(--color-ink-soft);
  }
</style>
