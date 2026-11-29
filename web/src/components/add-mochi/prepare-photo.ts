// Getting a picked file ready for the slip: shrink it, check it fits, and say plainly when it
// does not. The resizer and the preview URL are passed in so the bench and tests can swap them.
import { isWithinUploadLimit } from '../../lib/photo-resize.ts'
import type { DraftPhoto } from './mochi-draft.ts'

export type ResizePhoto = (file: File) => Promise<{ blob: Blob; filename: string }>

export const UNREADABLE_PHOTO_PROBLEM = "This photo couldn't be read. Try a JPEG or PNG."
export const TOO_BIG_PHOTO_PROBLEM =
  'This photo is too big, even after shrinking it. 20 MB is the most.'

export interface PrepareOptions {
  id: string
  resize: ResizePhoto
  createPreviewUrl: (blob: Blob) => string
}

/** The photo as it ends up: ready with a preview, or failed with its problem. Never throws. */
export async function preparePhoto(file: File, options: PrepareOptions): Promise<DraftPhoto> {
  const { id } = options
  try {
    const { blob, filename } = await options.resize(file)
    if (!isWithinUploadLimit(blob)) {
      return { status: 'failed', id, filename: file.name, problem: TOO_BIG_PHOTO_PROBLEM }
    }
    return { status: 'ready', id, filename, blob, previewUrl: options.createPreviewUrl(blob) }
  } catch {
    return { status: 'failed', id, filename: file.name, problem: UNREADABLE_PHOTO_PROBLEM }
  }
}
