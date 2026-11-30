<script lang="ts">
  // The add-a-mochi slip (docs/component-workbench.md, component 11): a paper order slip in an
  // ivory mat with a steel edge, like the case. It comes down over the sky from the + button
  // on a normal phone and fills the screen on a small one (under 360 px: a slip with slivers
  // of sky at its sides leaves too little room to write, and the keyboard takes half of it).
  //
  // In edit mode (`mode="edit"`) it holds a mochi that is already saved: the button says "Save",
  // saved photos show and can be taken off, and the mochi can be deleted after a question. Add
  // mode is the slip as it always was.
  //
  // It takes what it can suggest (moods with their valences, people, places, tags) as props
  // and hands the finished draft to `onsubmit`; nothing here talks to the API. Photos are
  // picked and shrunk here, and handed in ready with the draft; saving them is the caller's.
  import { tick, untrack } from 'svelte'
  import { resizePhoto } from '../../lib/photo-resize.ts'
  import { moodColour } from '../../lib/mood-colours.ts'
  import { chipMoods, flavourLabel, moodFace } from '../../lib/moods.ts'
  import CalendarField from '../form/calendar-field.svelte'
  import NamesField from '../form/names-field.svelte'
  import Mochi from '../mochi/mochi.svelte'
  import {
    blankDraft,
    type DraftField,
    feltMoods,
    hasChanges,
    type MochiDraft,
    precisionOf,
    problemsWith,
    replacePhoto,
    withoutPhoto,
    withPrecision,
  } from './mochi-draft.ts'
  import { preparePhoto, type ResizePhoto } from './prepare-photo.ts'
  import type { Suggestions } from './suggestions.ts'
  import { valenceLookup } from './suggestions.ts'
  import { dayFrom, whenInWords } from './when-words.ts'

  interface Props {
    suggestions: Suggestions
    /** The slip as it opens (a prefill); a blank one for today when left out. */
    initial?: MochiDraft
    today?: Date
    /** Plays the slip's own motion, and the preview mochi's jiggle, unless reduced. */
    reduceMotion?: boolean
    /** True once the slip has been handed in or put away: it leaves. */
    leaving?: boolean
    /** 'add' makes a new mochi; 'edit' changes the one in `initial`. */
    mode?: 'add' | 'edit'
    onsubmit: (draft: MochiDraft) => void
    /** Edit mode: the person has said yes to deleting this mochi; the draft is what was on the slip. */
    ondelete?: (draft: MochiDraft) => void
    oncancel: () => void
    /** Shrinks a picked photo; the bench swaps it to show "preparing" and a failure. */
    resize?: ResizePhoto
  }

  let {
    suggestions,
    initial,
    today = new Date(),
    reduceMotion = false,
    leaving = false,
    mode = 'add',
    onsubmit,
    ondelete,
    oncancel,
    resize = resizePhoto,
  }: Props = $props()

  type When = 'today' | 'yesterday' | 'day' | 'month' | 'year'
  const WHEN_CHOICES = [
    { value: 'today', label: 'today' },
    { value: 'yesterday', label: 'yesterday' },
    { value: 'day', label: 'another day' },
    { value: 'month', label: 'a month' },
    { value: 'year', label: 'a year' },
  ] as const satisfies readonly { value: When; label: string }[]
  const OLDEST_YEAR = 1900

  const untouched = untrack(() => initial ?? blankDraft(today))
  let draft = $state<MochiDraft>({
    ...untouched,
    moods: [...untouched.moods],
    people: [...untouched.people],
    tags: [...untouched.tags],
    photos: [...untouched.photos],
  })
  let when = $state<When>(untrack(() => whenOf(untouched.date)))
  let asking = $state(false)
  // Edit mode: "Delete this mochi" has been pressed and the slip is asking if they are sure.
  let askingDelete = $state(false)
  let submitted = $state(false)
  let problems = $state<ReturnType<typeof problemsWith>>([])
  let titleInput: HTMLInputElement | undefined = $state()
  let calendar: ReturnType<typeof CalendarField> | undefined = $state()
  let keepWriting: HTMLButtonElement | undefined = $state()
  let keepIt: HTMLButtonElement | undefined = $state()
  let preview: ReturnType<typeof Mochi> | undefined = $state()
  let photoInput: HTMLInputElement | undefined = $state()

  const todayDate = $derived(dayFrom(today, 0))
  const valenceOf = $derived(valenceLookup(suggestions.moods))
  const chosenMoods = $derived(new Set(draft.moods.map((name) => name.toLowerCase())))
  // The most used moods are chips; every chosen mood, chip or not, is in the field below.
  const moodChips = $derived(chipMoods(suggestions.moods))
  const moodNames = $derived(suggestions.moods.map((mood) => mood.name))
  const felt = $derived(feltMoods(draft.moods, valenceOf))
  const previewLabel = $derived(flavourLabel(moodFace(felt)))
  const wordsForWhen = $derived(whenInWords(draft.date, today))
  const problemFor = (field: DraftField) => problems.find((problem) => problem.field === field)
  const editing = $derived(mode === 'edit')
  const failedPhotos = $derived(draft.photos.filter((photo) => photo.status === 'failed'))

  function whenOf(date: string): When {
    const precision = precisionOf(date)
    if (precision !== 'day') return precision
    if (date === dayFrom(today, 0)) return 'today'
    return date === dayFrom(today, -1) ? 'yesterday' : 'day'
  }

  function sameName(left: string, right: string) {
    return left.toLowerCase() === right.toLowerCase()
  }

  // ---- when ----

  const WHEN_DATES: Record<When, () => string> = {
    today: () => todayDate,
    yesterday: () => dayFrom(today, -1),
    day: () => withPrecision(draft.date, 'day', today),
    month: () => withPrecision(draft.date, 'month', today),
    year: () => withPrecision(draft.date, 'year', today),
  }

  async function chooseWhen(choice: When) {
    when = choice
    draft.date = WHEN_DATES[choice]()
    if (choice === 'today' || choice === 'yesterday') return
    await tick()
    calendar?.focus()
  }

  function pickDate(value: string) {
    // Clearing a picker leaves the date as it was, so the slip never holds no date at all.
    if (value) draft.date = value
  }

  // ---- feelings ----

  function toggleMood(name: string) {
    draft.moods = chosenMoods.has(name.toLowerCase())
      ? draft.moods.filter((chosen) => !sameName(chosen, name))
      : [...draft.moods, name]
  }


  // ---- photos ----

  let photoCount = 0
  // One photo is shrunk at a time: decoding several phone originals at once is heavy.
  let preparing: Promise<void> = Promise.resolve()
  let gone = false

  function pickPhotos(event: Event & { currentTarget: HTMLInputElement }) {
    const input = event.currentTarget
    const files = [...(input.files ?? [])]
    // So picking the same file again (after removing it) still counts as a change.
    input.value = ''
    for (const file of files) {
      photoCount += 1
      const id = `photo-${photoCount}`
      draft.photos = [...draft.photos, { status: 'preparing', id, filename: file.name }]
      preparing = preparing.then(() => prepare(file, id))
    }
  }

  async function prepare(file: File, id: string) {
    const photo = await preparePhoto(file, { id, resize, createPreviewUrl: URL.createObjectURL })
    // Taken off, or the slip put away, while it was being shrunk: nobody wants the picture.
    if (gone || !draft.photos.some((onSlip) => onSlip.id === id)) {
      if (photo.status === 'ready') URL.revokeObjectURL(photo.previewUrl)
      return
    }
    draft.photos = replacePhoto(draft.photos, photo)
  }

  function removePhoto(id: string) {
    const photo = draft.photos.find((onSlip) => onSlip.id === id)
    if (photo?.status === 'ready') URL.revokeObjectURL(photo.previewUrl)
    draft.photos = withoutPhoto(draft.photos, id)
  }

  // A slip put away lets its pictures go. A slip handed in passes them on with the draft: the
  // caller shows them and revokes them when it is done.
  $effect(() => () => {
    gone = true
    if (submitted) return
    for (const photo of draft.photos) {
      if (photo.status === 'ready') URL.revokeObjectURL(photo.previewUrl)
    }
  })

  // The preview gives a little jiggle when what it feels changes (never the first time).
  let shownFeeling: string | undefined
  $effect(() => {
    const now = JSON.stringify(felt)
    const before = shownFeeling
    shownFeeling = now
    if (before === undefined || before === now) return
    untrack(() => preview?.play('jiggle'))
  })

  // ---- opening, handing in, cancelling ----

  $effect(() => {
    titleInput?.focus({ preventScroll: true })
  })

  function submit(event: SubmitEvent) {
    event.preventDefault()
    if (submitted || leaving) return
    problems = problemsWith(draft, today)
    const first = problems[0]
    if (first) {
      if (first.field === 'title') titleInput?.focus()
      else if (first.field === 'photos') photoInput?.focus()
      else calendar?.focus()
      return
    }
    submitted = true
    onsubmit($state.snapshot(draft))
  }

  async function askToDelete() {
    if (submitted || leaving) return
    askingDelete = true
    await tick()
    keepIt?.focus()
  }

  function confirmDelete() {
    if (submitted || leaving) return
    submitted = true
    ondelete?.($state.snapshot(draft))
  }

  async function cancel() {
    if (submitted || leaving) return
    if (!hasChanges(draft, untouched)) {
      oncancel()
      return
    }
    asking = true
    await tick()
    keepWriting?.focus()
  }

  function onWindowKeydown(event: KeyboardEvent) {
    if (event.key !== 'Escape' || submitted || leaving) return
    event.preventDefault()
    if (asking || askingDelete) {
      asking = false
      askingDelete = false
      titleInput?.focus()
      return
    }
    cancel()
  }
