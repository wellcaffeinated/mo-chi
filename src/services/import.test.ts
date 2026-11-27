import { env } from 'cloudflare:workers'
import { zipSync } from 'fflate'
import { beforeEach, describe, expect, it } from 'vitest'
import { createTestServices, resetDatabase, TEST_AUTHOR } from '../../test/services.ts'
import { createSeededRandomBytes } from '../deps.ts'
import { InputError } from '../errors.ts'
import { readZip } from './zip.ts'

const TABLES = [
  'people',
  'places',
  'moods',
  'tags',
  'moments',
  'moment_people',
  'moment_moods',
  'moment_tags',
  'attachments',
] as const
type Table = (typeof TABLES)[number]
const LIMIT = { maxFileBytes: 20 * 1024 * 1024 }

async function resetBucket() {
  const { objects } = await env.PHOTOS.list()
  await env.PHOTOS.delete(objects.map((object) => object.key))
}

async function sha256(bytes: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function rowsOf(table: Table) {
  const { results } = await env.DB.prepare(`SELECT * FROM ${table} ORDER BY 1, 2`).all()
  return results
}

async function snapshotTables() {
  const rows = await Promise.all(TABLES.map(rowsOf))
  return Object.fromEntries(TABLES.map((table, index) => [table, rows[index]]))
}

async function snapshotBucket() {
  const { objects } = await env.PHOTOS.list()
  const entries = await Promise.all(
    objects.map(async ({ key }) => {
      const object = await env.PHOTOS.get(key)
      if (!object) throw new Error(`${key} vanished`)
      const hash = await sha256(await object.arrayBuffer())
      return [key, { hash, contentType: object.httpMetadata?.contentType }] as const
    }),
  )
  return Object.fromEntries(entries)
}

async function exportBytes(): Promise<Uint8Array> {
  const archive = await createTestServices({ seed: 2 }).exporter.createArchive()
  return new Uint8Array(await new Response(archive.body).arrayBuffer())
}

function photoBytes(seed: number, length: number): Uint8Array {
  return createSeededRandomBytes(seed)(length)
}

/** A few moments that try to break the format: see each note and name below. */
async function seedAwkwardLife() {
  const services = createTestServices()
  const jasper = { email: 'jasper@example.com', source: 'mcp' } as const
  const web = { email: 'sarah@example.com', source: 'web' } as const

  const maya = await services.moments.add(
    {
      title: 'Met Maya at the climbing gym',
      date: '2019-03-14',
      moods: ['excited', 'nervous'],
      highlight: true,
      note: 'Maya talked me into it.\n---\ntitle: not really\n---\nAfter the rule.\n\n# A heading\n- [ ] a list',
      people: ['Maya', 'Zoë Müller', 'O’Brien, "Bo" [the 2nd]'],
      place: 'Joe Rockheads',
      tags: ['climbing', 'true', 'null: yes'],
    },
    jasper,
  )
  await services.moments.add(
    { title: '.inf', date: '2020', note: '', place: '東京', moods: ['sad'] },
    web,
  )
  await services.moments.add(
    { title: 'a: b #c "d" \\ e', date: '2020-05', note: '\n\nstarts and ends with blanks\n\n' },
    web,
  )
  const second = await services.moments.add(
    { title: 'Lunch', date: '2021-06-01', people: ['Maya'], note: 'crlf\r\nnote\r\n' },
    TEST_AUTHOR,
  )
  await services.moments.add({ title: 'Lunch', date: '2021-06-01' }, TEST_AUTHOR)

  await services.people.update({
    name: 'Maya',
    description: 'friend from the climbing gym: "purple" route #1\nsecond line',
    emoji: '🧗',
  })
  await services.places.update({
    name: '東京',
    description: 'Trip 日本',
    lat: 35.6762,
    lng: 139.6503,
  })
  await services.places.update({ name: 'Joe Rockheads', lat: 43.7001, lng: -79.34 })
  await services.moods.update({ name: 'excited', valence: 4, emoji: '🤩' })
  await services.moods.update({ name: 'sad', valence: -3 })
  await services.tags.update({ name: 'climbing', emoji: '🧗' })

  for (const [momentId, seed, caption, contentType] of [
    [maya.moment.id, 10, 'First time on the purple route', 'image/jpeg'],
    [maya.moment.id, 11, 'Chalk: "everywhere" #fun', 'image/png'],
    [second.moment.id, 12, '', 'image/webp'],
  ] as const) {
    const bytes = photoBytes(seed, 5000 + seed)
    await services.attachments.addImage({
      momentId,
      filename: `photo ${seed}.${contentType.split('/')[1]}`,
      contentType,
      sizeBytes: bytes.byteLength,
      body: bytes,
      caption,
    })
  }
}

beforeEach(async () => {
  await resetDatabase()
  await resetBucket()
})

describe('import', () => {
  it('reproduces every row and every photo of an export (lossless round trip)', async () => {
    await seedAwkwardLife()
    const tablesBefore = await snapshotTables()
    const bucketBefore = await snapshotBucket()
    expect(tablesBefore.moments).toHaveLength(5)
    expect(tablesBefore.attachments).toHaveLength(3)
    expect(Object.keys(bucketBefore)).toHaveLength(3)
    const archive = await exportBytes()

    await resetDatabase()
    await resetBucket()
    const summary = await createTestServices({ seed: 3 }).importer.importArchive(archive)

    expect(summary).toEqual({
      moments: 5,
      people: 3,
      places: 2,
      moods: 3,
      tags: 3,
      photos: 3,
    })
    expect(await snapshotTables()).toEqual(tablesBefore)
    expect(await snapshotBucket()).toEqual(bucketBefore)
  })

  it('imports an export of an export identically', async () => {
    await seedAwkwardLife()
    const first = await exportBytes()
    await resetDatabase()
    await resetBucket()
    await createTestServices({ seed: 3 }).importer.importArchive(first)
    const tables = await snapshotTables()
    const bucket = await snapshotBucket()

    const second = await exportBytes()
    await resetDatabase()
    await resetBucket()
    await createTestServices({ seed: 4 }).importer.importArchive(second)

    expect(await snapshotTables()).toEqual(tables)
    expect(await snapshotBucket()).toEqual(bucket)
  })

  it('keeps names that no moment uses, and works on an empty export', async () => {
    const services = createTestServices()
    await services.moments.add(
      { title: 'Lone', date: '2020', people: ['Nobody'], moods: ['odd'], tags: ['t'] },
      TEST_AUTHOR,
    )
    await env.DB.prepare('DELETE FROM moments').run()
    const before = await snapshotTables()
    expect(before.people).toHaveLength(1)
    expect(before.moods).toHaveLength(1)
    expect(before.tags).toHaveLength(1)
    const archive = await exportBytes()
    await resetDatabase()
    await createTestServices({ seed: 3 }).importer.importArchive(archive)
    expect(await snapshotTables()).toEqual(before)
  })

  it('refuses when the database already has moments, and changes nothing', async () => {
    await seedAwkwardLife()
    const archive = await exportBytes()
    const before = await snapshotTables()
    const bucketBefore = await snapshotBucket()
    await expect(createTestServices({ seed: 3 }).importer.importArchive(archive)).rejects.toThrow(
      /only works on an empty mo-chi, and this one already has 5 moments, 3 people, 2 places and 3 tags/,
    )
    expect(await snapshotTables()).toEqual(before)
    expect(await snapshotBucket()).toEqual(bucketBefore)
  })

  it('refuses when the database has only tags', async () => {
    const services = createTestServices()
    await services.moments.add({ title: 'x', date: '2020', tags: ['t'] }, TEST_AUTHOR)
    const archive = await exportBytes()
    await env.DB.prepare('DELETE FROM moments').run()
    await expect(createTestServices({ seed: 3 }).importer.importArchive(archive)).rejects.toThrow(
      /0 moments, 0 people, 0 places and 1 tags/,
    )
  })

  it('replaces the starter moods of a new database with the exported moods', async () => {
    await seedAwkwardLife()
    const before = await snapshotTables()
    const archive = await exportBytes()
    await resetDatabase()
    await resetBucket()
    await env.DB.prepare(
      `INSERT INTO moods (id, name, slug, emoji, valence, created_at)
       VALUES ('f_happyaaa', 'happy', 'happy', '😊', 4, '2026-11-27T00:00:00.000Z')`,
    ).run()
    await createTestServices({ seed: 3 }).importer.importArchive(archive)
    expect((await snapshotTables()).moods).toEqual(before.moods)
  })

  it('refuses a file that is not an export, with a message', async () => {
    const importer = createTestServices().importer
    await expect(importer.importArchive(new Uint8Array(0))).rejects.toThrow(InputError)
    await expect(
      importer.importArchive(zipSync({ 'hello.txt': new Uint8Array(3) })),
    ).rejects.toThrow(/no tags\.yaml/)
  })

  describe('with a damaged export', () => {
    async function damagedImport(change: (files: Record<string, Uint8Array>) => void) {
      await seedAwkwardLife()
      const files = Object.fromEntries(readZip(await exportBytes(), LIMIT))
      change(files)
      await resetDatabase()
      await resetBucket()
      return createTestServices({ seed: 3 }).importer.importArchive(zipSync(files))
    }

    const find = (files: Record<string, Uint8Array>, part: string) => {
      const path = Object.keys(files).find((candidate) => candidate.includes(part))
      if (!path) throw new Error(`no file with ${part}`)
      return path
    }

    async function expectNothingWritten() {
      expect((await snapshotTables()).moments).toEqual([])
      expect(await snapshotBucket()).toEqual({})
    }

    it('names a missing photo file and writes nothing', async () => {
      await expect(
        damagedImport((files) => {
          delete files[find(files, '/photos/')]
        }),
      ).rejects.toThrow(/moments\/.*which is not in the zip/)
      await expectNothingWritten()
    })

    it('names a person missing from people.yaml', async () => {
      await expect(
        damagedImport((files) => {
          files[find(files, 'people.yaml')] = new TextEncoder().encode('people: []\n')
        }),
      ).rejects.toThrow(/the person "Maya", which is not in people\.yaml/)
      await expectNothingWritten()
    })

    it('names a tag missing from tags.yaml', async () => {
      await expect(
        damagedImport((files) => {
          const path = find(files, 'tags.yaml')
          files[path] = new TextEncoder().encode('tags: []\n')
        }),
      ).rejects.toThrow(/not in tags\.yaml/)
      await expectNothingWritten()
    })

    it('refuses a newer format version', async () => {
      await expect(
        damagedImport((files) => {
          const path = find(files, 'README.md')
          const text = new TextDecoder().decode(files[path]).replace('version: 1', 'version: 2')
          files[path] = new TextEncoder().encode(text)
        }),
      ).rejects.toThrow(/format version 2/)
    })

    it('names the file with broken front matter', async () => {
      await expect(
        damagedImport((files) => {
          files[find(files, '2019-03-14')] = new TextEncoder().encode('no front matter')
        }),
      ).rejects.toThrow(/2019-03-14.*front matter/)
    })
  })
})
