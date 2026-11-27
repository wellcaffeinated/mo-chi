<script lang="ts">
  import { untrack } from 'svelte'
  import MoodMochi from '../components/mood-mochi.svelte'
  import TagField from '../components/tag-field.svelte'
  import TopBar from '../components/top-bar.svelte'
  import { type MomentView, photoUrl } from '../lib/api.ts'
  import {
    blankForm,
    DATE_PRECISIONS,
    formFromMoment,
    formToNewInput,
    formToUpdateInput,
    type MomentFormState,
    toFullDate,
    trimDate,
  } from '../lib/moment-form.ts'
  import { resizePhoto } from '../lib/photo-resize.ts'
  import { navigate } from '../lib/router.svelte.ts'
  import type { ScreenProps } from '../lib/screens.ts'

  let { api, params }: ScreenProps = $props()

  const MOODS = [1, 2, 3, 4, 5] as const
  const DATE_INPUT_TYPES = { year: 'number', month: 'month', day: 'date' } as const

  // The id from the URL (edit), or the id of the moment this screen has just created.
  let savedId = $state<string | null>(null)
  const momentId = $derived(savedId ?? params.id ?? null)

  let form = $state<MomentFormState>(blankForm(new Date()))
  let original = $state<MomentView | null>(null)
  let loadError = $state<string | null>(null)
  let error = $state<string | null>(null)
  let saving = $state(false)
  let pendingPhotos = $state<File[]>([])

  const editing = $derived(momentId !== null)
  const isLoading = $derived(params.id !== undefined && original === null && loadError === null)

  async function load(id: string) {
    try {
      original = await api.getMoment(id)
      form = formFromMoment(original)
    } catch (caught) {
      loadError = caught instanceof Error ? caught.message : String(caught)
    }
  }

  $effect(() => {
    const id = params.id
    if (id) untrack(() => load(id))
  })

  const dateValue = $derived(trimDate(form.date, form.precision))
  const endDateValue = $derived(form.endDate ? trimDate(form.endDate, form.precision) : '')

  function onDateInput(value: string): string | null {
    return value ? toFullDate(value) : null
  }

  function pickMood(mood: number) {
    form.mood = form.mood === mood ? null : mood
  }

  function addPhotos(event: Event & { currentTarget: HTMLInputElement }) {
    const files = [...(event.currentTarget.files ?? [])]
    pendingPhotos = [...pendingPhotos, ...files]
    event.currentTarget.value = ''
  }

  async function uploadPendingPhotos(id: string) {
    while (pendingPhotos.length) {
      const [file] = pendingPhotos
      if (!file) return
      const { blob, filename } = await resizePhoto(file)
      await api.uploadPhoto(id, { blob, filename })
      pendingPhotos = pendingPhotos.slice(1)
    }
  }

  // New moments from the timeline go back to it; opened directly, the moment's page is next.
  function leave(id: string) {
    if (history.length > 1) {
      history.back()
      return
    }
    navigate(`/moments/${encodeURIComponent(id)}`, { replace: true })
  }

  async function writeMoment(): Promise<string> {
    if (original) {
      const result = await api.updateMoment(original.id, formToUpdateInput(form, original))
      return result.moment.id
    }
    const result = await api.addMoment(formToNewInput(form))
    savedId = result.moment.id
    return result.moment.id
  }

  async function save(event: SubmitEvent) {
    event.preventDefault()
    if (saving) return
    saving = true
    error = null
    try {
      // A retry after a failed photo upload must not create the moment a second time.
      const id = savedId ?? (await writeMoment())
      await uploadPendingPhotos(id)
      leave(id)
    } catch (caught) {
      error = caught instanceof Error ? caught.message : String(caught)
    } finally {
      saving = false
    }
  }

  async function remove() {
    if (!original) return
    if (!confirm(`Delete "${original.title}"? This cannot be undone.`)) return
    try {
      await api.deleteMoment(original.id)
      navigate('/')
    } catch (caught) {
      error = caught instanceof Error ? caught.message : String(caught)
    }
  }
</script>