</script>

<svelte:window onkeydown={onWindowKeydown} />

<div class="sheet" data-leaving={leaving || undefined} data-reduced={reduceMotion || undefined}>
  <!-- Tapping beside the slip does nothing, so what was written is never lost by accident:
       it is put away with "Never mind", the × or Escape, which ask first when it has changes. -->
  <div class="scrim" aria-hidden="true"></div>

  <div class="slip" role="dialog" aria-modal="true" aria-labelledby="add-slip-heading">
    <button type="button" class="close" aria-label="Put the slip away" onclick={cancel}>×</button>
    <form class="paper" onsubmit={submit} novalidate>
      <span class="pin" aria-hidden="true"></span>
      <h2 id="add-slip-heading">{editing ? 'Edit this mochi' : 'A new mochi'}</h2>

      <div class="field">
        <label for="add-title">What happened?</label>
        <input
          id="add-title"
          class="write"
          type="text"
          autocomplete="off"
          enterkeyhint="next"
          aria-invalid={problemFor('title') ? true : undefined}
          aria-describedby={problemFor('title') ? 'add-title-problem' : undefined}
          bind:this={titleInput}
          bind:value={draft.title}
        />
        {#if problemFor('title')}
          <p class="problem" id="add-title-problem" role="alert">{problemFor('title')?.message}</p>
        {/if}
      </div>

      <fieldset class="field">
        <legend>When</legend>
        <p class="words" aria-live="polite">{wordsForWhen}</p>
        <div class="chips" role="group" aria-label="Which day">
          {#each WHEN_CHOICES as choice (choice.value)}
            <button type="button" class="chip" aria-pressed={when === choice.value} onclick={() => chooseWhen(choice.value)}>
              {choice.label}
            </button>
          {/each}
        </div>
        {#if when === 'day' || when === 'month' || when === 'year'}
          <CalendarField
            bind:this={calendar}
            label="Pick the date"
            precision={when}
            value={draft.date}
            min={`${OLDEST_YEAR}-01-01`}
            max={todayDate}
            onchange={pickDate}
          />
        {/if}
        {#if problemFor('date')}
          <p class="problem" role="alert">{problemFor('date')?.message}</p>
        {/if}
      </fieldset>

      <fieldset class="field feelings">
        <legend>Feelings</legend>
        <div class="feelings-row">
          <div class="preview">
            <Mochi
              bind:this={preview}
              moods={felt}
              seed="add-preview"
              size={76}
              reduceMotion={reduceMotion}
              label={`Preview: ${previewLabel}`}
              tapPlays="idle"
            />
            <span class="preview-caption">{previewLabel}</span>
          </div>
          <div class="chips">
            {#each moodChips as mood (mood.name)}
              <button
                type="button"
                class="chip mood"
                aria-pressed={chosenMoods.has(mood.name.toLowerCase())}
                style:--swatch={moodColour({ valence: mood.valence })}
                onclick={() => toggleMood(mood.name)}
              >
                <span class="swatch" aria-hidden="true"></span>
                {#if mood.emoji}<span class="emoji">{mood.emoji}</span>{' '}{/if}{mood.name}
              </button>
            {/each}
          </div>
        </div>
        <NamesField
          id="add-moods"
          label="All the feelings"
          known={moodNames}
          placeholder="find one, or write your own"
          bind:values={draft.moods}
        />
      </fieldset>

      <NamesField id="add-people" label="Who was there?" known={suggestions.people} bind:values={draft.people} />
      <NamesField
        id="add-place"
        label="Where?"
        single
        known={suggestions.places}
        bind:values={() => (draft.place ? [draft.place] : []), (next) => (draft.place = next.at(-1) ?? '')}
      />
      <NamesField id="add-tags" label="Tags" known={suggestions.tags} bind:values={draft.tags} />

      <div class="field">
        <label for="add-note">A few lines about it</label>
        <textarea id="add-note" class="write" rows="4" bind:value={draft.note}></textarea>
        <span class="hint">Markdown works here.</span>
      </div>

      <div class="field">
        <span class="label">Photos</span>
        <ul class="photos">
          {#each draft.photos as photo (photo.id)}
            <li class="photo" data-status={photo.status}>
              {#if photo.status === 'saved'}
                <img src={photo.url} alt={photo.caption || 'A saved photo'} />
              {:else if photo.status === 'ready'}
                <img src={photo.previewUrl} alt={photo.filename} />
              {:else if photo.status === 'preparing'}
                <span class="photo-state" role="status">preparing</span>
              {:else}
                <span class="photo-state" aria-hidden="true">!</span>
              {/if}
              <button type="button" class="photo-remove" aria-label="Remove photo" onclick={() => removePhoto(photo.id)}>×</button>
            </li>
          {/each}
          <!-- A real file input behind the button, so iPhone Safari offers the photo library and the camera. -->
          <li class="photo-add">
            <label class="photo-slot">
              + photo
              <input
                type="file"
                accept="image/*"
                multiple
                class="photo-input"
                bind:this={photoInput}
                onchange={pickPhotos}
              />
            </label>
          </li>
        </ul>
        {#each failedPhotos as photo (photo.id)}
          <p class="problem" role="status">{photo.filename}: {photo.status === 'failed' ? photo.problem : ''}</p>
        {/each}
        {#if problemFor('photos')}
          <p class="problem" role="alert">{problemFor('photos')?.message}</p>
        {/if}
      </div>

      <div class="tear" aria-hidden="true"></div>

      {#if askingDelete}
        <div class="ask" role="alertdialog" aria-labelledby="add-ask-delete">
          <p id="add-ask-delete">Delete this mochi for good? Its photos go with it.</p>
          <div class="actions">
            <button type="button" class="plain" bind:this={keepIt} onclick={() => (askingDelete = false)}>Keep it</button>
            <button type="button" class="plain danger" disabled={submitted} onclick={confirmDelete}>Delete it</button>
          </div>
        </div>
      {:else if asking}
        <div class="ask" role="alertdialog" aria-labelledby="add-ask">
          <p id="add-ask">{editing ? 'Throw away your changes?' : 'Throw away what you wrote?'}</p>
          <div class="actions">
            <button type="button" class="plain" bind:this={keepWriting} onclick={() => (asking = false)}>Keep writing</button>
            <button type="button" class="plain" onclick={() => oncancel()}>Throw it away</button>
          </div>
        </div>
      {:else}
        <div class="actions">
          <button type="button" class="plain" onclick={cancel}>Never mind</button>
          <button type="submit" class="submit" disabled={submitted}>{editing ? 'Save' : 'Add a mochi'}</button>
        </div>
        {#if editing && ondelete}
          <button type="button" class="plain danger delete" onclick={askToDelete}>Delete this mochi</button>
        {/if}
      {/if}
    </form>
  </div>
</div>

<style>
  /* The sheet fills whatever it is put in (the phone frame; later the app). It is a container,
     so the slip can fill the screen on a small phone without a media query on the page. */
  .sheet {
    position: absolute;
    inset: 0;
    z-index: 30;
    container: add-sheet / inline-size;
    font-family: var(--add-font-input);
    color: var(--add-slip-ink);
  }

  .scrim {
    position: absolute;
    inset: 0;
    background: var(--add-scrim);
    animation: scrim-in 0.3s ease-out both;
  }

  .slip {
    position: absolute;
    top: var(--add-slip-top);
    left: 50%;
    width: min(var(--add-slip-width), calc(100% - 2 * var(--add-slip-inset)));
    max-height: calc(100% - var(--add-slip-top) - var(--add-slip-inset));
    display: flex;
    flex-direction: column;
    translate: -50% 0;
    padding: 7px;
    border: 1px solid var(--add-slip-edge);
    border-radius: var(--add-slip-radius);
    background: var(--add-slip-body);
    box-shadow:
      var(--add-slip-shadow),
      inset 0 0 0 1px var(--metal-light);
    /* It comes down from the + button, at the top right. */
    transform-origin: 92% 0;
    animation: slip-down var(--add-slip-come) both;
  }

  /* The slip's paper look for the shared form fields (components/form). */
  .paper {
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
    position: relative;
    display: grid;
    gap: var(--space-4);
    padding: var(--space-5) var(--space-4) var(--space-4);
    overflow-y: auto;
    overscroll-behavior: contain;
    border: 1px solid var(--add-slip-edge-dark);
    border-radius: calc(var(--add-slip-radius) - 5px);
    background: var(--add-slip-paper);
  }

  /* On the slip's mat, not its paper, so it stays put while the paper scrolls. */
  .close {
    position: absolute;
    z-index: 1;
    top: 12px;
    right: 12px;
    width: var(--add-close-size);
    height: var(--add-close-size);
    border: none;
    border-radius: 50%;
    background: var(--add-slip-paper);
    color: var(--add-slip-label);
    font-size: 22px;
    line-height: 1;
    cursor: pointer;
  }

  /* A steel pin through the top of the slip, as the case's signs hang from. */
  .pin {
    position: absolute;
    top: 8px;
    left: 50%;
    width: 9px;
    height: 9px;
    translate: -50% 0;
    border-radius: 50%;
    background: radial-gradient(circle at 35% 30%, var(--metal-light), var(--metal-dark));
    box-shadow: 0 1px 1px rgb(0 0 0 / 25%);
  }

  h2 {
    margin: 0;
    font-family: var(--font-hand);
    font-size: 24px;
    font-weight: 400;
    text-align: center;
    color: var(--add-slip-ink);
  }

  .field {
    display: grid;
    gap: var(--space-1);
    min-width: 0;
    margin: 0;
    padding: 0;
    border: none;
  }

  label,
  legend,
  .label {
    padding: 0;
    font-family: var(--font-hand);
    font-size: 15px;
    color: var(--add-slip-label);
  }

  /* Things to write on are ruled lines, not boxes. */
  .write {
    width: 100%;
    padding: 6px 0;
    border: none;
    border-bottom: 1.5px solid var(--add-slip-rule);
    border-radius: 0;
    outline: none;
    background: none;
    color: var(--add-slip-ink);
    font-family: var(--add-font-input);
    /* 16 px, so a phone does not zoom in on it. */
    font-size: 16px;
  }

  .write:focus {
    border-bottom-color: var(--add-chip-on-edge);
  }

  /* The note sits on ruled paper: each line's baseline rests on a rule (the way riff-css sets
     text on a baseline grid). A line box puts the baseline (line - (ascent - descent)) / 2
     above its bottom, where the rule is. Pushing the text down by that gap, less the rule's
     own 1 px, puts the letters' feet on top of the rule. */
  textarea.write {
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

  .words {
    margin: 0;
    font-family: var(--font-hand);
    font-size: 20px;
    color: var(--add-slip-ink);
  }

  .hint {
    font-size: 12px;
    color: var(--add-slip-label);
  }

  .problem {
    margin: 0;
    font-family: var(--font-hand);
    font-size: 14px;
    color: var(--add-error);
  }

  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  .chip {
    padding: 5px 12px;
    border: 1px solid var(--add-chip-edge);
    border-radius: var(--radius-pill);
    background: var(--add-chip-bg);
    color: var(--add-slip-ink);
    font-family: var(--add-font-input);
    font-size: 14px;
    cursor: pointer;
  }

  .chip[aria-pressed='true'] {
    border-color: var(--add-chip-on-edge);
    background: var(--add-chip-on-bg);
  }

  .mood {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  /* A dot in the colour the mood gives a mochi. */
  .swatch {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--swatch);
    box-shadow: 0 0 0 1px var(--mochi-edge);
  }

  .feelings-row {
    display: flex;
    gap: var(--space-3);
    align-items: flex-start;
  }

  .preview {
    flex: none;
    display: grid;
    justify-items: center;
    gap: 2px;
    width: 92px;
  }

  .preview-caption {
    font-family: var(--font-hand);
    font-size: 13px;
    color: var(--add-slip-label);
    text-align: center;
  }

  /* The pictures wrap onto more rows on a narrow phone; the button comes last. */
  .photos {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .photo,
  .photo-slot {
    width: var(--add-photo-size);
    height: var(--add-photo-size);
  }

  .photo {
    position: relative;
    display: grid;
    place-items: center;
    border-radius: var(--radius-photo);
    background: var(--add-photo-bg);
    box-shadow: 0 0 0 1px var(--add-slip-rule);
  }

  .photo img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    border-radius: inherit;
  }

  .photo-state {
    font-family: var(--font-hand);
    font-size: 14px;
    color: var(--add-slip-label);
  }

  .photo[data-status='preparing'] .photo-state {
    animation: preparing 1.2s ease-in-out infinite alternate;
  }

  .photo[data-status='failed'] {
    box-shadow: 0 0 0 1.5px var(--add-error);
  }

  .photo[data-status='failed'] .photo-state {
    font-size: 26px;
    color: var(--add-error);
  }

  /* On the corner, with a bigger touch area than it looks. */
  .photo-remove {
    position: absolute;
    top: -6px;
    right: -6px;
    width: 22px;
    height: 22px;
    padding: 0;
    border: 1px solid var(--add-slip-rule);
    border-radius: 50%;
    background: var(--add-slip-paper);
    color: var(--add-slip-label);
    font-size: 16px;
    line-height: 1;
    cursor: pointer;
  }

  .photo-remove::after {
    content: '';
    position: absolute;
    inset: -10px;
  }

  .photo-add {
    display: contents;
  }

  .photo-slot {
    display: grid;
    place-items: center;
    box-sizing: border-box;
    border: 1.5px dashed var(--add-slip-rule);
    border-radius: var(--radius-photo);
    background: none;
    color: var(--add-slip-label);
    font-family: var(--font-hand);
    font-size: 15px;
    cursor: pointer;
  }

  /* Hidden to the eye, but still the thing the keyboard and screen readers reach. */
  .photo-input {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  @keyframes preparing {
    from {
      opacity: 0.4;
    }
  }

  /* A perforated line, as on a tear-off slip. */
  .tear {
    margin: 0 calc(-1 * var(--space-4));
    border-top: 2px dashed var(--add-slip-rule);
  }

  .actions {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-3);
  }

  .plain {
    padding: var(--space-2) var(--space-3);
    border: none;
    background: none;
    color: var(--add-slip-label);
    font-family: var(--font-hand);
    font-size: 17px;
    cursor: pointer;
  }

  /* Deleting is not the main thing to do here: a quiet line at the very bottom. */
  .delete {
    justify-self: center;
  }

  .danger {
    color: var(--add-error);
  }

  .submit {
    padding: 10px 22px;
    border: 1px solid var(--add-submit-edge);
    border-radius: var(--radius-pill);
    background: var(--add-submit-bg);
    color: var(--add-submit-ink);
    font-family: var(--font-hand);
    font-size: 19px;
    cursor: pointer;
    box-shadow: 0 2px 0 var(--add-submit-edge);
  }

  .submit:disabled {
    opacity: 0.6;
  }

  .submit:active {
    translate: 0 1px;
    box-shadow: 0 1px 0 var(--add-submit-edge);
  }

  .ask {
    display: grid;
    gap: var(--space-2);
  }

  .ask p {
    margin: 0;
    font-family: var(--font-hand);
    font-size: 16px;
  }

  .chip:focus-visible,
  .close:focus-visible,
  .plain:focus-visible,
  .submit:focus-visible,
  .photo-remove:focus-visible,
  .photo-slot:focus-within {
    outline: 2px solid var(--add-chip-on-edge);
    outline-offset: 2px;
  }

  /* A small phone: the slip fills the screen. */
  @container add-sheet (max-width: 359px) {
    .slip {
      top: 0;
      width: 100%;
      height: 100%;
      max-height: none;
      padding: 0;
      border: none;
      border-radius: 0;
    }

    .paper {
      height: 100%;
      border: none;
      border-radius: 0;
      padding-top: var(--add-slip-top);
    }

    .pin {
      top: calc(var(--add-slip-top) / 2 - 5px);
    }

    .close {
      top: calc(var(--add-slip-top) / 2 - var(--add-close-size) / 2);
    }
  }

  .sheet[data-leaving] .slip {
    animation: slip-up var(--add-slip-go) both;
  }

  .sheet[data-leaving] .scrim {
    animation: scrim-out var(--add-slip-go) both;
  }

  @keyframes slip-down {
    from {
      translate: -50% -115%;
      rotate: 3deg;
      scale: 0.82;
    }
    to {
      translate: -50% 0;
      rotate: 0deg;
      scale: 1;
    }
  }

  @keyframes slip-up {
    from {
      translate: -50% 0;
      rotate: 0deg;
      scale: 1;
      opacity: 1;
    }
    to {
      translate: -50% -60%;
      rotate: 2deg;
      scale: 0.9;
      opacity: 0;
    }
  }

  @keyframes scrim-in {
    from {
      opacity: 0;
    }
  }

  @keyframes scrim-out {
    to {
      opacity: 0;
    }
  }

  /* Reduced motion: the slip is simply there, and simply gone. */
  .sheet[data-reduced] .slip,
  .sheet[data-reduced] .scrim,
  .sheet[data-reduced] .photo-state {
    animation: none;
  }

  .sheet[data-reduced][data-leaving] {
    display: none;
  }

  @media (prefers-reduced-motion: reduce) {
    .sheet .slip,
    .sheet .scrim,
    .sheet .photo-state {
      animation: none;
    }
  }
</style>
