// Domain types shared by store, services, render and handlers.

export const TAG_KINDS = ['person', 'place', 'theme'] as const
export type TagKind = (typeof TAG_KINDS)[number]

export const MOMENT_SOURCES = ['web', 'mcp', 'import'] as const
export type MomentSource = (typeof MOMENT_SOURCES)[number]

/** 'YYYY', 'YYYY-MM' or 'YYYY-MM-DD': the precision the person remembers. */
export type PartialDate = string

/** 1 (rough) to 5 (wonderful). */
export type Mood = 1 | 2 | 3 | 4 | 5

export interface Moment {
  id: string
  title: string
  occurredOn: PartialDate
  endsOn: PartialDate | null
  note: string
  mood: Mood | null
  highlight: boolean
  author: string
  source: MomentSource
  createdAt: string
  updatedAt: string
}

export interface Tag {
  id: string
  kind: TagKind
  name: string
  slug: string
  description: string
  emoji: string | null
  lat: number | null
  lng: number | null
  createdAt: string
}

export interface PhotoSummary {
  id: string
  caption: string
  contentType: string
}

/** A moment with its tags grouped by kind and its photos in order, as every reader wants it. */
export interface MomentView extends Moment {
  people: Tag[]
  places: Tag[]
  themes: Tag[]
  photos: PhotoSummary[]
}

export interface TagWithCount extends Tag {
  momentCount: number
}

export interface Page<T> {
  items: T[]
  total: number
  offset: number
}
