<script lang="ts">
  import { untrack } from 'svelte'
  import type { ApiClient, NamedKind } from '../lib/api.ts'
  import { matchingNames } from '../lib/name-suggestions.ts'

  // Names of one kind with autocomplete; a name that does not exist yet is marked "new".
  // With `single`, a new choice replaces the old one (a moment has one place).
  let {
    label,
    kind,
    api,
    values = $bindable(),
    single = false,
  }: { label: string; kind: NamedKind; api: ApiClient; values: string[]; single?: boolean } =
    $props()

  let known = $state<string[]>([])
  let query = $state('')
  let focused = $state(false)

  $effect(() => {
    untrack(() => {
      api.nameOptions(kind).then((options) => {
        known = options.map((option) => option.name)
      })
    })
  })

  const suggestions = $derived(matchingNames({ query, known, chosen: values }))
  const typedIsNew = $derived(
    query.trim() !== '' && !known.some((name) => name.toLowerCase() === query.trim().toLowerCase()),
  )
  const isNew = (name: string) => !known.some((candidate) => candidate.toLowerCase() === name.toLowerCase())

  function add(name: string) {
    const trimmed = name.trim()
    query = ''
    if (!trimmed) return
    if (values.some((value) => value.toLowerCase() === trimmed.toLowerCase())) return
    values = single ? [trimmed] : [...values, trimmed]
  }

  function commitTyped() {
    add(suggestions.find((name) => name.toLowerCase() === query.trim().toLowerCase()) ?? query)
  }

  function remove(name: string) {
    values = values.filter((value) => value !== name)
  }

  function onKeydown(event: KeyboardEvent) {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault()
      commitTyped()
    }
    if (event.key === 'Backspace' && query === '' && values.length) {
      values = values.slice(0, -1)
    }
  }
</script>

<div class="field">
  <label for={`names-${kind}`}>{label}</label>
  <div class="box">
    {#each values as name (name)}
      <span class="chip">
        {name}
        {#if isNew(name)}<span class="new">new</span>{/if}
        <button type="button" aria-label={`Remove ${name}`} onclick={() => remove(name)}>✕</button>
      </span>
    {/each}
    <input
      id={`names-${kind}`}
      type="text"
      autocomplete="off"
      enterkeyhint="done"
      bind:value={query}
      onkeydown={onKeydown}
      onfocus={() => (focused = true)}
      onblur={() => {
        focused = false
        commitTyped()
      }}
    />
  </div>
  {#if focused && (suggestions.length || typedIsNew)}
    <ul class="suggestions">
      {#each suggestions as name (name)}
        <li>
          <button type="button" onmousedown={(event) => event.preventDefault()} onclick={() => add(name)}>{name}</button>
        </li>
      {/each}
      {#if typedIsNew}
        <li>
          <button type="button" onmousedown={(event) => event.preventDefault()} onclick={() => add(query)}>
            {query.trim()} <span class="new">new</span>
          </button>
        </li>
      {/if}
    </ul>
  {/if}
</div>

<style>
  .field {
    position: relative;
    display: grid;
    gap: var(--space-1);
  }
  label {
    font-size: 13px;
    font-weight: 700;
    color: var(--color-ink-soft);
  }
  .box {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--color-line);
    border-radius: var(--radius-photo);
    background: var(--color-surface);
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    padding: 2px 4px 2px 10px;
    border-radius: var(--radius-pill);
    background: var(--color-matcha);
    color: var(--color-matcha-deep);
    font-size: 14px;
  }
  .chip button {
    border: none;
    background: none;
    padding: 2px 6px;
    cursor: pointer;
  }
  .new {
    padding: 0 6px;
    border-radius: var(--radius-pill);
    background: var(--color-sakura);
    color: var(--color-sakura-deep);
    font-size: 11px;
    font-weight: 700;
  }
  input {
    flex: 1;
    min-width: 8ch;
    border: none;
    outline: none;
    background: none;
    font: inherit;
    font-size: 16px;
  }
  .suggestions {
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    z-index: 20;
    margin: var(--space-1) 0 0;
    padding: var(--space-1);
    list-style: none;
    border-radius: var(--radius-photo);
    background: var(--color-surface);
    box-shadow: var(--shadow-soft);
  }
  .suggestions button {
    width: 100%;
    padding: var(--space-2) var(--space-3);
    border: none;
    background: none;
    text-align: left;
    font-size: 15px;
    cursor: pointer;
  }
</style>
