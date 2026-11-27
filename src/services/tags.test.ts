import { beforeEach, describe, expect, it } from 'vitest'
import { createTestServices, resetDatabase, TEST_AUTHOR } from '../../test/services.ts'
import { normalizeTag } from './tags.ts'

let services: ReturnType<typeof createTestServices>

beforeEach(async () => {
  await resetDatabase()
  services = createTestServices()
  await services.moments.add(
    { title: 'Climbing', date: '2019', tags: ['Climbing', 'friends'] },
    TEST_AUTHOR,
  )
  await services.moments.add({ title: 'Gym', date: '2020', tags: ['bouldering'] }, TEST_AUTHOR)
})

const counts = async () => (await services.tags.list()).map((tag) => [tag.name, tag.momentCount])

describe('normalizeTag', () => {
  it('trims and lowercases, and needs a letter or digit', () => {
    expect(normalizeTag('  Road Trip ')).toBe('road trip')
    expect(() => normalizeTag(' - ')).toThrow(/letter or digit/)
  })
})

describe('update', () => {
  it('renames a tag and carries its moments along', async () => {
    const { item } = await services.tags.update({ name: 'friends', newName: 'Friendship' })
    expect(item).toEqual({ name: 'friendship', emoji: null })
    const moments = await services.moments.find({ tags: ['friendship'] })
    expect(moments.items.map((moment) => moment.title)).toEqual(['Climbing'])
  })

  it('sets an emoji, together with a rename', async () => {
    const { item } = await services.tags.update({ name: 'friends', newName: 'pals', emoji: '🤝' })
    expect(item).toEqual({ name: 'pals', emoji: '🤝' })
  })

  it('refuses a rename onto an existing tag and suggests merging', async () => {
    await expect(services.tags.update({ name: 'bouldering', newName: 'CLIMBING' })).rejects.toThrow(
      /merge_into/,
    )
  })

  it('merges one tag into another', async () => {
    const result = await services.tags.update({ name: 'bouldering', mergeInto: 'climbing' })
    expect(result).toEqual({ item: { name: 'climbing', emoji: null }, mergedFrom: 'bouldering' })
    expect(await counts()).toEqual([
      ['climbing', 2],
      ['friends', 1],
    ])
  })
})
