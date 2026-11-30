// The shop's view and groupings live in the URL (the URL is the single source of truth, plan
// section 8): `/?view=baskets&shelves=people&baskets=tags`. Only what differs from the defaults
// is written, so the plain `/` is the journey with every mochi on the counter ("all").
import {
  BASKETS_GROUPINGS,
  type BasketsGrouping,
  JOURNEY_GROUPINGS,
  type JourneyGrouping,
  VIEW_CHOICES,
  type WallView,
} from '../../components/wall-controls/group-choices.ts'

export interface ShopUrlState {
  view: WallView
  /** What the journey's shelves are grouped by; "all" lowers the case. */
  shelves: JourneyGrouping
  /** What the baskets are grouped by. */
  baskets: BasketsGrouping
}

export const SHOP_DEFAULTS: ShopUrlState = { view: 'journey', shelves: 'all', baskets: 'moods' }

const PARAMS = { view: 'view', shelves: 'shelves', baskets: 'baskets' } as const satisfies Record<
  keyof ShopUrlState,
  string
>

function oneOf<Value extends string>(
  choices: readonly { value: Value }[],
  raw: string | null,
  fallback: Value,
): Value {
  return choices.find((choice) => choice.value === raw)?.value ?? fallback
}

/** The shop's state from a URL; anything missing or unknown falls back to the default. */
export function readShopUrl(url: URL): ShopUrlState {
  const params = url.searchParams
  return {
    view: oneOf(VIEW_CHOICES, params.get(PARAMS.view), SHOP_DEFAULTS.view),
    shelves: oneOf(JOURNEY_GROUPINGS, params.get(PARAMS.shelves), SHOP_DEFAULTS.shelves),
    baskets: oneOf(BASKETS_GROUPINGS, params.get(PARAMS.baskets), SHOP_DEFAULTS.baskets),
  }
}

/**
 * The URL for a changed shop state, keeping the path and any other query parameters. Pass the
 * current URL and only the parts that change.
 */
export function shopHref(url: URL, changes: Partial<ShopUrlState>): string {
  const next = { ...readShopUrl(url), ...changes }
  const params = new URLSearchParams(url.searchParams)
  for (const key of Object.keys(PARAMS) as (keyof ShopUrlState)[]) {
    if (next[key] === SHOP_DEFAULTS[key]) {
      params.delete(PARAMS[key])
    } else {
      params.set(PARAMS[key], next[key])
    }
  }
  const query = params.toString()
  return `${url.pathname}${query ? `?${query}` : ''}${url.hash}`
}
