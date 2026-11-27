import { beforeEach, describe, expect, it } from 'vitest'
import { createTestServices, resetDatabase, TEST_AUTHOR } from '../../test/services.ts'
import { mostCommon } from './stories.ts'

let services: ReturnType<typeof createTestServices>

beforeEach(async () => {
  await resetDatabase()
  services = createTestServices()
  const add = (title: string, date: string, people: string[], place?: string) =>
    services.moments.add({ title, date, people, place, tags: ['climbing'] }, TEST_AUTHOR)
  await add('Second', '2020-05-01', ['Maya', 'Sam'], 'Gym')
  await add('First', '2019', ['Maya', 'Sam', 'Lee'], 'Gym')
  await add('Third', '2021-01', ['Maya', 'Lee'], 'Cottage')
  await add('Unrelated', '2022', ['Sam'])
})

const counted = (entries: { item: { name: string }; count: number }[]) =>
  entries.map(({ item, count }) => [item.name, count])

describe('story', () => {
  it('tells one person over time, oldest first, with who and where', async () => {
    const story = await services.stories.story('maya')
    expect(story.subject.kind).toBe('person')
    expect(story.subject.item.name).toBe('Maya')
    expect(story.count).toBe(3)
    expect(story.moments.map((moment) => moment.title)).toEqual(['First', 'Second', 'Third'])
    expect(story.first?.title).toBe('First')
    expect(story.latest?.title).toBe('Third')
    expect(counted(story.oftenWith)).toEqual([
      ['Lee', 2],
      ['Sam', 2],
    ])
    expect(counted(story.places)).toEqual([
      ['Gym', 2],
      ['Cottage', 1],
    ])
  })

  it('tells a place, without listing places', async () => {
    const story = await services.stories.story('gym', 'place')
    expect(story.moments.map((moment) => moment.title)).toEqual(['First', 'Second'])
    expect(counted(story.oftenWith)).toEqual([
      ['Maya', 2],
      ['Sam', 2],
      ['Lee', 1],
    ])
    expect(story.places).toEqual([])
  })

  it('tells a tag', async () => {
    const story = await services.stories.story('Climbing', 'tag')
    expect(story.count).toBe(4)
  })

  it('asks for a kind when a name is used by several kinds', async () => {
    await services.moments.add({ title: 'x', date: '2020', place: 'Maya' }, TEST_AUTHOR)
    await expect(services.stories.story('Maya')).rejects.toThrow(/person, place.*Pass kind/)
    expect((await services.stories.story('Maya', 'place')).count).toBe(1)
  })

  it('reports a name nothing has', async () => {
    await expect(services.stories.story('Nobody')).rejects.toThrow(/Nothing is named/)
  })
})

describe('mostCommon', () => {
  it('counts by id, most first, ties by name, up to the limit', () => {
    const a = { id: '1', name: 'b' }
    const b = { id: '2', name: 'a' }
    const c = { id: '3', name: 'c' }
    expect(counted(mostCommon([c, a, b, a, b, c, c], 2))).toEqual([
      ['c', 3],
      ['a', 2],
    ])
  })
})
