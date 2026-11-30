<script lang="ts">
  // One name's form (rename, emoji, and the fields its kind has) and a merge section.
  import { untrack } from 'svelte'
  import TopBar from '../../components/top-bar.svelte'
  import Mochi from '../../components/mochi/mochi.svelte'
  import { navigate } from '../../lib/router.svelte.ts'
  import { rankByCount } from '../../lib/name-lists.ts'
  import type { ScreenProps } from '../../lib/screens.ts'
  import {
    changesFromForm,
    checkForm,
    firstGrapheme,
    formFromName,
    hasChanges,
    LATITUDE_LIMIT,
    LONGITUDE_LIMIT,
    mergeQuestion,
    type NameFormValues,
  } from './name-form.ts'
  import {
    editPath,
    kindFromPath,
    listNames,
    listPath,
    type NameRecord,
    recordKey,
    storyPathFor,
  } from './name-kinds.ts'

  let { api, params }: ScreenProps = $props()

  const info = $derived(kindFromPath(params.kind))
  const key = $derived(params.key ?? '')

  let names = $state<NameRecord[] | null>(null)
  let error = $state<string | null>(null)
  let values = $state<NameFormValues>(formFromName({ name: '', emoji: null }))
  let saving = $state(false)
  let saveError = $state<string | null>(null)
  let showProblems = $state(false)
  let mergeQuery = $state('')
  let mergeTarget = $state<NameRecord | null>(null)
  let merging = $state(false)
  let mergeError = $state<string | null>(null)

  const saved = $derived(names?.find((record) => recordKey(record) === key) ?? null)
  const problems = $derived(info ? checkForm(values, info) : {})
  const changes = $derived(saved && info ? changesFromForm(saved, values, info) : {})
  const others = $derived(
    rankByCount(
      (names ?? []).filter((record) => recordKey(record) !== key),
      mergeQuery,
    ).slice(0, 8),
  )
  // The slider needs a number to sit on while "No valence" is ticked.
  let lastValence = $state(0)

  async function load(forKind: NonNullable<typeof info>, forKey: string) {
    names = null
    error = null
    mergeTarget = null
    mergeQuery = ''
    try {
      const loaded = await listNames(api, forKind.kind)
      if (forKey !== key) return
      names = loaded
      const found = loaded.find((record) => recordKey(record) === forKey)
      if (found) values = formFromName(found)
      lastValence = values.valence ?? 0
    } catch (caught) {
      error = caught instanceof Error ? caught.message : String(caught)
    }
  }

  $effect(() => {
    const [forKind, forKey] = [info, key]
    if (forKind) untrack(() => load(forKind, forKey))
  })

  async function save() {
    if (!info || !saved || saving) return
    showProblems = true
    if (Object.keys(problems).length > 0 || !hasChanges(changes)) return
    saving = true
    saveError = null
    try {
      const { item } = await api.updateName(info.kind, key, changes)
      const newKey = 'slug' in item ? item.slug : item.name
      showProblems = false
      if (newKey !== key) {
        navigate(editPath(info, newKey), { replace: true })
        return
      }
      const updated = { ...item, momentCount: saved.momentCount } satisfies NameRecord
      names = (names ?? []).map((record) => (recordKey(record) === key ? updated : record))
      values = formFromName(updated)
    } catch (caught) {
      saveError = caught instanceof Error ? caught.message : String(caught)
    } finally {
      saving = false
    }
  }

  async function merge() {
    if (!info || !saved || !mergeTarget || merging) return
    merging = true
    mergeError = null
    try {
      const result = await api.updateName(info.kind, key, { mergeInto: mergeTarget.name })
      const targetKey = 'slug' in result.item ? result.item.slug : result.item.name
      navigate(editPath(info, targetKey), { replace: true })
    } catch (caught) {
      mergeError = caught instanceof Error ? caught.message : String(caught)
    } finally {
      merging = false
    }
  }

  function setNoValence(none: boolean) {
    values.valence = none ? null : lastValence
  }

  function setValence(valence: number) {
    lastValence = valence
    values.valence = valence
  }
</script>

