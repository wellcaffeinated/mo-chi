<script lang="ts">
  import { untrack } from 'svelte'
  import type { ApiClient, Mood, WithCount } from '../lib/api.ts'
  import { moodFace } from '../lib/moods.ts'
  import MoodMochi from './mood-mochi.svelte'
  import NameField from './name-field.svelte'

  // The moods in use as one-tap chips (most used first), a field for a new one, and the
  // mochi face their average valence gives.
  let { api, values = $bindable() }: { api: ApiClient; values: string[] } = $props()

  let known = $state<WithCount<Mood>[]>([])

  $effect(() => {
    untrack(() => {
      api.listMoods().then((moods) => {
        known = moods
      })
    })
  })

  const chosen = $derived(new Set(values.map((name) => name.toLowerCase())))
  const face = $derived(moodFace(known.filter((mood) => chosen.has(mood.name.toLowerCase()))))
  // Chosen moods that are not chips yet (new ones) stay editable in the field below.
  const typed = $derived(values.filter((name) => !known.some((mood) => sameName(mood, name))))

  function sameName(mood: Mood, name: string) {
    return mood.name.toLowerCase() === name.toLowerCase()
  }

  function toggle(mood: Mood) {
    values = chosen.has(mood.name.toLowerCase())
      ? values.filter((name) => !sameName(mood, name))
      : [...values, mood.name]
  }

  function setTyped(next: string[]) {
    const kept = values.filter((name) => known.some((mood) => sameName(mood, name)))
    values = [...kept, ...next]
  }
</script>

<fieldset class="moods">
  <legend>Moods</legend>
  <div class="row">
    <MoodMochi {face} size={44} />
    <div class="chips">
      {#each known as mood (mood.id)}
        <button type="button" class="chip" aria-pressed={chosen.has(mood.name.toLowerCase())} onclick={() => toggle(mood)}>
          {#if mood.emoji}{mood.emoji}{' '}{/if}{mood.name}
        </button>
      {/each}
    </div>
  </div>
  <NameField label="Another mood" kind="mood" {api} bind:values={() => typed, setTyped} />
</fieldset>

<style>
  .moods {
    display: grid;
    gap: var(--space-2);
    border: none;
    padding: 0;
    margin: 0;
    min-width: 0;
  }
  legend {
    font-size: 13px;
    font-weight: 700;
    color: var(--color-ink-soft);
  }
  .row {
    display: flex;
    gap: var(--space-3);
    align-items: flex-start;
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
    background: var(--color-sakura);
    border-color: var(--color-sakura-deep);
    color: var(--color-sakura-deep);
  }
</style>
