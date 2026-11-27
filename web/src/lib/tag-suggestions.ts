const MAX_SUGGESTIONS = 6

/** Known tag names containing what was typed, minus the ones already chosen. */
export function matchingTagNames(options: {
  query: string
  known: string[]
  chosen: string[]
}): string[] {
  const needle = options.query.trim().toLowerCase()
  const chosen = new Set(options.chosen.map((name) => name.toLowerCase()))
  return options.known
    .filter((name) => !chosen.has(name.toLowerCase()))
    .filter((name) => name.toLowerCase().includes(needle))
    .slice(0, MAX_SUGGESTIONS)
}
