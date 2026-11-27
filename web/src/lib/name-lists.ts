// List shaping and links for the people, places, moods and tags screens.
import type { MomentView, NamedItem, NamedKind } from './api.ts'

export type MomentOrder = 'oldest' | 'newest'

/** The story arrives oldest first, so newest first is the reverse. */
export function orderMoments(moments: MomentView[], order: MomentOrder): MomentView[] {
  return order === 'oldest' ? moments : [...moments].reverse()
}

/** Most moments first (ties by name), keeping only names that contain the query. */
export function rankByCount<T extends { name: string; momentCount: number }>(
  items: T[],
  query: string,
): T[] {
  const needle = query.trim().toLowerCase()
  return items
    .filter((item) => item.name.toLowerCase().includes(needle))
    .sort((a, b) => b.momentCount - a.momentCount || a.name.localeCompare(b.name))
}

/** A person, place or mood is found by its slug; a tag by its text. */
export function nameKey(named: NamedItem): string {
  return named.kind === 'tag' ? named.item.name : named.item.slug
}

export function storyPath(kind: NamedKind, key: string): string {
  return `/stories/${kind}/${encodeURIComponent(key)}`
}

export function storyPathOf(named: NamedItem): string {
  return storyPath(named.kind, nameKey(named))
}
