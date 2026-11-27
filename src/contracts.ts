// Shapes shared by the server (services, API, MCP) and the web app. Type-only and free of
// server imports, so the browser bundle can use them.
import type { MomentSource, MomentView, Mood, PartialDate, Person, Place, Tag } from './model.ts'

export type SortOrder = 'newest' | 'oldest'

export interface YearCount {
  year: string
  count: number
}

/** The moment fields that hold a list of names. */
export interface MomentLinks {
  people?: string[]
  moods?: string[]
  tags?: string[]
}

export interface NewMomentInput extends MomentLinks {
  title: string
  date: PartialDate
  note?: string
  highlight?: boolean
  /** A place name; created if new. */
  place?: string | null
}

export interface MomentUpdateInput extends MomentLinks {
  title?: string
  date?: PartialDate
  note?: string
  highlight?: boolean
  /** null clears it. */
  place?: string | null
  /** Names to add without replacing the rest of the list. */
  add?: MomentLinks
  /** Names to take off the moment; the people, moods and tags themselves stay. */
  remove?: MomentLinks
}

export interface Author {
  email: string
  source: MomentSource
}

/** Names a write created, per kind, so a misspelling is visible. */
export interface CreatedNames {
  people: string[]
  places: string[]
  moods: string[]
  tags: string[]
}

export interface MomentWriteResult {
  moment: MomentView
  created: CreatedNames
}

export interface FindMomentsInput {
  text?: string
  /** Every one of these people must be on the moment. */
  people?: string[]
  place?: string
  /** Every one of these moods must be on the moment. */
  moods?: string[]
  /** Every one of these tags must be on the moment. */
  tags?: string[]
  from?: PartialDate
  to?: PartialDate
  highlight?: boolean
  order?: SortOrder
  limit?: number
  offset?: number
}

export interface RenameOrMerge {
  name: string
  newName?: string
  /** Name of another of the same kind to move every moment to; this one is then deleted. */
  mergeInto?: string
}

export interface PersonUpdateInput extends RenameOrMerge {
  description?: string
  /** null clears it. */
  emoji?: string | null
}

export interface PlaceUpdateInput extends PersonUpdateInput {
  /** Set both or clear both (null). */
  lat?: number | null
  lng?: number | null
}

export interface MoodUpdateInput extends RenameOrMerge {
  emoji?: string | null
  /** -5 (very negative) to +5 (very positive); null clears it. */
  valence?: number | null
}

export interface TagUpdateInput extends RenameOrMerge {
  emoji?: string | null
}

export interface UpdateResult<T> {
  item: T
  /** The name that was merged away, when the update was a merge. */
  mergedFrom?: string
}

/** A person, place, mood or tag, with its kind. */
export type NamedItem =
  | { kind: 'person'; item: Person }
  | { kind: 'place'; item: Place }
  | { kind: 'mood'; item: Mood }
  | { kind: 'tag'; item: Tag }

export interface Counted<T> {
  item: T
  count: number
}

export interface Story {
  subject: NamedItem
  count: number
  first: MomentView | null
  latest: MomentView | null
  /** People who share the most of these moments. No mood statistics (decision 7). */
  oftenWith: Counted<Person>[]
  places: Counted<Place>[]
  /** Oldest first. */
  moments: MomentView[]
}
