import { describe, expect, it } from 'vitest'
import type { NewMomentInput } from '../../../../src/contracts.ts'
import { blankDraft, type DraftPhoto } from './mochi-draft.ts'
import {
  createMochiSaver,
  describeProgress,
  type SaveApi,
  type SaveProgress,
} from './save-mochi.ts'

const TODAY = new Date(2026, 10, 29)

const ready = (id: string): DraftPhoto => ({
  status: 'ready',
  id,
  filename: `${id}.jpg`,
  blob: new Blob([id], { type: 'image/jpeg' }),
  previewUrl: `blob:${id}`,
})

const draftWith = (...photoIds: string[]) => ({
  ...blankDraft(TODAY),
  title: 'Ramen',
  photos: photoIds.map(ready),
})

/** A fake api that records its calls and can be told which ones fail, and how often. */
function fakeApi(options: { failCreate?: number; failUploads?: Record<string, number> } = {}) {
  const calls: string[] = []
  const created: NewMomentInput[] = []
  let createFailures = options.failCreate ?? 0
  const uploadFailures = { ...options.failUploads }
  const api = {
    addMoment: async (input) => {
      calls.push('create')
      if (createFailures > 0) {
        createFailures -= 1
        throw new Error('The server is asleep.')
      }
      created.push(input)
      return { moment: { id: `moment-${created.length}` } }
    },
    uploadPhoto: async (momentId, photo) => {
      calls.push(`upload ${momentId} ${photo.filename}`)
      const left = uploadFailures[photo.filename] ?? 0
      if (left > 0) {
        uploadFailures[photo.filename] = left - 1
        throw new Error('Upload broke.')
      }
    },
  } satisfies SaveApi
  return { api, calls, created }
}

describe('createMochiSaver', () => {
  it('creates the moment, then uploads each photo in order, telling how it went', async () => {
    const { api, calls, created } = fakeApi()
    const progress: SaveProgress[] = []
    const saver = createMochiSaver({
      api,
      draft: draftWith('a', 'b'),
      onProgress: (step) => progress.push(step),
    })

    const result = await saver.run()

    expect(result).toEqual({ status: 'created', momentId: 'moment-1', failedPhotos: [] })
    expect(created).toEqual([{ title: 'Ramen', date: '2026-11-29' }])
    expect(calls).toEqual(['create', 'upload moment-1 a.jpg', 'upload moment-1 b.jpg'])
    expect(progress).toEqual([
      { kind: 'created', momentId: 'moment-1' },
      { kind: 'uploaded', number: 1, total: 2 },
      { kind: 'uploaded', number: 2, total: 2 },
    ])
  })

  it('keeps going past a failed upload, then retries only that photo without a second moment', async () => {
    const { api, calls } = fakeApi({ failUploads: { 'b.jpg': 1 } })
    const progress: SaveProgress[] = []
    const saver = createMochiSaver({
      api,
      draft: draftWith('a', 'b', 'c'),
      onProgress: (step) => progress.push(step),
    })

    const first = await saver.run()
    expect(first).toEqual({
      status: 'created',
      momentId: 'moment-1',
      failedPhotos: [{ id: 'b', filename: 'b.jpg', message: 'Upload broke.' }],
    })
    expect(progress).toContainEqual({
      kind: 'photo-failed',
      number: 2,
      total: 3,
      message: 'Upload broke.',
    })

    calls.length = 0
    const second = await saver.run()
    expect(second).toEqual({ status: 'created', momentId: 'moment-1', failedPhotos: [] })
    expect(calls).toEqual(['upload moment-1 b.jpg'])
  })

  it('tells of a failed create, and creates the moment when run again', async () => {
    const { api, calls } = fakeApi({ failCreate: 1 })
    const progress: SaveProgress[] = []
    const saver = createMochiSaver({
      api,
      draft: draftWith('a'),
      onProgress: (step) => progress.push(step),
    })

    expect(await saver.run()).toEqual({ status: 'not-created', message: 'The server is asleep.' })
    expect(calls).toEqual(['create'])
    expect(progress).toEqual([{ kind: 'create-failed', message: 'The server is asleep.' }])

    expect(await saver.run()).toEqual({ status: 'created', momentId: 'moment-1', failedPhotos: [] })
    expect(calls).toEqual(['create', 'create', 'upload moment-1 a.jpg'])
  })

  it('saves a mochi with no photos by just creating it', async () => {
    const { api, calls } = fakeApi()
    const result = await createMochiSaver({ api, draft: draftWith() }).run()
    expect(result).toEqual({ status: 'created', momentId: 'moment-1', failedPhotos: [] })
    expect(calls).toEqual(['create'])
  })

  it('leaves out photos that are not ready', async () => {
    const { api, calls } = fakeApi()
    const draft = {
      ...draftWith('a'),
      photos: [
        ready('a'),
        { status: 'failed', id: 'x', filename: 'x.png', problem: 'no' } satisfies DraftPhoto,
      ],
    }
    await createMochiSaver({ api, draft }).run()
    expect(calls).toEqual(['create', 'upload moment-1 a.jpg'])
  })
})

describe('describeProgress', () => {
  it('says each step in a line', () => {
    expect(describeProgress({ kind: 'created', momentId: 'm1' })).toBe('Mochi created (m1).')
    expect(describeProgress({ kind: 'uploaded', number: 1, total: 2 })).toBe(
      'Photo 1 of 2 uploaded.',
    )
    expect(describeProgress({ kind: 'photo-failed', number: 2, total: 2, message: 'Boom' })).toBe(
      'Photo 2 of 2 failed: Boom',
    )
    expect(describeProgress({ kind: 'create-failed', message: 'Boom' })).toBe(
      'Could not create the mochi: Boom',
    )
  })
})