{#if !info}
  <main class="status-page">
    <h1>Nothing here</h1>
    <p><a href="/">Back to the shop</a></p>
  </main>
{:else}
  <TopBar title={saved?.name ?? info.title}>
    {#snippet left()}
      <a class="round-button" href={listPath(info)} aria-label="Back to {info.title}">←</a>
    {/snippet}
  </TopBar>

  <main>
    {#if error}
      <p class="status">Could not load: {error}</p>
    {:else if !names}
      <p class="status">Loading…</p>
    {:else if !saved}
      <p class="status">No {info.singular} like that. <a href={listPath(info)}>See all {info.title.toLowerCase()}</a></p>
    {:else}
      <form
        onsubmit={(event) => {
          event.preventDefault()
          save()
        }}
        novalidate
      >
        <label>
          <span class="label">Name</span>
          <input type="text" bind:value={values.name} autocomplete="off" />
          {#if showProblems && problems.name}<span class="problem">{problems.name}</span>{/if}
        </label>

        <label>
          <span class="label">Emoji</span>
          <input
            class="short"
            type="text"
            value={values.emoji}
            autocomplete="off"
            oninput={(event) => {
              // The box takes one character as a person sees it: a flag or a family
              // emoji is one, and a paste keeps only its first. The DOM needs the
              // trim applied even when the kept grapheme is the old value, or a
              // paste over a selection would leave the extras on screen.
              const one = firstGrapheme(event.currentTarget.value)
              event.currentTarget.value = one
              values.emoji = one
            }}
          />
          <span class="hint">One emoji, or leave it empty.</span>
          {#if showProblems && problems.emoji}<span class="problem">{problems.emoji}</span>{/if}
        </label>

        {#if info.hasDescription}
          <label>
            <span class="label">Description</span>
            <textarea rows="3" bind:value={values.description}></textarea>
          </label>
        {/if}

        {#if info.hasCoordinates}
          <div class="pair">
            <label>
              <span class="label">Latitude</span>
              <input
                type="text"
                inputmode="decimal"
                placeholder="-{LATITUDE_LIMIT} to {LATITUDE_LIMIT}"
                bind:value={values.lat}
              />
              {#if showProblems && problems.lat}<span class="problem">{problems.lat}</span>{/if}
            </label>
            <label>
              <span class="label">Longitude</span>
              <input
                type="text"
                inputmode="decimal"
                placeholder="-{LONGITUDE_LIMIT} to {LONGITUDE_LIMIT}"
                bind:value={values.lng}
              />
              {#if showProblems && problems.lng}<span class="problem">{problems.lng}</span>{/if}
            </label>
          </div>
        {/if}

        {#if info.hasValence}
          <fieldset>
            <legend class="label">Valence</legend>
            <div class="valence">
              <div class="preview">
                <Mochi moods={[{ valence: values.valence }]} size={72} label="" />
              </div>
              <div class="slider">
                <input
                  type="range"
                  min="-5"
                  max="5"
                  step="1"
                  aria-label="Valence, -5 to +5"
                  value={values.valence ?? lastValence}
                  disabled={values.valence === null}
                  oninput={(event) => setValence(event.currentTarget.valueAsNumber)}
                />
                <output>{values.valence === null ? 'none' : values.valence > 0 ? `+${values.valence}` : values.valence}</output>
              </div>
            </div>
            <label class="check">
              <input
                type="checkbox"
                checked={values.valence === null}
                onchange={(event) => setNoValence(event.currentTarget.checked)}
              />
              No valence
            </label>
            {#if showProblems && problems.valence}<span class="problem">{problems.valence}</span>{/if}
          </fieldset>
        {/if}

        {#if saveError}<p class="problem" role="alert">{saveError}</p>{/if}

        <div class="actions">
          <button type="submit" class="primary" disabled={saving || !hasChanges(changes)}>
            {saving ? 'Saving…' : 'Save'}
          </button>
          <a href={storyPathFor(info, key)}>See its story</a>
        </div>
      </form>

      <section class="merge">
        <h2>Merge into another {info.singular}</h2>
        <p class="hint">
          Use this when two names are the same {info.singular}. Everything on {saved.name} moves to the one you pick.
        </p>
        {#if mergeTarget}
          <div class="confirm" role="alertdialog" aria-label="Confirm the merge">
            <p>
              {mergeQuestion({ info, from: saved, into: mergeTarget.name })}
            </p>
            {#if mergeError}<p class="problem" role="alert">{mergeError}</p>{/if}
            <div class="actions">
              <button type="button" class="danger" disabled={merging} onclick={merge}>
                {merging ? 'Merging…' : `Merge into ${mergeTarget.name}`}
              </button>
              <button type="button" disabled={merging} onclick={() => (mergeTarget = null)}>
                Cancel
              </button>
            </div>
          </div>
        {:else}
          <label>
            <span class="label">Search {info.title.toLowerCase()}</span>
            <input type="search" bind:value={mergeQuery} autocomplete="off" />
          </label>
          {#if others.length === 0}
            <p class="hint">{mergeQuery ? 'Nothing matches that.' : `No other ${info.title.toLowerCase()}.`}</p>
          {:else}
            <ul>
              {#each others as record (recordKey(record))}
                <li>
                  <button type="button" onclick={() => (mergeTarget = record)}>
                    {#if record.emoji}<span class="emoji" aria-hidden="true">{record.emoji}</span>{/if}
                    <span class="name">{record.name}</span>
                    <span class="count">{record.momentCount}</span>
                  </button>
                </li>
              {/each}
            </ul>
          {/if}
        {/if}
      </section>
    {/if}
  </main>
{/if}

<style>
  /* The edit page hangs on the shop's wall, and the form is the order slip's paper: labels
     handwritten, things to write on as ruled lines, the buttons the slip's own. */
  input[type='range'],
  input[type='checkbox'] {
    accent-color: var(--case-trim-dark);
  }

  main {
    min-height: calc(100dvh - var(--bar-height) - env(safe-area-inset-top, 0px));
    padding-block: 0 calc(var(--space-5) + env(safe-area-inset-bottom));
    padding-inline: max(var(--space-4), calc((100% - 640px) / 2));
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
    background:
      var(--wallpaper-fibres) 0 0 / var(--wallpaper-tile),
      var(--wallpaper);
    color: var(--ivory-ink);
    font-family: var(--details-font-body);
  }
  .status-page,
  .status {
    text-align: center;
    color: var(--details-ink-soft);
  }
  .status-page h1 {
    font-family: var(--font-plaque);
  }
  .status-page a {
    color: var(--case-trim-dark);
    font-weight: 700;
  }
  form {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    padding: var(--space-5) var(--space-4) var(--space-4);
    border: 1px solid var(--metal);
    border-radius: var(--add-slip-radius);
    background: var(--sign-paper);
    box-shadow: var(--add-slip-shadow);
  }
  .merge {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    padding: var(--space-4);
    border: 1px solid var(--metal);
    border-radius: var(--add-slip-radius);
    background: var(--ivory);
    box-shadow: var(--shadow-soft);
  }
  h2 {
    font-family: var(--font-plaque);
    font-size: 18px;
    margin: 0;
  }
  label,
  fieldset {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    margin: 0;
    padding: 0;
    border: none;
  }
  .label {
    font-family: var(--font-hand);
    font-size: 15px;
    color: var(--details-ink-soft);
  }
  /* Things to write on are ruled lines, not boxes, as on the add slip. */
  input[type='text'],
  input[type='search'],
  textarea {
    width: 100%;
    padding: 6px 0;
    border: none;
    border-bottom: 1.5px solid var(--add-slip-rule);
    border-radius: 0;
    background: none;
    color: var(--ivory-ink);
    font: inherit;
    /* 16 px, so a phone does not zoom in on it. */
    font-size: 16px;
  }
  input[type='text']:focus,
  input[type='search']:focus,
  textarea:focus {
    border-bottom-color: var(--case-trim-dark);
    outline: none;
  }
  /* input.short out-ranks the "text inputs inherit the ink font" rule above. */
  input.short {
    max-width: 8em;
    font-family: var(--font-emoji);
  }
  .pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-3);
  }
  .hint {
    margin: 0;
    font-size: 13px;
    color: var(--details-ink-soft);
  }
  .problem {
    margin: 0;
    font-family: var(--font-hand);
    font-size: 14px;
    color: var(--case-trim-dark);
  }
  .valence {
    display: flex;
    align-items: center;
    gap: var(--space-4);
  }
  .preview {
    flex: none;
    width: 72px;
  }
  .slider {
    flex: 1;
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }
  .slider input {
    flex: 1;
    min-width: 0;
    min-height: 32px;
  }
  output {
    min-width: 3ch;
    font-weight: 700;
    text-align: right;
  }
  .check {
    flex-direction: row;
    align-items: center;
    gap: var(--space-2);
    font-family: var(--font-hand);
    font-size: 15px;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3);
  }
  button {
    min-height: 44px;
    padding: var(--space-2) var(--space-4);
    border: 1px solid var(--metal);
    border-radius: var(--radius-pill);
    background: var(--ivory-light);
    box-shadow: var(--shadow-soft);
    color: inherit;
    font: inherit;
    font-weight: 700;
    cursor: pointer;
  }
  button:disabled {
    opacity: 0.5;
    cursor: default;
  }
  /* The save and merge buttons are the slip's own: the case's pink with a deep edge. */
  .primary,
  .danger {
    border-color: var(--case-trim-dark);
    background: var(--case-trim);
    box-shadow: 0 2px 0 var(--case-trim-dark);
  }
  a {
    color: var(--case-trim-dark);
    font-weight: 700;
  }
  .confirm {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    padding: var(--space-4);
    border: 1px solid var(--case-trim-dark);
    border-radius: var(--radius-photo);
    background: var(--sign-paper);
  }
  .confirm p {
    margin: 0;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  li button {
    width: 100%;
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-2) var(--space-3);
    text-align: left;
    border-radius: var(--radius-photo);
  }
  .name {
    flex: 1;
    min-width: 0;
    font-family: var(--font-hand);
    font-size: 17px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .count {
    padding: 2px 10px;
    border-radius: var(--radius-pill);
    background: var(--ivory-light);
    box-shadow: inset 0 0 0 1px var(--details-edge);
    font-size: 13px;
  }
  :focus-visible {
    outline: 2px solid var(--case-trim-dark);
    outline-offset: 2px;
  }
</style>
