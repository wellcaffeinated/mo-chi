// Timeline filters live in the URL (plan section 8), so a filtered view can be bookmarked.
// People, moods and tags combine (all must match); there is one place at a time.
import type { FindMomentsInput, NamedKind } from './api.ts'

const LIST_FIELDS = {
  person: 'people',
  mood: 'moods',
  tag: 'tags',
} as const satisfies Partial<Record<NamedKind, keyof FindMomentsInput>>

const PLACE_FIELD = 'place'

export interface ActiveFilter {
  kind: NamedKind
  name: string
}

export function filtersFromUrl(url: URL): FindMomentsInput {
  const params = url.searchParams
  return {
    people: valuesOrUndefined(params.getAll(LIST_FIELDS.person)),
    place: params.get(PLACE_FIELD) || undefined,
    moods: valuesOrUndefined(params.getAll(LIST_FIELDS.mood)),
    tags: valuesOrUndefined(params.getAll(LIST_FIELDS.tag)),
  }
}

export function activeFilters(input: FindMomentsInput): ActiveFilter[] {
  return [
    ...(input.people ?? []).map((name) => ({ kind: 'person', name }) as const),
    ...(input.place ? [{ kind: 'place', name: input.place } as const] : []),
    ...(input.moods ?? []).map((name) => ({ kind: 'mood', name }) as const),
    ...(input.tags ?? []).map((name) => ({ kind: 'tag', name }) as const),
  ]
}

interface PathOptions {
  /** Where the query string is attached; the timeline by default. */
  path?: string
}

function pathWithParams(params: URLSearchParams, path: string): string {
  const query = params.toString()
  return query ? `${path}?${query}` : path
}

/** The path with one filter added or removed; a new place replaces the old one. */
export function toggleFilterPath(
  url: URL,
  filter: ActiveFilter,
  options: PathOptions = {},
): string {
  const params = new URLSearchParams(url.searchParams)
  if (filter.kind === 'place') {
    const isCurrent = params.get(PLACE_FIELD) === filter.name
    params.delete(PLACE_FIELD)
    if (!isCurrent) params.set(PLACE_FIELD, filter.name)
    return pathWithParams(params, options.path ?? '/')
  }
  const field = LIST_FIELDS[filter.kind]
  const current = params.getAll(field)
  params.delete(field)
  const next = current.includes(filter.name)
    ? current.filter((name) => name !== filter.name)
    : [...current, filter.name]
  for (const name of next) params.append(field, name)
  return pathWithParams(params, options.path ?? '/')
}

/** The path with every filter removed. */
export function clearFiltersPath(options: PathOptions = {}): string {
  return options.path ?? '/'
}

function valuesOrUndefined(values: string[]): string[] | undefined {
  return values.length ? values : undefined
}
