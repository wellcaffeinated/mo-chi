<script lang="ts">
  // The mochi shop at `/` (design brief): the wall controls over the active view, the journey or
  // the baskets, with the details sheet over the sky, the add-a-mochi slip and the menu. The URL
  // holds the view and both groupings (shop-url.ts); the moments live here, behind a ShopSource,
  // and everything shown is derived from them.
  import { tick, untrack } from 'svelte'
  import { prefersReducedMotion } from 'svelte/motion'
  import AddMochiForm from '../../components/add-mochi/add-mochi-form.svelte'
  import { type MochiDraft, momentToDraft } from '../../components/add-mochi/mochi-draft.ts'
  import { type Suggestions, suggestionsFromMoments } from '../../components/add-mochi/suggestions.ts'
  import DetailsSheet from '../../components/details-sheet/details-sheet.svelte'
  import WallControls from '../../components/wall-controls/wall-controls.svelte'
  import { createIdleScheduler } from '../../lib/idle-scheduler.ts'
  import { currentUrl, navigate } from '../../lib/router.svelte.ts'
  import type { ScreenProps } from '../../lib/screens.ts'
  import { decimalYearOf } from '../../lib/time-track.ts'
  import BasketsView from './baskets-view.svelte'
  import JourneyView from './journey-view.svelte'
  import type { ShopMoment } from './shop-moment.ts'
  import ShopMenu from './shop-menu.svelte'
  import {
    createApiSource,
    type ShopAddResult,
    type ShopRemoveResult,
    type ShopUpdateResult,
  } from './shop-source.ts'
  import { readShopUrl, type ShopUrlState, shopHref } from './shop-url.ts'

  // The shop runs on the Worker's JSON API, behind the source; nothing here touches it.
  let { api }: ScreenProps = $props()

  const IDLE_EVERY_MS = 1500
  // How long the slip's leaving animation runs (--add-slip-go in tokens.css).
  const SLIP_LEAVE_MS = 260
  // The details sheet hangs just under the wall controls and stops above the case.
  const SHEET = { threadHeight: 24, gapAboveCase: 12 }

  // The api never changes during the screen's life, so the source is made once, untracked.
  const source = untrack(() => createApiSource({ api }))
  let moments: readonly ShopMoment[] = $state([])
  // The slip offers every name the source lists; until those come (or if they never do), the
  // names on the moments loaded so far.
  let listed: Suggestions | null = $state(null)
  const suggestions = $derived(listed ?? suggestionsFromMoments(moments))
  const today = new Date()
  const todayYear = decimalYearOf(today)

  const url = $derived(currentUrl())
  const shop = $derived(readShopUrl(url))
  const reduceMotion = $derived(prefersReducedMotion.current)

  const scheduler = createIdleScheduler({ meanIntervalMs: IDLE_EVERY_MS, random: Math.random })
  $effect(() => scheduler.stop)

  // ---- opening the shop ----

  let loading = $state(true)
  let loadProblem = $state<string | null>(null)
  // A short plain line over the views: photos that did not upload, a hand-in that failed.
  let notice = $state<string | null>(null)

  async function listSuggestions() {
    try {
      listed = await source.suggestions()
    } catch {
      // The moments' own names stand in; the slip still works without the lists.
    }
  }

  async function openTheShop() {
    listSuggestions()
    loading = true
    loadProblem = null
    try {
      moments = await source.load()
    } catch (caught) {
      loadProblem = caught instanceof Error ? caught.message : String(caught)
    } finally {
      loading = false
    }
  }

  $effect(() => {
    untrack(() => {
      openTheShop()
    })
  })

  let shell: HTMLElement | undefined = $state()
  let shellHeight = $state(0)
  let controlsHeight = $state(130)
  let middleYear = $state(todayYear)
  let caseTop = $state(0)
  let journey: ReturnType<typeof JourneyView> | undefined = $state()
  let baskets: ReturnType<typeof BasketsView> | undefined = $state()

  // ---- the view and the groupings, in the URL ----

  // Changing the view or a grouping closes the details sheet.
  function change(changes: Partial<ShopUrlState>) {
    closeDetails()
    navigate(shopHref(currentUrl(), changes), { replace: true })
  }

  // ---- the details sheet ----

  // "Selected" is the mochi shown selected; "open" is the one whose sheet is up. A tap does both;
  // an arrival or "See it on the journey" only selects.
  let selectedId: string | null = $state(null)
  let openId: string | null = $state(null)
  const opened = $derived(moments.find((moment) => moment.id === openId) ?? null)
  const sheetMaxHeight = $derived(
    shop.view === 'journey'
      ? caseTop - controlsHeight - SHEET.threadHeight - SHEET.gapAboveCase
      : shellHeight - controlsHeight - SHEET.threadHeight - SHEET.gapAboveCase,
  )

  function openDetails(id: string) {
    selectedId = id
    openId = id
  }

  function closeDetails() {
    selectedId = null
    openId = null
  }

  async function seeOnJourney(id: string) {
    change({ view: 'journey' })
    await tick()
    await journey?.goTo(id)
    selectedId = id
  }

  // ---- the slip ----

  let slipOpen = $state(false)
  // 'edit' is the slip opened on a saved mochi, the one with this id.
  let slipMode: 'add' | 'edit' = $state('add')
  let editingId: string | null = $state(null)
  let slipLeaving = $state(false)
  // A new key gives each opening a fresh slip.
  let slipKey = $state(0)
  // The draft a failed hand-in left the slip holding, so nothing typed is lost.
  let slipDraft: MochiDraft | null = $state(null)
  let handIns = 0

  function openSlip() {
    if (slipOpen && !slipLeaving) return
    slipDraft = null
    slipMode = 'add'
    editingId = null
    notice = null
    slipKey += 1
    slipLeaving = false
    slipOpen = true
  }

  // The details sheet's Edit: the slip opens on that mochi. The sheet stays up behind it.
  function openEdit(id: string) {
    const moment = moments.find((candidate) => candidate.id === id)
    if (!moment || (slipOpen && !slipLeaving)) return
    slipDraft = momentToDraft(moment)
    slipMode = 'edit'
    editingId = id
    notice = null
    slipKey += 1
    slipLeaving = false
    slipOpen = true
  }

  // The slip comes back with everything as it was written, in the mode it was in.
  function reopenSlipWith(draft: MochiDraft) {
    slipDraft = draft
    slipKey += 1
    slipLeaving = false
    slipOpen = true
  }

  function putSlipAway() {
    slipLeaving = true
    setTimeout(
      () => {
        slipOpen = false
        slipLeaving = false
      },
      reduceMotion ? 0 : SLIP_LEAVE_MS,
    )
  }

  function photosFailedLine(count: number): string {
    return `${count} photo${count === 1 ? '' : 's'} did not upload.`
  }

  function photosNotTakenOffLine(count: number): string {
    return `${count} photo${count === 1 ? '' : 's'} could not be taken off.`
  }

  // The previews of photos picked on a slip that has been saved are no longer needed: the
  // saved mochi carries the photos' real URLs.
  function releasePreviews(draft: MochiDraft) {
    for (const photo of draft.photos) {
      if (photo.status === 'ready') URL.revokeObjectURL(photo.previewUrl)
    }
  }

  async function handIn(draft: MochiDraft) {
    handIns += 1
    const mine = handIns
    let result: ShopAddResult
    try {
      result = await source.add(draft)
    } catch (caught) {
      result = { status: 'failed', message: caught instanceof Error ? caught.message : String(caught) }
    }
    if (result.status === 'failed') {
      // The message is said, and the slip comes back as it was left, so nothing is lost.
      notice = result.message
      reopenSlipWith(draft)
      return
    }
    const { moment, failedPhotos } = result
    // What the last hand-in said is over: this one made it.
    notice = null
    moments = [...moments, moment]
    // The hand-in may have made new moods, people, places or tags.
    listSuggestions()
    // The saved moment carries its photos' real URLs, so the slip's previews can go.
    releasePreviews(draft)
    closeDetails()
    putSlipAway()
    if (failedPhotos.length > 0) notice = photosFailedLine(failedPhotos.length)
    await (shop.view === 'journey' ? journey?.arrive(moment) : baskets?.arrive(moment))
    // Another mochi handed in meanwhile is the one that ends selected.
    if (mine === handIns) selectedId = moment.id
  }

  // The edited mochi takes the place of the old one in the list, so the journey and the baskets
  // (which draw from it) follow, and the details sheet, which finds its mochi by id, shows it.
  async function saveEdit(draft: MochiDraft) {
    const id = editingId
    if (!id) return
    let result: ShopUpdateResult
    try {
      result = await source.update(id, draft)
    } catch (caught) {
      result = { status: 'failed', message: caught instanceof Error ? caught.message : String(caught) }
    }
    if (result.status === 'failed') {
      notice = result.message
      reopenSlipWith(draft)
      return
    }
    const { moment, failedPhotos, failedRemovals } = result
    moments = moments.map((existing) => (existing.id === id ? moment : existing))
    listSuggestions()
    releasePreviews(draft)
    putSlipAway()
    const lines = [
      failedPhotos.length > 0 ? photosFailedLine(failedPhotos.length) : null,
      failedRemovals.length > 0 ? photosNotTakenOffLine(failedRemovals.length) : null,
    ].filter((line) => line !== null)
    notice = lines.length > 0 ? lines.join(' ') : null
  }

  async function deleteMochi(draft: MochiDraft) {
    const id = editingId
    if (!id) return
    let result: ShopRemoveResult
    try {
      result = await source.remove(id)
    } catch (caught) {
      result = { status: 'failed', message: caught instanceof Error ? caught.message : String(caught) }
    }
    if (result.status === 'failed') {
      notice = result.message
      reopenSlipWith(draft)
      return
    }
    notice = null
    moments = moments.filter((existing) => existing.id !== id)
    // Its names may not be used by any other mochi now.
    listSuggestions()
    releasePreviews(draft)
    closeDetails()
    putSlipAway()
  }

  // The slip's previews are gone once handed in; a loaded moment's photo URLs are ordinary
  // API URLs, so only blob: URLs are the shop's to revoke.
  $effect(() => () => {
    for (const moment of moments) {
      for (const photo of moment.photos) {
        if (photo.url?.startsWith('blob:')) URL.revokeObjectURL(photo.url)
      }
    }
  })

  // ---- the menu ----

  let menuOpen = $state(false)

  function closeMenu() {
    menuOpen = false
    shell?.querySelector<HTMLElement>('button[aria-label="Menu"]')?.focus()
  }
