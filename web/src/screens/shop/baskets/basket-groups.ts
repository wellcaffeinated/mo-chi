// What the baskets view puts on its wall: a basket per group of moments, and which basket a
// new mochi lands in. Pure, so it can be tested without the wall.
import type { WallBasket } from '../../../components/basket-wall/basket-wall.svelte'
import type { BasketsGrouping } from '../../../components/wall-controls/group-choices.ts'
import { groupMoments } from '../../../lib/groups.ts'
import type { ShopMoment } from '../shop-moment.ts'

/** The "none" group has no key of its own, and the wall needs one for each basket. */
export const NONE_BASKET_KEY = '#none'

/** What the label of a mochi says, apart from the one that is arriving. */
export function mochiLabel(
  moment: Pick<ShopMoment, 'title'>,
  options: { arriving: boolean },
): string {
  return `${options.arriving ? 'a new mochi' : 'a mochi'}: ${moment.title}`
}

/** Oldest first, so the oldest sit at the bottom of a heap. A partial date sorts before the full ones it contains. */
export function oldestFirst<Moment extends Pick<ShopMoment, 'date'>>(
  moments: readonly Moment[],
): Moment[] {
  return moments.toSorted((left, right) => left.date.localeCompare(right.date))
}

export interface BasketsOptions {
  /** The mochi that is still on its way: it is labelled as new, so the view can find it. */
  arrivingId?: string | null
}

/** One basket per group, biggest first and the "none" group last, each heap oldest first. */
export function basketsOf(
  moments: readonly ShopMoment[],
  grouping: BasketsGrouping,
  options: BasketsOptions = {},
): WallBasket[] {
  return groupMoments(grouping, moments).map((group) => ({
    key: group.isNone ? NONE_BASKET_KEY : group.key,
    label: group.label,
    mochi: oldestFirst(group.moments).map((moment) => ({
      id: moment.id,
      moods: moment.moods,
      label: mochiLabel(moment, { arriving: moment.id === options.arrivingId }),
    })),
  }))
}

/** The first basket (in wall order) a moment sits in, or null when it is in none. */
export function basketKeyOf(baskets: readonly WallBasket[], momentId: string): string | null {
  return baskets.find((basket) => basket.mochi.some((mochi) => mochi.id === momentId))?.key ?? null
}

export interface RevealOptions {
  scrollTop: number
  viewHeight: number
  /** Where the mochi is in the scrolled content (not in the view), and how tall it is. */
  top: number
  height: number
  /** Room to keep clear above and below it, so its basket is seen too. */
  margin: number
}

/** Where to scroll the wall so a mochi is in view: where it is if it already is, else the mochi in the middle. */
export function scrollTopToReveal(options: RevealOptions): number {
  const { scrollTop, viewHeight, top, height, margin } = options
  const fitsAbove = top - margin >= scrollTop
  const fitsBelow = top + height + margin <= scrollTop + viewHeight
  if (fitsAbove && fitsBelow) return scrollTop
  return Math.max(0, Math.round(top + height / 2 - viewHeight / 2))
}
