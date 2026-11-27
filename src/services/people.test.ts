// Also covers the shared find, rename and merge in names.ts.
import { beforeEach, describe, expect, it } from 'vitest'
import { createTestServices, resetDatabase, TEST_AUTHOR } from '../../test/services.ts'

let services: ReturnType<typeof createTestServices>

beforeEach(async () => {
  await resetDatabase()
  services = createTestServices()
  await services.moments.add(
    { title: 'Climbing', date: '2019-03-14', people: ['Maya', 'maya r.'] },
    TEST_AUTHOR,
  )
  await services.moments.add({ title: 'Tea', date: '2019-04', people: ['maya r.'] }, TEST_AUTHOR)
})

const counts = async () =>
  (await services.people.list()).map((person) => [person.name, person.momentCount])

describe('list', () => {
  it('counts moments per person, most first', async () => {
    expect(await counts()).toEqual([
      ['maya r.', 2],
      ['Maya', 1],
    ])
  })
})

describe('update', () => {
  it('renames and describes a person', async () => {
    const { item } = await services.people.update({
      name: 'maya r.',
      newName: 'Maya R',
      description: 'friend from the gym',
      emoji: '🧗',
    })
    expect(item).toMatchObject({
      name: 'Maya R',
      slug: 'maya-r',
      description: 'friend from the gym',
      emoji: '🧗',
    })
    expect(await counts()).toEqual([
      ['Maya R', 2],
      ['Maya', 1],
    ])
  })

  it('changes only the spelling when the slug stays the same', async () => {
    const { item } = await services.people.update({ name: 'maya', newName: 'MAYA' })
    expect(item).toMatchObject({ name: 'MAYA', slug: 'maya' })
  })

  it('refuses a rename onto an existing person and suggests merging', async () => {
    await expect(services.people.update({ name: 'maya r.', newName: 'Maya' })).rejects.toThrow(
      /merge_into/,
    )
  })

  it('merges one person into another without duplicating links', async () => {
    const result = await services.people.update({ name: 'maya r.', mergeInto: 'Maya' })
    expect(result.mergedFrom).toBe('maya r.')
    expect(result.item.name).toBe('Maya')
    expect(await counts()).toEqual([['Maya', 2]])
  })

  it('refuses to merge a person into itself', async () => {
    await expect(services.people.update({ name: 'Maya', mergeInto: 'maya' })).rejects.toThrow(
      /itself/,
    )
  })

  it('reports an unknown name', async () => {
    await expect(services.people.update({ name: 'Nobody', description: 'x' })).rejects.toThrow(
      /No person named "Nobody"/,
    )
  })
})
