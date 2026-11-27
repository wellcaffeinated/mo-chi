import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  createTestServices,
  resetDatabase,
  TEST_AUTHOR,
  TEST_MAX_UPLOAD_BYTES,
  TEST_START,
  TEST_UPLOAD_TOKEN_TTL_SECONDS,
} from '../test/services.ts'
import { type App, createApp } from './app.ts'
import type { Authenticate } from './auth.ts'
import { createSeededDeps } from './deps.ts'
import { silentLogger } from './log.ts'

const ORIGIN = 'https://example.test'
const PHOTO = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const MILLISECONDS_PER_SECOND = 1000

const signedIn: Authenticate = async () => ({ email: 'sarah@example.com' })
const signedOut: Authenticate = async () => null

// The app and the helper that issues tokens share the database but not the runtime, so the
// token is bearer-only: the app can only learn it from its hash.
function createTestApp(authenticate: Authenticate): App {
  return createApp({
    db: env.DB,
    photos: env.PHOTOS,
    authenticate,
    runtime: createSeededDeps({ seed: 2, start: TEST_START }),
    logger: silentLogger,
    config: {
      publicUrl: ORIGIN,
      maxUploadBytes: TEST_MAX_UPLOAD_BYTES,
      uploadTokenTtlSeconds: TEST_UPLOAD_TOKEN_TTL_SECONDS,
    },
  })
}

let momentId: string
let app: App

let issuedCount = 0

// Each token gets its own seed, so the attachment ids differ between tokens.
async function issueToken(options: { issuedAt?: string } = {}) {
  const issuedAt = options.issuedAt ?? TEST_START
  issuedCount += 1
  const services = createTestServices({ seed: 100 + issuedCount, clock: { now: () => issuedAt } })
  return await services.attachments.createUpload({
    momentId,
    filename: 'pic.png',
    contentType: 'image/png',
    sizeBytes: PHOTO.byteLength,
    caption: 'Sunny',
  })
}

function put(token: string, options: { contentType?: string; body?: Uint8Array } = {}) {
  const body = options.body ?? PHOTO
  return app.fetch(
    new Request(`${ORIGIN}/u/${token}`, {
      method: 'PUT',
      headers: {
        'content-type': options.contentType ?? 'image/png',
        'content-length': String(body.byteLength),
      },
      body,
    }),
  )
}

async function expectRejected(response: Response, status: number, reason: RegExp) {
  expect(response.status).toBe(status)
  expect(await response.json()).toMatchObject({ error: expect.stringMatching(reason) })
  const { results } = await env.DB.prepare(`SELECT status FROM attachments`).all<{
    status: string
  }>()
  expect(results.every((row) => row.status === 'pending')).toBe(true)
}

beforeEach(async () => {
  await resetDatabase()
  const { moment } = await createTestServices().moments.add(
    { title: 'Picnic', date: '2024-05-01' },
    TEST_AUTHOR,
  )
  momentId = moment.id
  app = createTestApp(signedOut)
})

describe('PUT /u/<token>', () => {
  it('completes the attachment: 201, shown on the moment, served from the api', async () => {
    const { token, attachmentId } = await issueToken()
    const response = await put(token)
    expect(response.status).toBe(201)
    expect(await response.text()).toBe(`Uploaded pic.png as ${attachmentId}.`)

    const signedInApp = createTestApp(signedIn)
    const moment = await signedInApp.fetch(new Request(`${ORIGIN}/api/moments/${momentId}`))
    const view = (await moment.json()) as { photos: { id: string; caption: string }[] }
    expect(view.photos).toEqual([expect.objectContaining({ id: attachmentId, caption: 'Sunny' })])

    const served = await signedInApp.fetch(new Request(`${ORIGIN}/api/attachments/${attachmentId}`))
    expect(served.headers.get('content-type')).toBe('image/png')
    expect(new Uint8Array(await served.arrayBuffer())).toEqual(PHOTO)
  })

  it('answers 404 for an unknown token', async () => {
    await expectRejected(await put('nonsense'), 404, /unknown, expired or already used/)
  })

  it('answers 404 for a token that was already used', async () => {
    const { token } = await issueToken()
    expect((await put(token)).status).toBe(201)
    const again = await put(token)
    expect(again.status).toBe(404)
    expect(await again.json()).toMatchObject({ error: expect.stringMatching(/already used/) })
  })

  it('answers 404 for an expired token', async () => {
    const issuedAt = new Date(
      Date.parse(TEST_START) - (TEST_UPLOAD_TOKEN_TTL_SECONDS + 1) * MILLISECONDS_PER_SECOND,
    ).toISOString()
    const { token } = await issueToken({ issuedAt })
    await expectRejected(await put(token), 404, /expired/)
  })

  it('answers 400 for another content type, and the token still works afterwards', async () => {
    const { token } = await issueToken()
    await expectRejected(await put(token, { contentType: 'image/jpeg' }), 400, /Content-Type/)
    expect((await put(token)).status).toBe(201)
  })

  it('answers 400 when the length differs from the declared size', async () => {
    const { token } = await issueToken()
    const longer = new Uint8Array([...PHOTO, 0])
    await expectRejected(await put(token, { body: longer }), 400, /Content-Length must be 8/)
  })

  it('answers 400 for a file far over the size limit', async () => {
    const { token } = await issueToken()
    const huge = new Uint8Array(TEST_MAX_UPLOAD_BYTES + 1)
    await expectRejected(await put(token, { body: huge }), 400, /Content-Length must be 8/)
  })

  it('answers 400 when there is no body, but 404 for an unknown token', async () => {
    const { token } = await issueToken()
    const empty = await app.fetch(new Request(`${ORIGIN}/u/${token}`, { method: 'PUT' }))
    expect(empty.status).toBe(400)
    const unknown = await app.fetch(new Request(`${ORIGIN}/u/nonsense`, { method: 'PUT' }))
    expect(unknown.status).toBe(404)
  })
})

describe('identity', () => {
  it('serves /u/* without an identity', async () => {
    const { token } = await issueToken()
    expect((await put(token)).status).toBe(201)
  })

  it('still answers 401 for everything else without an identity', async () => {
    for (const path of ['/api/me', '/api/moments', '/healthz', '/mcp']) {
      const response = await app.fetch(new Request(`${ORIGIN}${path}`))
      expect(response.status, path).toBe(401)
    }
    const attachment = await app.fetch(new Request(`${ORIGIN}/api/attachments/a_whatever`))
    expect(attachment.status).toBe(401)
  })

  it('does not open other methods on /u/*', async () => {
    const response = await app.fetch(new Request(`${ORIGIN}/u/sometoken`))
    expect(response.status).toBe(401)
  })
})

describe('deleteStaleUploads', () => {
  it('removes pending uploads older than a day', async () => {
    const longAgo = new Date(Date.parse(TEST_START) - 2 * 24 * 60 * 60 * 1000).toISOString()
    await issueToken({ issuedAt: longAgo })
    await issueToken()
    expect(await app.deleteStaleUploads()).toBe(1)
  })
})
