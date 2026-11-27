import { exports } from 'cloudflare:workers'
import { beforeEach, describe, expect, it } from 'vitest'
import { createTestServices, resetDatabase, TEST_AUTHOR } from '../../test/services.ts'

const ORIGIN = 'https://example.test'

beforeEach(async () => {
  await resetDatabase()
  await createTestServices().moments.add(
    { title: 'Picnic', date: '2024-05-01', people: ['Maya'] },
    TEST_AUTHOR,
  )
})

describe('export and import api', () => {
  it('downloads a zip', async () => {
    const response = await exports.default.fetch(`${ORIGIN}/api/export`)
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('application/zip')
    expect(response.headers.get('content-disposition')).toMatch(
      /^attachment; filename="mo-chi-export-\d{4}-\d{2}-\d{2}\.zip"$/,
    )
    const bytes = new Uint8Array(await response.arrayBuffer())
    expect(new TextDecoder().decode(bytes.slice(0, 2))).toBe('PK')
  })

  it('refuses an import into a database that has moments', async () => {
    const archive = await (await exports.default.fetch(`${ORIGIN}/api/export`)).arrayBuffer()
    const response = await exports.default.fetch(`${ORIGIN}/api/import`, {
      method: 'POST',
      body: archive,
    })
    expect(response.status).toBe(400)
    expect(((await response.json()) as { error: string }).error).toMatch(
      /only works on an empty mo-chi, and this one already has 1 moments, 1 people, 0 places and 0 tags/,
    )
  })

  it('imports into an empty database and reports the counts', async () => {
    const archive = await (await exports.default.fetch(`${ORIGIN}/api/export`)).arrayBuffer()
    await resetDatabase()
    const response = await exports.default.fetch(`${ORIGIN}/api/import`, {
      method: 'POST',
      body: archive,
    })
    expect(response.status).toBe(201)
    expect(await response.json()).toEqual({
      moments: 1,
      people: 1,
      places: 0,
      moods: 0,
      tags: 0,
      photos: 0,
    })
    const moments = await exports.default.fetch(`${ORIGIN}/api/moments`)
    expect(((await moments.json()) as { total: number }).total).toBe(1)
  })

  it('answers 400 for a body that is not a zip', async () => {
    await resetDatabase()
    const response = await exports.default.fetch(`${ORIGIN}/api/import`, {
      method: 'POST',
      body: 'hello',
    })
    expect(response.status).toBe(400)
  })
})
