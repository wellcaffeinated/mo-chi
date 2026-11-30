// Saving an edited mochi: the moment's words first, then the saved photos taken off the slip,
// then the new photos. Taking a photo off the slip only counts once the slip is saved, so
// cancelling loses nothing. Calling `run` again after a failure only does what is still owed.
import type { MomentUpdateInput } from '../../../../src/contracts.ts'
import { draftToMomentUpdate, type MochiDraft, readyPhotos } from './mochi-draft.ts'
import {
  type FailedPhoto,
  messageOf,
  type SaveApi,
  type SaveProgress,
  uploadOwedPhotos,
} from './save-mochi.ts'

/** The parts of the api client this needs (`ApiClient` fits). */
export interface EditApi {
  updateMoment: (id: string, input: MomentUpdateInput) => Promise<unknown>
  deletePhoto: (id: string) => Promise<void>
  uploadPhoto: SaveApi['uploadPhoto']
}

export interface FailedRemoval {
  id: string
  message: string
}

export type EditResult =
  | { status: 'not-saved'; message: string }
  | { status: 'saved'; failedPhotos: FailedPhoto[]; failedRemovals: FailedRemoval[] }

export interface EditOptions {
  api: EditApi
  momentId: string
  draft: MochiDraft
  /** The saved photos that were on the mochi and are no longer on the slip. */
  removedPhotoIds: readonly string[]
  onProgress?: (progress: SaveProgress) => void
}

export function createEditSaver(options: EditOptions) {
  const { api, momentId, draft, removedPhotoIds, onProgress = () => {} } = options
  const photos = readyPhotos(draft)
  const uploaded = new Set<string>()
  const removed = new Set<string>()
  let updated = false

  async function removeOwed(): Promise<FailedRemoval[]> {
    const failed: FailedRemoval[] = []
    for (const id of removedPhotoIds) {
      if (removed.has(id)) continue
      try {
        await api.deletePhoto(id)
        removed.add(id)
      } catch (caught) {
        failed.push({ id, message: messageOf(caught) })
      }
    }
    return failed
  }

  async function run(): Promise<EditResult> {
    if (!updated) {
      try {
        await api.updateMoment(momentId, draftToMomentUpdate(draft))
        updated = true
      } catch (caught) {
        return { status: 'not-saved', message: messageOf(caught) }
      }
    }
    const failedRemovals = await removeOwed()
    const failedPhotos = await uploadOwedPhotos({ api, momentId, photos, uploaded, onProgress })
    return { status: 'saved', failedPhotos, failedRemovals }
  }

  return { run }
}