</script>

<main class="shop" bind:this={shell} bind:clientHeight={shellHeight}>
  {#if shop.view === 'journey'}
    <JourneyView
      bind:this={journey}
      bind:middleYear
      bind:caseTop
      {moments}
      grouping={shop.shelves}
      {reduceMotion}
      idle={scheduler}
      {selectedId}
      {controlsHeight}
      onopen={openDetails}
    />
  {:else}
    <div class="baskets-holder" style:top={`${controlsHeight}px`}>
      <BasketsView
        bind:this={baskets}
        {moments}
        grouping={shop.baskets}
        {reduceMotion}
        idle={scheduler}
        {selectedId}
        onopen={openDetails}
      />
    </div>
  {/if}

  {#if loadProblem}
    <div class="notice" role="alert">
      <p class="notice-line">The shop could not open: {loadProblem}</p>
      <button type="button" class="notice-button" onclick={openTheShop}>Try again</button>
    </div>
  {:else if loading}
    <p class="notice-line opening" role="status">Opening the shop…</p>
  {:else if notice}
    <div class="notice" aria-live="polite">
      <p class="notice-line">{notice}</p>
    </div>
  {/if}

  <div class="controls-holder" bind:clientHeight={controlsHeight}>
    <WallControls
      bind:view={() => shop.view, (view) => change({ view })}
      bind:journeyGrouping={() => shop.shelves, (shelves) => change({ shelves })}
      bind:basketsGrouping={() => shop.baskets, (baskets) => change({ baskets })}
      {middleYear}
      today={todayYear}
      mochiCount={moments.length}
      onmenu={() => (menuOpen = !menuOpen)}
      onadd={openSlip}
    />
  </div>

  {#if menuOpen}
    <ShopMenu onclose={closeMenu} />
  {/if}

  {#if slipOpen}
    {#key slipKey}
      <AddMochiForm
        {suggestions}
        initial={slipDraft ?? undefined}
        mode={slipMode}
        {today}
        {reduceMotion}
        leaving={slipLeaving}
        onsubmit={slipMode === 'edit' ? saveEdit : handIn}
        ondelete={deleteMochi}
        oncancel={putSlipAway}
      />
    {/key}
  {/if}

  <DetailsSheet
    moment={opened}
    fromBaskets={shop.view === 'baskets'}
    onclose={closeDetails}
    onjourney={seeOnJourney}
    onedit={openEdit}
    {reduceMotion}
    {today}
    placement={{
      top: controlsHeight,
      threadHeight: SHEET.threadHeight,
      maxHeight: Math.max(0, sheetMaxHeight),
    }}
  />
</main>

<style>
  /* The whole screen, with no page scroll: the views fill it and scroll inside themselves. */
  .shop {
    position: relative;
    height: 100dvh;
    overflow: hidden;
    background: var(--shop-wall);
  }

  .controls-holder {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    z-index: 10;
  }

  /* The baskets scroll under the controls, on the shop wall. */
  .baskets-holder {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 5;
    background: var(--shop-wall);
  }

  /* A small notice over the views, under the slip: the opening line, a load that failed,
     photos that did not upload. Only its button takes taps. */
  .notice,
  .opening {
    position: absolute;
    left: 0;
    right: 0;
    top: 50%;
    translate: 0 -50%;
    z-index: 20;
    display: grid;
    justify-items: center;
    gap: var(--space-2);
    padding: var(--space-4);
    pointer-events: none;
  }

  .notice-line {
    margin: 0;
    font-family: var(--shop-notice-font);
    font-size: var(--shop-notice-size);
    color: var(--shop-notice-ink);
    text-align: center;
  }

  .notice-button {
    pointer-events: auto;
    padding: var(--space-2) var(--space-4);
    border: 1px solid var(--shop-notice-button-edge);
    border-radius: var(--radius-pill);
    background: var(--shop-notice-button-bg);
    color: var(--shop-notice-ink);
    font-family: var(--shop-notice-font);
    font-size: var(--shop-notice-size);
    cursor: pointer;
  }
</style>
