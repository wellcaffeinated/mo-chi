<script lang="ts">
  let {
    label,
    value = $bindable(),
    min,
    max,
    step = 1,
    unit = '',
    disabled = false,
  }: {
    label: string
    value: number
    min: number
    max: number
    step?: number
    unit?: string
    disabled?: boolean
  } = $props()
</script>

<label class="field">
  <span class="label">{label}</span>
  <output>{value}{unit}</output>
  <input type="range" bind:value {min} {max} {step} {disabled} />
</label>

<style>
  .field {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 2px var(--space-2);
  }

  output {
    font-variant-numeric: tabular-nums;
    color: var(--color-ink-soft);
  }

  input {
    grid-column: 1 / -1;
    accent-color: var(--mochi-chosen);
  }
</style>
