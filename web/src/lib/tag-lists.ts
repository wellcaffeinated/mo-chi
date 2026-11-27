// List shaping for the tag screens.
import type { MomentView, TagWithCount } from './api.ts'

export type MomentOrder = 'oldest' | 'newest'

/** The story arrives oldest first, so newest first is the reverse. */
export function orderMoments(moments: MomentView[], order: MomentOrder): MomentView[] {
  return order === 'oldest' ? moments : [...moments].reverse()
}

/** Most moments first (ties by name), keeping only names that contain the query. */
export function rankPeople(people: TagWithCount[], query: string): TagWithCount[] {
  const needle = query.trim().toLowerCase()
  return people
    .filter((person) => person.name.toLowerCase().includes(needle))
    .sort((a, b) => b.momentCount - a.momentCount || a.name.localeCompare(b.name))
}
