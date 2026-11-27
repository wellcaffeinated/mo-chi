import { beforeEach, describe, expect, it } from 'vitest'
import { createTestServices, resetDatabase, TEST_AUTHOR } from '../../test/services.ts'

let services: ReturnType<typeof createTestServices>

beforeEach(async () => {
  await resetDatabase()
  services = createTestServices()
  await services.moments.add(
    { title: 'Climbing', date: '2019-03-14', people: ['Maya', 'maya r.'], themes: ['climbing'] },
    TEST_AUTHOR,
  )
  await services.moments.add({ title: 'Tea', date: '2019-04', people: ['maya r.'] }, TEST_AUTHOR)
})

describe('list', () => {
  it('counts moments per tag', async () => {
    const people = await services.tags.list('person')
    expect(people.map((tag) => [tag.name, tag.momentCount])).toEqual([
      ['maya r.', 2],
      ['Maya', 1],
    ])
  })
})

describe('update', () => {
  it('renames and describes a tag', async () => {
    const { tag } = await services.tags.update({
      kind: 'person',
      name: 'maya r.',
      newName: 'Maya R',
      description: 'friend from the gym',
    })
    expect(tag).toMatchObject({
      name: 'Maya R',
      slug: 'maya-r',
      description: 'friend from the gym',
    })
  })

  it('refuses a rename onto an existing tag and suggests merging', async () => {
    await expect(
      services.tags.update({ kind: 'person', name: 'maya r.', newName: 'MAYA' }),
    ).rejects.toThrow(/merge_into/)
  })

  it('merges one tag into another without duplicating links', async () => {
    const result = await services.tags.update({
      kind: 'person',
      name: 'maya r.',
      mergeInto: 'Maya',
    })
    expect(result.mergedFrom).toBe('maya r.')
    const people = await services.tags.list('person')
    expect(people.map((tag) => [tag.name, tag.momentCount])).toEqual([['Maya', 2]])
  })

  it('refuses coordinates on a person', async () => {
    await expect(services.tags.update({ kind: 'person', name: 'Maya', lat: 1 })).rejects.toThrow(
      /Only places/,
    )
  })
})

describe('findByName', () => {
  it('asks for a kind when a name is used by several kinds', async () => {
    await services.moments.add({ title: 'x', date: '2020', places: ['Maya'] }, TEST_AUTHOR)
    await expect(services.tags.findByName('Maya')).rejects.toThrow(/Pass kind/)
    expect((await services.tags.findByName('Maya', 'place')).kind).toBe('place')
  })
})
