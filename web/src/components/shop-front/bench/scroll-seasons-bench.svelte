<script lang="ts">
  // EXPERIMENT (Jasper, 2026-11-28): the shop front bench with the whole scene following the
  // middle of the screen. See ../scroll-seasons.ts for how to drop it.
  import type { ScreenProps } from '../../../lib/screens.ts'
  import ShopFrontBench from './shop-front-bench.svelte'

  // Screens are given the api and the route's params; the workbench needs neither.
  let _screen: Partial<ScreenProps> = $props()
</script>

<ShopFrontBench seasons="scroll" />
