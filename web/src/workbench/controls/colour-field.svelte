<script lang="ts">
  let { label, value = $bindable() }: { label: string; value: string } = $props()
</script>

<label class="field">
  <input type="color" bind:value />
  <span>{label}</span>
  <code>{value}</code>
</label>

<style>
  .field {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: var(--space-2);
  }

  input {
    width: 36px;
    height: 28px;
    padding: 0;
    border: 1px solid var(--color-line);
    border-radius: 6px;
    background: none;
  }

  code {
    color: var(--color-ink-soft);
  }
</style>
