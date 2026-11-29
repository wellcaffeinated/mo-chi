<script lang="ts">
  import { currentUrl } from '../lib/router.svelte.ts'

  const TABS = [
    { href: '/timeline', label: 'Timeline', matches: (path: string) => path === '/timeline' },
    { href: '/people', label: 'People', matches: (path: string) => path.startsWith('/people') },
  ]

  const path = $derived(currentUrl().pathname)
</script>

<nav class="tab-bar">
  {#each TABS as tab (tab.href)}
    <a href={tab.href} aria-current={tab.matches(path) ? 'page' : undefined}>{tab.label}</a>
  {/each}
</nav>

<style>
  .tab-bar {
    position: fixed;
    inset: auto 0 0 0;
    z-index: 10;
    display: flex;
    justify-content: space-around;
    height: calc(var(--tab-height) + env(safe-area-inset-bottom));
    padding-bottom: env(safe-area-inset-bottom);
    background: var(--color-surface);
    border-top: 1px solid var(--color-line);
  }
  a {
    flex: 1;
    display: grid;
    place-items: center;
    text-decoration: none;
    color: var(--color-ink-soft);
    font-weight: 600;
  }
  a[aria-current='page'] {
    color: var(--color-sakura-deep);
  }
</style>
