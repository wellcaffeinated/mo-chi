// Typed client for the Worker's JSON API (src/api). Types come straight from the server.
import type {
  FindMomentsInput,
  MomentUpdateInput,
  MomentWriteResult,
  NewMomentInput,
  Story,
  YearCount,
} from '../../../src/contracts.ts'
import type { MomentView, Page, TagKind, TagWithCount } from '../../../src/model.ts'

export type { FindMomentsInput, MomentView, Page, Story, TagKind, TagWithCount, YearCount }

export interface TagChangesInput {
  newName?: string
  description?: string
  emoji?: string | null
  lat?: number | null
  lng?: number | null
  mergeInto?: string
}

export class ApiError extends Error {
  override name = 'ApiError'
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}

const REPEATABLE_QUERY_FIELDS = new Set(['people', 'places', 'themes'])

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
  const tagPath = (kind: TagKind, slug: string) =>
    `${encodeURIComponent(kind)}/${encodeURIComponent(slug)}`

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
    listTags: (kind?: TagKind) =>
      request<TagWithCount[]>(`/api/tags${kind ? `?kind=${kind}` : ''}`),
    updateTag: (kind: TagKind, slug: string, changes: TagChangesInput) =>
      request<{ tag: TagWithCount }>(`/api/tags/${tagPath(kind, slug)}`, send('PATCH', changes)),
    getStory: (kind: TagKind, slug: string) =>
      request<Story>(`/api/stories/${tagPath(kind, slug)}`),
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
