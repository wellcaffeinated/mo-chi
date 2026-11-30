import { describe, expect, it } from 'vitest'
import type { MomentUpdateInput } from '../../../../src/contracts.ts'
import { blankDraft, type DraftPhoto } from './mochi-draft.ts'
import { createEditSaver, type EditApi } from './save-edit.ts'

const TODAY = new Date(2026, 10, 29)

const ready = (id: string): DraftPhoto => ({
  status: 'ready',
  id,
  filename: `${id}.jpg`,
  blob: new Blob([id], { type: 'image/jpeg' }),
  previewUrl: `blob:${id}`,
})

const saved = (id: string): DraftPhoto => ({
  status: 'saved',
  id,
  caption: '',
  url: `/api/attachments/${id}`,
})

const draftWith = (...photos: DraftPhoto[]) => ({ ...blankDraft(TODAY), title: 'Ramen', photos })

/** A fake api that records its calls and can be told which ones fail, and how often. */
function fakeApi(
  options: {
    failUpdate?: number
    failDeletes?: Record<string, number>
    failUploads?: Record<string, number>
  } = {},
) {
  const calls: string[] = []
  const updates: MomentUpdateInput[] = []
  let updateFailures = options.failUpdate ?? 0
  const deleteFailures = { ...options.failDeletes }
  const uploadFailures = { ...options.failUploads }
  const api = {
    updateMoment: async (id, input) => {
      calls.push(`update ${id}`)
      if (updateFailures > 0) {
        updateFailures -= 1
        throw new Error('The server is asleep.')
      }
      updates.push(input)
    },
    deletePhoto: async (id) => {
      calls.push(`delete ${id}`)
      const left = deleteFailures[id] ?? 0
      if (left > 0) {
        deleteFailures[id] = left - 1
        throw new Error('Delete broke.')
      }
    },
    uploadPhoto: async (momentId, photo) => {
      calls.push(`upload ${momentId} ${photo.filename}`)
      const left = uploadFailures[photo.filename] ?? 0
      if (left > 0) {
        uploadFailures[photo.filename] = left - 1
        throw new Error('Upload broke.')
      }
    },
  } satisfies EditApi
  return { api, calls, updates }
}

describe('createEditSaver', () => {
  it('updates the moment, then deletes the photos taken off, then uploads the new ones', async () => {
    const { api, calls, updates } = fakeApi()
    const saver = createEditSaver({
      api,
      momentId: 'm1',
      draft: draftWith(saved('keep'), ready('new')),
      removedPhotoIds: ['gone-1', 'gone-2'],
    })

    expect(await saver.run()).toEqual({ status: 'saved', failedPhotos: [], failedRemovals: [] })
    expect(calls).toEqual(['update m1', 'delete gone-1', 'delete gone-2', 'upload m1 new.jpg'])
    expect(updates).toHaveLength(1)
    expect(updates[0]).toMatchObject({ title: 'Ramen', note: '', place: null })
  })

  it('touches no photo when the update fails, and updates again when run again', async () => {
    const { api, calls } = fakeApi({ failUpdate: 1 })
    const saver = createEditSaver({
      api,
      momentId: 'm1',
      draft: draftWith(ready('new')),
      removedPhotoIds: ['gone'],
    })

    expect(await saver.run()).toEqual({ status: 'not-saved', message: 'The server is asleep.' })
    expect(calls).toEqual(['update m1'])

    expect((await saver.run()).status).toBe('saved')
    expect(calls).toEqual(['update m1', 'update m1', 'delete gone', 'upload m1 new.jpg'])
  })

  it('reports photos that did not go, and on a second go does only those', async () => {
    const { api, calls } = fakeApi({
      failDeletes: { 'gone-2': 1 },
      failUploads: { 'b.jpg': 1 },
    })
    const saver = createEditSaver({
      api,
      momentId: 'm1',
      draft: draftWith(ready('a'), ready('b')),
      removedPhotoIds: ['gone-1', 'gone-2'],
    })

    expect(await saver.run()).toEqual({
      status: 'saved',
      failedPhotos: [{ id: 'b', filename: 'b.jpg', message: 'Upload broke.' }],
      failedRemovals: [{ id: 'gone-2', message: 'Delete broke.' }],
    })

    calls.length = 0
    expect(await saver.run()).toEqual({ status: 'saved', failedPhotos: [], failedRemovals: [] })
    expect(calls).toEqual(['delete gone-2', 'upload m1 b.jpg'])
  })

  it('does not upload saved photos again', async () => {
    const { api, calls } = fakeApi()
    await createEditSaver({
      api,
      momentId: 'm1',
      draft: draftWith(saved('keep')),
      removedPhotoIds: [],
    }).run()
    expect(calls).toEqual(['update m1'])
  })
})
