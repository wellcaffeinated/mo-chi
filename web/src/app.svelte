<script lang="ts">
  import { untrack } from 'svelte'
  import type { ApiClient } from './lib/api.ts'
  import { matchPath } from './lib/match-path.ts'
  import { currentUrl, handleLinkClick } from './lib/router.svelte.ts'
  import { SCREEN_ROUTES } from './lib/screens.ts'
  import NotFound from './screens/not-found.svelte'

  let { api }: { api: ApiClient } = $props()

  const matched = $derived.by(() => {
    const { pathname } = currentUrl()
    for (const screen of SCREEN_ROUTES) {
      const params = matchPath(screen.pattern, pathname)
      if (params) return { screen, params }
    }
    return null
  })

  // A screen is loaded again only when its route changes (the pattern or a path param), not when
  // the query does: screens follow their own query (filters, the shop's view and groupings) and
  // keep their state, which a fresh screen would lose.
  const routeKey = $derived(
    matched ? `${matched.screen.pattern} ${JSON.stringify(matched.params)}` : '',
  )

  // Each loaded screen keeps the params it was matched with, so the outgoing screen never
  // sees the next route's params while the next screen is still loading.
  const loaded = $derived.by(() => {
    void routeKey
    return untrack(() => {
      if (!matched) return undefined
      const { screen, params } = matched
      return screen.load().then((module) => ({ Screen: module.default, params }))
    })
  })
</script>

<svelte:document onclick={handleLinkClick} />

{#if loaded}
  {#await loaded then { Screen, params }}
    <Screen {api} {params} />
  {/await}
{:else}
  <NotFound />
{/if}
