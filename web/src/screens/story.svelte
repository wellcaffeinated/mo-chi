<script lang="ts">
  import { untrack } from 'svelte'
  import Avatar from '../components/avatar.svelte'
  import Chip from '../components/chip.svelte'
  import MomentCard from '../components/moment-card.svelte'
  import TopBar from '../components/top-bar.svelte'
  import type { NamedKind, Story } from '../lib/api.ts'
  import { displayDate } from '../lib/moment-dates.ts'
  import { type MomentOrder, orderMoments, storyPath } from '../lib/name-lists.ts'
  import type { ScreenProps } from '../lib/screens.ts'

  let { api, params }: ScreenProps = $props()

  let story = $state<Story | null>(null)
  let error = $state<string | null>(null)
  let order = $state<MomentOrder>('oldest')
  let editing = $state(false)
  let draft = $state('')
  let saving = $state(false)

  // The route only matches the four kinds the API knows; anything else gets a 400 message.
  const kind = $derived(params.kind as NamedKind)
  const key = $derived(params.key ?? '')
  const moments = $derived(story ? orderMoments(story.moments, order) : [])
  const subject = $derived(story?.subject ?? null)
  const description = $derived(
    subject && 'description' in subject.item ? subject.item.description : null,
  )
  const title = $derived(
    subject ? `${subject.kind === 'tag' ? '#' : ''}${subject.item.name}` : '',
  )

  async function load(forKind: NamedKind, forKey: string) {
    story = null
    error = null
    editing = false
    try {
      const loaded = await api.getStory(forKind, forKey)
      if (forKind === kind && forKey === key) story = loaded
    } catch (caught) {
      error = caught instanceof Error ? caught.message : String(caught)
    }
  }

  $effect(() => {
    const [forKind, forKey] = [kind, key]
    untrack(() => load(forKind, forKey))
  })

  function startEditing() {
    draft = description ?? ''
    editing = true
  }

  async function saveDescription() {
    if (!story || saving) return
    saving = true
    try {
      await api.updateName(kind, key, { description: draft })
      await load(kind, key)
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

<TopBar {title}>
  {#snippet left()}
    <button class="round-button" onclick={() => history.back()} aria-label="Back">←</button>
  {/snippet}
</TopBar>

<main>
  {#if error}
    <p class="status">Something went wrong: {error}</p>
  {/if}
  {#if !story || !subject}
    {#if !error}<p class="status">Loading…</p>{/if}
  {:else}
    <header class="head">
      <Avatar named={{ name: subject.item.name, emoji: subject.item.emoji }} size={72} />
      <h2>{title}</h2>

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
      {:else if description !== null}
        <p class="description">
          {description || 'No description yet.'}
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
          {#each story.oftenWith as { item, count } (item.id)}
            <Chip href={storyPath('person', item.slug)}>{item.name} · {count}</Chip>
          {/each}
        </div>
      </section>
    {/if}

    {#if story.places.length}
      <section>
        <h3>Places together</h3>
        <div class="chips">
          {#each story.places as { item, count } (item.id)}
            <Chip href={storyPath('place', item.slug)}>{item.name} · {count}</Chip>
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


<style>
  /* The story hangs on the shop's wall: the wall fills the screen, the story's column stays
     640px wide, and every part of the story is a paper sign with a steel edge. */
  main {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    min-height: calc(100dvh - var(--bar-height) - env(safe-area-inset-top, 0px));
    padding-block: 0 calc(var(--space-5) + env(safe-area-inset-bottom));
    padding-inline: max(var(--space-4), calc((100% - 640px) / 2));
    background:
      var(--wallpaper-fibres) 0 0 / var(--wallpaper-tile),
      var(--wallpaper);
    color: var(--ivory-ink);
    font-family: var(--details-font-body);
  }
  /* The head is the plaque the subject's name is on: paper with the details sheet's double
     steel edge. */
  .head {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-5) var(--space-4) var(--space-4);
    text-align: center;
    background: var(--sign-paper);
    border-radius: var(--radius-photo);
    box-shadow:
      var(--details-shadow),
      inset 0 0 0 1px var(--details-edge),
      inset 0 0 0 3px var(--details-paper),
      inset 0 0 0 4px var(--details-edge-dark);
  }
  section {
    padding: var(--space-4);
    background: var(--sign-paper);
    border-radius: var(--radius-photo);
    box-shadow:
      var(--shadow-soft),
      inset 0 0 0 1px var(--details-edge);
  }
  h2 {
    font-family: var(--font-plaque);
    font-size: 28px;
  }
  h3 {
    font-family: var(--font-plaque);
    font-size: 16px;
    margin-bottom: var(--space-2);
  }
  .description {
    margin: 0;
    color: var(--details-ink-soft);
  }
  .facts {
    margin: 0;
    font-family: var(--font-hand);
    font-size: 14px;
    color: var(--details-ink-soft);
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
    border: 1px solid var(--details-edge);
    border-radius: var(--radius-photo);
    background: var(--ivory-light);
    color: var(--ivory-ink);
    font: inherit;
  }
  .actions {
    display: flex;
    justify-content: center;
    gap: var(--space-2);
  }
  .actions button {
    padding: var(--space-2) var(--space-4);
    border: 1px solid var(--metal);
    border-radius: var(--radius-pill);
    background: var(--ivory-light);
    box-shadow: var(--shadow-soft);
    font: inherit;
    font-weight: 700;
    cursor: pointer;
  }
  .actions button[type='submit'] {
    border-color: var(--case-trim-dark);
    background: var(--case-trim);
    box-shadow: 0 2px 0 var(--case-trim-dark);
  }
  .link {
    padding: 0;
    border: none;
    background: none;
    color: var(--case-trim-dark);
    font-family: var(--font-hand);
    font-size: 15px;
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
    font-family: var(--font-hand);
    font-size: 13px;
    color: var(--details-ink-soft);
  }
  .status {
    text-align: center;
    color: var(--details-ink-soft);
  }
  :focus-visible {
    outline: 2px solid var(--case-trim-dark);
    outline-offset: 2px;
  }
</style>
