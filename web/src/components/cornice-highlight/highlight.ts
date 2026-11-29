// Highlighting on the journey (design brief, "Journey interactions"): pick a kind, then a
// value, and the matching mochi float while the rest dim. Any kind but the one the shelves
// are grouped by, which would only light up a whole shelf.
import { type Groupable, type GroupKind, groupKeysOf, groupMoments } from '../../lib/groups.ts'

/** The kinds in the order the cornice shows them. */
export const HIGHLIGHT_KINDS: readonly GroupKind[] = ['moods', 'people', 'places', 'tags']

/** What is highlighted: a kind and one of its values, or nothing yet (`key` null). */
export interface Highlight {
  kind: GroupKind
  key: string | null
}

export interface HighlightValue {
  key: string
  label: string
  count: number
}

/** The kinds the cornice offers: all but the shelves' own ("all" mode has no shelves). */
export function highlightKinds(shelvesBy: GroupKind | 'all'): GroupKind[] {
  return HIGHLIGHT_KINDS.filter((kind) => kind !== shelvesBy)
}

/** A kind's values, biggest first, without its "none" group: you can't highlight "no tag". */
export function highlightValues(kind: GroupKind, moments: readonly Groupable[]): HighlightValue[] {
  return groupMoments(kind, moments)
    .filter((group) => !group.isNone)
    .map((group) => ({ key: group.key, label: group.label, count: group.moments.length }))
}

/** The ids of the mochi that match, or null when nothing is highlighted. */
export function highlightMatches(
  highlight: Highlight,
  moments: readonly Groupable[],
): ReadonlySet<string> | null {
  const { kind, key } = highlight
  if (key === null) return null
  return new Set(
    moments.filter((moment) => groupKeysOf(kind, moment).includes(key)).map((moment) => moment.id),
  )
}

/**
 * Keeps a highlight to what is on offer: a kind the shelves took over starts again, empty,
 * and a value that is gone (its last moment deleted) is let go.
 */
export function settleHighlight(
  highlight: Highlight,
  options: { kinds: readonly GroupKind[]; values: readonly HighlightValue[] },
): Highlight {
  const { kinds, values } = options
  if (!kinds.includes(highlight.kind)) return { kind: kinds[0] ?? 'moods', key: null }
  if (highlight.key === null) return highlight
  if (values.some((value) => value.key === highlight.key)) return highlight
  return { ...highlight, key: null }
}