<TopBar title={editing ? 'Edit mochi' : 'New mochi'}>
  {#snippet left()}
    <button type="button" class="round-button" aria-label="Cancel" onclick={() => history.back()}>✕</button>
  {/snippet}
</TopBar>

<main>
  {#if loadError}
    <p class="error">Could not load this moment: {loadError}</p>
  {:else if isLoading}
    <p class="status">Loading…</p>
  {:else}
    <form onsubmit={save}>
      <div class="field">
        <label for="title">Title</label>
        <input id="title" type="text" required bind:value={form.title} />
      </div>

      <fieldset class="field">
        <legend>When</legend>
        <div class="precision" role="group" aria-label="Date precision">
          {#each DATE_PRECISIONS as precision (precision)}
            <button
              type="button"
              aria-pressed={form.precision === precision}
              onclick={() => (form.precision = precision)}
            >
              {precision}
            </button>
          {/each}
        </div>
        <input
          type={DATE_INPUT_TYPES[form.precision]}
          aria-label="Date"
          required
          value={dateValue}
          oninput={(event) => {
            form.date = onDateInput(event.currentTarget.value) ?? form.date
          }}
        />
        {#if form.endDate === null}
          <button type="button" class="link" onclick={() => (form.endDate = form.date)}>
            add an end date
          </button>
        {:else}
          <div class="end-date">
            <input
              type={DATE_INPUT_TYPES[form.precision]}
              aria-label="End date"
              value={endDateValue}
              oninput={(event) => {
                form.endDate = onDateInput(event.currentTarget.value) ?? form.endDate
              }}
            />
            <button type="button" class="link" onclick={() => (form.endDate = null)}>remove end date</button>
          </div>
        {/if}
      </fieldset>

      <fieldset class="field">
        <legend>Mood</legend>
        <div class="moods">
          {#each MOODS as mood (mood)}
            <button
              type="button"
              class="mood"
              aria-pressed={form.mood === mood}
              onclick={() => pickMood(mood)}
            >
              <MoodMochi {mood} size={44} />
            </button>
          {/each}
        </div>
      </fieldset>

      <TagField label="People" kind="person" {api} bind:values={form.people} />
      <TagField label="Places" kind="place" {api} bind:values={form.places} />
      <TagField label="Themes" kind="theme" {api} bind:values={form.themes} />

      <label class="toggle">
        <input type="checkbox" bind:checked={form.highlight} />
        Highlight this mochi
      </label>

      <div class="field">
        <label for="note">Note</label>
        <textarea id="note" rows="6" bind:value={form.note}></textarea>
        <span class="hint">Markdown works here.</span>
      </div>

      <div class="field">
        <span class="label">Photos</span>
        {#if original?.photos.length}
          <ul class="photos">
            {#each original.photos as photo (photo.id)}
              <li><img src={photoUrl(photo.id)} alt={photo.caption} /></li>
            {/each}
          </ul>
        {/if}
        {#if pendingPhotos.length}
          <ul class="pending">
            {#each pendingPhotos as file (file)}
              <li>{file.name}</li>
            {/each}
          </ul>
        {/if}
        <label class="add-photos">
          + Add photos
          <input type="file" accept="image/*" multiple onchange={addPhotos} />
        </label>
      </div>

      {#if error}
        <p class="error" role="alert">{error}</p>
      {/if}

      <button type="submit" class="save" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>

      {#if original}
        <button type="button" class="delete" onclick={remove}>Delete this mochi</button>
      {/if}
    </form>
  {/if}
</main>

<style>
  main {
    max-width: 640px;
    margin: 0 auto;
    padding: 0 var(--space-4) calc(var(--space-5) + env(safe-area-inset-bottom));
  }
  form {
    display: grid;
    gap: var(--space-4);
  }
  .field {
    display: grid;
    gap: var(--space-2);
    border: none;
    padding: 0;
    margin: 0;
    min-width: 0;
  }
  label,
  legend,
  .label {
    font-size: 13px;
    font-weight: 700;
    color: var(--color-ink-soft);
  }
  input[type='text'],
  input[type='number'],
  input[type='date'],
  input[type='month'],
  textarea {
    width: 100%;
    padding: var(--space-3);
    border: 1px solid var(--color-line);
    border-radius: var(--radius-photo);
    background: var(--color-surface);
    font: inherit;
    font-size: 16px;
    color: inherit;
  }
  .precision {
    display: flex;
    gap: var(--space-2);
  }
  .precision button {
    flex: 1;
    padding: var(--space-2);
    border: 1px solid var(--color-line);
    border-radius: var(--radius-pill);
    background: var(--color-surface);
    text-transform: capitalize;
    cursor: pointer;
  }
  .precision button[aria-pressed='true'] {
    background: var(--color-sakura);
    border-color: var(--color-sakura-deep);
  }
  .end-date {
    display: grid;
    gap: var(--space-1);
  }
  .link {
    justify-self: start;
    padding: var(--space-1) 0;
    border: none;
    background: none;
    color: var(--color-sakura-deep);
    text-decoration: underline;
    cursor: pointer;
  }
  .moods {
    display: flex;
    justify-content: space-between;
  }
  .mood {
    padding: var(--space-1);
    border: 2px solid transparent;
    border-radius: var(--radius-photo);
    background: none;
    cursor: pointer;
  }
  .mood[aria-pressed='true'] {
    border-color: var(--color-sakura-deep);
    background: var(--color-sakura);
  }
  .toggle {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-size: 16px;
    color: var(--color-ink);
  }
  .hint {
    font-size: 12px;
    color: var(--color-ink-soft);
  }
  .photos,
  .pending {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .photos img {
    width: 80px;
    height: 80px;
    object-fit: cover;
    border-radius: var(--radius-photo);
  }
  .pending li {
    padding: 2px 10px;
    border-radius: var(--radius-pill);
    background: var(--color-kinako);
    font-size: 13px;
  }
  .add-photos {
    justify-self: start;
    padding: var(--space-2) var(--space-4);
    border-radius: var(--radius-pill);
    background: var(--color-surface);
    box-shadow: var(--shadow-soft);
    color: var(--color-ink);
    font-size: 15px;
    cursor: pointer;
  }
  .add-photos input {
    display: none;
  }
  .save {
    padding: var(--space-3);
    border: none;
    border-radius: var(--radius-pill);
    background: var(--color-sakura-deep);
    color: var(--color-surface);
    font-weight: 700;
    font-size: 16px;
    cursor: pointer;
  }
  .save:disabled {
    opacity: 0.6;
  }
  .delete {
    padding: var(--space-3);
    border: 1px solid var(--color-sakura-deep);
    border-radius: var(--radius-pill);
    background: none;
    color: var(--color-sakura-deep);
    cursor: pointer;
  }
  .error {
    margin: 0;
    color: var(--color-sakura-deep);
  }
  .status {
    text-align: center;
    color: var(--color-ink-soft);
  }
</style>
