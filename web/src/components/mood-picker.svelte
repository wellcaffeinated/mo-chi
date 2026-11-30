<script lang="ts">
  import { untrack } from 'svelte'
  import type { ApiClient, Mood, WithCount } from '../lib/api.ts'
  import { chipMoods, moodFace } from '../lib/moods.ts'
  import MoodMochi from './mood-mochi.svelte'
  import NameField from './name-field.svelte'

  // The most used moods as one-tap chips, a field with every chosen mood where any other can
  // be found or a new one written, and the mochi face their average valence gives.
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
  const chips = $derived(chipMoods(known))

  function sameName(mood: Mood, name: string) {
    return mood.name.toLowerCase() === name.toLowerCase()
  }

  function toggle(mood: Mood) {
    values = chosen.has(mood.name.toLowerCase())
      ? values.filter((name) => !sameName(mood, name))
      : [...values, mood.name]
  }

</script>

<fieldset class="moods">
  <legend>Moods</legend>
  <div class="row">
    <MoodMochi {face} size={44} />
    <div class="chips">
      {#each chips as mood (mood.id)}
        <button type="button" class="chip" aria-pressed={chosen.has(mood.name.toLowerCase())} onclick={() => toggle(mood)}>
          {#if mood.emoji}<span class="emoji">{mood.emoji}</span>{' '}{/if}{mood.name}
        </button>
      {/each}
    </div>
  </div>
  <NameField label="All the moods" kind="mood" {api} bind:values />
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
    font-family: var(--font-hand);
    font-size: 15px;
    font-weight: 400;
    color: var(--add-slip-label);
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
    border: 1px solid var(--add-chip-edge);
    border-radius: var(--radius-pill);
    background: var(--add-chip-bg);
    color: var(--add-slip-ink);
    font-family: var(--add-font-input);
    font-size: 14px;
    cursor: pointer;
  }
  .chip[aria-pressed='true'] {
    background: var(--add-chip-on-bg);
    border-color: var(--add-chip-on-edge);
  }
</style>
