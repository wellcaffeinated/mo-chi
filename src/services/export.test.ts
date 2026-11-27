import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, it } from 'vitest'
import { createTestServices, resetDatabase, TEST_AUTHOR } from '../../test/services.ts'
import { readZip } from './zip.ts'

const LIMIT = { maxFileBytes: 1024 * 1024 }
const ROOT = 'mo-chi-export-2026-11-28'
const JPEG_BYTES = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4])

async function exportFiles() {
  const archive = await createTestServices({ seed: 2 }).exporter.createArchive()
  const bytes = new Uint8Array(await new Response(archive.body).arrayBuffer())
  return { filename: archive.filename, files: readZip(bytes, LIMIT) }
}

function textOf(files: Map<string, Uint8Array>, path: string): string {
  return new TextDecoder().decode(files.get(path))
}

beforeEach(async () => {
  await resetDatabase()
})

describe('export', () => {
  it('lays out README, the names files, moments and photos as plan section 9 says', async () => {
    const services = createTestServices()
    const { moment } = await services.moments.add(
      {
        title: 'Met Maya at the climbing gym',
        date: '2019-03-14',
        people: ['Maya'],
        place: 'Gym',
        moods: ['excited'],
        tags: ['climbing'],
      },
      TEST_AUTHOR,
    )
    const photo = await services.attachments.addImage({
      momentId: moment.id,
      filename: 'purple.jpg',
      contentType: 'image/jpeg',
      sizeBytes: JPEG_BYTES.byteLength,
      body: JPEG_BYTES,
      caption: 'First time',
    })

    const { filename, files } = await exportFiles()

    expect(filename).toBe(`${ROOT}.zip`)
    expect([...files.keys()].sort()).toEqual([
      `${ROOT}/README.md`,
      `${ROOT}/moments/2019-03-14-met-maya-at-the-climbing-gym.md`,
      `${ROOT}/moods.yaml`,
      `${ROOT}/people.yaml`,
      `${ROOT}/photos/${photo.id}.jpg`,
      `${ROOT}/places.yaml`,
      `${ROOT}/tags.yaml`,
    ])
    expect(textOf(files, `${ROOT}/README.md`)).toContain('Format version: 1')
    expect(files.get(`${ROOT}/photos/${photo.id}.jpg`)).toEqual(JPEG_BYTES)
    const markdown = textOf(files, `${ROOT}/moments/2019-03-14-met-maya-at-the-climbing-gym.md`)
    expect(markdown).toContain(`  - file: ../photos/${photo.id}.jpg`)
    expect(markdown).toContain('place: Gym\npeople: [Maya]\nmoods: [excited]\ntags: [climbing]')
    expect(textOf(files, `${ROOT}/people.yaml`)).toContain('name: Maya')
  })

  it('gives moments on the same day with the same title different file names', async () => {
    const services = createTestServices()
    const first = await services.moments.add({ title: 'Lunch', date: '2024-05-01' }, TEST_AUTHOR)
    const second = await services.moments.add({ title: 'Lunch', date: '2024-05-01' }, TEST_AUTHOR)
    const { files } = await exportFiles()
    const paths = [...files.keys()].filter((path) => path.includes('/moments/'))
    expect(paths).toHaveLength(2)
    expect(new Set(paths).size).toBe(2)
    expect(paths.some((path) => path.endsWith('2024-05-01-lunch.md'))).toBe(true)
    expect(
      paths.some((path) => path.includes(first.moment.id) || path.includes(second.moment.id)),
    ).toBe(true)
  })

  it('names a moment whose title has no letters "moment" and keeps long titles short', async () => {
    const services = createTestServices()
    await services.moments.add({ title: '🍡🍡', date: '2024-05' }, TEST_AUTHOR)
    await services.moments.add({ title: 'x'.repeat(200), date: '2024' }, TEST_AUTHOR)
    const { files } = await exportFiles()
    const names = [...files.keys()]
      .filter((path) => path.includes('/moments/'))
      .map((path) => path.split('/').pop())
    expect(names).toContain('2024-05-moment.md')
    expect(names).toContain(`2024-${'x'.repeat(60)}.md`)
  })

  it('leaves out photos that are still pending', async () => {
    const services = createTestServices()
    const { moment } = await services.moments.add(
      { title: 'Picnic', date: '2024-05-01' },
      TEST_AUTHOR,
    )
    await env.DB.prepare(
      `INSERT INTO attachments (id, moment_id, kind, content_type, size_bytes, filename, position,
         r2_key, status, upload_token_hash, upload_expires_at, created_at)
       VALUES ('a_pending1', ?, 'image', 'image/png', 3, 'p.png', 0, 'attachments/a_pending1',
         'pending', 'abc', '2026-11-28T13:00:00Z', '2026-11-28T12:00:00Z')`,
    )
      .bind(moment.id)
      .run()
    const { files } = await exportFiles()
    expect([...files.keys()].some((path) => path.includes('a_pending1'))).toBe(false)
    expect(textOf(files, `${ROOT}/README.md`)).toContain('0 photos')
  })

  it('exports an empty database as a valid archive', async () => {
    const { files } = await exportFiles()
    expect([...files.keys()].sort()).toEqual(
      ['README.md', 'moods.yaml', 'people.yaml', 'places.yaml', 'tags.yaml'].map(
        (file) => `${ROOT}/${file}`,
      ),
    )
    expect(textOf(files, `${ROOT}/tags.yaml`)).toBe('tags: []\n')
  })
})
