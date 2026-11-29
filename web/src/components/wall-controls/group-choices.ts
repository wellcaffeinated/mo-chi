// What the wall's group-by control offers in each view. The journey's shelves are never by
// mood (the mochi's colour already shows it) and can be "all", which lowers the case; the
// baskets can be by mood but have no "all" (design brief, "Journey view", "Baskets view").
import type { GroupKind } from '../../lib/groups.ts'

export type WallView = 'journey' | 'baskets'
export type JourneyGrouping = 'all' | Exclude<GroupKind, 'moods'>
export type BasketsGrouping = GroupKind

export interface Choice<Value extends string> {
  value: Value
  label: string
}

export const VIEW_CHOICES = [
  { value: 'journey', label: 'journey' },
  { value: 'baskets', label: 'baskets' },
] as const satisfies readonly Choice<WallView>[]

export const JOURNEY_GROUPINGS = [
  { value: 'all', label: 'all' },
  { value: 'tags', label: 'tags' },
  { value: 'people', label: 'people' },
  { value: 'places', label: 'places' },
] as const satisfies readonly Choice<JourneyGrouping>[]

export const BASKETS_GROUPINGS = [
  { value: 'moods', label: 'moods' },
  { value: 'tags', label: 'tags' },
  { value: 'people', label: 'people' },
  { value: 'places', label: 'places' },
] as const satisfies readonly Choice<BasketsGrouping>[]
