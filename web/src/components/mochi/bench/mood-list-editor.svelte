<script lang="ts">
  import type { FeltMood } from '../../../lib/feeling.ts'

  // A moment's moods, as valences only: what a mochi reads.
  let { moods = $bindable() }: { moods: FeltMood[] } = $props()

  const NEW_MOOD_VALENCE = 0

  function setValence(index: number, valence: number | null) {
    moods = moods.map((mood, at) => (at === index ? { ...mood, valence } : mood))
  }

  function remove(index: number) {
    moods = moods.filter((_mood, at) => at !== index)
  }
</script>

<div class="moods">
  {#each moods as mood, index (index)}
    <div class="mood">
      <span class="name">mood {index + 1}</span>
      <input
        type="range"
        min="-5"
        max="5"
        step="0.5"
        aria-label={`mood ${index + 1} valence`}
        disabled={mood.valence === null}
        value={mood.valence ?? 0}
        oninput={(event) => setValence(index, event.currentTarget.valueAsNumber)}
      />
      <output>{mood.valence ?? '–'}</output>
      <label class="none">
        <input
          type="checkbox"
          checked={mood.valence === null}
          onchange={(event) => setValence(index, event.currentTarget.checked ? null : NEW_MOOD_VALENCE)}
        />
        none
      </label>
      <button type="button" aria-label={`remove mood ${index + 1}`} onclick={() => remove(index)}>×</button>
    </div>
  {/each}
  <button type="button" onclick={() => (moods = [...moods, { valence: NEW_MOOD_VALENCE }])}>add a mood</button>
</div>

<style>
  .moods {
    display: grid;
    gap: var(--space-2);
  }

  .mood {
    display: grid;
    grid-template-columns: auto 1fr 2.5em auto auto;
    align-items: center;
    gap: var(--space-2);
  }

  .name,
  .none {
    color: var(--color-ink-soft);
    font-size: 12px;
  }

  input[type='range'] {
    min-width: 0;
    accent-color: var(--mochi-chosen);
  }

  output {
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
</style>
