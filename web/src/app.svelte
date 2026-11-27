<script lang="ts">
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

  // Each loaded screen keeps the params it was matched with, so the outgoing screen never
  // sees the next route's params while the next screen is still loading.
  const loaded = $derived(
    matched?.screen.load().then((module) => ({ Screen: module.default, params: matched.params })),
  )
</script>

<svelte:document onclick={handleLinkClick} />

{#if loaded}
  {#await loaded then { Screen, params }}
    <Screen {api} {params} />
  {/await}
{:else}
  <NotFound />
{/if}
