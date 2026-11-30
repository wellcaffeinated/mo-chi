import { exports } from 'cloudflare:workers'
import { beforeEach, describe, expect, it } from 'vitest'
import { createTestServices, resetDatabase, TEST_AUTHOR } from '../../test/services.ts'

const ORIGIN = 'https://example.test'
const PNG_SIGNATURE = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

let momentId: string

beforeEach(async () => {
  await resetDatabase()
  const { moment } = await createTestServices().moments.add(
    { title: 'Picnic', date: '2024-05-01' },
    TEST_AUTHOR,
  )
  momentId = moment.id
})

function upload(options: { contentType: string; body: Uint8Array; query?: string }) {
  return exports.default.fetch(
    `${ORIGIN}/api/moments/${momentId}/attachments${options.query ?? ''}`,
    {
      method: 'POST',
      headers: {
        'content-type': options.contentType,
        'content-length': String(options.body.byteLength),
      },
      body: options.body,
    },
  )
}

describe('attachments api', () => {
  it('uploads a photo, lists it on the moment and serves it back', async () => {
    const response = await upload({
      contentType: 'image/png',
      body: PNG_SIGNATURE,
      query: '?filename=pic.png&caption=Sunny',
    })
    expect(response.status).toBe(201)
    const attachment = (await response.json()) as { id: string; caption: string }
    expect(attachment.caption).toBe('Sunny')

    const moment = await exports.default.fetch(`${ORIGIN}/api/moments/${momentId}`)
    const view = (await moment.json()) as { photos: { id: string }[] }
    expect(view.photos.map((photo) => photo.id)).toEqual([attachment.id])

    const served = await exports.default.fetch(`${ORIGIN}/api/attachments/${attachment.id}`)
    expect(served.headers.get('content-type')).toBe('image/png')
    expect(served.headers.get('x-content-type-options')).toBe('nosniff')
    expect(new Uint8Array(await served.arrayBuffer())).toEqual(PNG_SIGNATURE)
  })

  it('rejects HEIC with a hint to convert', async () => {
    const response = await upload({ contentType: 'image/heic', body: PNG_SIGNATURE })
    expect(response.status).toBe(400)
    expect(((await response.json()) as { error: string }).error).toMatch(/JPEG/)
  })

  it('deletes a photo with 204 and drops it from the moment', async () => {
    const created = await upload({ contentType: 'image/png', body: PNG_SIGNATURE })
    const { id } = (await created.json()) as { id: string }

    const removed = await exports.default.fetch(`${ORIGIN}/api/attachments/${id}`, {
      method: 'DELETE',
    })
    expect(removed.status).toBe(204)

    const moment = await exports.default.fetch(`${ORIGIN}/api/moments/${momentId}`)
    expect(((await moment.json()) as { photos: unknown[] }).photos).toEqual([])
    expect((await exports.default.fetch(`${ORIGIN}/api/attachments/${id}`)).status).toBe(404)
  })

  it('answers 404 when deleting an unknown photo', async () => {
    const response = await exports.default.fetch(`${ORIGIN}/api/attachments/a_nothere`, {
      method: 'DELETE',
    })
    expect(response.status).toBe(404)
  })

  it('answers 404 for an unknown photo', async () => {
    const served = await exports.default.fetch(`${ORIGIN}/api/attachments/a_nothere`)
    expect(served.status).toBe(404)
  })
})
