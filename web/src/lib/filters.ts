// Timeline filters live in the URL (plan section 8), so a filtered view can be bookmarked.
import type { FindMomentsInput, TagKind } from './api.ts'

export const FILTER_FIELDS = {
  person: 'people',
  place: 'places',
  theme: 'themes',
} as const satisfies Record<TagKind, keyof FindMomentsInput>

export interface ActiveFilter {
  kind: TagKind
  name: string
}

export function filtersFromUrl(url: URL): FindMomentsInput {
  const params = url.searchParams
  const mood = Number(params.get('mood'))
  return {
    people: valuesOrUndefined(params.getAll('people')),
    places: valuesOrUndefined(params.getAll('places')),
    themes: valuesOrUndefined(params.getAll('themes')),
    mood: Number.isInteger(mood) && mood >= 1 && mood <= 5 ? mood : undefined,
  }
}

export function activeFilters(input: FindMomentsInput): ActiveFilter[] {
  return (Object.entries(FILTER_FIELDS) as [TagKind, 'people' | 'places' | 'themes'][]).flatMap(
    ([kind, field]) => (input[field] ?? []).map((name) => ({ kind, name })),
  )
}

interface PathOptions {
  /** Where the query string is attached; the timeline by default. */
  path?: string
}

function pathWithParams(params: URLSearchParams, path: string): string {
  const query = params.toString()
  return query ? `${path}?${query}` : path
}

/** The path with one filter added or removed. */
export function toggleFilterPath(
  url: URL,
  filter: ActiveFilter,
  options: PathOptions = {},
): string {
  const params = new URLSearchParams(url.searchParams)
  const field = FILTER_FIELDS[filter.kind]
  const current = params.getAll(field)
  params.delete(field)
  const next = current.includes(filter.name)
    ? current.filter((name) => name !== filter.name)
    : [...current, filter.name]
  for (const name of next) params.append(field, name)
  return pathWithParams(params, options.path ?? '/')
}

/** The path with the mood filter set to `mood`, or removed when it is already the filter. */
export function toggleMoodPath(url: URL, mood: number, options: PathOptions = {}): string {
  const params = new URLSearchParams(url.searchParams)
  const alreadySet = params.get('mood') === String(mood)
  params.delete('mood')
  if (!alreadySet) params.set('mood', String(mood))
  return pathWithParams(params, options.path ?? '/')
}

/** The path with every filter removed. */
export function clearFiltersPath(options: PathOptions = {}): string {
  return options.path ?? '/'
}

function valuesOrUndefined(values: string[]): string[] | undefined {
  return values.length ? values : undefined
}
