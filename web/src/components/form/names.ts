// The rules for names written in a names field (people, a place, tags, moods): a name that is
// already known keeps the way it is known ("anna" becomes "Anna"), the same name is never
// there twice, and a field that holds one name (a moment's place) keeps only the newest.

const sameName = (left: string, right: string) => left.toLowerCase() === right.toLowerCase()

/** True when `name` is not one of the `known` names. */
export function isNewName(name: string, known: readonly string[]): boolean {
  return !known.some((candidate) => sameName(candidate, name))
}

/** `values` with `name` added, by the rules above. */
export function withName(
  values: readonly string[],
  name: string,
  options: { known: readonly string[]; single?: boolean },
): string[] {
  const trimmed = name.trim()
  if (!trimmed) return [...values]
  const written = options.known.find((candidate) => sameName(candidate, trimmed)) ?? trimmed
  if (options.single) return [written]
  if (values.some((value) => sameName(value, written))) return [...values]
  return [...values, written]
}

/** The names a field ends up with when `names` are written into it in order. */
export function namesWritten(
  names: readonly string[],
  options: { known: readonly string[]; single?: boolean },
): string[] {
  return names.reduce<string[]>((values, name) => withName(values, name, options), [])
}
