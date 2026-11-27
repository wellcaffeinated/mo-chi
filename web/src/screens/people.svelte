<script lang="ts">
  import { untrack } from 'svelte'
  import Avatar from '../components/avatar.svelte'
  import TabBar from '../components/tab-bar.svelte'
  import TopBar from '../components/top-bar.svelte'
  import type { Person, WithCount } from '../lib/api.ts'
  import { rankByCount, storyPath } from '../lib/name-lists.ts'
  import type { ScreenProps } from '../lib/screens.ts'

  let { api }: ScreenProps = $props()

  let people = $state<WithCount<Person>[] | null>(null)
  let error = $state<string | null>(null)
  let query = $state('')

  const shown = $derived(rankByCount(people ?? [], query))

  async function load() {
    try {
      people = await api.listPeople()
    } catch (caught) {
      error = caught instanceof Error ? caught.message : String(caught)
    }
  }

  $effect(() => {
    untrack(load)
  })
</script>

<TopBar title="People" />

<main>
  <input type="search" placeholder="Search people" aria-label="Search people" bind:value={query} />

  {#if error}
    <p class="status">Could not load people: {error}</p>
  {:else if !people}
    <p class="status">Loading…</p>
  {:else if shown.length === 0}
    <p class="status">{query ? 'Nobody matches that.' : 'No people yet.'}</p>
  {:else}
    <ul>
      {#each shown as person (person.id)}
        <li>
          <a href={storyPath('person', person.slug)}>
            <Avatar named={person} size={44} />
            <span class="text">
              <span class="name">{person.name}</span>
              {#if person.description}<span class="description">{person.description}</span>{/if}
            </span>
            <span class="count">{person.momentCount}</span>
          </a>
        </li>
      {/each}
    </ul>
  {/if}
</main>

<TabBar />

<style>
  main {
    max-width: 640px;
    margin: 0 auto;
    padding: 0 var(--space-4) calc(var(--tab-height) + var(--space-5) + env(safe-area-inset-bottom));
  }
  input {
    width: 100%;
    padding: var(--space-3) var(--space-4);
    border: 1px solid var(--color-line);
    border-radius: var(--radius-pill);
    background: var(--color-surface);
    font: inherit;
  }
  ul {
    list-style: none;
    margin: var(--space-3) 0 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  a {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-3);
    border-radius: var(--radius-card);
    background: var(--color-surface);
    box-shadow: var(--shadow-soft);
    text-decoration: none;
  }
  .text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .name {
    font-weight: 700;
  }
  .description {
    color: var(--color-ink-soft);
    font-size: 13px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .count {
    padding: 2px 10px;
    border-radius: var(--radius-pill);
    background: var(--color-kinako);
    font-size: 13px;
    font-weight: 700;
  }
  .status {
    text-align: center;
    color: var(--color-ink-soft);
  }
</style>
