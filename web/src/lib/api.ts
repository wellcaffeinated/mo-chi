// Typed client for the Worker's JSON API (src/api). Types come straight from the server.
import type {
  FindMomentsInput,
  MomentUpdateInput,
  MomentWriteResult,
  NamedItem,
  NewMomentInput,
  Story,
  UpdateResult,
  YearCount,
} from '../../../src/contracts.ts'
import type {
  MomentView,
  Mood,
  NamedKind,
  Page,
  Person,
  Place,
  Tag,
  WithCount,
} from '../../../src/model.ts'

export type {
  FindMomentsInput,
  MomentView,
  Mood,
  NamedItem,
  NamedKind,
  Page,
  Person,
  Place,
  Story,
  Tag,
  WithCount,
  YearCount,
}

/** The fields update_name takes, for whichever kind has them. */
export interface NameChanges {
  newName?: string
  description?: string
  emoji?: string | null
  lat?: number | null
  lng?: number | null
  valence?: number | null
  mergeInto?: string
}

/** What an autocomplete needs from any kind of name. */
export interface NameOption {
  name: string
  emoji: string | null
  momentCount: number
}

const COLLECTIONS = {
  person: 'people',
  place: 'places',
  mood: 'moods',
  tag: 'tags',
} as const satisfies Record<NamedKind, string>

export class ApiError extends Error {
  override name = 'ApiError'
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}

const REPEATABLE_QUERY_FIELDS = new Set(['people', 'moods', 'tags'])

export function momentQueryString(input: FindMomentsInput): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined) continue
    const values = REPEATABLE_QUERY_FIELDS.has(key) ? (value as string[]) : [value]
    for (const entry of values) params.append(key, String(entry))
  }
  const query = params.toString()
  return query ? `?${query}` : ''
}

export function createApiClient(deps: { fetch: typeof fetch; baseUrl?: string }) {
  const baseUrl = deps.baseUrl ?? ''

  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await deps.fetch(`${baseUrl}${path}`, {
      ...init,
      headers: init.body ? { 'content-type': 'application/json' } : undefined,
    })
    if (!response.ok) throw new ApiError(await errorMessage(response), response.status)
    if (response.status === 204) return undefined as T
    return (await response.json()) as T
  }

  const send = (method: string, body: unknown): RequestInit => ({
    method,
    body: JSON.stringify(body),
  })

  // Who is signed in never changes during a page load, so ask once.
  let viewer: Promise<{ email: string }> | null = null

  return {
    me: () => {
      viewer ??= request<{ email: string }>('/api/me')
      return viewer
    },
    findMoments: (input: FindMomentsInput = {}) =>
      request<Page<MomentView>>(`/api/moments${momentQueryString(input)}`),
    yearCounts: (input: FindMomentsInput = {}) =>
      request<YearCount[]>(`/api/moments/years${momentQueryString(input)}`),
    getMoment: (id: string) => request<MomentView>(`/api/moments/${encodeURIComponent(id)}`),
    addMoment: (input: NewMomentInput) =>
      request<MomentWriteResult>('/api/moments', send('POST', input)),
    updateMoment: (id: string, input: MomentUpdateInput) =>
      request<MomentWriteResult>(`/api/moments/${encodeURIComponent(id)}`, send('PATCH', input)),
    deleteMoment: (id: string) =>
      request<void>(`/api/moments/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    listPeople: () => request<WithCount<Person>[]>('/api/people'),
    listPlaces: () => request<WithCount<Place>[]>('/api/places'),
    listMoods: () => request<WithCount<Mood>[]>('/api/moods'),
    listTags: () => request<WithCount<Tag>[]>('/api/tags'),
    nameOptions: (kind: NamedKind) => request<NameOption[]>(`/api/${COLLECTIONS[kind]}`),
    /** `key` is a slug, or a tag's text. */
    updateName: (kind: NamedKind, key: string, changes: NameChanges) =>
      request<UpdateResult<NamedItem['item']>>(
        `/api/${COLLECTIONS[kind]}/${encodeURIComponent(key)}`,
        send('PATCH', changes),
      ),
    getStory: (kind: NamedKind, key: string) =>
      request<Story>(`/api/stories/${encodeURIComponent(kind)}/${encodeURIComponent(key)}`),
    deletePhoto: (id: string) =>
      request<void>(`/api/attachments/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    uploadPhoto: (momentId: string, photo: { blob: Blob; filename: string; caption?: string }) => {
      const query = new URLSearchParams({ filename: photo.filename, caption: photo.caption ?? '' })
      return deps
        .fetch(`${baseUrl}/api/moments/${encodeURIComponent(momentId)}/attachments?${query}`, {
          method: 'POST',
          headers: { 'content-type': photo.blob.type },
          body: photo.blob,
        })
        .then(async (response) => {
          if (!response.ok) throw new ApiError(await errorMessage(response), response.status)
        })
    },
  }
}

export type ApiClient = ReturnType<typeof createApiClient>

async function errorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: unknown }
    if (typeof body.error === 'string') return body.error
  } catch {
    // Not JSON: fall through to the status text.
  }
  return `${response.status} ${response.statusText}`
}

export function photoUrl(id: string): string {
  return `/api/attachments/${encodeURIComponent(id)}`
}
