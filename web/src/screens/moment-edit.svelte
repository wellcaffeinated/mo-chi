<script lang="ts">
  import { untrack } from 'svelte'
  import CalendarField from '../components/form/calendar-field.svelte'
  import MoodPicker from '../components/mood-picker.svelte'
  import NameField from '../components/name-field.svelte'
  import TopBar from '../components/top-bar.svelte'
  import { type MomentView, photoUrl } from '../lib/api.ts'
  import {
    blankForm,
    DATE_PRECISIONS,
    formFromMoment,
    formToNewInput,
    formToUpdateInput,
    localToday,
    type MomentFormState,
    toFullDate,
    trimDate,
  } from '../lib/moment-form.ts'
  import { resizePhoto } from '../lib/photo-resize.ts'
  import { navigate } from '../lib/router.svelte.ts'
  import type { ScreenProps } from '../lib/screens.ts'

  let { api, params }: ScreenProps = $props()

  const OLDEST_DAY = '1900-01-01'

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

  // An edit goes back to where it was opened from (the moment's page). A new moment goes to its
  // own page: the old timeline it came from is gone, and "back" from a page opened directly
  // would leave the app.
  function leave(id: string) {
    if (original && history.length > 1) {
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

<div class="page">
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
          <CalendarField
            label="Date"
            precision={form.precision}
            value={dateValue}
            min={OLDEST_DAY}
            max={localToday(new Date())}
            onchange={(value) => (form.date = toFullDate(value))}
          />
        </fieldset>

        <MoodPicker {api} bind:values={form.moods} />

        <NameField
          label="Place"
          kind="place"
          single
          {api}
          bind:values={() => (form.place ? [form.place] : []), (next) => (form.place = next.at(-1) ?? '')}
        />
        <NameField label="People" kind="person" {api} bind:values={form.people} />
        <NameField label="Tags" kind="tag" {api} bind:values={form.tags} />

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
</div>

<style>
  /* The add-a-mochi slip's paper as a whole page: sign paper, ivory ink, handwritten labels,
     ruled lines to write on. The shared form fields (components/form) take their look from the
     --form-* tokens the slip sets on its paper, set the same way here on the form. */
  .page {
    min-height: 100dvh;
    background: var(--sign-paper);
    color: var(--add-slip-ink);
    font-family: var(--details-font-body);
  }
  main {
    max-width: 640px;
    margin: 0 auto;
    padding: 0 var(--space-4) calc(var(--space-5) + env(safe-area-inset-bottom));
  }
  form {
    --form-ink: var(--add-slip-ink);
    --form-soft-ink: var(--add-slip-label);
    --form-rule: var(--add-slip-rule);
    --form-paper: var(--add-slip-paper);
    --form-radius: var(--radius-photo);
    --form-shadow: var(--add-slip-shadow);
    --form-font: var(--add-font-input);
    --form-label-font: var(--font-hand);
    --form-label-size: 15px;
    --form-label-weight: 400;
    --form-chip-bg: var(--add-chip-bg);
    --form-chip-edge: var(--add-chip-edge);
    --form-chosen-bg: var(--add-chip-on-bg);
    --form-chosen-edge: var(--add-chip-on-edge);
    --form-new-bg: var(--add-new-bg);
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
    font-family: var(--font-hand);
    font-size: 15px;
    font-weight: 400;
    color: var(--add-slip-label);
  }
  /* Things to write on are ruled lines, not boxes, as on the slip. */
  input[type='text'],
  textarea {
    width: 100%;
    padding: 6px 0;
    border: none;
    border-bottom: 1.5px solid var(--add-slip-rule);
    border-radius: 0;
    outline: none;
    background: none;
    font: inherit;
    font-family: var(--add-font-input);
    font-size: 16px;
    color: var(--add-slip-ink);
  }
  input[type='text']:focus,
  textarea:focus {
    border-bottom-color: var(--add-chip-on-edge);
  }
  /* The note sits on ruled paper, its baseline on the rules, as on the slip. */
  textarea {
    --note-rule-width: 1px;
    --note-shift: calc((1lh - var(--add-note-ascent-minus-descent) * 1em) / 2 - var(--note-rule-width));
    resize: vertical;
    line-height: 1.5;
    padding-block: var(--note-shift) 0;
    background:
      linear-gradient(
        to bottom,
        transparent calc(1lh - var(--note-rule-width)),
        var(--add-slip-rule) 0
      )
      0 0 / 100% 1lh repeat-y local;
    border-bottom: none;
  }
  .precision {
    display: flex;
    gap: var(--space-2);
  }
  .precision button {
    flex: 1;
    padding: var(--space-2);
    border: 1px solid var(--add-chip-edge);
    border-radius: var(--radius-pill);
    background: var(--add-chip-bg);
    color: var(--add-slip-ink);
    font-family: var(--add-font-input);
    text-transform: capitalize;
    cursor: pointer;
  }
  .precision button[aria-pressed='true'] {
    background: var(--add-chip-on-bg);
    border-color: var(--add-chip-on-edge);
  }
  .toggle {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-size: 16px;
    color: var(--add-slip-ink);
  }
  .hint {
    font-size: 12px;
    color: var(--add-slip-label);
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
    background: var(--add-photo-bg);
    box-shadow: 0 0 0 1px var(--add-slip-rule);
  }
  .pending li {
    padding: 2px 10px;
    border-radius: var(--radius-pill);
    background: var(--add-chip-bg);
    box-shadow: inset 0 0 0 1px var(--add-chip-edge);
    font-family: var(--font-hand);
    font-size: 13px;
  }
  .add-photos {
    justify-self: start;
    padding: var(--space-2) var(--space-4);
    border: 1px solid var(--add-chip-edge);
    border-radius: var(--radius-pill);
    background: var(--add-chip-bg);
    color: var(--add-slip-ink);
    font-family: var(--font-hand);
    font-size: 15px;
    cursor: pointer;
  }
  .add-photos input {
    display: none;
  }
  .save {
    padding: var(--space-3);
    border: 1px solid var(--add-submit-edge);
    border-radius: var(--radius-pill);
    background: var(--add-submit-bg);
    color: var(--add-submit-ink);
    font-family: var(--font-hand);
    font-weight: 400;
    font-size: 17px;
    cursor: pointer;
    box-shadow: 0 2px 0 var(--add-submit-edge);
  }
  .save:disabled {
    opacity: 0.6;
  }
  .save:active {
    translate: 0 1px;
    box-shadow: 0 1px 0 var(--add-submit-edge);
  }
  .delete {
    padding: var(--space-3);
    border: 1px solid var(--case-trim-dark);
    border-radius: var(--radius-pill);
    background: none;
    color: var(--case-trim-dark);
    font-family: var(--font-hand);
    cursor: pointer;
  }
  .error {
    margin: 0;
    font-family: var(--font-hand);
    color: var(--add-error);
  }
  .status {
    text-align: center;
    color: var(--details-ink-soft);
  }
</style>
