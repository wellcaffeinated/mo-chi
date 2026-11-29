<script lang="ts">
  // The list of one kind of name, most used first, each row linking to its edit page.
  import { untrack } from 'svelte'
  import Avatar from '../../components/avatar.svelte'
  import TopBar from '../../components/top-bar.svelte'
  import { valenceColour } from '../../lib/mood-colours.ts'
  import { rankByCount } from '../../lib/name-lists.ts'
  import type { ScreenProps } from '../../lib/screens.ts'
  import { editPath, kindFromPath, listNames, type NameRecord, recordKey } from './name-kinds.ts'

  let { api, params }: ScreenProps = $props()

  const info = $derived(kindFromPath(params.kind))

  let names = $state<NameRecord[] | null>(null)
  let error = $state<string | null>(null)
  let query = $state('')

  const shown = $derived(rankByCount(names ?? [], query))

  async function load(forKind: NonNullable<typeof info>) {
    names = null
    error = null
    try {
      const loaded = await listNames(api, forKind.kind)
      if (forKind === info) names = loaded
    } catch (caught) {
      error = caught instanceof Error ? caught.message : String(caught)
    }
  }

  $effect(() => {
    const forKind = info
    if (forKind) untrack(() => load(forKind))
  })

  function moodValence(record: NameRecord): number | null | undefined {
    return 'valence' in record ? record.valence : undefined
  }
</script>

{#if !info}
  <main class="not-found">
    <h1>Nothing here</h1>
    <p><a href="/">Back to the shop</a></p>
  </main>
{:else}
  <TopBar title={info.title}>
    {#snippet left()}
      <a class="round-button" href="/" aria-label="Back to the shop">←</a>
    {/snippet}
  </TopBar>

  <main>
    <input
      type="search"
      placeholder="Search {info.title.toLowerCase()}"
      aria-label="Search {info.title.toLowerCase()}"
      bind:value={query}
    />

    {#if error}
      <p class="status">Could not load {info.title.toLowerCase()}: {error}</p>
    {:else if !names}
      <p class="status">Loading…</p>
    {:else if shown.length === 0}
      <p class="status">
        {query ? 'Nothing matches that.' : `No ${info.title.toLowerCase()} yet.`}
      </p>
    {:else}
      <ul>
        {#each shown as record (recordKey(record))}
          {@const valence = moodValence(record)}
          <li>
            <a href={editPath(info, recordKey(record))}>
              {#if valence !== undefined}
                <span
                  class="swatch"
                  style:background={valenceColour(valence)}
                  aria-hidden="true"
                ></span>
              {/if}
              {#if record.emoji}<span class="emoji" aria-hidden="true">{record.emoji}</span>{/if}
              <span class="name">{record.name}</span>
              <span class="count" title="Moments">{record.momentCount}</span>
            </a>
          </li>
        {/each}
      </ul>
    {/if}
  </main>
{/if}

<style>
  main {
    max-width: 640px;
    margin: 0 auto;
    padding: 0 var(--space-4) calc(var(--space-5) + env(safe-area-inset-bottom));
  }
  .not-found {
    text-align: center;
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
  li a {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: 48px;
    padding: var(--space-2) var(--space-3);
    border-radius: var(--radius-card);
    background: var(--color-surface);
    box-shadow: var(--shadow-soft);
    color: inherit;
    text-decoration: none;
  }
  .swatch {
    flex: none;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    border: 1px solid var(--color-line);
  }
  .emoji {
    flex: none;
  }
  .name {
    flex: 1;
    min-width: 0;
    font-weight: 700;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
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
