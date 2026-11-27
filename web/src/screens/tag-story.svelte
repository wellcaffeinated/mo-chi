<script lang="ts">
  import { untrack } from 'svelte'
  import Avatar from '../components/avatar.svelte'
  import Chip from '../components/chip.svelte'
  import MomentCard from '../components/moment-card.svelte'
  import TabBar from '../components/tab-bar.svelte'
  import TopBar from '../components/top-bar.svelte'
  import { displayDate } from '../lib/moment-dates.ts'
  import type { Story, TagKind } from '../lib/api.ts'
  import type { ScreenProps } from '../lib/screens.ts'
  import { type MomentOrder, orderMoments } from '../lib/tag-lists.ts'

  let { api, params }: ScreenProps = $props()

  let story = $state<Story | null>(null)
  let error = $state<string | null>(null)
  let order = $state<MomentOrder>('oldest')
  let editing = $state(false)
  let draft = $state('')
  let saving = $state(false)

  const kind = $derived(params.kind as TagKind)
  const slug = $derived(params.slug ?? '')
  const moments = $derived(story ? orderMoments(story.moments, order) : [])

  async function load(forKind: TagKind, forSlug: string) {
    story = null
    error = null
    editing = false
    try {
      const loaded = await api.getStory(forKind, forSlug)
      if (forKind === kind && forSlug === slug) story = loaded
    } catch (caught) {
      error = caught instanceof Error ? caught.message : String(caught)
    }
  }

  $effect(() => {
    const [forKind, forSlug] = [kind, slug]
    untrack(() => load(forKind, forSlug))
  })

  function startEditing() {
    draft = story?.tag.description ?? ''
    editing = true
  }

  async function saveDescription() {
    if (!story || saving) return
    saving = true
    try {
      const { tag } = await api.updateTag(kind, slug, { description: draft })
      story = { ...story, tag: { ...story.tag, description: tag.description } }
      editing = false
    } catch (caught) {
      error = caught instanceof Error ? caught.message : String(caught)
    } finally {
      saving = false
    }
  }

  function toggleOrder() {
    order = order === 'oldest' ? 'newest' : 'oldest'
  }
</script>

<TopBar title={story?.tag.name ?? ''}>
  {#snippet left()}
    <button class="round-button" onclick={() => history.back()} aria-label="Back">←</button>
  {/snippet}
</TopBar>

<main>
  {#if error}
    <p class="status">Something went wrong: {error}</p>
  {/if}
  {#if !story}
    {#if !error}<p class="status">Loading…</p>{/if}
  {:else}
    <header class="head">
      <Avatar tag={story.tag} size={72} />
      <h2>{story.tag.name}</h2>

      {#if editing}
        <form
          class="edit-form"
          onsubmit={(event) => {
            event.preventDefault()
            saveDescription()
          }}
        >
          <textarea rows="3" aria-label="Description" bind:value={draft}></textarea>
          <div class="actions">
            <button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
            <button type="button" onclick={() => (editing = false)}>Cancel</button>
          </div>
        </form>
      {:else}
        <p class="description">
          {story.tag.description || 'No description yet.'}
          <button class="link" onclick={startEditing}>edit</button>
        </p>
      {/if}

      <p class="facts">
        {#if story.first}since {displayDate(story.first.occurredOn)}{' · '}{/if}{story.count} mochi
      </p>
    </header>

    {#if story.oftenWith.length}
      <section>
        <h3>Often with</h3>
        <div class="chips">
          {#each story.oftenWith as { tag, count } (tag.id)}
            <Chip href="/tags/person/{tag.slug}">{tag.name} · {count}</Chip>
          {/each}
        </div>
      </section>
    {/if}

    {#if story.places.length}
      <section>
        <h3>Places together</h3>
        <div class="chips">
          {#each story.places as { tag, count } (tag.id)}
            <Chip href="/tags/place/{tag.slug}">{tag.name} · {count}</Chip>
          {/each}
        </div>
      </section>
    {/if}

    <section>
      <div class="list-head">
        <h3>Moments</h3>
        <button class="link" onclick={toggleOrder}>
          {order === 'oldest' ? 'Oldest first' : 'Newest first'}
        </button>
      </div>
      <ol>
        {#each moments as moment (moment.id)}
          <li>
            <p class="date">{displayDate(moment.occurredOn)}</p>
            <MomentCard {moment} />
          </li>
        {/each}
      </ol>
    </section>
  {/if}
</main>

<TabBar />

<style>
  main {
    max-width: 640px;
    margin: 0 auto;
    padding: 0 var(--space-4) calc(var(--tab-height) + var(--space-5) + env(safe-area-inset-bottom));
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }
  .head {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-2);
    text-align: center;
  }
  h2 {
    font-size: 28px;
  }
  h3 {
    font-size: 16px;
    margin-bottom: var(--space-2);
  }
  .description,
  .facts {
    margin: 0;
    color: var(--color-ink-soft);
  }
  .edit-form {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  textarea {
    width: 100%;
    padding: var(--space-3);
    border: 1px solid var(--color-line);
    border-radius: var(--radius-photo);
    font: inherit;
  }
  .actions {
    display: flex;
    justify-content: center;
    gap: var(--space-2);
  }
  .actions button {
    padding: var(--space-2) var(--space-4);
    border: none;
    border-radius: var(--radius-pill);
    background: var(--color-surface);
    box-shadow: var(--shadow-soft);
    font-weight: 700;
    cursor: pointer;
  }
  .actions button[type='submit'] {
    background: var(--color-sakura-deep);
    color: var(--color-surface);
  }
  .link {
    padding: 0;
    border: none;
    background: none;
    color: var(--color-sakura-deep);
    font-weight: 700;
    cursor: pointer;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .list-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
  }
  ol {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
  .date {
    margin: 0 0 var(--space-1) var(--space-2);
    font-size: 13px;
    font-weight: 600;
    color: var(--color-ink-soft);
  }
  .status {
    text-align: center;
    color: var(--color-ink-soft);
  }
</style>
