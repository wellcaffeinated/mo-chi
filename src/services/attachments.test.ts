// biome-ignore-all lint/style/useNamingConvention: SQL column names are snake_case
import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  createTestServices,
  resetDatabase,
  TEST_AUTHOR,
  TEST_UPLOAD_TOKEN_TTL_SECONDS,
} from '../../test/services.ts'
import { NotFoundError } from '../errors.ts'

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

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000

function uploadInput(
  overrides: Partial<Parameters<typeof services.attachments.createUpload>[0]> = {},
) {
  return {
    momentId,
    filename: 'cat.png',
    contentType: 'image/png',
    sizeBytes: PHOTO.byteLength,
    ...overrides,
  }
}

function completion(token: string, overrides: { contentType?: string; sizeBytes?: number } = {}) {
  return {
    token,
    contentType: 'image/png',
    sizeBytes: PHOTO.byteLength,
    body: PHOTO,
    ...overrides,
  }
}

async function pendingRows() {
  const { results } = await env.DB.prepare(
    `SELECT * FROM attachments WHERE status = 'pending'`,
  ).all<{
    id: string
    upload_token_hash: string | null
  }>()
  return results
}

describe('createUpload', () => {
  it('stores a pending row with only the SHA-256 of the token, and no file yet', async () => {
    const ticket = await services.attachments.createUpload(uploadInput())
    const [row] = await pendingRows()
    expect(row?.id).toBe(ticket.attachmentId)
    expect(row?.upload_token_hash).toMatch(/^[0-9a-f]{64}$/)
    expect(ticket.token).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(JSON.stringify(row)).not.toContain(ticket.token)
    expect(await env.PHOTOS.head(`attachments/${ticket.attachmentId}`)).toBeNull()
  })

  it('expires the token after the configured time', async () => {
    const { expiresAt } = await services.attachments.createUpload(uploadInput())
    const lifetimeMs = Date.parse(expiresAt) - Date.parse('2026-11-28T12:00:00.000Z')
    expect(lifetimeMs / 1000).toBeGreaterThanOrEqual(TEST_UPLOAD_TOKEN_TTL_SECONDS)
    expect(lifetimeMs / 1000).toBeLessThan(TEST_UPLOAD_TOKEN_TTL_SECONDS + 60)
  })

  it('does not show the photo until the upload completes', async () => {
    await services.attachments.createUpload(uploadInput())
    expect((await services.moments.get(momentId)).photos).toHaveLength(0)
  })

  it('applies the same checks as addImage and leaves no row behind', async () => {
    await expect(
      services.attachments.createUpload(uploadInput({ contentType: 'image/heic' })),
    ).rejects.toThrow(/Convert the photo to JPEG/)
    await expect(
      services.attachments.createUpload(uploadInput({ sizeBytes: 20 * 1024 * 1024 + 1 })),
    ).rejects.toThrow(/20 MB limit/)
    await expect(
      services.attachments.createUpload(uploadInput({ momentId: 'm_nothere' })),
    ).rejects.toThrow(/No moment/)
    expect(await pendingRows()).toHaveLength(0)
  })
})

