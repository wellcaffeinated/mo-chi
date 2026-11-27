import { beforeEach, describe, expect, it } from 'vitest'
import { createTestServices, resetDatabase, TEST_AUTHOR } from '../../test/services.ts'

let services: ReturnType<typeof createTestServices>

beforeEach(async () => {
  await resetDatabase()
  services = createTestServices()
  await services.moments.add({ title: 'Climbing', date: '2019', moods: ['Excited'] }, TEST_AUTHOR)
})

describe('update', () => {
  it('sets and clears a valence and an emoji', async () => {
    const set = await services.moods.update({ name: 'excited', valence: 4, emoji: '🤩' })
    expect(set.item).toMatchObject({ name: 'Excited', valence: 4, emoji: '🤩' })
    const cleared = await services.moods.update({ name: 'excited', valence: null, emoji: null })
    expect(cleared.item).toMatchObject({ valence: null, emoji: null })
  })

  it('accepts only whole numbers from -5 to +5', async () => {
    for (const valence of [6, -6, 1.5]) {
      await expect(services.moods.update({ name: 'excited', valence })).rejects.toThrow(
        /-5 \(very negative\) to \+5/,
      )
    }
  })
})
