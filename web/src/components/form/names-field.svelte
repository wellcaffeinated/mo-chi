<script lang="ts">
  // Names of one kind (people, a place, tags, moods) written as chips, with the known ones
  // suggested as you type. A name that is not known yet is marked "new". It is Ark UI's tags
  // input with its combobox on the same text box
  // (https://ark-ui.com/docs/components/tags-input, "with combobox"); the naming rules are
  // in names.ts. Its look comes from the --form-* tokens, which a form can set to match its
  // paper.
  import { Combobox, createListCollection, useCombobox } from '@ark-ui/svelte/combobox'
  import { TagsInput, useTagsInput } from '@ark-ui/svelte/tags-input'
  import { matchingNames } from '../../lib/name-suggestions.ts'
  import { isNewName, namesWritten, withName } from './names.ts'

  interface Props {
    /** The text box's id, for the label and for tests. */
    id: string
    label: string
    known: readonly string[]
    values: string[]
    /** Holds one name: a new one replaces it (a moment's place). */
    single?: boolean
    placeholder?: string
  }

  let { id, label, known, values = $bindable(), single = false, placeholder = '' }: Props = $props()

  let query = $state('')

  const rules = $derived({ known, single })
  const typed = $derived(query.trim())
  const suggestions = $derived(matchingNames({ query, known: [...known], chosen: values }))
  const offersTyped = $derived(
    typed !== '' && isNewName(typed, known) && withName(values, typed, rules).length > values.length,
  )
  const collection = $derived(createListCollection({ items: offersTyped ? [...suggestions, typed] : suggestions }))
  // The tags input and the combobox share the text box, so they share its ids.
  const ids = $derived({ input: id, control: `${id}-control`, label: `${id}-label` })

  const tags = useTagsInput(() => ({
    id: `${id}-tags`,
    ids,
    value: values,
    blurBehavior: 'add',
    delimiter: ',',
    addOnPaste: true,
    editable: false,
    onValueChange: ({ value }) => {
      values = namesWritten(value, rules)
    },
  }))

  const combobox = useCombobox(() => ({
    id: `${id}-combobox`,
    ids,
    collection,
    value: [],
    allowCustomValue: true,
    selectionBehavior: 'clear',
    // The known names show as soon as the box is tapped, and stay while several are picked.
    openOnClick: true,
    closeOnSelect: single,
    onInputValueChange: ({ inputValue }) => {
      query = inputValue
    },
    onValueChange: ({ value }) => {
      const [picked] = value
      if (picked) tags().addValue(picked)
    },
  }))

  // Tabbing into the box shows the known names too, as tapping it does.
  function showKnownOnFocus(event: FocusEvent) {
    if (!(event.target instanceof HTMLInputElement)) return
    if (collection.items.length === 0) return
    combobox().setOpen(true)
  }
</script>

<div class="names" onfocusin={showKnownOnFocus}>
  <Combobox.RootProvider value={combobox}>
    <TagsInput.RootProvider value={tags}>
      <TagsInput.Label>{label}</TagsInput.Label>
      <TagsInput.Control class="line">
        {#each tags().value as name, index (name)}
          <TagsInput.Item {index} value={name} class="chip">
            <TagsInput.ItemPreview class="chip-face">
              <TagsInput.ItemText>{name}</TagsInput.ItemText>
              {#if isNewName(name, known)}<span class="new">new</span>{/if}
              <TagsInput.ItemDeleteTrigger class="remove" aria-label={`Remove ${name}`}>✕</TagsInput.ItemDeleteTrigger>
            </TagsInput.ItemPreview>
          </TagsInput.Item>
        {/each}
        <Combobox.Input>
          {#snippet asChild(inputProps)}
            <TagsInput.Input {placeholder} enterkeyhint="done" {...inputProps()} />
          {/snippet}
        </Combobox.Input>
      </TagsInput.Control>
      <TagsInput.HiddenInput />

      <!-- Inside the tags input, so picking a name does not count as leaving it. -->
      <Combobox.Positioner>
      <Combobox.Content class="suggestions">
        {#each collection.items as name (name)}
          <Combobox.Item item={name} class="suggestion">
            <Combobox.ItemText>{name}</Combobox.ItemText>
            {#if isNewName(name, known)}<span class="new">new</span>{/if}
          </Combobox.Item>
        {/each}
      </Combobox.Content>
      </Combobox.Positioner>
    </TagsInput.RootProvider>
  </Combobox.RootProvider>
</div>

<style>
  /* Ark renders the parts; they are styled by the classes and data-part names it gives them. */
  .names {
    display: grid;
    gap: var(--space-1);
    color: var(--form-ink);
    font-family: var(--form-font);
  }

  .names :global([data-scope='tags-input'][data-part='label']) {
    font-family: var(--form-label-font);
    font-size: var(--form-label-size);
    font-weight: var(--form-label-weight);
    color: var(--form-soft-ink);
  }

  /* A ruled line to write on. */
  .names :global(.line) {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1) var(--space-2);
    padding-bottom: 2px;
    border-bottom: 1.5px solid var(--form-rule);
  }

  .names :global(.line:focus-within) {
    border-bottom-color: var(--form-chosen-edge);
  }

  .names :global(.chip-face) {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    padding: 1px 2px 1px 10px;
    border: 1px solid var(--form-chip-edge);
    border-radius: var(--radius-pill);
    background: var(--form-chip-bg);
    font-size: 14px;
  }

  .names :global(.chip[data-highlighted] .chip-face) {
    border-color: var(--form-chosen-edge);
  }

  .names :global(.remove) {
    padding: 2px 6px;
    border: none;
    background: none;
    color: inherit;
    cursor: pointer;
  }

  .new {
    padding: 0 6px;
    border-radius: var(--radius-pill);
    background: var(--form-new-bg);
    font-family: var(--form-label-font);
    font-size: 11px;
  }

  .names :global(.line input) {
    flex: 1;
    min-width: 9ch;
    padding: 6px 0;
    border: none;
    outline: none;
    background: none;
    color: var(--form-ink);
    font-family: var(--form-font);
    /* 16 px, so a phone does not zoom in on it. */
    font-size: 16px;
  }

  .names :global(.line input::placeholder) {
    color: var(--form-soft-ink);
    opacity: 0.7;
  }

  /* Every matching name is listed, so the list scrolls to browse them. */
  .names :global(.suggestions) {
    z-index: 5;
    max-height: min(var(--form-list-height), var(--available-height, 100vh));
    overflow-y: auto;
    overscroll-behavior: contain;
    margin: 0;
    padding: var(--space-1);
    border: 1px solid var(--form-rule);
    border-radius: var(--form-radius);
    background: var(--form-paper);
    box-shadow: var(--form-shadow);
    outline: none;
  }

  .names :global(.suggestions[hidden]) {
    display: none;
  }

  .names :global(.suggestion) {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-3);
    border-radius: calc(var(--form-radius) - 4px);
    font-size: 15px;
    cursor: pointer;
  }

  .names :global(.suggestion[data-highlighted]) {
    background: var(--form-chip-bg);
  }
</style>
