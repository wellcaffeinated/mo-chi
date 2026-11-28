<script lang="ts">
  import type { Snippet } from 'svelte'

  // A workbench page: the controls in a side panel (on top on a phone), the stage beside it.
  let { title, controls, children }: { title: string; controls: Snippet; children: Snippet } = $props()
</script>

<div class="bench">
  <aside class="panel">
    <a class="back" href="/workbench">‹ workbench</a>
    <h1>{title}</h1>
    {@render controls()}
  </aside>
  <main class="stage">
    {@render children()}
  </main>
</div>

<style>
  .bench {
    --bench-panel-width: 320px;
    --bench-stage-background: var(--color-rice);
    display: grid;
    grid-template-columns: var(--bench-panel-width) minmax(0, 1fr);
    min-height: 100dvh;
  }

  .panel {
    position: sticky;
    top: 0;
    height: 100dvh;
    overflow-y: auto;
    padding: var(--space-4);
    background: var(--color-surface);
    border-right: 1px solid var(--color-line);
    font-size: 14px;
  }

  h1 {
    margin: var(--space-2) 0 var(--space-4);
    font-size: 22px;
  }

  .back {
    color: var(--color-ink-soft);
    text-decoration: none;
  }

  /* minmax(0, 1fr) stops wide content (a long strip) from widening the page: it scrolls
     inside its own panel instead. */
  .stage {
    min-width: 0;
    padding: var(--space-5);
    background: var(--bench-stage-background);
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-5);
    align-content: start;
  }

  @media (width < 760px) {
    .bench {
      grid-template-columns: minmax(0, 1fr);
    }

    .panel {
      position: static;
      height: auto;
      max-height: 50dvh;
      border-right: 0;
      border-bottom: 1px solid var(--color-line);
    }

    .stage {
      padding: var(--space-4);
    }
  }
</style>
