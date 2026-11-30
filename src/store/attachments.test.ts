import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, it } from 'vitest'
import { createTestServices, resetDatabase, TEST_AUTHOR } from '../../test/services.ts'
import { createAttachmentStore } from './attachments.ts'

let momentId: string

beforeEach(async () => {
  await resetDatabase()
  const { moment } = await createTestServices().moments.add(
    { title: 'Cat', date: '2020-05' },
    TEST_AUTHOR,
  )
  momentId = moment.id
})

function newRow(id: string) {
  return {
    id,
    momentId,
    contentType: 'image/png',
    sizeBytes: 4,
    filename: 'cat.png',
    caption: '',
    r2Key: `attachments/${id}`,
    createdAt: '2026-11-30T12:00:00.000Z',
  }
}

describe('deleteReady', () => {
  it('deletes a ready row and says so, then says no the second time', async () => {
    const store = createAttachmentStore(env.DB)
    await store.insertReady(newRow('a_one'))
    await store.insertReady(newRow('a_two'))

    expect(await store.deleteReady('a_one')).toBe(true)
    expect(await store.deleteReady('a_one')).toBe(false)
    expect((await store.listReady(momentId)).map((row) => row.id)).toEqual(['a_two'])
  })

  it('does not touch a pending row', async () => {
    const store = createAttachmentStore(env.DB)
    await store.insertPending({ ...newRow('a_wait'), tokenHash: 'hash', expiresAt: '2099-01-01' })

    expect(await store.deleteReady('a_wait')).toBe(false)
    expect(await store.listPendingCreatedBefore('2100-01-01')).toHaveLength(1)
  })
})
