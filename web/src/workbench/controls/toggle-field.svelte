<script lang="ts">
  let { label, checked = $bindable() }: { label: string; checked: boolean } = $props()
</script>

<label class="field">
  <input type="checkbox" bind:checked />
  <span>{label}</span>
</label>

<style>
  .field {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  input {
    accent-color: var(--mochi-chosen);
  }
</style>
