// Where each mochi sits along a shelf. A mochi sits on its date; one that would overlap the
// mochi before it is nudged along so both can be seen and tapped.

export interface Spot<Item> {
  item: Item
  x: number
}

export function placeAlongShelf<Item>(
  items: readonly Item[],
  options: { xOf: (item: Item) => number; nudgeWithin: number; nudgeBy: number },
): Spot<Item>[] {
  const byPlace = items
    .map((item) => ({ item, x: options.xOf(item) }))
    .toSorted((a, b) => a.x - b.x)
  // Each spot depends on the one placed before it, so they are built up in order.
  const spots: Spot<Item>[] = []
  for (const spot of byPlace) {
    const before = spots.at(-1)
    const crowded = before !== undefined && spot.x - before.x < options.nudgeWithin
    spots.push(crowded ? { ...spot, x: before.x + options.nudgeBy } : spot)
  }
  return spots
}

/** The spots near the screen: only these are drawn, so a long life stays light. */
export function spotsInView<Item>(
  spots: readonly Spot<Item>[],
  options: { from: number; to: number; margin: number },
): Spot<Item>[] {
  const low = options.from - options.margin
  const high = options.to + options.margin
  return spots.filter((spot) => spot.x >= low && spot.x <= high)
}
