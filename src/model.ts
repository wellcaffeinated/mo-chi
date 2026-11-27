// Domain types shared by store, services, render and handlers.

export const MOMENT_SOURCES = ['web', 'mcp', 'import'] as const
export type MomentSource = (typeof MOMENT_SOURCES)[number]

/** 'YYYY', 'YYYY-MM' or 'YYYY-MM-DD': the precision the person remembers. */
export type PartialDate = string

/** How good a mood feels, from -5 (very negative) to +5 (very positive). */
export const VALENCE_MIN = -5
export const VALENCE_MAX = 5
export type Valence = -5 | -4 | -3 | -2 | -1 | 0 | 1 | 2 | 3 | 4 | 5

/** The things a moment can name: one place, and any number of people, moods and tags. */
export const NAMED_KINDS = ['person', 'place', 'mood', 'tag'] as const
export type NamedKind = (typeof NAMED_KINDS)[number]

export interface Moment {
  id: string
  title: string
  occurredOn: PartialDate
  note: string
  highlight: boolean
  placeId: string | null
  author: string
  source: MomentSource
  createdAt: string
  updatedAt: string
}

export interface Place {
  id: string
  name: string
  slug: string
  description: string
  emoji: string | null
  lat: number | null
  lng: number | null
  createdAt: string
}

export interface Person {
  id: string
  name: string
  slug: string
  description: string
  emoji: string | null
  createdAt: string
}

export interface Mood {
  id: string
  name: string
  slug: string
  emoji: string | null
  valence: Valence | null
  createdAt: string
}

/** A tag is its normalized text (trimmed, lowercase). */
export interface Tag {
  name: string
  emoji: string | null
}

export interface PhotoSummary {
  id: string
  caption: string
  contentType: string
}

/** A moment with its place, people, moods, tags and photos, as every reader wants it. */
export interface MomentView extends Moment {
  place: Place | null
  people: Person[]
  moods: Mood[]
  tags: Tag[]
  photos: PhotoSummary[]
}

export type WithCount<T> = T & { momentCount: number }

export interface Page<T> {
  items: T[]
  total: number
  offset: number
}
