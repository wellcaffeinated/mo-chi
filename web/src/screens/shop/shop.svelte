<script lang="ts">
  // The mochi shop at `/` (design brief): the wall controls over the active view, the journey or
  // the baskets, with the details sheet over the sky, the add-a-mochi slip and the menu. The URL
  // holds the view and both groupings (shop-url.ts); the moments live here, behind a ShopSource,
  // and everything shown is derived from them.
  import { tick } from 'svelte'
  import { prefersReducedMotion } from 'svelte/motion'
  import AddMochiForm from '../../components/add-mochi/add-mochi-form.svelte'
  import type { MochiDraft } from '../../components/add-mochi/mochi-draft.ts'
  import { suggestionsFromMoments } from '../../components/add-mochi/suggestions.ts'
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
  import { createDemoSource } from './shop-source.ts'
  import { readShopUrl, type ShopUrlState, shopHref } from './shop-url.ts'

  // The shop has no use for the api yet: it runs on the demo life.
  let _screen: ScreenProps = $props()

  const IDLE_EVERY_MS = 1500
  // How long the slip's leaving animation runs (--add-slip-go in tokens.css).
  const SLIP_LEAVE_MS = 260
  // The details sheet hangs just under the wall controls and stops above the case.
  const SHEET = { threadHeight: 24, gapAboveCase: 12 }

  const source = createDemoSource()
  let moments: readonly ShopMoment[] = $state(source.moments)
  const suggestions = $derived(suggestionsFromMoments(moments))
  const today = new Date()
  const todayYear = decimalYearOf(today)

  const url = $derived(currentUrl())
  const shop = $derived(readShopUrl(url))
  const reduceMotion = $derived(prefersReducedMotion.current)

  const scheduler = createIdleScheduler({ meanIntervalMs: IDLE_EVERY_MS, random: Math.random })
  $effect(() => scheduler.stop)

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
  let slipLeaving = $state(false)
  // A new key gives each opening a fresh slip.
  let slipKey = $state(0)
  let handIns = 0

  function openSlip() {
    if (slipOpen && !slipLeaving) return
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

  async function handIn(draft: MochiDraft) {
    handIns += 1
    const mine = handIns
    const moment = source.add(draft)
    moments = [...moments, moment]
    closeDetails()
    putSlipAway()
    await (shop.view === 'journey' ? journey?.arrive(moment) : baskets?.arrive(moment))
    // Another mochi handed in meanwhile is the one that ends selected.
    if (mine === handIns) selectedId = moment.id
  }

  // The new mochi's pictures are the slip's preview URLs, kept alive for the details sheet.
  $effect(() => () => {
    for (const moment of moments) {
      for (const photo of moment.photos) {
        if (photo.url) URL.revokeObjectURL(photo.url)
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
        {today}
        {reduceMotion}
        leaving={slipLeaving}
        onsubmit={handIn}
        oncancel={putSlipAway}
      />
    {/key}
  {/if}

  <DetailsSheet
    moment={opened}
    fromBaskets={shop.view === 'baskets'}
    onclose={closeDetails}
    onjourney={seeOnJourney}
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
</style>
