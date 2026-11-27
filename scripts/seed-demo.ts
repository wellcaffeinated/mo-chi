// Resets the LOCAL database and photo bucket that `pnpm dev` uses, then fills them from
// fixtures/demo-life.json through the services. Run with `pnpm seed:demo`.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { getPlatformProxy } from 'wrangler'
import type { Author } from '../src/contracts.ts'
import { createSeededDeps } from '../src/deps.ts'
import type { AppEnv } from '../src/env.ts'
import { createServices } from '../src/services/index.ts'
import { createStore } from '../src/store/index.ts'
import { createPlaceholderPhoto } from './placeholder-photo.ts'

const FIXTURE_PATH = join(import.meta.dirname, '../fixtures/demo-life.json')
const SEED = 1
const SEED_START = '2026-11-01T12:00:00.000Z'
const PHOTO_PREFIX = 'attachments/'
const R2_LIST_PAGE_SIZE = 1000
const DEMO_MAX_UPLOAD_BYTES = 20 * 1024 * 1024
const DEMO_UPLOAD_TOKEN_TTL_SECONDS = 900
const TABLES_CHILD_FIRST = ['moment_tags', 'attachments', 'moments', 'tags']

const AUTHORS = {
  robin: { email: 'robin@example.com', source: 'import' },
  sam: { email: 'sam@example.com', source: 'import' },
} as const satisfies Record<string, Author>

interface FixtureTag {
  kind: 'person' | 'place' | 'theme'
  name: string
  description?: string
  emoji?: string
  lat?: number
  lng?: number
}

interface FixtureMoment {
  title: string
  date: string
  // biome-ignore lint/style/useNamingConvention: mirrors the key in demo-life.json
  ends_on?: string
  note?: string
  mood?: number
  highlight?: boolean
  author: keyof typeof AUTHORS
  people?: string[]
  places?: string[]
  themes?: string[]
  photos?: { caption: string }[]
}

interface Fixture {
  tags: FixtureTag[]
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
    await describeTags(services, fixture.tags)
    process.stdout.write(
      `Seeded ${fixture.moments.length} moments, ${fixture.tags.length} tags, ${photoCount} photos.\n`,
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

async function resetLocalData(options: { db: D1Database; photos: R2Bucket }) {
  await options.db.batch(
    TABLES_CHILD_FIRST.map((table) => options.db.prepare(`DELETE FROM ${table}`)),
  )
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
        endsOn: fixture.ends_on,
        note: fixture.note,
        mood: fixture.mood,
        highlight: fixture.highlight,
        people: fixture.people,
        places: fixture.places,
        themes: fixture.themes,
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

async function describeTags(services: Services, tags: FixtureTag[]) {
  for (const tag of tags) {
    await services.tags.update({
      kind: tag.kind,
      name: tag.name,
      description: tag.description,
      emoji: tag.emoji,
      lat: tag.lat,
      lng: tag.lng,
    })
  }
}

await main()
