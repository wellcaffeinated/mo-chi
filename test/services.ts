// Test helper: services over the test file's own local D1, with deterministic deps.
import { env } from 'cloudflare:workers'
import type { Author } from '../src/contracts.ts'
import { type Clock, createSeededDeps } from '../src/deps.ts'
import { createServices } from '../src/services/index.ts'
import { createStore } from '../src/store/index.ts'

export const TEST_AUTHOR: Author = { email: 'sarah@example.com', source: 'mcp' }

export const TEST_MAX_UPLOAD_BYTES = 20 * 1024 * 1024
export const TEST_UPLOAD_TOKEN_TTL_SECONDS = 900

/** The test clock's first instant; ids and times are the same in every test. */
export const TEST_START = '2026-11-28T12:00:00.000Z'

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

/** Empties the tables and the photo bucket: seeded ids repeat, so old files would linger. */
export async function resetDatabase() {
  await env.DB.batch(TABLES_CHILD_FIRST.map((table) => env.DB.prepare(`DELETE FROM ${table}`)))
  const { objects } = await env.PHOTOS.list({ prefix: 'attachments/' })
  await env.PHOTOS.delete(objects.map((object) => object.key))
}

export interface TestServicesOptions {
  seed?: number
  /** Replaces the stepping clock, to test expiry. */
  clock?: Clock
}

export function createTestServices(options: TestServicesOptions = {}) {
  const runtime = createSeededDeps({ seed: options.seed ?? 1, start: TEST_START })
  return createServices({
    store: createStore(env.DB),
    runtime: { ...runtime, clock: options.clock ?? runtime.clock },
    photos: env.PHOTOS,
    limits: {
      maxUploadBytes: TEST_MAX_UPLOAD_BYTES,
      uploadTokenTtlSeconds: TEST_UPLOAD_TOKEN_TTL_SECONDS,
    },
  })
}
