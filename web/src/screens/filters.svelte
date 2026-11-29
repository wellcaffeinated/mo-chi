<script lang="ts">
  import { untrack } from 'svelte'
  import TopBar from '../components/top-bar.svelte'
  import type { NamedKind, NameOption } from '../lib/api.ts'
  import { activeFilters, clearFiltersPath, filtersFromUrl, toggleFilterPath } from '../lib/filters.ts'
  import { currentUrl, navigate } from '../lib/router.svelte.ts'
  import type { ScreenProps } from '../lib/screens.ts'

  let { api }: ScreenProps = $props()

  const SHEET = { path: '/filters' }
  const SECTIONS = [
    { kind: 'person', title: 'People' },
    { kind: 'place', title: 'Place' },
    { kind: 'mood', title: 'Moods' },
    { kind: 'tag', title: 'Tags' },
  ] as const satisfies { kind: NamedKind; title: string }[]

  const url = $derived(currentUrl())
  const filters = $derived(filtersFromUrl(url))
  const filterKey = $derived(JSON.stringify(filters))
  const selected = $derived(
    new Set(activeFilters(filters).map((filter) => `${filter.kind}:${filter.name}`)),
  )

  let search = $state('')
  let options = $state<Partial<Record<NamedKind, NameOption[]>>>({})
  let total = $state<number | null>(null)
  let error = $state<string | null>(null)

  const needle = $derived(search.trim().toLowerCase())
  const sections = $derived(
    SECTIONS.map(({ kind, title }) => ({
      kind,
      title,
      options: (options[kind] ?? [])
        .filter((option) => option.momentCount > 0 && option.name.toLowerCase().includes(needle))
        .sort((a, b) => b.momentCount - a.momentCount),
    })).filter((section) => section.options.length),
  )

  $effect(() => {
    untrack(() => {
      Promise.all(SECTIONS.map(({ kind }) => api.nameOptions(kind))).then(
        (lists) => {
          options = Object.fromEntries(SECTIONS.map(({ kind }, index) => [kind, lists[index]]))
        },
        (caught) => {
          error = caught instanceof Error ? caught.message : String(caught)
        },
      )
    })
  })

  $effect(() => {
    const key = filterKey
    untrack(() => {
      total = null
      api.yearCounts(filters).then(
        (counts) => {
          if (key === filterKey) total = counts.reduce((sum, { count }) => sum + count, 0)
        },
        (caught) => {
          error = caught instanceof Error ? caught.message : String(caught)
        },
      )
    })
  })

  // Replacing keeps "back" going to the timeline instead of through every toggle.
  function go(path: string) {
    navigate(path, { replace: true })
  }

  const showLabel = $derived(total === null ? 'Show mochi' : `Show ${total} mochi`)
  const timelinePath = $derived(`/timeline${url.search}`)
</script>

<TopBar title="Filter">
  {#snippet left()}
    <a class="round-button" href={timelinePath} aria-label="Back to the timeline">←</a>
  {/snippet}
  {#snippet right()}
    <a class="clear" href={clearFiltersPath(SHEET)} onclick={(event) => { event.preventDefault(); go(clearFiltersPath(SHEET)) }}>Clear all</a>
  {/snippet}
</TopBar>

<main>
  <input
    class="search"
    type="search"
    placeholder="Search people, places, moods, tags"
    aria-label="Search filters"
    bind:value={search}
  />

  {#if error}
    <p class="error">{error}</p>
  {/if}

  {#each sections as section (section.kind)}
    <section>
      <h2>{section.title}</h2>
      <div class="chips">
        {#each section.options as option (option.name)}
          <button
            type="button"
            class="chip"
            aria-pressed={selected.has(`${section.kind}:${option.name}`)}
            onclick={() => go(toggleFilterPath(url, { kind: section.kind, name: option.name }, SHEET))}
          >
            {#if option.emoji}{option.emoji}{' '}{/if}{option.name} <span class="count">{option.momentCount}</span>
          </button>
        {/each}
      </div>
    </section>
  {/each}

  {#if needle && sections.length === 0}
    <p class="status">Nothing matches "{search.trim()}".</p>
  {/if}
</main>

<div class="show-bar">
  <a class="show" href={timelinePath}>{showLabel}</a>
</div>

<style>
  main {
    max-width: 640px;
    margin: 0 auto;
    padding: 0 var(--space-4) calc(var(--tab-height) + var(--space-5) + env(safe-area-inset-bottom));
    display: grid;
    gap: var(--space-4);
  }
  .search {
    width: 100%;
    padding: var(--space-3);
    border: 1px solid var(--color-line);
    border-radius: var(--radius-pill);
    background: var(--color-surface);
    font: inherit;
    font-size: 16px;
  }
  h2 {
    margin-bottom: var(--space-2);
    font-size: 16px;
    color: var(--color-ink-soft);
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .chip {
    padding: 6px 12px;
    border: 1px solid var(--color-line);
    border-radius: var(--radius-pill);
    background: var(--color-surface);
    font-size: 14px;
    cursor: pointer;
  }
  .chip[aria-pressed='true'] {
    background: var(--color-matcha);
    border-color: var(--color-matcha-deep);
    color: var(--color-matcha-deep);
  }
  .count {
    color: var(--color-ink-soft);
    font-size: 12px;
  }
  .clear {
    align-self: center;
    font-size: 14px;
    color: var(--color-sakura-deep);
  }
  .show-bar {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    padding: var(--space-3) var(--space-4) calc(var(--space-3) + env(safe-area-inset-bottom));
    background: var(--color-rice);
  }
  .show {
    display: block;
    max-width: 640px;
    margin: 0 auto;
    padding: var(--space-3);
    border-radius: var(--radius-pill);
    background: var(--color-sakura-deep);
    color: var(--color-surface);
    text-align: center;
    font-weight: 700;
    text-decoration: none;
  }
  .error {
    color: var(--color-sakura-deep);
  }
  .status {
    text-align: center;
    color: var(--color-ink-soft);
  }
</style>
