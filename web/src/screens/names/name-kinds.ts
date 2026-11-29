// The four kinds of name, as the /names/:kind URLs spell them and as the screens word them.
import type { ApiClient, Mood, NamedKind, Person, Place, Tag, WithCount } from '../../lib/api.ts'
import { storyPath } from '../../lib/name-lists.ts'

export type KindPath = 'people' | 'places' | 'tags' | 'moods'

export interface NameKindInfo {
  kind: NamedKind
  path: KindPath
  /** The list's title. */
  title: string
  /** "person", for sentences: "Merge into another person". */
  singular: string
  /** How a moment is linked to a name, for the merge question: "with Maya". */
  linkedBy: string
  hasDescription: boolean
  hasCoordinates: boolean
  hasValence: boolean
}

const KINDS = {
  people: {
    kind: 'person',
    path: 'people',
    title: 'People',
    singular: 'person',
    linkedBy: 'with',
    hasDescription: true,
    hasCoordinates: false,
    hasValence: false,
  },
  places: {
    kind: 'place',
    path: 'places',
    title: 'Places',
    singular: 'place',
    linkedBy: 'at',
    hasDescription: true,
    hasCoordinates: true,
    hasValence: false,
  },
  tags: {
    kind: 'tag',
    path: 'tags',
    title: 'Tags',
    singular: 'tag',
    linkedBy: 'tagged',
    hasDescription: false,
    hasCoordinates: false,
    hasValence: false,
  },
  moods: {
    kind: 'mood',
    path: 'moods',
    title: 'Moods',
    singular: 'mood',
    linkedBy: 'feeling',
    hasDescription: false,
    hasCoordinates: false,
    hasValence: true,
  },
} as const satisfies Record<KindPath, NameKindInfo>

/** The kind for a URL segment, or null when it is not one of the four. */
export function kindFromPath(segment: string | undefined): NameKindInfo | null {
  if (segment === undefined) return null
  return Object.hasOwn(KINDS, segment) ? KINDS[segment as KindPath] : null
}

export type NameRecord = WithCount<Person | Place | Mood | Tag>

const LISTERS = {
  person: (api) => api.listPeople(),
  place: (api) => api.listPlaces(),
  mood: (api) => api.listMoods(),
  tag: (api) => api.listTags(),
} as const satisfies Record<NamedKind, (api: ApiClient) => Promise<NameRecord[]>>

export function listNames(api: ApiClient, kind: NamedKind): Promise<NameRecord[]> {
  return LISTERS[kind](api)
}

/** A person, place or mood is found by its slug; a tag by its text. */
export function recordKey(record: NameRecord): string {
  return 'slug' in record ? record.slug : record.name
}

export function listPath(info: NameKindInfo): string {
  return `/names/${info.path}`
}

export function editPath(info: NameKindInfo, key: string): string {
  return `${listPath(info)}/${encodeURIComponent(key)}`
}

export function storyPathFor(info: NameKindInfo, key: string): string {
  return storyPath(info.kind, key)
}
