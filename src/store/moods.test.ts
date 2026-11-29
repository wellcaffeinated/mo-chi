import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'

const SCARED_MIGRATION = '0002_scared_mood.sql'

const scared = () =>
  env.DB.prepare(`SELECT name, emoji, valence FROM moods WHERE slug = 'scared'`).first()

async function applyScaredMigration() {
  const migration = env.TEST_MIGRATIONS.find((candidate) => candidate.name === SCARED_MIGRATION)
  if (!migration) throw new Error(`${SCARED_MIGRATION} is not among the migrations.`)
  await env.DB.batch(migration.queries.map((query: string) => env.DB.prepare(query)))
}

describe('the starter moods', () => {
  it('include scared, the most negative, in a new database', async () => {
    expect(await scared()).toEqual({ name: 'scared', emoji: '😨', valence: -5 })
  })

  it('fill in a "scared" someone made without a valence, and keep one that has its own', async () => {
    await env.DB.prepare(
      `UPDATE moods SET valence = NULL, emoji = NULL WHERE slug = 'scared'`,
    ).run()
    await applyScaredMigration()
    expect(await scared()).toEqual({ name: 'scared', emoji: '😨', valence: -5 })

    await env.DB.prepare(`UPDATE moods SET valence = -2, emoji = '😬' WHERE slug = 'scared'`).run()
    await applyScaredMigration()
    expect(await scared()).toEqual({ name: 'scared', emoji: '😬', valence: -2 })
  })
})
