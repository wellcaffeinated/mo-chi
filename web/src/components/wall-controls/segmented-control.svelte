<script lang="ts" generics="Value extends string">
  // A row of buttons in a pill, one pressed: the wall's view switch and group-by. Sized by
  // --wall-seg-font-size and --wall-seg-padding, which its parent sets.
  interface Props {
    label: string
    options: readonly { value: Value; label: string }[]
    value: Value
    onpick: (value: Value) => void
  }

  let { label, options, value, onpick }: Props = $props()
</script>

<div class="seg" role="group" aria-label={label}>
  {#each options as option (option.value)}
    <button type="button" aria-pressed={option.value === value} onclick={() => onpick(option.value)}>
      {option.label}
    </button>
  {/each}
</div>

<style>
  .seg {
    display: flex;
    gap: 2px;
    padding: 3px;
    border-radius: var(--radius-pill);
    background: var(--wall-seg-bg);
  }

  button {
    padding: var(--wall-seg-padding);
    border: none;
    border-radius: var(--radius-pill);
    background: none;
    color: var(--wall-seg-ink);
    font: inherit;
    font-size: var(--wall-seg-font-size);
    cursor: pointer;
  }

  button[aria-pressed='true'] {
    background: var(--wall-seg-on-bg);
    color: var(--wall-seg-on-ink);
  }

  button:focus-visible {
    outline: 2px solid var(--wall-focus);
    outline-offset: 2px;
  }
</style>
