<script lang="ts">
  // The add-a-mochi flow on its own (docs/component-workbench.md, component 11): a + button
  // where the app bar's add button will be, the slip that comes down from it, and after it is
  // handed in, the arrival: the case glides to the new mochi's date, its shelf rolls into
  // view, and the mochi drops in from above, lands with a squash and ends selected.
  import { untrack } from 'svelte'
  import { prefersReducedMotion } from 'svelte/motion'
  import { resizePhoto } from '../../../lib/photo-resize.ts'
  import { type GroupKind, groupMoments } from '../../../lib/groups.ts'
  import { createIdleScheduler } from '../../../lib/idle-scheduler.ts'
  import type { ScreenProps } from '../../../lib/screens.ts'
  import { seasonLine } from '../../../lib/seasons.ts'
  import { createTimeTrack, decimalYear, decimalYearOf } from '../../../lib/time-track.ts'
  import BenchGroup from '../../../workbench/controls/bench-group.svelte'
  import BenchLayout from '../../../workbench/controls/bench-layout.svelte'
  import RangeField from '../../../workbench/controls/range-field.svelte'
  import SelectField from '../../../workbench/controls/select-field.svelte'
  import ToggleField from '../../../workbench/controls/toggle-field.svelte'
  import { DEMO_MOMENTS, type DemoMoment } from '../../../lib/demo-life.ts'
  import type { CaseShelfData } from '../../display-case/case-shelf.svelte'
  import DetailsSheet from '../../details-sheet/details-sheet.svelte'
  import DisplayCase, { CORNICE_HEIGHT, DEFAULT_SNAP, LOWERED_CORNICE_HEIGHT } from '../../display-case/display-case.svelte'
  import { placeAlongShelf } from '../../display-case/shelf-spots.ts'
  import Mochi from '../../mochi/mochi.svelte'
  import MochiPile from '../../mochi-pile/mochi-pile.svelte'
  import { DEFAULT_PILE } from '../../mochi-pile/pile-spots.ts'
  import ShopFront from '../../shop-front/shop-front.svelte'
  import { slotWidthOf } from '../../shop-front/shop-windows.ts'
  import AddMochiForm from '../add-mochi-form.svelte'
  import {
    type ArrivalActions,
    DEFAULT_ARRIVAL_TIMES,
    planArrival,
    runArrival,
    shelfIndexOf,
  } from '../arrival.ts'
  import {
    type AddedMoment,
    blankDraft,
    draftToDemoMoment,
    draftToNewMoment,
    type MochiDraft,
    momentToDraft,
  } from '../mochi-draft.ts'
  import type { ResizePhoto } from '../prepare-photo.ts'
  import { createMochiSaver, describeProgress } from '../save-mochi.ts'
  import { createFakeApi } from './fake-api.ts'
  import { suggestionsFromMoments, valenceLookup } from '../suggestions.ts'
  import { dayFrom } from '../when-words.ts'
  import type { NewMomentInput } from '../../../../../src/contracts.ts'

  // Screens are given the api and the route's params; the workbench needs neither.
  let _screen: Partial<ScreenProps> = $props()

  type Grouping = 'all' | GroupKind
  const GROUPING_OPTIONS = [
    { value: 'all', label: 'all (case lowered)' },
    { value: 'tags', label: 'tags' },
    { value: 'people', label: 'people' },
    { value: 'places', label: 'places' },
  ] as const satisfies readonly { value: Grouping; label: string }[]
  type MotionPreference = 'system' | 'full' | 'reduced'
  const MOTION_PREFERENCE_OPTIONS = [
    { value: 'system', label: 'as the system says' },
    { value: 'full', label: 'full motion' },
    { value: 'reduced', label: 'reduced motion' },
  ] as const satisfies readonly { value: MotionPreference; label: string }[]
  type SceneWidth = 'phone' | 'small-phone'
  const SCENE_OPTIONS = [
    { value: 'phone', label: 'phone (390 px): the slip comes down' },
    { value: 'small-phone', label: 'small phone (320 px): the slip fills the screen' },
  ] as const satisfies readonly { value: SceneWidth; label: string }[]
  const SCENE_WIDTHS = { phone: '390px', 'small-phone': '320px' } as const satisfies Record<SceneWidth, string>

  // The scene and the case as the shop-front bench has them (Jasper's tuning, 2026-11-28).
  const SCENE_HEIGHT = 720
  const CASE = { plinth: 52, visibleShelves: 4, shelfHeight: 70, mochiSize: 38, yearWidth: 1800 }
  const LEAD_IN = 170
  const STILL_TO_COME = 360
  const TODAY_FROM_LEFT = 160
  const NUDGE = { within: 26, by: 24 }
  const WINDOWS_PER_YEAR = 6
  const WALL_BETWEEN_WINDOWS = 10
  const WINDOW_TOP = 112
  const ABOVE_LOWERED_COUNTER = 70
  const GROUND_SHOWING = 40
  const IDLE_EVERY_MS = 1500
  // The details sheet hangs from just under where the wall controls will be, and stays above the case.
  const SHEET = { pinTop: 48, threadHeight: 24, gapAboveCase: 12 }
  // How long the slip's leaving animation runs (--add-slip-go in tokens.css).
  const SLIP_LEAVE_MS = 260
  // How the new mochi is named in the case, so the bench can find it and hide it while its
  // twin falls.
  const NEW_LABEL_PREFIX = 'a new mochi: '

  const DEFAULTS = {
    grouping: 'tags' as Grouping,
    startYearsBack: 3,
    glideMinMs: DEFAULT_ARRIVAL_TIMES.glideMinMs,
    glideMaxMs: DEFAULT_ARRIVAL_TIMES.glideMaxMs,
    dropDelayMs: DEFAULT_ARRIVAL_TIMES.dropDelayMs,
    dropHeight: DEFAULT_ARRIVAL_TIMES.dropHeight,
    dropSpeed: DEFAULT_ARRIVAL_TIMES.dropSpeed,
    formCloseMs: DEFAULT_ARRIVAL_TIMES.formCloseMs,
    uploadMs: 800,
    failUploadNumber: 0,
    resizeMs: 0,
  }

  let grouping = $state(DEFAULTS.grouping)
  let startYearsBack = $state(DEFAULTS.startYearsBack)
  let glideMinMs = $state(DEFAULTS.glideMinMs)
  let glideMaxMs = $state(DEFAULTS.glideMaxMs)
  let dropDelayMs = $state(DEFAULTS.dropDelayMs)
  let dropHeight = $state(DEFAULTS.dropHeight)
  let dropSpeed = $state(DEFAULTS.dropSpeed)
  let formCloseMs = $state(DEFAULTS.formCloseMs)
  let uploadMs = $state(DEFAULTS.uploadMs)
  let failUploadNumber = $state(DEFAULTS.failUploadNumber)
  let resizeMs = $state(DEFAULTS.resizeMs)
  let resizeFails = $state(false)
  let sceneWidth: SceneWidth = $state('phone')
  let motionPreference: MotionPreference = $state('system')
  let copied = $state(false)

  const reduceMotion = $derived(
    motionPreference === 'system' ? prefersReducedMotion.current : motionPreference === 'reduced',
  )
  const today = new Date()
  const todayYear = decimalYearOf(today)

  // ---- the moments: the demo life, and what has been added ----

  let added: AddedMoment[] = $state([])
  let addedCount = 0
  const moments = $derived<readonly DemoMoment[]>([...DEMO_MOMENTS, ...added])
  const suggestions = suggestionsFromMoments(DEMO_MOMENTS)
  const valenceOf = valenceLookup(suggestions.moods)
  const newestId = $derived(added.at(-1)?.id ?? null)

  // The track starts at the first year of any moment, so a mochi added before the demo life
  // gets a place; the view is shifted by the years gained so it does not jump.
  const demoFirstYear = Math.floor(Math.min(...DEMO_MOMENTS.map((moment) => decimalYear(moment.date))))
  let firstYear = $state(demoFirstYear)
  const track = $derived(
    createTimeTrack({ firstYear, today: todayYear, yearWidth: CASE.yearWidth, leadIn: LEAD_IN, stillToCome: STILL_TO_COME }),
  )
  const momentX = (moment: DemoMoment) => track.xOf(decimalYear(moment.date))

  const lowered = $derived(grouping === 'all')
  const shelves: CaseShelfData[] = $derived.by(() => {
    if (lowered) return []
    return groupMoments(grouping as GroupKind, moments).map((group) => ({
      key: group.key,
      label: group.label,
      count: group.moments.length,
      isNone: group.isNone,
      spots: placeAlongShelf(group.moments.map(toCaseMochi), {
        xOf: (item) => item.x,
        nudgeWithin: NUDGE.within,
        nudgeBy: NUDGE.by,
      }),
    }))
  })
  const counterMochi = $derived(lowered ? moments.map(toCaseMochi) : [])

  function toCaseMochi(moment: DemoMoment) {
    const isNew = moment.id === newestId
    return {
      id: moment.id,
      moods: moment.moods,
      x: momentX(moment),
      label: isNew ? `${NEW_LABEL_PREFIX}${moment.title}` : `a mochi: ${moment.title}`,
    }
  }

  // ---- the shop ----

  const shelvedCaseTop = SCENE_HEIGHT - CASE.plinth - CORNICE_HEIGHT - CASE.visibleShelves * CASE.shelfHeight
  const loweredCaseTop = SCENE_HEIGHT - CASE.plinth - LOWERED_CORNICE_HEIGHT
  const windows = $derived({
    perYear: WINDOWS_PER_YEAR,
    top: WINDOW_TOP,
    bottom: loweredCaseTop - ABOVE_LOWERED_COUNTER,
    width: Math.max(0, slotWidthOf(track, WINDOWS_PER_YEAR) - WALL_BETWEEN_WINDOWS),
  })
  const horizon = shelvedCaseTop - GROUND_SHOWING
  const scheduler = createIdleScheduler({ meanIntervalMs: IDLE_EVERY_MS, random: Math.random })
  $effect(() => scheduler.stop)

  let sceneClientWidth = $state(390)
  const maxOffset = $derived(Math.max(0, track.width - sceneClientWidth))
  // The view starts in the past, so the glide to today shows. It starts there from the first
  // frame: the scenery catches up with any later jump, and would pass through every season
  // between the demo life's first year and this one.
  const pastStartOffset = () =>
    Math.min(maxOffset, Math.max(0, track.xOf(todayYear - startYearsBack) - sceneClientWidth / 2))
  let offset = $state(untrack(pastStartOffset))
  let roll = $state(0)
  let selectedId: string | null = $state(null)
  let displayCase: ReturnType<typeof DisplayCase> | undefined = $state()
  let sceneElement: HTMLElement | undefined = $state()
  const middleYear = $derived(Math.min(todayYear, Math.max(firstYear, track.yearAt(offset + sceneClientWidth / 2))))

  function startInThePast() {
    arrival?.cancel()
    offset = pastStartOffset()
    roll = 0
  }
  // Once the scene's real width is known, the start is corrected by a few pixels.
  let placed = false
  $effect(() => {
    if (placed || !sceneElement) return
    placed = true
    untrack(startInThePast)
  })

  // ---- the slip ----

  let formOpen = $state(false)
  let formLeaving = $state(false)
  let formKey = $state(0)
  let prefill: MochiDraft | undefined = $state()
  // 'edit' opens the slip on a saved mochi; the bench only says what it would have saved.
  let formMode: 'add' | 'edit' = $state('add')
  let lastInput: NewMomentInput | null = $state(null)
  // The details sheet, opened by tapping a mochi in the case.
  let openId: string | null = $state(null)
  const opened = $derived(moments.find((moment) => moment.id === openId) ?? null)
  // What saving the last mochi has said so far, one line per step.
  let progressLines: string[] = $state([])
  let retry: (() => Promise<void>) | null = $state(null)
  let saving = $state(false)

  const PRESETS = {
    title: { label: 'just a title', draft: () => ({ ...blankDraft(today), title: 'A quiet cup of tea' }) },
    everything: {
      label: 'everything',
      draft: () => ({
        title: 'Ramen with Sam after the rain',
        date: dayFrom(today, -1),
        moods: ['happy', 'content'],
        people: ['Sam'],
        place: 'Kinton',
        tags: ['food', 'friends'],
        note: 'The broth was **so good**.\n\n- we shared the gyoza\n- walked home slowly',
        photos: [],
      }),
    },
    past: {
      label: 'past date',
      draft: () => ({
        ...blankDraft(today),
        title: 'The big move',
        date: `${today.getFullYear() - 2}-04-12`,
        moods: ['excited', 'anxious'],
        tags: ['home'],
      }),
    },
    imprecise: {
      label: 'imprecise date',
      draft: () => ({
        ...blankDraft(today),
        title: 'Summer by the lake',
        date: `${today.getFullYear() - 5}-07`,
        moods: ['calm'],
      }),
    },
    newMood: {
      label: 'new mood and person',
      draft: () => ({
        ...blankDraft(today),
        title: 'Found my old notebook',
        moods: ['wistful'],
        people: ['Grandpa Ken'],
      }),
    },
  } as const satisfies Record<string, { label: string; draft: () => MochiDraft }>
  type PresetName = keyof typeof PRESETS
  const PRESET_NAMES = Object.keys(PRESETS) as PresetName[]

  function openSlip(preset?: PresetName) {
    if (formOpen && !formLeaving) return
    arrival?.cancel()
    prefill = preset ? PRESETS[preset].draft() : undefined
    formMode = 'add'
    formKey += 1
    formLeaving = false
    formOpen = true
  }

  // The slip in edit mode, on a demo mochi with two saved photos (no picture behind them).
  const EDIT_DEMO: AddedMoment = {
    id: 'edit-demo',
    title: 'Ramen with Sam',
    date: '2026-11-01',
    moods: [{ name: 'happy', valence: 4 }],
    tags: ['food'],
    people: ['Sam'],
    place: 'Kinton',
    note: 'A few lines already written.',
    photos: [
      { id: 'demo-1', caption: 'The first one', url: '' },
      { id: 'demo-2', caption: 'The second one', url: '' },
    ],
    highlight: false,
  }

  function openEditSlip() {
    if (formOpen && !formLeaving) return
    arrival?.cancel()
    prefill = momentToDraft(EDIT_DEMO)
    formMode = 'edit'
    formKey += 1
    formLeaving = false
    formOpen = true
  }

  function saveEdit(draft: MochiDraft) {
    progressLines = [`Would save "${draft.title}" and take off ${EDIT_DEMO.photos.length - draft.photos.length} photo(s).`]
    putSlipAway()
  }

  function deleteEdited() {
    progressLines = ['Would delete the mochi.']
    putSlipAway()
  }

  function putSlipAway() {
    formLeaving = true
    setTimeout(() => {
      formOpen = false
      formLeaving = false
    }, reduceMotion ? 0 : SLIP_LEAVE_MS)
  }

  // The debug control for the resizing: slow it to see "preparing", or fail it to see a failed photo.
  const resize: ResizePhoto = async (file) => {
    await wait(resizeMs)
    if (resizeFails) throw new Error('Told to fail by the bench.')
    return resizePhoto(file)
  }

  const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

  function handIn(draft: MochiDraft) {
    lastInput = draftToNewMoment(draft)
    addedCount += 1
    const moment = draftToDemoMoment(draft, { id: `added-${addedCount}`, valenceOf })
    addMoment(moment)
    arrival?.start(moment)
    saveBehindTheSlip(draft, moment.id)
  }

  // The uploads run after the slip has gone, against a fake api, and report as lines of text.
  function saveBehindTheSlip(draft: MochiDraft, momentId: string) {
    progressLines = []
    retry = null
    const saver = createMochiSaver({
      api: createFakeApi({ uploadMs: () => uploadMs, failUploadNumber, wait, newMomentId: () => momentId }),
      draft,
      onProgress: (progress) => (progressLines = [...progressLines, describeProgress(progress)]),
    })
    async function run() {
      saving = true
      retry = null
      const result = await saver.run()
      saving = false
      const unfinished = result.status === 'not-created' || result.failedPhotos.length > 0
      progressLines = [...progressLines, unfinished ? 'Not everything was saved.' : 'All saved.']
      if (unfinished) retry = run
    }
    run()
  }

  // The new mochi's pictures are the slip's preview URLs, kept alive for the details sheet.
  function revokePhotos(moments: readonly AddedMoment[]) {
    for (const moment of moments) {
      for (const photo of moment.photos) {
        if (photo.url) URL.revokeObjectURL(photo.url)
      }
    }
  }
  $effect(() => () => revokePhotos(added))

  function addMoment(moment: DemoMoment) {
    const year = Math.floor(decimalYear(moment.date))
    if (year < firstYear) {
      offset += (firstYear - year) * CASE.yearWidth
      firstYear = year
    }
    selectedId = null
    added = [...added, moment]
  }

  function openDetails(id: string) {
    selectedId = id
    openId = id
  }

  function closeDetails() {
    openId = null
    selectedId = null
  }

  function removeAdded() {
    arrival?.cancel()
    revokePhotos(added)
    added = []
    openId = null
    progressLines = []
    retry = null
    selectedId = null
    firstYear = demoFirstYear
    startInThePast()
  }

  // ---- the arrival ----

  // The new mochi falls as a stand-in over the case (the glass would clip it), while the real
  // one waits, hidden, in its place; then they swap.
  interface Faller {
    moment: DemoMoment
    left: number
    top: number
  }
  let faller: Faller | null = $state(null)
  let fallerElement: HTMLElement | undefined = $state()
  let fallerMochi: ReturnType<typeof Mochi> | undefined = $state()
  let dropping = $state(false)

  function createArrival() {
    let generation = 0

    function newMochiRect(): DOMRect | null {
      const candidates = sceneElement?.querySelectorAll(`button[aria-label^="${NEW_LABEL_PREFIX}"]`) ?? []
      const scene = sceneElement?.getBoundingClientRect()
      if (!scene) return null
      const rects = [...candidates].map((element) => element.getBoundingClientRect())
      const inside = rects.find(
        (rect) => rect.width > 0 && rect.right > scene.left && rect.left < scene.right && rect.bottom > scene.top && rect.top < scene.bottom,
      )
      return inside ?? null
    }

    async function dropFromAbove(
      moment: DemoMoment,
      fall: { height: number; fallMs: number; landMs: number },
      stillWanted: () => boolean,
    ) {
      const rect = newMochiRect()
      const scene = sceneElement?.getBoundingClientRect()
      if (!rect || !scene) return
      dropping = true
      faller = { moment, left: rect.left - scene.left, top: rect.top - scene.top }
      await tickPaint()
      if (!stillWanted() || !fallerElement) return
      const falling = fallerElement.animate(
        [
          { translate: `0 ${-fall.height}px`, scale: '0.9 1.12', opacity: 0 },
          { opacity: 1, offset: 0.12 },
          { translate: '0 0', scale: '0.95 1.06', opacity: 1 },
        ],
        { duration: fall.fallMs, easing: 'cubic-bezier(.5, 0, .6, 1)', fill: 'both' },
      )
      await settled(falling)
      if (!stillWanted()) return
      const squash = fallerMochi?.play('land')
      if (squash) await settled(squash)
    }

    function start(moment: DemoMoment) {
      generation += 1
      const mine = generation
      const stillWanted = () => mine === generation
      const shelfIndex = shelfIndexOf(grouping, shelves.map((shelf) => shelf.key), moment)
      const plan = planArrival({
        momentX: momentX(moment),
        todayX: track.todayX,
        todayFromLeft: TODAY_FROM_LEFT,
        offset,
        viewWidth: sceneClientWidth,
        maxOffset,
        shelfIndex,
        rollMs: DEFAULT_SNAP.durationMs,
        times: { formCloseMs, glideMinMs, glideMaxMs, glideFullAtPx: DEFAULT_ARRIVAL_TIMES.glideFullAtPx, dropDelayMs, dropHeight, dropSpeed },
        reduceMotion,
      })
      const actions: ArrivalActions = {
        closeForm: putSlipAway,
        glideTo: (target, durationMs) => displayCase?.glideTo(target, durationMs),
        rollToShelf: (index) => displayCase?.rollToShelf(index),
        drop: (fall) => dropFromAbove(moment, fall, stillWanted),
        appear: () => {},
        select: () => {
          dropping = false
          faller = null
          selectedId = moment.id
        },
      }
      // Hidden from the start, so a mochi never shows in its place before it drops.
      dropping = plan.drops
      runArrival({
        plan,
        actions,
        wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
        isCancelled: () => !stillWanted(),
      })
    }

    function cancel() {
      generation += 1
      dropping = false
      faller = null
    }

    return { start, cancel }
  }
  const arrival = createArrival()

  const tickPaint = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
  async function settled(animation: Animation) {
    await animation.finished.catch(() => {})
  }

  async function copySettings() {
    const now = { grouping, startYearsBack, glideMinMs, glideMaxMs, dropDelayMs, dropHeight, dropSpeed, formCloseMs, uploadMs, failUploadNumber, resizeMs }
    const defaults: Record<string, unknown> = DEFAULTS
    const changed = Object.fromEntries(Object.entries(now).filter(([name, value]) => defaults[name] !== value))
    await navigator.clipboard.writeText(JSON.stringify(changed, null, 2))
    copied = true
  }
