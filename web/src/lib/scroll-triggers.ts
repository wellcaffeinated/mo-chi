// Which items to wake when the view scrolls, for the other idle-motion modes: as they pass
// the middle of the screen, or the few nearest the middle when scrolling comes to rest.

/** Indices of positions crossed when a line moved from `from` to `to`. */
export function crossedLine(options: { from: number; to: number; positions: readonly number[] }) {
  const low = Math.min(options.from, options.to)
  const high = Math.max(options.from, options.to)
  return options.positions.flatMap((position, index) =>
    position > low && position <= high ? [index] : [],
  )
}

/** Indices of the `count` positions closest to the line, closest first. */
export function nearestTo(options: { line: number; positions: readonly number[]; count: number }) {
  return options.positions
    .map((position, index) => ({ index, distance: Math.abs(position - options.line) }))
    .toSorted((left, right) => left.distance - right.distance)
    .slice(0, options.count)
    .map((entry) => entry.index)
}
