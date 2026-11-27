import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, it } from 'vitest'
import { resetDatabase } from '../../test/services.ts'
import { bulkInsertStatements } from './bulk.ts'

beforeEach(resetDatabase)

describe('bulkInsertStatements', () => {
  it('inserts many rows in chunks, keeping types and unicode', async () => {
    const rows = Array.from({ length: 250 }, (_, index) => ({
      id: `l_${String(index).padStart(8, '0')}`,
      name: `Zoë ${index}`,
      slug: `zoe-${index}`,
      description: index === 0 ? 'quote " and \\ backslash' : '',
      emoji: null,
      lat: index === 1 ? 43.7 : null,
      lng: index === 1 ? -79.3 : null,
      created_at: '2026-11-27T00:00:00.000Z',
    }))
    const statements = bulkInsertStatements(env.DB, {
      table: 'places',
      columns: Object.keys(rows[0] ?? {}),
      rows,
    })
    expect(statements).toHaveLength(3)
    await env.DB.batch(statements)
    const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM places').first<{ n: number }>()
    expect(count?.n).toBe(250)
    const first = await env.DB.prepare(
      "SELECT * FROM places WHERE id IN ('l_00000000', 'l_00000001') ORDER BY id",
    ).all()
    expect(first.results).toMatchObject([
      { name: 'Zoë 0', description: 'quote " and \\ backslash', emoji: null, lat: null },
      { name: 'Zoë 1', lat: 43.7 },
    ])
  })
})
