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
</script>

<svelte:document onclick={handleLinkClick} />

{#if matched}
  {#await matched.screen.load() then module}
    <module.default {api} params={matched.params} />
  {/await}
{:else}
  <NotFound />
{/if}
