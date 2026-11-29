// Resets the LOCAL database and photo bucket that `pnpm dev` uses, then fills them from
// fixtures/demo-life.json through the services. Run with `pnpm seed:demo`.
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { getPlatformProxy } from 'wrangler'
import type { Author } from '../src/contracts.ts'
import { createSeededDeps } from '../src/deps.ts'
import type { AppEnv } from '../src/env.ts'
import { createServices } from '../src/services/index.ts'
import { createStore } from '../src/store/index.ts'
import { createPlaceholderPhoto } from './placeholder-photo.ts'

const FIXTURE_PATH = join(import.meta.dirname, '../fixtures/demo-life.json')
const MIGRATIONS_DIR = join(import.meta.dirname, '../migrations')
const SEED = 1
const SEED_START = '2026-11-01T12:00:00.000Z'
const PHOTO_PREFIX = 'attachments/'
const R2_LIST_PAGE_SIZE = 1000
const DEMO_MAX_UPLOAD_BYTES = 20 * 1024 * 1024
const DEMO_UPLOAD_TOKEN_TTL_SECONDS = 900
const TABLES_CHILD_FIRST = [
  'moment_people',
  'moment_moods',
  'moment_tags',
  'attachments',
  'moments',
  'people',
  'places',
  'moods',
  'tags',
]
// The migrations are the one place the starter moods are written down (0001 and later ones).
const STARTER_MOODS_INSERT = /INSERT INTO moods[^;]+;/g

const AUTHORS = {
  robin: { email: 'robin@example.com', source: 'import' },
  sam: { email: 'sam@example.com', source: 'import' },
} as const satisfies Record<string, Author>

interface FixtureMoment {
  title: string
  date: string
  note?: string
  highlight?: boolean
  author: keyof typeof AUTHORS
  place?: string
  people?: string[]
  moods?: string[]
  tags?: string[]
  photos?: { caption: string }[]
}

interface Fixture {
  people: { name: string; description?: string; emoji?: string }[]
  places: { name: string; description?: string; emoji?: string; lat?: number; lng?: number }[]
  /** Moods beyond the starter set, with the details set after the moments create them. */
  moods: { name: string; emoji?: string; valence?: number }[]
  tags: { name: string; emoji?: string }[]
  moments: FixtureMoment[]
}

async function main() {
  const fixture = JSON.parse(await readFile(FIXTURE_PATH, 'utf8')) as Fixture
  // remoteBindings: false keeps DB and PHOTOS on the local state that `wrangler dev` shares.
  const proxy = await getPlatformProxy<AppEnv>({ remoteBindings: false })
  try {
    const { DB, PHOTOS } = proxy.env
    await assertMigrated(DB)
    await resetLocalData({ db: DB, photos: PHOTOS })
    const services = createServices({
      store: createStore(DB),
      runtime: createSeededDeps({ seed: SEED, start: SEED_START }),
      photos: PHOTOS,
      limits: {
        maxUploadBytes: DEMO_MAX_UPLOAD_BYTES,
        uploadTokenTtlSeconds: DEMO_UPLOAD_TOKEN_TTL_SECONDS,
      },
    })
    const photoCount = await insertMoments(services, fixture.moments)
    await describeNames(services, fixture)
    const counts = await Promise.all([
      services.people.list(),
      services.places.list(),
      services.moods.list(),
      services.tags.list(),
    ])
    const [people, places, moods, tags] = counts.map((list) => list.length)
    process.stdout.write(
      `Seeded ${fixture.moments.length} moments, ${people} people, ${places} places, ${moods} moods, ${tags} tags, ${photoCount} photos.\n`,
    )
  } finally {
    await proxy.dispose()
  }
}

async function assertMigrated(db: D1Database) {
  const table = await db
    .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'moments'`)
    .first()
  if (!table) throw new Error('The local database has no tables. Run `pnpm db:migrate` first.')
}

async function starterMoodInserts(): Promise<string[]> {
  const files = (await readdir(MIGRATIONS_DIR)).filter((file) => file.endsWith('.sql')).toSorted()
  const migrations = await Promise.all(
    files.map((file) => readFile(join(MIGRATIONS_DIR, file), 'utf8')),
  )
  const inserts = migrations.flatMap((migration) => migration.match(STARTER_MOODS_INSERT) ?? [])
  if (inserts.length === 0) throw new Error(`No starter moods INSERT found in ${MIGRATIONS_DIR}.`)
  return inserts
}

async function resetLocalData(options: { db: D1Database; photos: R2Bucket }) {
  const starterMoods = await starterMoodInserts()
  await options.db.batch([
    ...TABLES_CHILD_FIRST.map((table) => options.db.prepare(`DELETE FROM ${table}`)),
    ...starterMoods.map((insert) => options.db.prepare(insert)),
  ])
  let cursor: string | undefined
  let truncated = true
  while (truncated) {
    const page = await options.photos.list({
      prefix: PHOTO_PREFIX,
      limit: R2_LIST_PAGE_SIZE,
      cursor,
    })
    await Promise.all(page.objects.map((object) => options.photos.delete(object.key)))
    truncated = page.truncated
    cursor = page.truncated ? page.cursor : undefined
  }
}

type Services = ReturnType<typeof createServices>

async function insertMoments(services: Services, moments: FixtureMoment[]): Promise<number> {
  let photoCount = 0
  for (const fixture of moments) {
    const { moment } = await services.moments.add(
      {
        title: fixture.title,
        date: fixture.date,
        note: fixture.note,
        highlight: fixture.highlight,
        place: fixture.place,
        people: fixture.people,
        moods: fixture.moods,
        tags: fixture.tags,
      },
      AUTHORS[fixture.author],
    )
    for (const photo of fixture.photos ?? []) {
      await addPlaceholderPhoto(services, { momentId: moment.id, caption: photo.caption })
      photoCount += 1
    }
  }
  return photoCount
}

async function addPlaceholderPhoto(
  services: Services,
  options: { momentId: string; caption: string },
) {
  const png = createPlaceholderPhoto({ seed: SEED, caption: options.caption || options.momentId })
  await services.attachments.addImage({
    momentId: options.momentId,
    filename: `${options.momentId}.png`,
    contentType: 'image/png',
    sizeBytes: png.byteLength,
    body: png,
    caption: options.caption,
  })
}

/** Sets descriptions, emoji, coordinates and valences on names the moments created. */
async function describeNames(services: Services, fixture: Fixture) {
  for (const person of fixture.people) await services.people.update(person)
  for (const place of fixture.places) await services.places.update(place)
  for (const mood of fixture.moods) await services.moods.update(mood)
  for (const tag of fixture.tags) {
    if (tag.emoji) await services.tags.update(tag)
  }
}

await main()
