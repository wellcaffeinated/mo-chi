import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, it } from 'vitest'
import { createTestServices, resetDatabase, TEST_AUTHOR } from '../../test/services.ts'

let services: ReturnType<typeof createTestServices>
let momentId: string

const PHOTO = new Uint8Array([1, 2, 3, 4])

function photoInput(overrides: Partial<Parameters<typeof services.attachments.addImage>[0]> = {}) {
  return {
    momentId,
    filename: 'cat.png',
    contentType: 'image/png',
    sizeBytes: PHOTO.byteLength,
    body: PHOTO,
    ...overrides,
  }
}

beforeEach(async () => {
  await resetDatabase()
  services = createTestServices()
  const { moment } = await services.moments.add({ title: 'Cat', date: '2020-05' }, TEST_AUTHOR)
  momentId = moment.id
})

describe('addImage', () => {
  it('stores the file in R2 and a ready row at the next position', async () => {
    const first = await services.attachments.addImage(photoInput({ caption: 'first' }))
    const second = await services.attachments.addImage(photoInput({ filename: 'dog.png' }))
    expect([first.position, second.position]).toEqual([0, 1])
    expect(first).toMatchObject({ r2Key: `attachments/${first.id}`, caption: 'first' })
    const object = await env.PHOTOS.get(first.r2Key)
    expect(object?.httpMetadata?.contentType).toBe('image/png')
    expect(new Uint8Array((await object?.arrayBuffer()) ?? new ArrayBuffer(0))).toEqual(PHOTO)
  })

  it('counts the photo on the moment', async () => {
    await services.attachments.addImage(photoInput())
    expect((await services.moments.get(momentId)).photos).toHaveLength(1)
  })

  it('tells the caller to convert HEIC to JPEG', async () => {
    await expect(
      services.attachments.addImage(photoInput({ contentType: 'image/heic' })),
    ).rejects.toThrow(/Convert the photo to JPEG/)
  })

  it('rejects other types, empty files and oversize files', async () => {
    await expect(
      services.attachments.addImage(photoInput({ contentType: 'application/pdf' })),
    ).rejects.toThrow(/not supported/)
    await expect(services.attachments.addImage(photoInput({ sizeBytes: 0 }))).rejects.toThrow(
      /empty/,
    )
    await expect(
      services.attachments.addImage(photoInput({ sizeBytes: 20 * 1024 * 1024 + 1 })),
    ).rejects.toThrow(/20 MB limit/)
  })

  it('rejects an unknown moment and writes nothing', async () => {
    const before = (await env.PHOTOS.list({ prefix: 'attachments/' })).objects.length
    await expect(
      services.attachments.addImage(photoInput({ momentId: 'm_nothere' })),
    ).rejects.toThrow(/No moment/)
    expect((await env.PHOTOS.list({ prefix: 'attachments/' })).objects).toHaveLength(before)
  })
})

describe('listForMoment and getFile', () => {
  it('lists in position order', async () => {
    const first = await services.attachments.addImage(photoInput({ caption: 'a' }))
    const second = await services.attachments.addImage(photoInput({ caption: 'b' }))
    const listed = await services.attachments.listForMoment(momentId)
    expect(listed.map((attachment) => attachment.id)).toEqual([first.id, second.id])
  })

  it('returns the file body and content type', async () => {
    const { id } = await services.attachments.addImage(photoInput())
    const file = await services.attachments.getFile(id)
    expect(file.contentType).toBe('image/png')
    expect(new Uint8Array(await new Response(file.body).arrayBuffer())).toEqual(PHOTO)
  })

  it('reports a missing attachment', async () => {
    await expect(services.attachments.getFile('a_nothere')).rejects.toThrow(/No attachment/)
  })
})