describe('completeUpload', () => {
  it('stores the file, makes the photo ready and burns the token', async () => {
    const { token } = await services.attachments.createUpload(uploadInput({ caption: 'Cat' }))
    const attachment = await services.attachments.completeUpload(completion(token))
    expect(attachment).toMatchObject({
      filename: 'cat.png',
      caption: 'Cat',
      contentType: 'image/png',
    })
    expect((await services.moments.get(momentId)).photos.map((photo) => photo.id)).toEqual([
      attachment.id,
    ])
    const object = await env.PHOTOS.get(attachment.r2Key)
    expect(new Uint8Array((await object?.arrayBuffer()) ?? new ArrayBuffer(0))).toEqual(PHOTO)
    const row = await env.DB.prepare('SELECT upload_token_hash FROM attachments WHERE id = ?')
      .bind(attachment.id)
      .first<{ upload_token_hash: string | null }>()
    expect(row?.upload_token_hash).toBeNull()
  })

  it('refuses a token that was already used', async () => {
    const { token } = await services.attachments.createUpload(uploadInput())
    await services.attachments.completeUpload(completion(token))
    await expect(services.attachments.completeUpload(completion(token))).rejects.toThrow(
      /unknown, expired or already used/,
    )
  })

  it('refuses an unknown token', async () => {
    await expect(services.attachments.completeUpload(completion('nonsense'))).rejects.toThrow(
      /unknown, expired or already used/,
    )
  })

  it('refuses a different content type or length and writes nothing', async () => {
    const { token, attachmentId } = await services.attachments.createUpload(uploadInput())
    await expect(
      services.attachments.completeUpload(completion(token, { contentType: 'image/jpeg' })),
    ).rejects.toThrow(/Content-Type must be image\/png/)
    await expect(
      services.attachments.completeUpload(completion(token, { sizeBytes: PHOTO.byteLength + 1 })),
    ).rejects.toThrow(/Content-Length must be 4 bytes/)
    expect(await env.PHOTOS.head(`attachments/${attachmentId}`)).toBeNull()
    expect(await pendingRows()).toHaveLength(1)
  })

  it('refuses an expired token', async () => {
    let now = Date.parse('2026-11-28T12:00:00.000Z')
    const clock = { now: () => new Date(now).toISOString() }
    const timed = createTestServices({ clock })
    const { token } = await timed.attachments.createUpload(uploadInput())
    now += (TEST_UPLOAD_TOKEN_TTL_SECONDS + 1) * 1000
    await expect(timed.attachments.completeUpload(completion(token))).rejects.toThrow(
      /unknown, expired or already used/,
    )
  })
})

describe('remove', () => {
  it('deletes the file and the row, and leaves the moment its other photos', async () => {
    const gone = await services.attachments.addImage(photoInput())
    const kept = await services.attachments.addImage(photoInput({ filename: 'dog.png' }))

    await services.attachments.remove(gone.id)

    expect(await env.PHOTOS.head(gone.r2Key)).toBeNull()
    expect(await env.PHOTOS.head(kept.r2Key)).not.toBeNull()
    const photos = (await services.moments.get(momentId)).photos
    expect(photos.map((photo) => photo.id)).toEqual([kept.id])
  })

  it('does not know an id twice, or a made-up one', async () => {
    const photo = await services.attachments.addImage(photoInput())
    await services.attachments.remove(photo.id)
    await expect(services.attachments.remove(photo.id)).rejects.toBeInstanceOf(NotFoundError)
    await expect(services.attachments.remove('a_nothere')).rejects.toBeInstanceOf(NotFoundError)
  })

  it('leaves a pending upload alone', async () => {
    const ticket = await services.attachments.createUpload(uploadInput())
    await expect(services.attachments.remove(ticket.attachmentId)).rejects.toBeInstanceOf(
      NotFoundError,
    )
    expect(await pendingRows()).toHaveLength(1)
  })
})

describe('deleteStalePending', () => {
  it('deletes pending rows a day old, with their files, and keeps the rest', async () => {
    let now = Date.parse('2026-11-28T12:00:00.000Z')
    const clock = { now: () => new Date(now).toISOString() }
    const timed = createTestServices({ clock })
    const stale = await timed.attachments.createUpload(uploadInput())
    await env.PHOTOS.put(`attachments/${stale.attachmentId}`, PHOTO)
    const ready = await timed.attachments.addImage(photoInput())
    now += MILLISECONDS_PER_DAY - 1000
    const recent = await timed.attachments.createUpload(uploadInput({ filename: 'new.png' }))
    now += 2000

    expect(await timed.attachments.deleteStalePending()).toBe(1)

    const remaining = (await pendingRows()).map((row) => row.id)
    expect(remaining).toEqual([recent.attachmentId])
    expect(await env.PHOTOS.head(`attachments/${stale.attachmentId}`)).toBeNull()
    expect(await env.PHOTOS.head(ready.r2Key)).not.toBeNull()
    expect((await timed.moments.get(momentId)).photos).toHaveLength(1)
  })
})
