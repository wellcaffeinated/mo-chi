// Saving a handed-in mochi: the moment first, then its photos one by one. The slip leaves as
// soon as it is handed in, so this runs behind it and reports as it goes. Calling `run` again
// after a failure never creates the moment twice; it only tries the photos that are still owed.
import type { NewMomentInput } from '../../../../src/contracts.ts'
import { draftToNewMoment, type MochiDraft, type ReadyPhoto, readyPhotos } from './mochi-draft.ts'

/** The parts of the api client this needs (`ApiClient` fits). */
export interface SaveApi {
  addMoment: (input: NewMomentInput) => Promise<{ moment: { id: string } }>
  uploadPhoto: (momentId: string, photo: { blob: Blob; filename: string }) => Promise<void>
}

export type SaveProgress =
  | { kind: 'created'; momentId: string }
  | { kind: 'create-failed'; message: string }
  | { kind: 'uploaded'; number: number; total: number }
  | { kind: 'photo-failed'; number: number; total: number; message: string }

export interface FailedPhoto {
  id: string
  filename: string
  message: string
}

export type SaveResult =
  | { status: 'not-created'; message: string }
  | { status: 'created'; momentId: string; failedPhotos: FailedPhoto[] }

export interface SaveOptions {
  api: SaveApi
  draft: MochiDraft
  onProgress?: (progress: SaveProgress) => void
}

/**
 * Uploads the photos not yet in `uploaded`, one by one, and returns the ones that failed.
 * Shared by adding and editing; `uploaded` is the caller's, so a second go skips what went.
 */
export async function uploadOwedPhotos(options: {
  api: Pick<SaveApi, 'uploadPhoto'>
  momentId: string
  photos: readonly ReadyPhoto[]
  uploaded: Set<string>
  onProgress: (progress: SaveProgress) => void
}): Promise<FailedPhoto[]> {
  const { api, momentId, photos, uploaded, onProgress } = options
  const failed: FailedPhoto[] = []
  for (const [index, photo] of photos.entries()) {
    if (uploaded.has(photo.id)) continue
    const progress = { number: index + 1, total: photos.length }
    try {
      await api.uploadPhoto(momentId, { blob: photo.blob, filename: photo.filename })
      uploaded.add(photo.id)
      onProgress({ kind: 'uploaded', ...progress })
    } catch (caught) {
      const message = messageOf(caught)
      failed.push({ id: photo.id, filename: photo.filename, message })
      onProgress({ kind: 'photo-failed', ...progress, message })
    }
  }
  return failed
}

export function createMochiSaver(options: SaveOptions) {
  const { api, draft, onProgress = () => {} } = options
  const photos = readyPhotos(draft)
  const uploaded = new Set<string>()
  let momentId: string | null = null

  async function createMoment(): Promise<string> {
    const result = await api.addMoment(draftToNewMoment(draft))
    onProgress({ kind: 'created', momentId: result.moment.id })
    return result.moment.id
  }

  async function run(): Promise<SaveResult> {
    if (momentId === null) {
      try {
        momentId = await createMoment()
      } catch (caught) {
        const message = messageOf(caught)
        onProgress({ kind: 'create-failed', message })
        return { status: 'not-created', message }
      }
    }
    const failedPhotos = await uploadOwedPhotos({ api, momentId, photos, uploaded, onProgress })
    return { status: 'created', momentId, failedPhotos }
  }

  return { run }
}

export function messageOf(caught: unknown): string {
  return caught instanceof Error ? caught.message : String(caught)
}

/** One line of plain text for a progress report (the bench shows these). */
export function describeProgress(progress: SaveProgress): string {
  switch (progress.kind) {
    case 'created':
      return `Mochi created (${progress.momentId}).`
    case 'create-failed':
      return `Could not create the mochi: ${progress.message}`
    case 'uploaded':
      return `Photo ${progress.number} of ${progress.total} uploaded.`
    case 'photo-failed':
      return `Photo ${progress.number} of ${progress.total} failed: ${progress.message}`
  }
}
