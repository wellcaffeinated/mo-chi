// Test helper: services over the test file's own local D1, with deterministic deps.
import { env } from 'cloudflare:workers'
import { createSeededDeps } from '../src/deps.ts'
import { createServices } from '../src/services/index.ts'
import type { Author } from '../src/services/moments.ts'
import { createStore } from '../src/store/index.ts'

export const TEST_AUTHOR: Author = { email: 'sarah@example.com', source: 'mcp' }

const TEST_MAX_UPLOAD_BYTES = 20 * 1024 * 1024

const TABLES_CHILD_FIRST = ['moment_tags', 'attachments', 'moments', 'tags']

export async function resetDatabase() {
  await env.DB.batch(TABLES_CHILD_FIRST.map((table) => env.DB.prepare(`DELETE FROM ${table}`)))
}

export function createTestServices(seed = 1) {
  const runtime = createSeededDeps({ seed, start: '2026-11-28T12:00:00.000Z' })
  return createServices({
    store: createStore(env.DB),
    runtime,
    photos: env.PHOTOS,
    limits: { maxUploadBytes: TEST_MAX_UPLOAD_BYTES },
  })
}
