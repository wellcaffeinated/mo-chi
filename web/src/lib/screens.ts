// The route table: one entry per screen in plan section 8. Order matters: first match wins.
import type { Component } from 'svelte'
import type { ApiClient } from './api.ts'
import type { PathParams } from './match-path.ts'

export interface ScreenProps {
  api: ApiClient
  params: PathParams
}

export interface ScreenRoute {
  pattern: string
  load: () => Promise<{ default: Component<ScreenProps> }>
}

export const SCREEN_ROUTES: ScreenRoute[] = [
  { pattern: '/', load: () => import('../screens/shop/shop.svelte') },
  { pattern: '/timeline', load: () => import('../screens/timeline.svelte') },
  { pattern: '/filters', load: () => import('../screens/filters.svelte') },
  { pattern: '/moments/new', load: () => import('../screens/moment-edit.svelte') },
  { pattern: '/moments/:id', load: () => import('../screens/moment-detail.svelte') },
  { pattern: '/moments/:id/edit', load: () => import('../screens/moment-edit.svelte') },
  { pattern: '/people', load: () => import('../screens/people.svelte') },
  { pattern: '/stories/:kind/:key', load: () => import('../screens/story.svelte') },
  // Editing the names moments are grouped by: :kind is people, places, tags or moods.
  { pattern: '/names/:kind', load: () => import('../screens/names/name-list.svelte') },
  { pattern: '/names/:kind/:key', load: () => import('../screens/names/name-edit.svelte') },
  // The component workbench (docs/component-workbench.md): prototypes with debug controls.
  { pattern: '/workbench', load: () => import('../workbench/workbench-index.svelte') },
  {
    pattern: '/workbench/mochi',
    load: () => import('../components/mochi/bench/mochi-bench.svelte'),
  },
  {
    pattern: '/workbench/mochi-pile',
    load: () => import('../components/mochi-pile/bench/mochi-pile-bench.svelte'),
  },
  {
    pattern: '/workbench/display-case',
    load: () => import('../components/display-case/bench/display-case-bench.svelte'),
  },
  {
    pattern: '/workbench/shop-front',
    load: () => import('../components/shop-front/bench/shop-front-bench.svelte'),
  },
  {
    pattern: '/workbench/basket',
    load: () => import('../components/basket/bench/basket-bench.svelte'),
  },
  {
    pattern: '/workbench/basket-wall',
    load: () => import('../components/basket-wall/bench/basket-wall-bench.svelte'),
  },
  {
    pattern: '/workbench/cornice-highlight',
    load: () => import('../components/cornice-highlight/bench/cornice-highlight-bench.svelte'),
  },
  {
    pattern: '/workbench/plinth-ruler',
    load: () => import('../components/plinth-ruler/bench/plinth-ruler-bench.svelte'),
  },
  {
    pattern: '/workbench/details-sheet',
    load: () => import('../components/details-sheet/bench/details-sheet-bench.svelte'),
  },
  {
    pattern: '/workbench/add-mochi',
    load: () => import('../components/add-mochi/bench/add-mochi-bench.svelte'),
  },
  {
    pattern: '/workbench/wall-controls',
    load: () => import('../components/wall-controls/bench/wall-controls-bench.svelte'),
  },
]
