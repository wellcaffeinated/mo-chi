<script lang="ts">
  // Names of one kind written on the slip, with suggestions from `known` as you type. A name
  // that is not known yet is marked "new". With `single` a new choice replaces the old one (a
  // moment has one place). This is name-field.svelte's behaviour, fed by props instead of the
  // API so the bench can give it demo data.
  import { matchingNames } from '../../lib/name-suggestions.ts'

  let {
    id,
    label,
    known,
    values = $bindable(),
    single = false,
    placeholder = '',
  }: {
    id: string
    label: string
    known: readonly string[]
    values: string[]
    single?: boolean
    placeholder?: string
  } = $props()

  let query = $state('')
  let focused = $state(false)

  const suggestions = $derived(matchingNames({ query, known: [...known], chosen: values }))
  const typedIsNew = $derived(query.trim() !== '' && isNew(query.trim()))

  function isNew(name: string) {
    return !known.some((candidate) => candidate.toLowerCase() === name.toLowerCase())
  }

  function add(name: string) {
    const trimmed = name.trim()
    query = ''
    if (!trimmed) return
    if (values.some((value) => value.toLowerCase() === trimmed.toLowerCase())) return
    values = single ? [trimmed] : [...values, trimmed]
  }

  function commitTyped() {
    const match = suggestions.find((name) => name.toLowerCase() === query.trim().toLowerCase())
    add(match ?? query)
  }

  function remove(name: string) {
    values = values.filter((value) => value !== name)
  }

  function onKeydown(event: KeyboardEvent) {
    if (event.key === 'Enter' || event.key === ',') {
      // Enter adds the name; it must not send the whole slip.
      event.preventDefault()
      commitTyped()
    }
    if (event.key === 'Backspace' && query === '' && values.length) {
      values = values.slice(0, -1)
    }
  }
</script>

<div class="names">
  <label for={id}>{label}</label>
  <div class="line">
    {#each values as name (name)}
      <span class="chip">
        {name}
        {#if isNew(name)}<span class="new">new</span>{/if}
        <button type="button" aria-label={`Remove ${name}`} onclick={() => remove(name)}>✕</button>
      </span>
    {/each}
    <input
      {id}
      type="text"
      autocomplete="off"
      enterkeyhint="done"
      {placeholder}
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
  .names {
    position: relative;
    display: grid;
    gap: var(--space-1);
  }

  label {
    font-family: var(--font-hand);
    font-size: 15px;
    color: var(--add-slip-label);
  }

  /* A ruled line to write on. */
  .line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1) var(--space-2);
    padding-bottom: 2px;
    border-bottom: 1.5px solid var(--add-slip-rule);
  }

  .line:focus-within {
    border-bottom-color: var(--add-chip-on-edge);
  }

  .chip {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    padding: 1px 2px 1px 10px;
    border: 1px solid var(--add-chip-edge);
    border-radius: var(--radius-pill);
    background: var(--add-chip-bg);
    color: var(--add-slip-ink);
    font-family: var(--add-font-input);
    font-size: 14px;
  }

  .chip button {
    border: none;
    background: none;
    padding: 2px 6px;
    color: inherit;
    cursor: pointer;
  }

  .new {
    padding: 0 6px;
    border-radius: var(--radius-pill);
    background: var(--add-new-bg);
    color: var(--add-slip-ink);
    font-family: var(--font-hand);
    font-size: 11px;
  }

  input {
    flex: 1;
    min-width: 9ch;
    padding: 6px 0;
    border: none;
    outline: none;
    background: none;
    color: var(--add-slip-ink);
    font-family: var(--add-font-input);
    font-size: 16px;
  }

  input::placeholder {
    color: var(--add-slip-label);
    opacity: 0.7;
  }

  .suggestions {
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    z-index: 5;
    margin: var(--space-1) 0 0;
    padding: var(--space-1);
    list-style: none;
    border: 1px solid var(--add-slip-edge);
    border-radius: var(--radius-photo);
    background: var(--add-slip-paper);
    box-shadow: var(--add-slip-shadow);
  }

  .suggestions button {
    width: 100%;
    padding: var(--space-2) var(--space-3);
    border: none;
    background: none;
    color: var(--add-slip-ink);
    font-family: var(--add-font-input);
    text-align: left;
    font-size: 15px;
    cursor: pointer;
  }
</style>