</script>

<svelte:head>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link
    rel="stylesheet"
    href="https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@500;700&family=Yomogi&family=Zen+Maru+Gothic:wght@400;500;700&display=swap"
  />
</svelte:head>

<BenchLayout title="Add-a-mochi flow">
  {#snippet controls()}
    <BenchGroup title="The case">
      <SelectField label="group by" bind:value={grouping} options={GROUPING_OPTIONS} />
      <RangeField label="start the view this far back" bind:value={startYearsBack} min={0} max={Math.max(1, Math.floor(todayYear - demoFirstYear))} unit=" years" />
      <div class="buttons">
        <button type="button" onclick={startInThePast}>go back there now</button>
        <button type="button" onclick={removeAdded} disabled={added.length === 0}>remove added mochi</button>
      </div>
    </BenchGroup>

    <BenchGroup title="Fill the slip with">
      <div class="buttons">
        {#each PRESET_NAMES as name (name)}
          <button type="button" onclick={() => openSlip(name)}>{PRESETS[name].label}</button>
        {/each}
        <button type="button" onclick={() => openSlip()}>an empty slip</button>
        <button type="button" onclick={openEditSlip}>a saved mochi (edit mode)</button>
      </div>
    </BenchGroup>

    <BenchGroup title="The arrival">
      <RangeField label="slip leaves in" bind:value={formCloseMs} min={0} max={800} step={10} unit="ms" />
      <RangeField label="shortest glide" bind:value={glideMinMs} min={0} max={900} step={10} unit="ms" />
      <RangeField label="longest glide" bind:value={glideMaxMs} min={100} max={1000} step={10} unit="ms" />
      <RangeField label="pause before the drop" bind:value={dropDelayMs} min={0} max={1000} step={10} unit="ms" />
      <RangeField label="drop height" bind:value={dropHeight} min={40} max={600} step={10} unit="px" />
      <RangeField label="drop speed" bind:value={dropSpeed} min={0.3} max={3} step={0.1} unit="×" />
      <p class="reading">A glide takes longer the further it goes, between the shortest and the longest. A higher drop takes longer, by its square root.</p>
    </BenchGroup>

    <BenchGroup title="Photos">
      <RangeField label="resizing takes" bind:value={resizeMs} min={0} max={5000} step={100} unit="ms" />
      <ToggleField label="resizing fails" bind:checked={resizeFails} />
      <RangeField label="each upload takes" bind:value={uploadMs} min={0} max={4000} step={100} unit="ms" />
      <RangeField label="fail this upload (0 for none)" bind:value={failUploadNumber} min={0} max={6} />
      <p class="reading">Picking works for real, in the browser. The failed upload fails once, and "retry photos" then lets it through.</p>
    </BenchGroup>

    <BenchGroup title="Scene">
      <SelectField label="width" bind:value={sceneWidth} options={SCENE_OPTIONS} />
      <SelectField label="motion" bind:value={motionPreference} options={MOTION_PREFERENCE_OPTIONS} />
    </BenchGroup>

    <BenchGroup title="The last draft, as the API gets it">
      {#if lastInput}
        <pre class="json">{JSON.stringify(lastInput, null, 2)}</pre>
      {:else}
        <p class="reading">Nothing added yet.</p>
      {/if}
    </BenchGroup>

    <BenchGroup title="Saving the last mochi (fake api)">
      {#if progressLines.length > 0}
        <pre class="json">{progressLines.join('\n')}</pre>
      {:else}
        <p class="reading">Nothing saved yet.</p>
      {/if}
      {#if retry}
        <button type="button" onclick={retry} disabled={saving}>retry photos</button>
      {/if}
    </BenchGroup>

    <BenchGroup title="Feedback">
      <button type="button" onclick={copySettings}>copy changed settings</button>
      {#if copied}<p class="reading">Copied as JSON. Paste it into the chat.</p>{/if}
    </BenchGroup>
  {/snippet}

  <section>
    <h2>The + and the slip</h2>
    <p>
      Press + (or pick a prefill), write the mochi and press "Add a mochi". Escape puts the slip away; with
      something written it asks first. Then watch the case.
    </p>
    <div
      class="scene"
      bind:this={sceneElement}
      bind:clientWidth={sceneClientWidth}
      data-dropping={dropping || undefined}
      style:width={SCENE_WIDTHS[sceneWidth]}
    >
      <ShopFront
        {track}
        bind:offset
        windows={windows}
        seenTo={lowered ? loweredCaseTop : shelvedCaseTop}
        {horizon}
        {reduceMotion}
      />
      <p class="season-line">{seasonLine(middleYear)}</p>
      <button type="button" class="plus" aria-label="Add a mochi" onclick={() => openSlip()}>+</button>

      <div class="case-holder">
        <DisplayCase
          bind:this={displayCase}
          bind:offset
          bind:roll
          {shelves}
          {track}
          {lowered}
          visibleShelves={CASE.visibleShelves}
          shelfHeight={CASE.shelfHeight}
          snap={DEFAULT_SNAP}
          {reduceMotion}
          mochi={{
            size: CASE.mochiSize,
            reduceMotion,
            idle: scheduler,
            floating: null,
            selectedId,
            onselect: openDetails,
          }}
        >
          {#snippet counter()}
            {#if lowered}
              <MochiPile
                moments={counterMochi}
                xOf={(item) => item.x}
                {reduceMotion}
                {selectedId}
                onselect={openDetails}
              />
            {/if}
          {/snippet}
        </DisplayCase>
      </div>

      {#if faller}
        <div class="faller" bind:this={fallerElement} style:left={`${faller.left}px`} style:top={`${faller.top}px`}>
          <Mochi
            bind:this={fallerMochi}
            moods={faller.moment.moods}
            seed={faller.moment.id}
            size={lowered ? DEFAULT_PILE.mochiSize : CASE.mochiSize}
            {reduceMotion}
            label="Falling into place"
          />
        </div>
      {/if}

      {#if formOpen}
        {#key formKey}
          <AddMochiForm
            {suggestions}
            initial={prefill}
            mode={formMode}
            {today}
            {reduceMotion}
            leaving={formLeaving}
            onsubmit={formMode === 'edit' ? saveEdit : handIn}
            ondelete={deleteEdited}
            oncancel={putSlipAway}
            {resize}
          />
        {/key}
      {/if}
      <DetailsSheet
        moment={opened}
        onclose={closeDetails}
        {reduceMotion}
        placement={{
          top: SHEET.pinTop,
          threadHeight: SHEET.threadHeight,
          maxHeight: (lowered ? loweredCaseTop : shelvedCaseTop) - SHEET.pinTop - SHEET.threadHeight - SHEET.gapAboveCase,
        }}
      />
    </div>
    <p class="reading">
      {moments.length} mochi{added.length > 0 ? `, ${added.length} added` : ''}.
      {#if selectedId && newestId === selectedId}The new mochi is selected.{/if}
    </p>
  </section>
</BenchLayout>

<style>
  section {
    min-width: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-3);
    padding: var(--space-4);
    background: var(--color-surface);
    border-radius: var(--radius-card);
    box-shadow: var(--shadow-soft);
  }

  h2 {
    font-size: 18px;
  }

  p {
    margin: 0;
    color: var(--color-ink-soft);
  }

  .reading {
    font-size: 12px;
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  button {
    padding: 4px 10px;
    border: 1px solid var(--color-line);
    border-radius: var(--radius-pill);
    background: var(--color-surface);
    cursor: pointer;
  }

  button:disabled {
    opacity: 0.5;
    cursor: default;
  }

  .json {
    margin: 0;
    padding: var(--space-2);
    overflow-x: auto;
    border-radius: var(--radius-photo);
    background: var(--color-rice);
    font-size: 12px;
    white-space: pre-wrap;
    word-break: break-word;
  }

  .scene {
    position: relative;
    max-width: 100%;
    height: 720px;
    margin: 0 auto;
    overflow: hidden;
    border-radius: 28px;
    background: var(--shop-wall);
    box-shadow: 0 0 0 8px var(--color-ink), var(--shadow-soft);
  }

  /* A stand-in for the wall controls (component 7). */
  .season-line {
    position: absolute;
    top: 64px;
    left: 18px;
    font-family: var(--font-hand);
    font-size: 18px;
    color: var(--color-ink);
    pointer-events: none;
  }

  /* Where the app bar's add button will be. */
  .plus {
    position: absolute;
    top: 10px;
    right: 12px;
    z-index: 10;
    width: var(--add-plus-size);
    height: var(--add-plus-size);
    padding: 0;
    border: 1px solid var(--add-slip-edge);
    border-radius: 50%;
    background: var(--add-plus-bg);
    color: var(--add-slip-ink);
    font-family: var(--font-hand);
    font-size: 28px;
    line-height: 1;
    box-shadow: var(--shadow-soft);
  }

  .case-holder {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
  }

  /* While its stand-in falls, the real new mochi waits in its place, out of sight. */
  .scene[data-dropping] :global(button[aria-label^='a new mochi: ']) {
    visibility: hidden;
  }

  .faller {
    position: absolute;
    z-index: 8;
    transform-origin: 50% 100%;
    pointer-events: none;
  }
</style>
