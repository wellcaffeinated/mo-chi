import { describe, expect, it } from 'vitest'
import { MAX_PHOTO_BYTES } from '../../lib/photo-resize.ts'
import {
  preparePhoto,
  type ResizePhoto,
  TOO_BIG_PHOTO_PROBLEM,
  UNREADABLE_PHOTO_PROBLEM,
} from './prepare-photo.ts'

const file = new File(['x'], 'IMG_1.heic', { type: 'image/heic' })
const createPreviewUrl = (blob: Blob) => `blob:preview-${blob.size}`

describe('preparePhoto', () => {
  it('is ready with the resized blob, its name and a preview', async () => {
    const resize: ResizePhoto = async () => ({ blob: new Blob(['abc']), filename: 'IMG_1.jpg' })
    expect(await preparePhoto(file, { id: 'p1', resize, createPreviewUrl })).toMatchObject({
      status: 'ready',
      id: 'p1',
      filename: 'IMG_1.jpg',
      previewUrl: 'blob:preview-3',
    })
  })

  it('fails in plain words when the browser cannot read the file', async () => {
    const resize: ResizePhoto = async () => {
      throw new Error('InvalidStateError')
    }
    expect(await preparePhoto(file, { id: 'p1', resize, createPreviewUrl })).toEqual({
      status: 'failed',
      id: 'p1',
      filename: 'IMG_1.heic',
      problem: UNREADABLE_PHOTO_PROBLEM,
    })
  })

  it('fails when the photo is still over the limit after resizing', async () => {
    const huge = new Blob([new ArrayBuffer(MAX_PHOTO_BYTES + 1)])
    const resize: ResizePhoto = async () => ({ blob: huge, filename: 'IMG_1.jpg' })
    expect(await preparePhoto(file, { id: 'p1', resize, createPreviewUrl })).toMatchObject({
      status: 'failed',
      problem: TOO_BIG_PHOTO_PROBLEM,
    })
  })
})
