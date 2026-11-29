// The basket wall's shelves: the baskets in order, a few to a shelf, biggest group first.

/** Splits the baskets into shelves of `perShelf`, the last one possibly short. */
export function shelvesOf<Item>(items: readonly Item[], options: { perShelf: number }): Item[][] {
  const perShelf = Math.max(1, Math.floor(options.perShelf))
  const count = Math.ceil(items.length / perShelf)
  return Array.from({ length: count }, (_shelf, index) =>
    items.slice(index * perShelf, (index + 1) * perShelf),
  )
}
