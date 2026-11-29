<script lang="ts">
  import { untrack } from 'svelte'
  import Chip from '../components/chip.svelte'
  import MomentCard from '../components/moment-card.svelte'
  import MoodMochi from '../components/mood-mochi.svelte'
  import TabBar from '../components/tab-bar.svelte'
  import TopBar from '../components/top-bar.svelte'
  import type { MomentView, YearCount } from '../lib/api.ts'
  import { activeFilters, filtersFromUrl, toggleFilterPath } from '../lib/filters.ts'
  import { dateColumn, yearOf } from '../lib/moment-dates.ts'
  import { moodFace } from '../lib/moods.ts'
  import { currentUrl } from '../lib/router.svelte.ts'
  import type { ScreenProps } from '../lib/screens.ts'

  let { api }: ScreenProps = $props()

  const PAGE_SIZE = 30

  const url = $derived(currentUrl())
  const filters = $derived(filtersFromUrl(url))
  const filterKey = $derived(JSON.stringify(filters))

  let moments = $state<MomentView[]>([])
  let total = $state<number | null>(null)
  let years = $state<YearCount[]>([])
  let loading = $state(false)
  let error = $state<string | null>(null)
  let scrolledAway = $state(false)

  const yearCount = $derived(new Map(years.map(({ year, count }) => [year, count])))
  const hasMore = $derived(total === null || moments.length < total)
  const groups = $derived(groupByYear(moments))

  function groupByYear(list: MomentView[]) {
    const byYear = new Map<string, MomentView[]>()
    for (const moment of list) {
      const year = yearOf(moment.occurredOn)
      byYear.set(year, [...(byYear.get(year) ?? []), moment])
    }
    return [...byYear.entries()].map(([year, items]) => ({ year, items }))
  }

  async function loadNextPage(forKey: string) {
    if (loading || !hasMore) return
    loading = true
    try {
      const page = await api.findMoments({ ...filters, limit: PAGE_SIZE, offset: moments.length })
      if (forKey !== filterKey) return
      moments = [...moments, ...page.items]
      total = page.total
    } catch (caught) {
      error = caught instanceof Error ? caught.message : String(caught)
    } finally {
      loading = false
    }
  }

  function restart(key: string) {
    moments = []
    total = null
    error = null
    api.yearCounts(filters).then((counts) => {
      if (key === filterKey) years = counts
    })
    loadNextPage(key)
  }

  // Only a filter change restarts the list; untrack keeps the list state itself from doing so.
  $effect(() => {
    const key = filterKey
    untrack(() => restart(key))
  })

  function watchSentinel(node: HTMLElement) {
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) loadNextPage(filterKey)
    })
    observer.observe(node)
    return { destroy: () => observer.disconnect() }
  }

  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
</script>

<svelte:window onscroll={() => (scrolledAway = window.scrollY > 600)} />

<TopBar title="mo-chi">
  {#snippet left()}
    <a class="round-button" href="/filters{url.search}" aria-label="Filter">☰</a>
  {/snippet}
  {#snippet right()}
    <a class="round-button primary" href="/moments/new" aria-label="Add a mochi">+</a>
  {/snippet}
</TopBar>

<main>
  {#if activeFilters(filters).length}
    <div class="active-filters" data-testid="active-filters">
      {#each activeFilters(filters) as filter (`${filter.kind}:${filter.name}`)}
        <Chip href={toggleFilterPath(url, filter, { path: '/timeline' })}>{filter.name} ✕</Chip>
      {/each}
    </div>
  {/if}

  {#each groups as group (group.year)}
    <section>
      <h2 class="year" data-testid="year-header">
        {group.year}
        <span class="count">{yearCount.get(group.year) ?? group.items.length} mochi</span>
      </h2>
      <ol>
        {#each group.items as moment (moment.id)}
          {@const column = dateColumn(moment.occurredOn)}
          <li>
            <div class="date">
              <span class="day">{column.day}</span>
              <span class="label">{column.label}</span>
            </div>
            <div class="marker"><MoodMochi face={moodFace(moment.moods)} /></div>
            <MomentCard {moment} />
          </li>
        {/each}
      </ol>
    </section>
  {/each}

  {#if error}
    <p class="status">Could not load moments: {error}</p>
  {:else if total === 0}
    <p class="status">No mochi here yet. Tap + to add one.</p>
  {:else if hasMore}
    <p class="status" use:watchSentinel>{loading ? 'Loading…' : ''}</p>
  {/if}
</main>

{#if scrolledAway}
  <button class="today" onclick={scrollToTop}>Today</button>
{/if}

<TabBar />

<style>
  main {
    padding: 0 var(--space-4) calc(var(--tab-height) + var(--space-5) + env(safe-area-inset-bottom));
    max-width: 640px;
    margin: 0 auto;
  }
  .active-filters {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    padding-bottom: var(--space-3);
  }
  .year {
    position: sticky;
    top: calc(var(--bar-height) + env(safe-area-inset-top));
    z-index: 5;
    display: flex;
    align-items: baseline;
    gap: var(--space-2);
    padding: var(--space-2) 0;
    background: var(--color-rice);
    font-size: 22px;
  }
  .count {
    font-family: var(--font-body);
    font-size: 13px;
    font-weight: 500;
    color: var(--color-ink-soft);
  }
  ol {
    list-style: none;
    margin: 0;
    padding: 0;
    position: relative;
  }
  ol::before {
    content: '';
    position: absolute;
    top: 0;
    bottom: 0;
    left: 61px;
    width: 2px;
    background: var(--color-line);
  }
  li {
    display: grid;
    grid-template-columns: 44px 36px minmax(0, 1fr);
    gap: 0 var(--space-1);
    align-items: start;
    padding: var(--space-2) 0;
  }
  .date {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding-top: var(--space-2);
  }
  .day {
    font-family: var(--font-heading);
    font-size: 24px;
    font-weight: 800;
    line-height: 1;
  }
  .label {
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.04em;
    color: var(--color-ink-soft);
  }
  .marker {
    position: relative;
    display: grid;
    place-items: center;
    padding-top: var(--space-2);
  }
  .status {
    text-align: center;
    color: var(--color-ink-soft);
    min-height: 40px;
  }
  .today {
    position: fixed;
    right: var(--space-4);
    bottom: calc(var(--tab-height) + var(--space-4) + env(safe-area-inset-bottom));
    z-index: 11;
    padding: var(--space-2) var(--space-4);
    border: none;
    border-radius: var(--radius-pill);
    background: var(--color-surface);
    box-shadow: var(--shadow-soft);
    font-weight: 700;
  }
</style>
