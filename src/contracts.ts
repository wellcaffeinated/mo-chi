// Shapes shared by the server (services, API, MCP) and the web app. Type-only and free of
// server imports, so the browser bundle can use them.
import type { MomentSource, MomentView, PartialDate, Tag, TagKind } from './model.ts'

export type SortOrder = 'newest' | 'oldest'

export interface YearCount {
  year: string
  count: number
}

/** The moment fields that hold tags, and the kind each holds. */
export type TagField = 'people' | 'places' | 'themes'

/** A tag named by a caller: just a name, or a place with coordinates. */
export type TagInput = string | { name: string; lat?: number; lng?: number }

export interface TagRef {
  kind: TagKind
  name: string
}

export interface TagUpdateInput extends TagRef {
  newName?: string
  description?: string
  emoji?: string | null
  lat?: number | null
  lng?: number | null
  /** Name of a tag of the same kind to move every moment to; this tag is then deleted. */
  mergeInto?: string
}

export type MomentTagInputs = Partial<Record<TagField, TagInput[]>>

export interface NewMomentInput extends MomentTagInputs {
  title: string
  date: PartialDate
  endsOn?: PartialDate | null
  note?: string
  mood?: number | null
  highlight?: boolean
}

export interface MomentUpdateInput extends MomentTagInputs {
  title?: string
  date?: PartialDate
  /** null clears it. */
  endsOn?: PartialDate | null
  note?: string
  /** null clears it. */
  mood?: number | null
  highlight?: boolean
  addTags?: TagRef[]
  removeTags?: TagRef[]
}

export interface Author {
  email: string
  source: MomentSource
}

export interface MomentWriteResult {
  moment: MomentView
  /** Tags this write created, so a misspelled name is visible. */
  createdTags: TagRef[]
}

export interface FindMomentsInput {
  text?: string
  people?: string[]
  places?: string[]
  themes?: string[]
  from?: PartialDate
  to?: PartialDate
  mood?: number
  highlight?: boolean
  order?: SortOrder
  limit?: number
  offset?: number
}

export interface Story {
  tag: Tag
  count: number
  first: MomentView | null
  latest: MomentView | null
  /** People who share the most moments with this tag. No mood statistics (decision 7). */
  oftenWith: CoTagCount[]
  places: CoTagCount[]
  /** Oldest first. */
  moments: MomentView[]
}

export interface CoTagCount {
  tag: Tag
  count: number
}
