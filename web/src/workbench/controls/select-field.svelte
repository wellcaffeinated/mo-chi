<script lang="ts" generics="Value extends string">
  let {
    label,
    value = $bindable(),
    options,
  }: {
    label: string
    value: Value
    options: readonly { value: Value; label: string }[]
  } = $props()
</script>

<label class="field">
  <span>{label}</span>
  <select bind:value>
    {#each options as option (option.value)}
      <option value={option.value}>{option.label}</option>
    {/each}
  </select>
</label>

<style>
  .field {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    gap: var(--space-2);
  }
</style>
